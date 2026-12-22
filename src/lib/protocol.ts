import { CHECKLIST, type CheckItem } from "../data/checklist";
import { LEVELS, RULES, RULE_BY_ID, type Rule } from "../data/rules";
import type { AppData, DayLog, Phase, Settings, Trade } from "../types";
import { addDays, dayKey, isWeekend, minutesOfDay, parseHM } from "./date";

export const round2 = (x: number) => Math.round(x * 100) / 100;

export function fmtR(r: number): string {
  const v = round2(r);
  // "±0R" rather than "0R", which reads like the word "OR" at large sizes.
  return `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v)}R`;
}

/* ───────────── Daily limits ───────────── */

export interface Trip {
  key: "trades" | "loss" | "target" | "streak";
  text: string;
  at: number;
}

export interface LimitState {
  count: number;
  netR: number;
  lossStreak: number;
  trips: Trip[];
  tripped: boolean;
  trippedAt: number | null;
}

export function tradesOn(data: AppData, key = dayKey()): Trade[] {
  return data.trades.filter((t) => dayKey(t.ts) === key).sort((a, b) => a.ts - b.ts);
}

/** Limits trip like a circuit breaker: once hit during the day, they stay hit. */
export function evaluateLimits(trades: Trade[], s: Settings): LimitState {
  let netR = 0;
  let streak = 0;
  let count = 0;
  const trips: Trip[] = [];
  const trip = (key: Trip["key"], text: string, at: number) => {
    if (!trips.some((t) => t.key === key)) trips.push({ key, text, at });
  };

  for (const t of trades) {
    count += 1;
    netR = round2(netR + t.r);
    streak = t.r < 0 ? streak + 1 : 0;
    if (count >= s.maxTrades) trip("trades", `${s.maxTrades} of ${s.maxTrades} trades taken`, t.ts);
    if (netR <= -s.maxLossR) trip("loss", `Daily loss limit ${fmtR(-s.maxLossR)} hit`, t.ts);
    if (netR >= s.targetR) trip("target", `Target ${fmtR(s.targetR)} reached. Protect it`, t.ts);
    if (streak >= s.maxConsecLosses) trip("streak", `${s.maxConsecLosses} losses in a row`, t.ts);
  }

  return {
    count,
    netR,
    lossStreak: streak,
    trips,
    tripped: trips.length > 0,
    trippedAt: trips.length ? Math.min(...trips.map((t) => t.at)) : null,
  };
}

/* ───────────── Playbook ───────────── */

export const isWritten = (data: AppData, id: string) => Boolean(data.rules[id]?.trim());

export interface LevelProgress {
  n: number;
  name: string;
  blurb: string;
  rules: Rule[];
  written: number;
  unlocked: boolean;
}

export function levelProgress(data: AppData): LevelProgress[] {
  let previousFull = true;
  return LEVELS.map((level) => {
    const rules = RULES.filter((r) => r.level === level.n);
    const written = rules.filter((r) => isWritten(data, r.id)).length;
    const unlocked = previousFull;
    previousFull = unlocked && written === rules.length;
    return { ...level, rules, written, unlocked };
  });
}

/** Rules that count toward today: written, in an unlocked level. */
export function activeRules(data: AppData): Rule[] {
  return levelProgress(data)
    .filter((l) => l.unlocked)
    .flatMap((l) => l.rules.filter((r) => isWritten(data, r.id)));
}

export function nextUnwritten(data: AppData): Rule | undefined {
  for (const l of levelProgress(data)) {
    if (!l.unlocked) break;
    const r = l.rules.find((x) => !isWritten(data, x.id));
    if (r) return r;
  }
  return undefined;
}

export const emptyDay = (): DayLog => ({ rehearsed: [], checks: [], complete: false });
export const dayOf = (data: AppData, key = dayKey()): DayLog => data.days[key] ?? emptyDay();

export interface QueueItem {
  rule: Rule;
  why?: string;
}

/** Lifetime rehearsals per rule: visible proof of repetition. */
export function rehearsalCounts(data: AppData): Record<string, number> {
  const counts: Record<string, number> = {};
  Object.values(data.days).forEach((d) => d.rehearsed.forEach((id) => (counts[id] = (counts[id] ?? 0) + 1)));
  return counts;
}

/**
 * Personalised rehearsal order: rules that answer what just happened come first,
 * then the ones rehearsed least.
 */
export function rehearsalQueue(data: AppData, now = Date.now()): QueueItem[] {
  const today = dayKey(now);
  const done = new Set(dayOf(data, today).rehearsed);
  const remaining = activeRules(data).filter((r) => !done.has(r.id));
  if (!remaining.length) return [];

  const counts = rehearsalCounts(data);
  const boosts = new Map<string, string>();
  const trades = tradesOn(data, today);
  const limits = evaluateLimits(trades, data.settings);
  const last = trades[trades.length - 1];
  if (limits.trips.some((t) => t.key === "loss")) boosts.set("L3-2", "you hit your loss limit");
  if (limits.trips.some((t) => t.key === "trades")) boosts.set("L3-3", "you're at your trade cap");
  if (limits.trips.some((t) => t.key === "target")) boosts.set("L3-4", "you hit your target");
  if (last && last.r < 0) boosts.set("L3-5", "your last trade was a loss");
  if (last?.mood === "FOMO") boosts.set("L4-2", "you tagged FOMO");
  if (last?.mood === "Revenge") boosts.set("L4-3", "you tagged revenge");
  if (currentPhase(data.settings, new Date(now)) === "pre") boosts.set("L4-1", "it's pre-market");

  return remaining
    .map((rule) => ({ rule, why: boosts.get(rule.id) }))
    .sort((a, b) => {
      if (Boolean(a.why) !== Boolean(b.why)) return a.why ? -1 : 1;
      const d = (counts[a.rule.id] ?? 0) - (counts[b.rule.id] ?? 0);
      return d !== 0 ? d : a.rule.n - b.rule.n;
    });
}

/* ───────────── Streaks ───────────── */

export function showedUp(data: AppData, key: string): boolean {
  const d = data.days[key];
  if (d && (d.rehearsed.length || d.checks.length)) return true;
  return data.trades.some((t) => dayKey(t.ts) === key) || data.urges.some((u) => dayKey(u.ts) === key);
}

function countStreak(data: AppData, hit: (key: string) => boolean, today = dayKey()): number {
  let key = hit(today) ? today : addDays(today, -1);
  let n = 0;
  for (let i = 0; i < 1500; i++) {
    if (hit(key)) n += 1;
    else if (!(data.settings.weekendsOff && isWeekend(key))) break;
    key = addDays(key, -1);
  }
  return n;
}

/** Chain: any single rep keeps it alive. */
export const chainStreak = (data: AppData) => countStreak(data, (k) => showedUp(data, k));
/** Full protocol: every active rule rehearsed. */
export const fullStreak = (data: AppData) => countStreak(data, (k) => Boolean(data.days[k]?.complete));

export type DayStatus = "full" | "partial" | "rest" | "missed" | "pending";

export function dayStatus(data: AppData, key: string, today = dayKey()): DayStatus {
  if (data.days[key]?.complete) return "full";
  if (showedUp(data, key)) return "partial";
  if (key === today) return "pending";
  if (data.settings.weekendsOff && isWeekend(key)) return "rest";
  return "missed";
}

/* ───────────── Next move (launch screen) ───────────── */

export function currentPhase(s: Settings, now = new Date()): Phase {
  const m = minutesOfDay(now);
  const a = parseHM(s.sessionStart);
  const b = parseHM(s.sessionEnd);
  if (a <= b) return m < a ? "pre" : m <= b ? "in" : "post";
  if (m >= a || m <= b) return "in";
  return m - b < a - m ? "post" : "pre";
}

export type Move =
  | { kind: "cooldown" }
  | { kind: "stop"; limits: LimitState }
  | { kind: "review"; trade: Trade }
  | { kind: "write"; rule: Rule }
  | { kind: "rehearse"; item: QueueItem; done: number; total: number }
  | { kind: "check"; item: CheckItem; done: number; total: number }
  | { kind: "log" }
  | { kind: "done" };

export function nextMove(data: AppData, skipped: ReadonlySet<string>, now = Date.now()): Move {
  const today = dayKey(now);
  const trades = tradesOn(data, today);
  const limits = evaluateLimits(trades, data.settings);
  const day = dayOf(data, today);
  const phase = currentPhase(data.settings, new Date(now));

  if (data.cooldown && data.cooldown.endsAt > now) return { kind: "cooldown" };

  const unreviewed = [...trades].reverse().find((t) => t.followedPlan === null && !skipped.has(t.id));

  if (limits.tripped) {
    const cooled = data.cooldownLog.some((c) => c.ts >= (limits.trippedAt ?? 0));
    if (!cooled) return { kind: "stop", limits };
  }
  if (unreviewed) return { kind: "review", trade: unreviewed };

  const active = activeRules(data);
  if (!active.length) {
    const rule = nextUnwritten(data) ?? RULE_BY_ID["L1-1"];
    return { kind: "write", rule };
  }

  const queue = rehearsalQueue(data, now).filter((q) => !skipped.has(q.rule.id));
  const rehearse = (): Move | null =>
    queue.length
      ? {
          kind: "rehearse",
          item: queue[0],
          done: active.filter((r) => day.rehearsed.includes(r.id)).length,
          total: active.length,
        }
      : null;

  const check = (p: Phase): Move | null => {
    const items = CHECKLIST.filter((c) => c.phase === p);
    const item = items.find((c) => !day.checks.includes(c.id) && !skipped.has(c.id));
    return item
      ? { kind: "check", item, done: items.filter((c) => day.checks.includes(c.id)).length, total: items.length }
      : null;
  };

  if (phase === "pre") return rehearse() ?? check("pre") ?? { kind: "done" };
  if (phase === "in") {
    if (limits.tripped) return rehearse() ?? { kind: "done" };
    if (!trades.length) return rehearse() ?? check("pre") ?? { kind: "log" };
    return { kind: "log" };
  }
  return check("post") ?? rehearse() ?? { kind: "done" };
}

/* ───────────── Ranks ───────────── */

export const RANKS = [
  { name: "Observer", min: 0 },
  { name: "Apprentice", min: 150 },
  { name: "Operator", min: 500 },
  { name: "Steward", min: 1200 },
  { name: "Professional", min: 2500 },
  { name: "Protocol", min: 5000 },
] as const;

function capPerDay(stamps: number[], cap: number): number {
  const per: Record<string, number> = {};
  stamps.forEach((ts) => {
    const k = dayKey(ts);
    per[k] = Math.min(cap, (per[k] ?? 0) + 1);
  });
  return Object.values(per).reduce((a, b) => a + b, 0);
}

/** Points come only from process. Never from profit, never from trading more. */
export function computeXP(data: AppData): number {
  const written = Object.values(data.rules).filter((t) => t.trim()).length;
  const days = Object.values(data.days).reduce(
    (s, d) => s + d.rehearsed.length * 2 + d.checks.length * 2 + (d.complete ? 20 : 0),
    0,
  );
  const reviewed = capPerDay(data.trades.filter((t) => t.followedPlan !== null).map((t) => t.ts), data.settings.maxTrades);
  const urges = capPerDay(data.urges.filter((u) => u.outcome === "resisted").map((u) => u.ts), 3);
  const cools = capPerDay(data.cooldownLog.filter((c) => c.completed).map((c) => c.ts), 3);
  return written * 10 + days + reviewed * 5 + urges * 10 + cools * 5;
}

export function rankFor(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].min) i++;
  const current = RANKS[i];
  const next = RANKS[i + 1] as (typeof RANKS)[number] | undefined;
  const progress = next ? (xp - current.min) / (next.min - current.min) : 1;
  return { current, next, progress };
}

/* ───────────── Replay queue ───────────── */

/** A past trade worth a second look. Today's trades are too fresh to judge. */
export function replayCandidate(data: AppData, excludeId?: string): Trade | null {
  const today = dayKey();
  const older = data.trades.filter((t) => dayKey(t.ts) < today);
  // With a single old trade it can come round again rather than leave a dead end.
  const others = older.filter((t) => t.id !== excludeId);
  const pool = others.length ? others : older;
  if (!pool.length) return null;
  const score = (t: Trade) => {
    const seen = data.replays.filter((r) => r.tradeId === t.id).length;
    return (t.followedPlan === false ? 3 : 0) + (t.screenshot ? 2 : 0) + (t.notes ? 1 : 0) - seen * 4;
  };
  return [...pool].sort((a, b) => score(b) - score(a) || a.ts - b.ts)[0];
}
