import { CHECKLIST } from "../data/checklist";
import type { AppData, Mood, Trade } from "../types";
import { dayKey, lastNDays } from "./date";
import { fmtR, round2 } from "./protocol";

const avg = (xs: number[]) => (xs.length ? round2(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export interface CurvePoint {
  trade: Trade;
  cum: number;
  broke: boolean;
}

export interface DaySummary {
  key: string;
  count: number;
  netR: number;
  breaks: number;
}

export function computeStats(trades: Trade[]) {
  const sorted = [...trades].sort((a, b) => a.ts - b.ts);
  const wins = sorted.filter((t) => t.r > 0).length;
  const losses = sorted.filter((t) => t.r < 0).length;
  const followed = sorted.filter((t) => t.followedPlan === true);
  const broke = sorted.filter((t) => t.followedPlan === false);
  const answered = followed.length + broke.length;

  let cum = 0;
  const curve: CurvePoint[] = sorted.map((trade) => {
    cum = round2(cum + trade.r);
    return { trade, cum, broke: trade.followedPlan === false };
  });

  const week: DaySummary[] = lastNDays(7).map((key) => {
    const day = sorted.filter((t) => dayKey(t.ts) === key);
    return {
      key,
      count: day.length,
      netR: round2(day.reduce((s, t) => s + t.r, 0)),
      breaks: day.filter((t) => t.followedPlan === false).length,
    };
  });

  return {
    total: sorted.length,
    wins,
    losses,
    breakeven: sorted.length - wins - losses,
    winRate: sorted.length ? Math.round((wins / sorted.length) * 100) : null,
    netR: cum,
    followedPct: answered ? Math.round((followed.length / answered) * 100) : null,
    unanswered: sorted.length - answered,
    avgFollowed: avg(followed.map((t) => t.r)),
    avgBroke: avg(broke.map((t) => t.r)),
    followedCount: followed.length,
    brokeCount: broke.length,
    curve,
    week,
  };
}

export type Stats = ReturnType<typeof computeStats>;

export interface Insight {
  title: string;
  body: string;
}

/** Personal patterns, only surfaced once there's enough data to mean something. */
export function computeInsights(data: AppData): Insight[] {
  const out: Insight[] = [];
  const s = computeStats(data.trades);

  if (s.followedCount >= 3 && s.brokeCount >= 2 && s.avgFollowed !== null && s.avgBroke !== null) {
    out.push({
      title: "The price of breaking the plan",
      body: `On-plan trades average ${fmtR(s.avgFollowed)}. Off-plan trades average ${fmtR(s.avgBroke)}.`,
    });
  }

  const moodAvg = (moods: Mood[]) => data.trades.filter((t) => t.mood && moods.includes(t.mood)).map((t) => t.r);
  const steady = moodAvg(["Calm", "Focused"]);
  const hot = moodAvg(["FOMO", "Revenge", "Anxious"]);
  if (steady.length >= 3 && hot.length >= 2) {
    out.push({
      title: "Your mood has a P&L",
      body: `Calm or focused: ${fmtR(avg(steady)!)} per trade. FOMO, revenge or anxious: ${fmtR(avg(hot)!)}.`,
    });
  }

  const byPair = new Map<string, number[]>();
  data.trades.forEach((t) => byPair.set(t.pair, [...(byPair.get(t.pair) ?? []), t.r]));
  const pairs = [...byPair.entries()].filter(([, rs]) => rs.length >= 3).map(([p, rs]) => [p, avg(rs)!] as const);
  if (pairs.length >= 2) {
    pairs.sort((a, b) => b[1] - a[1]);
    const [best, worst] = [pairs[0], pairs[pairs.length - 1]];
    out.push({ title: "Where your edge lives", body: `${best[0]} averages ${fmtR(best[1])}. ${worst[0]} averages ${fmtR(worst[1])}.` });
  }

  const activeDays = lastNDays(14).filter((k) => (data.days[k]?.checks.length ?? 0) > 0);
  if (activeDays.length >= 3) {
    const misses = CHECKLIST.map((c) => ({ c, n: activeDays.filter((k) => !data.days[k]!.checks.includes(c.id)).length }))
      .sort((a, b) => b.n - a.n)[0];
    if (misses.n > 0) {
      out.push({
        title: "Your weakest link",
        body: `“${misses.c.text}” was skipped on ${misses.n} of your last ${activeDays.length} checklist days.`,
      });
    }
  }

  const resisted = data.urges.filter((u) => u.outcome === "resisted").length;
  if (resisted >= 2) {
    out.push({ title: "Urges survived", body: `${resisted} times you felt the pull and didn't click.` });
  }

  return out;
}
