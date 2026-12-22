/** World FX sessions, converted to your clock with real time-zone rules (daylight saving included). */
export const MARKETS = [
  { id: "syd", city: "Sydney", tz: "Australia/Sydney", open: 7, close: 16, color: "#38bdf8" },
  { id: "tok", city: "Tokyo", tz: "Asia/Tokyo", open: 9, close: 18, color: "#f472b6" },
  { id: "lon", city: "London", tz: "Europe/London", open: 8, close: 17, color: "#a78bfa" },
  { id: "ny", city: "New York", tz: "America/New_York", open: 8, close: 17, color: "#ffb020" },
] as const;

export type MarketId = (typeof MARKETS)[number]["id"];

const mod = (n: number, m = 1440) => ((n % m) + m) % m;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Minutes east of UTC for a zone at a given instant. */
export function zoneOffset(tz: string, at: Date): number {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(tz, f);
  }
  const parts = f.formatToParts(at);
  const get = (t: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((wall - at.getTime()) / 60000);
}

/** Spot FX is shut from Friday 17:00 to Sunday 17:00, New York time. */
export function fxWeekend(at = new Date()): boolean {
  const ny = new Date(at.getTime() + zoneOffset("America/New_York", at) * 60000);
  const d = ny.getUTCDay();
  const h = ny.getUTCHours();
  return d === 6 || (d === 5 && h >= 17) || (d === 0 && h < 17);
}

export function sessionsAt(now = new Date()) {
  const local = -now.getTimezoneOffset();
  const nowUtc = now.getUTCHours() * 60 + now.getUTCMinutes();
  const shut = fxWeekend(now);
  return MARKETS.map((m) => {
    const offset = zoneOffset(m.tz, now);
    const startUtc = mod(m.open * 60 - offset);
    const length = (m.close - m.open) * 60;
    const elapsed = mod(nowUtc - startUtc);
    const open = !shut && elapsed < length;
    return {
      ...m,
      start: mod(startUtc + local),
      length,
      open,
      closesIn: open ? length - elapsed : null,
      opensIn: open ? null : mod(startUtc - nowUtc) || 1440,
    };
  });
}

/** Which session a timestamp fell into, for performance breakdowns. */
export function sessionOf(ts: number): "Asia" | "London" | "New York" | "Off-hours" {
  const at = new Date(ts);
  const hourIn = (tz: string) => Math.floor(mod(at.getUTCHours() * 60 + at.getUTCMinutes() + zoneOffset(tz, at)) / 60);
  const ny = hourIn("America/New_York");
  if (ny >= 8 && ny < 17) return "New York";
  const lon = hourIn("Europe/London");
  if (lon >= 8 && lon < 17) return "London";
  const tok = hourIn("Asia/Tokyo");
  return tok >= 8 && tok < 17 ? "Asia" : "Off-hours";
}

export const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};
