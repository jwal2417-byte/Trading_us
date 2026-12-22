import { CHECKLIST } from "../data/checklist";
import { RULES, RULE_BY_ID } from "../data/rules";
import type { AppData, CooldownEntry, DayLog, GateCheck, Mood, Trade, Urge } from "../types";
import { addDays, dayKey, fromKey, isWeekend } from "./date";
import { evaluateLimits } from "./protocol";
import { uid, update } from "./store";

/** Deterministic pseudo-random so the demo looks the same every time. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A small synthetic chart so demo trades have something to look at. */
function chart(rand: () => number, win: boolean): string | undefined {
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 270;
  const g = c.getContext("2d");
  if (!g) return undefined;
  g.fillStyle = "#0e0b17";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#ffffff14";
  for (let y = 45; y < 270; y += 45) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(480, y);
    g.stroke();
  }
  let price = 150;
  for (let i = 0; i < 40; i++) {
    const drift = i > 22 ? (win ? -4 : 4) : i > 14 ? (win ? 2 : -2) : 0;
    const open = price;
    price = Math.min(240, Math.max(30, price + (rand() - 0.5) * 22 + drift));
    const up = price < open;
    g.strokeStyle = g.fillStyle = up ? "#2ff0a8" : "#ff5d7e";
    g.beginPath();
    g.moveTo(12 + i * 11.6, Math.min(open, price) - rand() * 10);
    g.lineTo(12 + i * 11.6, Math.max(open, price) + rand() * 10);
    g.stroke();
    g.fillRect(8 + i * 11.6, Math.min(open, price), 8, Math.max(2, Math.abs(price - open)));
  }
  g.setLineDash([6, 6]);
  g.strokeStyle = "#ffb020";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 150);
  g.lineTo(480, 150);
  g.stroke();
  return c.toDataURL("image/jpeg", 0.7);
}

const NOTES = [
  "Waited for the M5 close. Clean.",
  "Entered early, didn't wait for the sweep.",
  "News spike. Should have been flat.",
  "Textbook A+ at previous day low.",
  "Chased after it left without me.",
  "Trailed the runner behind M15 structure.",
];

export const hasDemo = (d: AppData) => d.trades.some((t) => t.demo) || d.demoRules.length > 0 || d.gates.some((g) => g.demo);

export function loadDemo() {
  update((d) => {
    const rand = seeded(29);
    const today = dayKey();
    const demoRuleIds = RULES.filter((r) => r.level <= 2 && !d.rules[r.id]?.trim()).map((r) => r.id);
    const rules = { ...d.rules };
    demoRuleIds.forEach((id) => (rules[id] = RULE_BY_ID[id].sample));
    const ids = RULES.filter((r) => r.level <= 2 && rules[r.id]).map((r) => r.id);

    const trades: Trade[] = [];
    const days: Record<string, DayLog> = { ...d.days };
    const urges: Urge[] = [];
    const cooldowns: CooldownEntry[] = [];
    const gates: GateCheck[] = [];
    let shots = 0;

    for (let back = 45; back >= 1; back--) {
      const key = addDays(today, -back);
      if (isWeekend(key)) continue;
      const base = fromKey(key);
      // Discipline improves over the demo period, so trends are visible.
      const growth = (45 - back) / 45;
      const n = 1 + Math.floor(rand() * (rand() < 0.25 - growth * 0.15 ? 3 : 2));
      const dayTrades: Trade[] = [];
      for (let i = 0; i < n; i++) {
        const calm = rand() < 0.55 + growth * 0.25;
        const mood: Mood = calm ? (rand() < 0.5 ? "Calm" : "Focused") : (["FOMO", "Revenge", "Anxious"] as const)[Math.floor(rand() * 3)];
        const followed = rand() < (calm ? 0.93 : 0.25);
        const win = rand() < (followed ? 0.55 : 0.24);
        const r = win ? (followed ? [1.5, 2, 2, 2.5] : [0.5, 1])[Math.floor(rand() * (followed ? 4 : 2))] : rand() < 0.12 ? 0 : followed ? -1 : -1.3;
        const hour = [8, 9, 10, 13, 14, 15][Math.floor(rand() * 6)];
        base.setHours(Math.min(16, hour + i), Math.floor(rand() * 55), 0, 0);
        const afterStop = evaluateLimits(dayTrades, d.settings).tripped;
        const shot = shots < 7 && back < 16 && rand() < 0.45 ? chart(rand, win) : undefined;
        if (shot) shots++;
        dayTrades.push({
          id: uid(),
          ts: base.getTime(),
          pair: ["XAUUSD", "XAUUSD", "EURUSD", "GBPUSD"][Math.floor(rand() * 4)],
          side: rand() < 0.55 ? "buy" : "sell",
          grade: followed ? (rand() < 0.35 ? "A+" : "A") : rand() < 0.5 ? "B" : "C",
          r,
          followedPlan: afterStop ? false : followed,
          mood,
          notes: rand() < 0.45 ? NOTES[Math.floor(rand() * NOTES.length)] : "",
          screenshot: shot,
          afterStop: afterStop || undefined,
          demo: true,
        });
      }
      trades.push(...dayTrades);

      if (!days[key] && rand() < 0.88) {
        const complete = rand() < 0.6 + growth * 0.3;
        days[key] = {
          rehearsed: complete ? ids : ids.slice(0, 1 + Math.floor(rand() * 8)),
          checks: CHECKLIST.filter((c) => rand() < (c.id === "in-pause" ? 0.35 : 0.72 + growth * 0.25)).map((c) => c.id),
          complete,
          demo: true,
        };
      }
      if (rand() < 0.35) {
        const at = base.getTime() + 20 * 60000;
        urges.push({ ts: at, outcome: "resisted", demo: true });
        const before = 6 + Math.floor(rand() * 4);
        cooldowns.push({ ts: at, completed: true, urgeBefore: before, urgeAfter: Math.max(1, before - 3 - Math.floor(rand() * 3)), demo: true });
      }
      if (rand() < 0.3) gates.push({ ts: base.getTime() - 5 * 60000, grade: (["A+", "A", "A", "B", "NO", "NO"] as const)[Math.floor(rand() * 6)], demo: true });
    }

    // A part-done morning today, so the rings show progress.
    if (!days[today]) {
      days[today] = { rehearsed: ids.slice(0, 9), checks: ["pre-news", "pre-levels", "pre-alerts", "pre-state", "in-stop"], complete: false, demo: true };
    }

    // One reviewed winner earlier today so the Today screen has something to show.
    const now = Date.now();
    const start = new Date(now).setHours(0, 1, 0, 0);
    const morning = new Date(now).setHours(9, 30, 0, 0);
    trades.push({
      id: uid(),
      ts: Math.max(start, Math.min(now - 5 * 60000, morning)),
      pair: "XAUUSD",
      side: "buy",
      grade: "A+",
      r: 1.5,
      followedPlan: true,
      mood: "Focused",
      notes: "London sweep, clean break of structure.",
      screenshot: chart(rand, true),
      demo: true,
    });

    return {
      ...d,
      rules,
      demoRules: [...new Set([...d.demoRules, ...demoRuleIds])],
      trades: [...d.trades.filter((t) => !t.demo), ...trades],
      days,
      urges: [...d.urges.filter((u) => !u.demo), ...urges],
      cooldownLog: [...d.cooldownLog.filter((c) => !c.demo), ...cooldowns],
      gates: [...d.gates.filter((g) => !g.demo), ...gates],
      vault: [
        {
          id: uid(),
          ts: now - 86400000 * 2,
          rarity: "gold" as const,
          kind: "milestone" as const,
          title: "Iron hands",
          body: "Five urges felt, named and survived.",
          demo: true,
        },
        {
          id: uid(),
          ts: now - 86400000 * 4,
          rarity: "rare" as const,
          kind: "insight" as const,
          title: "Your mood has a P&L",
          body: "Calm or focused trades are carrying your curve. FOMO and revenge trades are leaking it.",
          demo: true,
        },
        {
          id: uid(),
          ts: now - 86400000 * 7,
          rarity: "common" as const,
          kind: "mirror" as const,
          title: "You wrote · Missed move",
          body: RULE_BY_ID["L2-9"].sample,
          demo: true,
        },
        ...d.vault.filter((c) => !c.demo),
      ],
    };
  });
}

export function removeDemo() {
  update((d) => {
    const trades = d.trades.filter((t) => !t.demo);
    const ids = new Set(trades.map((t) => t.id));
    const rules = { ...d.rules };
    d.demoRules.forEach((id) => {
      if (rules[id] === RULE_BY_ID[id]?.sample) delete rules[id];
    });
    return {
      ...d,
      trades,
      rules,
      demoRules: [],
      days: Object.fromEntries(Object.entries(d.days).filter(([, v]) => !v.demo)),
      urges: d.urges.filter((u) => !u.demo),
      cooldownLog: d.cooldownLog.filter((c) => !c.demo),
      gates: d.gates.filter((g) => !g.demo),
      vault: d.vault.filter((c) => !c.demo),
      replays: d.replays.filter((r) => ids.has(r.tradeId)),
    };
  });
}
