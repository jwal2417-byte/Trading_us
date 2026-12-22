import { MAXIMS } from "../data/checklist";
import type { AppData, RewardCard } from "../types";
import { dayKey, fmtDay } from "./date";
import { activeRules, chainStreak, evaluateLimits, fullStreak, tradesOn } from "./protocol";
import { computeInsights } from "./stats";
import { getData, uid, update } from "./store";

/** Only discipline actions are eligible. Profit and trade count never pay out. */
export type Trigger = "dayComplete" | "review" | "phase" | "cooldown" | "urge" | "rule" | "replay";

const CHANCE: Record<Trigger, number> = {
  dayComplete: 0.65,
  urge: 0.5,
  cooldown: 0.4,
  review: 0.3,
  phase: 0.3,
  rule: 0.2,
  replay: 0.2,
};

const PITY = 4;
const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

function milestones(data: AppData): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = [];
  const chain = chainStreak(data);
  const full = fullStreak(data);
  const resisted = data.urges.filter((u) => u.outcome === "resisted").length;
  const reviewed = data.trades.filter((t) => t.followedPlan !== null).length;
  const written = Object.keys(data.rules).length;
  if (full >= 1) out.push({ title: "First full protocol", body: "Every active rule, rehearsed. This is what a prepared trader looks like." });
  if (chain >= 5) out.push({ title: "Five-day chain", body: "A full market week without dropping the thread." });
  if (chain >= 20) out.push({ title: "Twenty-day chain", body: "A month of market days. This isn't motivation any more. It's who you are." });
  if (full >= 5) out.push({ title: "Clean week", body: "Five full protocol days in a row." });
  if (resisted >= 5) out.push({ title: "Iron hands", body: "Five urges felt, named and survived." });
  if (reviewed >= 20) out.push({ title: "Honest ledger", body: "Twenty trades reviewed against your plan. Most traders never review one." });
  if (written >= 29) out.push({ title: "The whole protocol", body: "29 rules in your own words. Nobody can copy this playbook." });
  return out.filter((m) => !data.vault.some((c) => c.title === m.title));
}

function drawCard(data: AppData): RewardCard {
  const base = { id: uid(), ts: Date.now() };
  const roll = Math.random();
  const recent = new Set(data.vault.slice(0, 6).map((c) => c.body));

  const gold = milestones(data);
  if (gold.length && roll < 0.3) return { ...base, rarity: "gold", kind: "milestone", ...gold[0] };

  const insights = computeInsights(data).filter((i) => !recent.has(i.body));
  if (insights.length && roll < 0.55) return { ...base, rarity: "rare", kind: "insight", ...pick(insights) };

  const rules = activeRules(data).filter((r) => !recent.has(data.rules[r.id]));
  if (rules.length && Math.random() < 0.5) {
    const rule = pick(rules);
    return { ...base, rarity: "common", kind: "mirror", title: `You wrote · ${rule.title}`, body: data.rules[rule.id] };
  }
  const fresh = MAXIMS.filter((m) => !recent.has(m));
  return { ...base, rarity: "common", kind: "maxim", title: "From the desk", body: pick(fresh.length ? fresh : MAXIMS) };
}

const save = (card: RewardCard) =>
  update((d) => {
    // Cards drawn while demo data is loaded leave with it.
    const demo = d.trades.some((t) => t.demo) || undefined;
    return { ...d, vault: [{ ...card, demo }, ...d.vault].slice(0, 150), rewardMisses: 0 };
  });

/** Variable ratio with a pity timer: unpredictable, but never more than 4 misses in a row. */
export function rollReward(trigger: Trigger): RewardCard | null {
  const data = getData();
  if (data.rewardMisses < PITY && Math.random() > CHANCE[trigger]) {
    update((d) => ({ ...d, rewardMisses: d.rewardMisses + 1 }));
    return null;
  }
  const card = drawCard(data);
  save(card);
  return card;
}

/** Delayed payoff: the next time you open the app after respecting a STOP. */
export function stopRespectedReward(): RewardCard | null {
  const data = getData();
  const today = dayKey();
  const lastDay = data.trades
    .filter((t) => !t.demo)
    .map((t) => dayKey(t.ts))
    .filter((k) => k < today)
    .sort()
    .pop();
  if (!lastDay) return null;
  const id = `stop-${lastDay}`;
  if (data.vault.some((c) => c.id === id)) return null;
  const trades = tradesOn(data, lastDay);
  if (!evaluateLimits(trades, data.settings).tripped || trades.some((t) => t.afterStop)) return null;
  const card: RewardCard = {
    id,
    ts: Date.now(),
    rarity: "gold",
    kind: "milestone",
    title: "You stopped",
    body: `${fmtDay(lastDay)} you hit a limit and didn't take another trade. That's the whole game.`,
  };
  save(card);
  return card;
}
