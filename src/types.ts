export type Side = "buy" | "sell";
export type Grade = "A+" | "A" | "B" | "C";
export type Mood = "Calm" | "Focused" | "FOMO" | "Revenge" | "Anxious";
export type ThemePref = "system" | "dark" | "light";
export type Phase = "pre" | "in" | "post";
export type Tab = "today" | "playbook" | "journal" | "stats" | "settings";

export interface Trade {
  id: string;
  ts: number;
  pair: string;
  side: Side | null;
  grade: Grade | null;
  /** Result in R. The only required field. */
  r: number;
  /** null = not answered yet (never guessed by the app, except after a STOP). */
  followedPlan: boolean | null;
  mood: Mood | null;
  notes: string;
  screenshot?: string;
  /** Logged after a daily limit had already tripped. */
  afterStop?: boolean;
  demo?: boolean;
}

export interface Settings {
  balance: number;
  riskPct: number;
  maxTrades: number;
  maxLossR: number;
  targetR: number;
  maxConsecLosses: number;
  cooldownMin: number;
  sessionStart: string;
  sessionEnd: string;
  weekendsOff: boolean;
  theme: ThemePref;
  notifications: boolean;
  sound: boolean;
}

export interface DayLog {
  rehearsed: string[];
  checks: string[];
  complete: boolean;
  demo?: boolean;
}

export interface Urge {
  ts: number;
  outcome: "resisted" | "setup";
  demo?: boolean;
}

export interface CooldownEntry {
  ts: number;
  completed: boolean;
  /** Self-rated urge strength (1-10) before and after breathing. */
  urgeBefore?: number;
  urgeAfter?: number;
  demo?: boolean;
}

/** One run of The Gate (pre-trade setup grader). */
export interface GateCheck {
  ts: number;
  grade: Grade | "NO";
  demo?: boolean;
}

export type Rarity = "common" | "rare" | "gold";

export interface RewardCard {
  id: string;
  ts: number;
  rarity: Rarity;
  kind: "mirror" | "maxim" | "insight" | "milestone";
  title: string;
  body: string;
  demo?: boolean;
}

export interface Replay {
  tradeId: string;
  ts: number;
  again: boolean;
}

export interface Profile {
  name: string;
  createdAt: number;
  passHash?: string;
  salt?: string;
  passLen?: number;
}

export interface Memory {
  lastPair?: string;
  lastSide?: Side;
  /** Last stop distance used per pair, for the lot calculator. */
  stops: Record<string, number>;
  lotPair: string;
  /** Grade from The Gate, waiting for the next logged trade. */
  nextGrade?: { grade: Grade; ts: number };
  /** Day the rings-closed celebration last ran. */
  celebrated?: string;
}

export interface AppData {
  version: 1;
  profile: Profile | null;
  settings: Settings;
  rules: Record<string, string>;
  trades: Trade[];
  days: Record<string, DayLog>;
  urges: Urge[];
  cooldown: { startedAt: number; endsAt: number } | null;
  cooldownLog: CooldownEntry[];
  vault: RewardCard[];
  rewardMisses: number;
  replays: Replay[];
  /** First app open per day, minutes after midnight. */
  opens: Record<string, number>;
  memory: Memory;
  dismissedTips: string[];
  /** Rule ids filled by demo data, so "remove demo data" can undo them. */
  demoRules: string[];
  gates: GateCheck[];
}
