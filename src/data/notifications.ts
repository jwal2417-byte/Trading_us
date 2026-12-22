import type { AppData } from "../types";
import { parseHM } from "../lib/date";

export interface Reminder {
  id: "pre" | "mid" | "post" | "week";
  moment: string;
  minutes: number;
  /** Weekdays it fires on, 0 = Sunday. */
  days: number[];
  title: string;
  body: string;
}

/**
 * Emotion-timed nudges. The "social" voice is the trader's past self:
 * where a rule is written, the nudge quotes it back.
 */
export function reminders(data: AppData): Reminder[] {
  const start = parseHM(data.settings.sessionStart);
  const end = parseHM(data.settings.sessionEnd);
  const length = (end - start + 1440) % 1440;
  const quote = (id: string, fallback: string) => {
    const t = data.rules[id]?.trim();
    return t ? `You wrote: “${t.length > 110 ? `${t.slice(0, 107)}…` : t}”` : fallback;
  };
  const marketDays = data.settings.weekendsOff ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  // On Fridays the weekly review replaces the daily close, so there are never more than three.
  const weekMuted = data.dismissedTips.includes("mute-week");

  const all: Reminder[] = [
    {
      id: "pre",
      moment: "Anticipation, before the open",
      minutes: (start - 15 + 1440) % 1440,
      days: marketDays,
      title: "The open is close. Rehearse first.",
      body: quote("L4-1", "Before the chart pulls you in: 60 seconds with your own rules."),
    },
    {
      id: "mid",
      moment: "Boredom and FOMO, mid-session",
      minutes: (start + Math.round(length / 2)) % 1440,
      days: marketDays,
      title: "Slow chart? That's when the itch starts.",
      body: quote("L4-2", "Boredom isn't a setup. Run The Gate before you click."),
    },
    {
      id: "post",
      moment: "Rumination, after the close",
      minutes: (end + 15) % 1440,
      days: weekMuted ? marketDays : marketDays.filter((d) => d !== 5),
      title: "Did you trade your plan?",
      body: quote("L4-5", "Close the loop while it's fresh. One tap keeps your chain."),
    },
    {
      id: "week",
      moment: "Reflection, Friday close",
      minutes: (end + 15) % 1440,
      days: [5],
      title: "Week closed. Which rule broke?",
      body: quote("L5-2", "Your numbers are in. Pick one thing to fix on Monday."),
    },
  ];
  return all.filter((r) => !data.dismissedTips.includes(`mute-${r.id}`));
}
