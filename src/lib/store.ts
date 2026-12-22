import { useSyncExternalStore } from "react";
import { CHECKLIST } from "../data/checklist";
import { RULES } from "../data/rules";
import type { AppData, DayLog, Grade, Mood, Profile, RewardCard, Settings, Side, Trade, Urge } from "../types";
import { dayKey, minutesOfDay } from "./date";
import { activeRules, dayOf, evaluateLimits, round2, tradesOn } from "./protocol";

export const STORAGE_KEY = "rprotocol:v1";

export const MOODS: Mood[] = ["Calm", "Focused", "FOMO", "Revenge", "Anxious"];
export const GRADES: Grade[] = ["A+", "A", "B", "C"];

export const DEFAULT_SETTINGS: Settings = {
  balance: 10000,
  riskPct: 1,
  maxTrades: 2,
  maxLossR: 2,
  targetR: 3,
  maxConsecLosses: 2,
  cooldownMin: 15,
  sessionStart: "08:00",
  sessionEnd: "17:00",
  weekendsOff: true,
  theme: "system",
  notifications: false,
  sound: true,
};

export function emptyData(): AppData {
  return {
    version: 1,
    profile: null,
    settings: { ...DEFAULT_SETTINGS },
    rules: {},
    trades: [],
    days: {},
    urges: [],
    cooldown: null,
    cooldownLog: [],
    vault: [],
    rewardMisses: 0,
    replays: [],
    opens: {},
    memory: { stops: {}, lotPair: "EURUSD" },
    dismissedTips: [],
    demoRules: [],
    gates: [],
  };
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

/* ───────────── Validation (load + restore) ───────────── */

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const list = (x: unknown): Obj[] => (Array.isArray(x) ? x.filter(isObj) : []);
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function sanitizeTrade(x: Obj): Trade | null {
  if (!num(x.r) || !num(x.ts)) return null;
  return {
    id: typeof x.id === "string" && x.id ? x.id : uid(),
    ts: x.ts,
    r: round2(x.r),
    pair: typeof x.pair === "string" ? x.pair.slice(0, 20) : "",
    side: x.side === "buy" || x.side === "sell" ? x.side : null,
    grade: GRADES.includes(x.grade as Grade) ? (x.grade as Grade) : null,
    followedPlan: typeof x.followedPlan === "boolean" ? x.followedPlan : null,
    mood: MOODS.includes(x.mood as Mood) ? (x.mood as Mood) : null,
    notes: typeof x.notes === "string" ? x.notes : "",
    screenshot: typeof x.screenshot === "string" && x.screenshot.startsWith("data:image/") ? x.screenshot : undefined,
    afterStop: x.afterStop === true || undefined,
    demo: x.demo === true || undefined,
  };
}

function sanitizeSettings(x: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  if (!isObj(x)) return out;
  const positive = ["balance", "riskPct", "maxTrades", "maxLossR", "targetR", "maxConsecLosses", "cooldownMin"] as const;
  positive.forEach((k) => {
    const v = x[k];
    if (num(v) && v > 0) out[k] = v;
  });
  (["sessionStart", "sessionEnd"] as const).forEach((k) => {
    const v = x[k];
    if (typeof v === "string" && /^\d{2}:\d{2}$/.test(v)) out[k] = v;
  });
  if (typeof x.weekendsOff === "boolean") out.weekendsOff = x.weekendsOff;
  if (typeof x.notifications === "boolean") out.notifications = x.notifications;
  if (typeof x.sound === "boolean") out.sound = x.sound;
  if (x.theme === "dark" || x.theme === "light" || x.theme === "system") out.theme = x.theme;
  return out;
}

export function sanitizeData(raw: unknown): AppData {
  const base = emptyData();
  if (!isObj(raw)) return base;

  const days: Record<string, DayLog> = {};
  if (isObj(raw.days)) {
    Object.entries(raw.days).forEach(([key, d]) => {
      if (isObj(d))
        days[key] = {
          rehearsed: strings(d.rehearsed),
          checks: strings(d.checks),
          complete: d.complete === true,
          demo: d.demo === true || undefined,
        };
    });
  }

  const memory = isObj(raw.memory) ? raw.memory : {};
  const stops: Record<string, number> = {};
  if (isObj(memory.stops)) Object.entries(memory.stops).forEach(([k, v]) => num(v) && (stops[k] = v));

  const profile = isObj(raw.profile) && typeof raw.profile.name === "string" ? (raw.profile as unknown as Profile) : null;

  return {
    ...base,
    profile,
    settings: sanitizeSettings(raw.settings),
    rules: isObj(raw.rules)
      ? (Object.fromEntries(Object.entries(raw.rules).filter(([, v]) => typeof v === "string")) as Record<string, string>)
      : {},
    trades: list(raw.trades)
      .map(sanitizeTrade)
      .filter((t): t is Trade => t !== null),
    days,
    urges: list(raw.urges)
      .filter((u) => num(u.ts))
      .map((u) => ({ ts: u.ts as number, outcome: u.outcome === "setup" ? "setup" : "resisted", demo: u.demo === true || undefined })),
    cooldown:
      isObj(raw.cooldown) && num(raw.cooldown.endsAt) && num(raw.cooldown.startedAt)
        ? { startedAt: raw.cooldown.startedAt, endsAt: raw.cooldown.endsAt }
        : null,
    cooldownLog: list(raw.cooldownLog)
      .filter((c) => num(c.ts))
      .map((c) => ({
        ts: c.ts as number,
        completed: c.completed === true,
        urgeBefore: num(c.urgeBefore) ? c.urgeBefore : undefined,
        urgeAfter: num(c.urgeAfter) ? c.urgeAfter : undefined,
        demo: c.demo === true || undefined,
      })),
    gates: list(raw.gates)
      .filter((g) => num(g.ts) && (g.grade === "NO" || GRADES.includes(g.grade as Grade)))
      .map((g) => ({ ts: g.ts as number, grade: g.grade as Grade | "NO", demo: g.demo === true || undefined })),
    vault: list(raw.vault).filter((c) => typeof c.body === "string" && typeof c.title === "string") as unknown as RewardCard[],
    rewardMisses: num(raw.rewardMisses) ? raw.rewardMisses : 0,
    replays: list(raw.replays)
      .filter((r) => typeof r.tradeId === "string" && num(r.ts))
      .map((r) => ({ tradeId: r.tradeId as string, ts: r.ts as number, again: r.again === true })),
    opens: isObj(raw.opens) ? (Object.fromEntries(Object.entries(raw.opens).filter(([, v]) => num(v))) as Record<string, number>) : {},
    memory: {
      stops,
      lotPair: typeof memory.lotPair === "string" ? memory.lotPair : "EURUSD",
      lastPair: typeof memory.lastPair === "string" ? memory.lastPair : undefined,
      lastSide: memory.lastSide === "buy" || memory.lastSide === "sell" ? memory.lastSide : undefined,
      nextGrade:
        isObj(memory.nextGrade) && GRADES.includes(memory.nextGrade.grade as Grade) && num(memory.nextGrade.ts)
          ? { grade: memory.nextGrade.grade as Grade, ts: memory.nextGrade.ts }
          : undefined,
      celebrated: typeof memory.celebrated === "string" ? memory.celebrated : undefined,
    },
    dismissedTips: strings(raw.dismissedTips),
    demoRules: strings(raw.demoRules),
  };
}

/* ───────────── Store ───────────── */

function read(): AppData {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeData(JSON.parse(raw)) : emptyData();
  } catch {
    // Keep a copy of unreadable data rather than silently overwriting it.
    try {
      if (raw) localStorage.setItem(`${STORAGE_KEY}:unreadable`, raw);
    } catch {
      /* storage unavailable */
    }
    return emptyData();
  }
}

let state: AppData = read();
let storageFailed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getData = () => state;
export const useData = () => useSyncExternalStore(subscribe, getData);
export const useStorageFailed = () => useSyncExternalStore(subscribe, () => storageFailed);

export function update(fn: (d: AppData) => AppData): boolean {
  const next = fn(state);
  if (next === state) return !storageFailed;
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageFailed = false;
  } catch {
    storageFailed = true;
  }
  emit();
  return !storageFailed;
}

window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY) {
    state = read();
    emit();
  }
});

/* ───────────── Actions ───────────── */

export interface TradeInput {
  r: number;
  ts?: number;
  pair?: string;
  side?: Side | null;
  grade?: Grade | null;
  followedPlan?: boolean | null;
  mood?: Mood | null;
  notes?: string;
  screenshot?: string;
}

/** Defaults what the app knows (pair, side, time, STOP breaks). Never guesses mood or grade. */
export function addTrade(input: TradeInput): Trade {
  const ts = input.ts ?? Date.now();
  const prior = tradesOn(state, dayKey(ts)).filter((t) => t.ts <= ts);
  const afterStop = evaluateLimits(prior, state.settings).tripped;
  const gate = state.memory.nextGrade;
  const gateGrade = gate && ts - gate.ts < 4 * 3600_000 && ts >= gate.ts ? gate.grade : null;
  const trade: Trade = {
    id: uid(),
    ts,
    r: round2(input.r),
    pair: (input.pair ?? state.memory.lastPair ?? "EURUSD").trim().toUpperCase() || "EURUSD",
    side: input.side !== undefined ? input.side : (state.memory.lastSide ?? null),
    grade: input.grade ?? gateGrade,
    followedPlan: input.followedPlan ?? (afterStop ? false : null),
    mood: input.mood ?? null,
    notes: input.notes ?? "",
    screenshot: input.screenshot,
    afterStop: afterStop || undefined,
  };
  update((d) => ({
    ...d,
    trades: [...d.trades, trade],
    memory: { ...d.memory, lastPair: trade.pair, lastSide: trade.side ?? d.memory.lastSide, nextGrade: undefined },
  }));
  return trade;
}

/** After an edit or delete, re-derive which of today's trades came after a STOP. */
function reflagToday(d: AppData): AppData {
  const today = tradesOn(d);
  const flags = new Map(today.map((t, i) => [t.id, evaluateLimits(today.slice(0, i), d.settings).tripped]));
  return {
    ...d,
    trades: d.trades.map((t) => {
      const after = flags.get(t.id);
      if (after === undefined || after === Boolean(t.afterStop)) return t;
      // The "broke the plan" the app pre-filled goes with the flag: ask again rather than guess.
      const followedPlan = after ? (t.followedPlan ?? false) : t.followedPlan === false ? null : t.followedPlan;
      return { ...t, afterStop: after || undefined, followedPlan };
    }),
  };
}

export function updateTrade(id: string, patch: Partial<Trade>): boolean {
  // Only a changed result or time can move the STOP line.
  const moves = state.trades.some((t) => t.id === id && ((patch.r ?? t.r) !== t.r || (patch.ts ?? t.ts) !== t.ts));
  return update((d) => {
    const next: AppData = {
      ...d,
      trades: d.trades.map((t) => (t.id === id ? { ...t, ...patch, r: round2(patch.r ?? t.r), demo: undefined } : t)),
      memory: patch.pair ? { ...d.memory, lastPair: patch.pair, lastSide: patch.side ?? d.memory.lastSide } : d.memory,
    };
    return moves ? reflagToday(next) : next;
  });
}

export function removeTrade(id: string): Trade | undefined {
  const found = state.trades.find((t) => t.id === id);
  update((d) => reflagToday({ ...d, trades: d.trades.filter((t) => t.id !== id) }));
  return found;
}

export function restoreTrade(trade: Trade) {
  update((d) => reflagToday({ ...d, trades: [...d.trades, trade] }));
}

export function writeRule(id: string, text: string) {
  update((d) => {
    const rules = { ...d.rules };
    if (text.trim()) rules[id] = text.trim();
    else delete rules[id];
    return { ...d, rules };
  });
}

/** Fills blank rules only; the trader's own words are never overwritten. */
export function fillSamples(levels: number[]): number {
  const blanks = RULES.filter((r) => levels.includes(r.level) && !state.rules[r.id]?.trim());
  update((d) => ({ ...d, rules: { ...d.rules, ...Object.fromEntries(blanks.map((r) => [r.id, r.sample])) } }));
  return blanks.length;
}

export function rehearse(ruleId: string): { completedNow: boolean } {
  const key = dayKey();
  const before = dayOf(state, key);
  if (before.rehearsed.includes(ruleId)) return { completedNow: false };
  const rehearsed = [...before.rehearsed, ruleId];
  const active = activeRules(state);
  const complete = before.complete || (active.length > 0 && active.every((r) => rehearsed.includes(r.id)));
  const completedNow = complete && !before.complete;
  // Smart default: finishing the rehearsal ticks the matching pre-market item.
  const checks = completedNow && !before.checks.includes("pre-rules") ? [...before.checks, "pre-rules"] : before.checks;
  update((d) => ({ ...d, days: { ...d.days, [key]: { rehearsed, checks, complete } } }));
  return { completedNow };
}

export function toggleCheck(id: string): { phaseCompletedNow: boolean } {
  const key = dayKey();
  const before = dayOf(state, key);
  const on = !before.checks.includes(id);
  const checks = on ? [...before.checks, id] : before.checks.filter((c) => c !== id);
  const phase = CHECKLIST.find((c) => c.id === id)?.phase;
  const phaseCompletedNow = on && CHECKLIST.filter((c) => c.phase === phase).every((c) => checks.includes(c.id));
  update((d) => ({ ...d, days: { ...d.days, [key]: { ...before, checks, demo: undefined } } }));
  return { phaseCompletedNow };
}

export function startCooldown() {
  const now = Date.now();
  update((d) => ({
    ...d,
    cooldown: { startedAt: now, endsAt: now + d.settings.cooldownMin * 60_000 },
    cooldownLog: [...d.cooldownLog, { ts: now, completed: false }],
  }));
}

export function cancelCooldown() {
  update((d) => ({ ...d, cooldown: null }));
}

export function finishCooldown() {
  update((d) => {
    if (!d.cooldown) return d;
    const startedAt = d.cooldown.startedAt;
    return {
      ...d,
      cooldown: null,
      cooldownLog: d.cooldownLog.map((c) => (c.ts === startedAt ? { ...c, completed: true } : c)),
    };
  });
}

export function logUrge(outcome: Urge["outcome"]) {
  update((d) => ({ ...d, urges: [...d.urges, { ts: Date.now(), outcome }] }));
}

export function rateUrge(startedAt: number, when: "urgeBefore" | "urgeAfter", value: number) {
  update((d) => ({ ...d, cooldownLog: d.cooldownLog.map((c) => (c.ts === startedAt ? { ...c, [when]: value } : c)) }));
}

export function saveGate(grade: Grade | "NO") {
  update((d) => ({ ...d, gates: [...d.gates, { ts: Date.now(), grade }].slice(-500) }));
}

export function setNextGrade(grade: Grade) {
  update((d) => ({ ...d, memory: { ...d.memory, nextGrade: { grade, ts: Date.now() } } }));
}

export function setCelebrated(day: string) {
  update((d) => ({ ...d, memory: { ...d.memory, celebrated: day } }));
}

export function addReplay(tradeId: string, again: boolean) {
  update((d) => ({ ...d, replays: [...d.replays, { tradeId, again, ts: Date.now() }] }));
}

export function setSettings(patch: Partial<Settings>) {
  update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
}

export function setProfile(profile: Profile) {
  update((d) => ({ ...d, profile }));
}

export function setStop(pair: string, stop: number) {
  update((d) => ({ ...d, memory: { ...d.memory, lotPair: pair, stops: { ...d.memory.stops, [pair]: stop } } }));
}

export function dismissTip(id: string) {
  update((d) => ({ ...d, dismissedTips: [...d.dismissedTips, id] }));
}

export function recordOpen() {
  const key = dayKey();
  if (state.opens[key] !== undefined) return;
  update((d) => ({ ...d, opens: { ...d.opens, [key]: minutesOfDay() } }));
}

export function resetAll() {
  update(() => emptyData());
  try {
    localStorage.removeItem(`${STORAGE_KEY}:unreadable`);
    localStorage.removeItem("rprotocol:fired");
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
}
