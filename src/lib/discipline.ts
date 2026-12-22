import { CHECKLIST } from "../data/checklist";
import type { AppData, Phase } from "../types";
import { dayKey, isWeekend, lastNDays } from "./date";
import { activeRules, currentPhase, dayOf, evaluateLimits, showedUp, tradesOn } from "./protocol";

/* ───────────── Daily rings and score ───────────── */

export interface Rings {
  mind: number;
  routine: number;
  control: number;
  mindLabel: string;
  routineLabel: string;
  controlLabel: string;
  score: number;
}

const PHASE_ORDER: Phase[] = ["pre", "in", "post"];

/**
 * Mind = rules rehearsed. Routine = checklist items due so far.
 * Control starts full and is spent by rule breaks, so not trading keeps it.
 */
export function ringsFor(data: AppData, key = dayKey(), now = new Date()): Rings {
  const day = dayOf(data, key);
  const today = key === dayKey(now);
  const active = activeRules(data);
  const done = active.filter((r) => day.rehearsed.includes(r.id)).length;
  const mind = day.complete ? 1 : active.length ? done / active.length : 0;

  const phases = today ? PHASE_ORDER.slice(0, PHASE_ORDER.indexOf(currentPhase(data.settings, now)) + 1) : PHASE_ORDER;
  const due = CHECKLIST.filter((c) => phases.includes(c.phase));
  const ticked = due.filter((c) => day.checks.includes(c.id)).length;
  const routine = due.length ? ticked / due.length : 0;

  const trades = tradesOn(data, key);
  const spent = trades.reduce(
    (s, t) => s + (t.followedPlan === false ? 0.35 : t.followedPlan === null ? 0.08 : 0) + (t.afterStop ? 0.2 : 0),
    0,
  );
  const control = !today && !showedUp(data, key) ? 0 : Math.max(0, 1 - spent);

  return {
    mind,
    routine,
    control,
    mindLabel: active.length ? `${day.complete ? active.length : done}/${active.length} rules` : "No rules yet",
    routineLabel: `${ticked}/${due.length} checks`,
    controlLabel: `${Math.round(control * 100)}% clean`,
    score: Math.round(100 * (0.35 * mind + 0.3 * routine + 0.35 * control)),
  };
}

export function scoreLabel(score: number): string {
  if (score >= 90) return "Locked in";
  if (score >= 70) return "Sharp";
  if (score >= 45) return "Warming up";
  return "Cold start";
}

export const ringsClosed = (r: Rings) => r.mind >= 0.999 && r.routine >= 0.999 && r.control >= 0.999;

/* ───────────── State of mind ("vibe") ───────────── */

export type Vibe = "calm" | "locked" | "heated" | "stop" | "cooling";

export interface VibeState {
  vibe: Vibe;
  /** 0 = calm, 1 = full tilt. */
  tilt: number;
  label: string;
  reasons: string[];
}

export function vibeFor(data: AppData, now = Date.now()): VibeState {
  const key = dayKey(now);
  const trades = tradesOn(data, key);
  const limits = evaluateLimits(trades, data.settings);
  const reasons: string[] = [];
  let tilt = 0;
  const add = (amount: number, why: string) => {
    tilt += amount;
    reasons.push(why);
  };

  const last = trades[trades.length - 1];
  if (limits.lossStreak >= 1) add(0.3, limits.lossStreak > 1 ? `${limits.lossStreak} losses in a row` : "Your last trade was a loss");
  if (limits.netR <= -data.settings.maxLossR / 2) add(0.2, "Past half your daily loss limit");
  if (trades.length && limits.count === data.settings.maxTrades - 1) add(0.1, "One trade left today");
  if (last?.mood && ["FOMO", "Revenge", "Anxious"].includes(last.mood)) add(0.35, `You tagged ${last.mood}`);
  if (trades.length > 1) {
    const prev = trades[trades.length - 2];
    const gap = Math.round((last.ts - prev.ts) / 60000);
    if (prev.r < 0 && gap < 10) add(0.3, `Back in ${Math.max(1, gap)} min after a loss`);
  }
  if (trades.some((t) => t.followedPlan === false)) add(0.2, "A trade broke the plan");
  tilt = Math.min(1, tilt);

  if (data.cooldown && data.cooldown.endsAt > now) return { vibe: "cooling", tilt, label: "Cooling down", reasons };
  if (limits.tripped) return { vibe: "stop", tilt: 1, label: "Stop", reasons: limits.trips.map((t) => t.text) };
  if (tilt >= 0.5) return { vibe: "heated", tilt, label: "Heating up", reasons };
  if (ringsClosed(ringsFor(data, key, new Date(now)))) return { vibe: "locked", tilt, label: "Locked in", reasons };
  return { vibe: "calm", tilt, label: tilt > 0 ? "Steady" : "Calm", reasons };
}

/* ───────────── Trader DNA ───────────── */

export const TRAITS = ["Preparation", "Patience", "Control", "Composure", "Honesty"] as const;
export type Trait = (typeof TRAITS)[number];

export interface Dna {
  values: Record<Trait, number>;
  trades: number;
  name: string;
  tagline: string;
  tip: string;
}

const pct = (n: number, d: number, empty = 0) => (d ? Math.round((n / d) * 100) : empty);

const STRENGTH: Record<Trait, [name: string, tagline: string]> = {
  Preparation: ["The Architect", "You build the day before you trade it."],
  Patience: ["The Sniper", "Few shots, chosen well."],
  Control: ["The Operator", "You execute the plan, not the impulse."],
  Composure: ["The Monk", "Price moves. You don't."],
  Honesty: ["The Scientist", "You record what happened, not what you wished."],
};

const GROWTH: Record<Trait, string> = {
  Preparation: "Rehearse one rule before your first chart tomorrow.",
  Patience: "Stop at your trade cap twice this week.",
  Control: "Run The Gate before the next entry.",
  Composure: "After a loss, open Breathe before anything else.",
  Honesty: "Answer the plan question on every trade.",
};

export function dnaFor(data: AppData): Dna {
  const window = lastNDays(30);
  const marketDays = window.filter((k) => !isWeekend(k) && showedUp(data, k));
  const recent = data.trades.filter((t) => window.includes(dayKey(t.ts)));
  const active = Math.max(1, activeRules(data).length);
  const preItems = CHECKLIST.filter((c) => c.phase === "pre");

  const preparation = pct(
    marketDays.reduce((s, k) => {
      const d = dayOf(data, k);
      const rules = d.complete ? 1 : Math.min(1, d.rehearsed.length / active);
      const pre = preItems.filter((c) => d.checks.includes(c.id)).length / preItems.length;
      return s + (rules + pre) / 2;
    }, 0),
    marketDays.length,
  );

  const tradeDays = [...new Set(recent.map((t) => dayKey(t.ts)))];
  const patient = tradeDays.filter((k) => {
    const ts = tradesOn(data, k);
    return ts.length <= data.settings.maxTrades && !ts.some((t) => t.afterStop);
  }).length;

  const followed = recent.filter((t) => t.followedPlan === true).length;
  const answered = recent.filter((t) => t.followedPlan !== null).length;
  const moods = recent.filter((t) => t.mood);
  const steady = moods.filter((t) => t.mood === "Calm" || t.mood === "Focused").length;
  const resisted = data.urges.filter((u) => u.outcome === "resisted").length;
  const composure = moods.length || resisted ? pct(steady + resisted, moods.length + data.urges.length) : 0;

  const values: Record<Trait, number> = {
    Preparation: preparation,
    Patience: pct(patient, tradeDays.length),
    Control: pct(followed, answered),
    Composure: Math.min(100, composure),
    Honesty: Math.round((pct(answered, recent.length) + pct(moods.length, recent.length)) / 2),
  };

  if (recent.length < 5) {
    return { values, trades: recent.length, name: "The Rookie", tagline: "Every edge starts as a blank page.", tip: "Log 5 trades to reveal your type." };
  }
  const ranked = [...TRAITS].sort((a, b) => values[b] - values[a]);
  const [name, tagline] = STRENGTH[ranked[0]];
  return { values, trades: recent.length, name, tagline, tip: GROWTH[ranked[ranked.length - 1]] };
}
