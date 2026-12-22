import { CHECKLIST } from "../data/checklist";
import type { AppData, Mood, Trade } from "../types";
import { dayKey, fromKey, lastNDays, weekdayShort } from "./date";
import { dnaFor, ringsFor } from "./discipline";
import { evaluateLimits, round2, showedUp, tradesOn } from "./protocol";
import { sessionOf } from "./sessions";

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));
const mean = (xs: number[]) => (xs.length ? round2(sum(xs) / xs.length) : null);

/* ───────────── Ghost trader ───────────── */

export interface GhostPoint {
  trade: Trade;
  you: number;
  ghost: number;
  broke: boolean;
  taken: boolean;
}

/**
 * The "disciplined you": takes only your on-plan trades and stops
 * for the day the moment a limit trips. Same market, same entries.
 */
export function ghostTrader(data: AppData) {
  const sorted = [...data.trades].sort((a, b) => a.ts - b.ts);
  const perDay = new Map<string, Trade[]>();
  let you = 0;
  let ghost = 0;
  let skipped = 0;
  const points: GhostPoint[] = sorted.map((trade) => {
    const key = dayKey(trade.ts);
    const mine = perDay.get(key) ?? [];
    const stopped = evaluateLimits(mine, data.settings).tripped;
    const taken = !stopped && trade.followedPlan !== false;
    if (taken) perDay.set(key, [...mine, trade]);
    else skipped++;
    you = round2(you + trade.r);
    if (taken) ghost = round2(ghost + trade.r);
    return { trade, you, ghost, broke: trade.followedPlan === false, taken };
  });
  return { points, you, ghost, gap: round2(ghost - you), skipped };
}

/* ───────────── Future lab (Monte Carlo) ───────────── */

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Projection {
  /** [10th, 50th, 90th] percentile of cumulative R after each trade. */
  bands: [number, number, number][];
  median: number;
  profitable: number;
  deepDrawdown: number;
}

/** Re-deals your own past results to show the spread of what could come next. */
export function simulate(results: number[], horizon = 60, runs = 600, seed = 7): Projection {
  const rand = seeded(seed);
  const steps: number[][] = Array.from({ length: horizon + 1 }, () => []);
  let profitable = 0;
  let deep = 0;
  for (let run = 0; run < runs; run++) {
    let total = 0;
    let peak = 0;
    let worst = 0;
    steps[0].push(0);
    for (let i = 1; i <= horizon; i++) {
      total += results[Math.floor(rand() * results.length)];
      peak = Math.max(peak, total);
      worst = Math.max(worst, peak - total);
      steps[i].push(total);
    }
    if (total > 0) profitable++;
    if (worst >= 10) deep++;
  }
  const bands = steps.map((values) => {
    values.sort((a, b) => a - b);
    const at = (q: number) => round2(values[Math.floor(q * (values.length - 1))]);
    return [at(0.1), at(0.5), at(0.9)] as [number, number, number];
  });
  return {
    bands,
    median: bands[horizon][1],
    profitable: Math.round((profitable / runs) * 100),
    deepDrawdown: Math.round((deep / runs) * 100),
  };
}

/* ───────────── Calendar ───────────── */

export function monthGrid(data: AppData, year: number, month: number) {
  const first = new Date(year, month, 1, 12);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const length = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length }, (_, i) => {
    const key = dayKey(new Date(year, month, i + 1, 12));
    const trades = tradesOn(data, key);
    return {
      key,
      date: i + 1,
      count: trades.length,
      netR: sum(trades.map((t) => t.r)),
      breaks: trades.filter((t) => t.followedPlan === false).length,
      full: Boolean(data.days[key]?.complete),
      active: showedUp(data, key),
    };
  });
  return { lead, days };
}

/* ───────────── When you trade best ───────────── */

export function timing(trades: Trade[]) {
  const group = (label: (t: Trade) => string, order: string[]) =>
    order
      .map((name) => {
        const rs = trades.filter((t) => label(t) === name).map((t) => t.r);
        return { name, n: rs.length, avg: mean(rs) };
      })
      .filter((g) => g.n > 0);
  return {
    sessions: group((t) => sessionOf(t.ts), ["Asia", "London", "New York", "Off-hours"]),
    weekdays: group((t) => weekdayShort(dayKey(t.ts)), [1, 2, 3, 4, 5, 6, 0].map((d) => weekdayShort(dayKey(new Date(2024, 0, 7 + d, 12))))),
  };
}

/* ───────────── Weekly wrapped ───────────── */

export function weekRecap(data: AppData) {
  const keys = lastNDays(7);
  const trades = keys.flatMap((k) => tradesOn(data, k));
  const activeKeys = keys.filter((k) => showedUp(data, k));
  const scores = activeKeys.map((k) => ringsFor(data, k).score);
  const answered = trades.filter((t) => t.followedPlan !== null);
  const moods = new Map<Mood, number>();
  trades.forEach((t) => t.mood && moods.set(t.mood, (moods.get(t.mood) ?? 0) + 1));
  const misses = CHECKLIST.map((c) => ({ c, n: activeKeys.filter((k) => !data.days[k]?.checks.includes(c.id)).length })).sort((a, b) => b.n - a.n)[0];
  const offPlan = trades.filter((t) => t.followedPlan === false);
  const best = [...trades].sort((a, b) => Number(b.followedPlan === true) - Number(a.followedPlan === true) || b.r - a.r)[0];

  return {
    from: fromKey(keys[0]).toLocaleDateString([], { day: "numeric", month: "short" }),
    to: fromKey(keys[6]).toLocaleDateString([], { day: "numeric", month: "short" }),
    daysActive: activeKeys.length,
    score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    fullDays: keys.filter((k) => data.days[k]?.complete).length,
    trades: trades.length,
    netR: sum(trades.map((t) => t.r)),
    followedPct: answered.length ? Math.round((answered.filter((t) => t.followedPlan).length / answered.length) * 100) : null,
    offPlanR: sum(offPlan.map((t) => t.r)),
    offPlanCount: offPlan.length,
    best,
    mood: [...moods.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    urges: data.urges.filter((u) => keys.includes(dayKey(u.ts)) && u.outcome === "resisted").length,
    focus: misses && misses.n > 0 && activeKeys.length >= 2 ? misses.c.text : null,
    dna: dnaFor(data),
  };
}
