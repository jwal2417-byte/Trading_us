import type { Phase } from "../types";

export interface CheckItem {
  id: string;
  phase: Phase;
  text: string;
}

export const CHECKLIST: CheckItem[] = [
  { id: "pre-news", phase: "pre", text: "Checked the calendar for high-impact news" },
  { id: "pre-levels", phase: "pre", text: "Marked higher-timeframe bias and levels" },
  { id: "pre-rules", phase: "pre", text: "Read my playbook before opening a position" },
  { id: "pre-alerts", phase: "pre", text: "Set alerts instead of staring at charts" },
  { id: "pre-state", phase: "pre", text: "Rested, calm and fit to trade" },

  { id: "in-setup", phase: "in", text: "Only taking setups from my playbook" },
  { id: "in-stop", phase: "in", text: "Stop loss placed with every entry" },
  { id: "in-size", phase: "in", text: "Position sized with the calculator" },
  { id: "in-hands", phase: "in", text: "No stop moved further away" },
  { id: "in-pause", phase: "in", text: "Paused after every closed trade" },

  { id: "post-log", phase: "post", text: "Logged every trade with its R" },
  { id: "post-grade", phase: "post", text: "Graded setups and tagged my state of mind" },
  { id: "post-shot", phase: "post", text: "Saved a screenshot worth studying" },
  { id: "post-lesson", phase: "post", text: "Wrote one lesson for tomorrow" },
];

export const PHASE_LABEL: Record<Phase, string> = {
  pre: "Pre-market",
  in: "In-session",
  post: "Post-market",
};

/** Original one-liners used by reward cards. */
export const MAXIMS: string[] = [
  "A skipped trade costs nothing. A forced one costs twice.",
  "The market opens again tomorrow. Make sure you can too.",
  "Your edge lives in the trades you wait for.",
  "Rules are written calm so you don't have to think hot.",
  "Boredom is the cheapest thing you'll ever sit through.",
  "A loss inside the plan is a good trade.",
  "You don't need this move. You need to be here for the next hundred.",
  "Size is a decision you make once, not a feeling.",
  "The urge peaks, then passes. Let it.",
  "Green days are kept, not squeezed.",
  "Honest journals build curves. Flattering ones hide leaks.",
  "Discipline is remembering what you want.",
];
