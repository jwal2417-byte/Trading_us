import { reminders } from "../data/notifications";
import { dayKey, hm } from "./date";
import { getData, sanitizeData, update } from "./store";

export function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ───────────── JSON backup / restore ───────────── */

export function exportBackup() {
  const d = getData();
  const data = {
    ...d,
    cooldown: null,
    // The passcode hash never leaves the device.
    profile: d.profile ? { name: d.profile.name, createdAt: d.profile.createdAt } : null,
  };
  const payload = { app: "r-protocol", exportedAt: new Date().toISOString(), data };
  download(`r-protocol-backup-${dayKey()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
}

export async function restoreBackup(file: File): Promise<{ ok: true; trades: number } | { ok: false; error: string }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "That file isn't readable JSON. Your current data is untouched." };
  }
  const p = parsed as { app?: unknown; data?: unknown } | null;
  if (!p || p.app !== "r-protocol" || typeof p.data !== "object" || !p.data) {
    return { ok: false, error: "That isn't an R Protocol backup. Your current data is untouched." };
  }
  const next = sanitizeData(p.data);
  const current = getData();
  const saved = update(() => ({ ...next, profile: current.profile ?? next.profile, cooldown: null }));
  if (!saved) {
    update(() => current);
    return { ok: false, error: "This backup is too large for this browser's storage." };
  }
  return { ok: true, trades: next.trades.length };
}

/* ───────────── CSV ───────────── */

function cell(value: string): string {
  // Neutralise spreadsheet formulas in free text.
  const s = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportCSV() {
  const header = "date,time,pair,side,grade,result_r,followed_plan,mental_state,logged_after_stop,has_screenshot,notes";
  const rows = [...getData().trades]
    .sort((a, b) => a.ts - b.ts)
    .map((t) => {
      const d = new Date(t.ts);
      return [
        dayKey(d),
        hm(d.getHours() * 60 + d.getMinutes()),
        cell(t.pair),
        t.side ?? "",
        t.grade ?? "",
        String(t.r),
        t.followedPlan === null ? "" : t.followedPlan ? "yes" : "no",
        t.mood ?? "",
        t.afterStop ? "yes" : "no",
        t.screenshot ? "yes" : "no",
        cell(t.notes),
      ].join(",");
    });
  download(`r-protocol-journal-${dayKey()}.csv`, new Blob(["\ufeff" + [header, ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" }));
}

/* ───────────── Calendar reminders (works with the app closed) ───────────── */

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 60) {
    out.push(rest.slice(0, 60));
    rest = " " + rest.slice(60);
  }
  out.push(rest);
  return out.join("\r\n");
}

export function exportCalendar() {
  const data = getData();
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const events = reminders(data).flatMap((r) => {
    const start = new Date();
    for (let i = 0; i < 8 && !r.days.includes(start.getDay()); i++) start.setDate(start.getDate() + 1);
    const time = hm(r.minutes).replace(":", "") + "00";
    const link = location.protocol.startsWith("http") ? `\nOpen: ${location.origin}${location.pathname}` : "";
    return [
      "BEGIN:VEVENT",
      `UID:rp-${r.id}@rprotocol`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dayKey(start).replace(/-/g, "")}T${time}`,
      "DURATION:PT5M",
      `RRULE:FREQ=WEEKLY;BYDAY=${r.days.map((n) => ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][n]).join(",")}`,
      `SUMMARY:${esc(r.title)}`,
      `DESCRIPTION:${esc(r.body + link)}`,
      "BEGIN:VALARM",
      "TRIGGER:PT0M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(r.title)}`,
      "END:VALARM",
      "END:VEVENT",
    ];
  });
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//R Protocol//EN", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"]
    .map(fold)
    .join("\r\n");
  download("r-protocol-reminders.ics", new Blob([ics], { type: "text/calendar;charset=utf-8" }));
}

/* ───────────── Screenshot compression ───────────── */

export async function compressImage(file: File, max = 1280): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Couldn't read that image."));
      el.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/jpeg", 0.72);
    if (out.length > 350_000) out = canvas.toDataURL("image/jpeg", 0.5);
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function storageUsedKB(): number {
  return Math.round((JSON.stringify(getData()).length * 2) / 1024);
}
