import { useEffect } from "react";
import { ShieldCheck, Wind } from "lucide-react";
import { dayKey } from "../lib/date";
import { evaluateLimits, fmtR, tradesOn } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { sfx } from "../lib/sound";
import { GRADES, MOODS, removeTrade, updateTrade, useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { Button, Chips, Sheet, TextLink } from "./ui";
import { MOOD_EMOJI } from "./Wrapped";

/** Post-action screen: the honest questions, then the single best next step. */
export function PostLogSheet({ tradeId }: { tradeId: string }) {
  const data = useData();
  const actions = useActions();
  const trade = data.trades.find((t) => t.id === tradeId);
  const isToday = trade ? dayKey(trade.ts) === dayKey() : false;
  const limits = evaluateLimits(trade ? tradesOn(data, dayKey(trade.ts)) : [], data.settings);
  // STOP shows whenever a limit is hit, even if a cooldown is already running.
  const stopped = isToday && limits.tripped;

  useEffect(() => {
    if (!trade) actions.close();
  }, [trade, actions]);
  useEffect(() => {
    if (stopped) sfx.stop();
  }, []);
  if (!trade) return null;

  const cooling = Boolean(data.cooldown && data.cooldown.endsAt > Date.now());
  const cooledSinceTrip = data.cooldownLog.some((c) => c.ts >= (limits.trippedAt ?? Infinity));
  const offerCooldown = isToday && !cooling && (stopped ? !cooledSinceTrip : trade.r < 0);

  const line = trade.afterStop
    ? "Taken after a limit. Logged honestly, which is how the leak gets fixed."
    : trade.followedPlan === false
      ? "Logged honestly. That's how the leak gets fixed."
      : trade.r < 0
        ? "A cost of business, not a debt to win back."
        : trade.r > 0
          ? "Banked. Now don't give it back."
          : "Flat is fine. Capital intact.";

  const answerPlan = (v: boolean) => {
    const first = trade.followedPlan === null;
    updateTrade(trade.id, { followedPlan: v });
    sfx.commit();
    // Honesty pays the same whether the answer is yes or no.
    if (first) actions.reward(rollReward("review"));
  };

  return (
    <Sheet
      title="Logged"
      onClose={actions.close}
      footer={
        <div className="space-y-1">
          <Button variant={stopped ? "danger" : "primary"} size="xl" className="w-full" onClick={offerCooldown ? actions.breathe : actions.close}>
            {offerCooldown && <Wind className="h-6 w-6" />}
            {stopped ? (offerCooldown ? "Stop here and breathe" : "Stop here. I'm done") : offerCooldown ? `Breathe for ${data.settings.cooldownMin} minutes` : "Done · next step"}
          </Button>
          <div className="flex items-center justify-between">
            <TextLink
              onClick={() => {
                removeTrade(trade.id);
                actions.close();
                actions.toast("Log undone");
              }}
            >
              Undo
            </TextLink>
            {offerCooldown && <TextLink onClick={actions.close}>Not now</TextLink>}
            <TextLink onClick={() => actions.open({ type: "trade", tradeId: trade.id })}>Add notes or screenshot</TextLink>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="text-center">
          <p
            className={cn(
              "animate-pop bg-gradient-to-br bg-clip-text font-display text-7xl font-extrabold tracking-tighter text-transparent tabular-nums",
              trade.r > 0 ? "from-[#12c98a] to-[#0ea5e9]" : trade.r < 0 ? "from-[#ff5d7e] to-[#e8103f]" : "from-[#8f87a5] to-[#5d5672]",
            )}
          >
            {fmtR(trade.r)}
          </p>
          <p className="serif text-xl text-muted">{line}</p>
        </div>

        {stopped && (
          <div role="alert" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff1f4b] to-[#8a0028] px-4 py-3 text-center text-white">
            <span aria-hidden className="hazard absolute inset-0 opacity-60" />
            <p className="relative font-display text-2xl font-extrabold">STOP TRADING</p>
            <p className="relative text-sm">{limits.trips.map((t) => t.text).join(" · ")}</p>
          </div>
        )}

        <div>
          <p className="mb-2 font-display text-lg font-bold">Did you follow your plan?</p>
          <div className="grid grid-cols-2 gap-2">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                aria-pressed={trade.followedPlan === v}
                onClick={() => answerPlan(v)}
                className={cn(
                  "min-h-16 rounded-3xl text-base font-bold transition active:scale-95",
                  trade.followedPlan === v
                    ? v
                      ? "bg-gradient-to-br from-[#8dffd0] to-[#12c98a] text-[#02261a] shadow-lg"
                      : "bg-gradient-to-br from-[#ff5d7e] to-[#e8103f] text-white shadow-lg"
                    : "bg-surface-2",
                )}
              >
                {v ? "Yes, by the book" : "No, I broke it"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">State of mind</p>
          <div role="radiogroup" aria-label="State of mind" className="grid grid-cols-5 gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={trade.mood === m}
                aria-label={m}
                onClick={() => updateTrade(trade.id, { mood: trade.mood === m ? null : m })}
                className={cn("flex min-h-16 flex-col items-center justify-center rounded-2xl text-[11px] font-bold transition active:scale-90", trade.mood === m ? "btn-glow scale-105" : "bg-surface-2 text-muted")}
              >
                <span className="text-2xl">{MOOD_EMOJI[m]}</span>
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 flex items-center justify-between text-xs font-semibold text-muted">
            Setup grade
            {trade.grade && data.gates.some((g) => g.grade === trade.grade && trade.ts - g.ts < 4 * 3600_000 && trade.ts >= g.ts) && (
              <span className="flex items-center gap-1 text-accent-strong">
                <ShieldCheck className="h-3.5 w-3.5" /> from The Gate
              </span>
            )}
          </p>
          <Chips label="Grade" value={trade.grade} onChange={(grade) => updateTrade(trade.id, { grade })} options={GRADES.map((g) => ({ value: g, label: g }))} />
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">
            Saved as <span className="font-bold text-ink">{trade.pair}</span>
          </p>
          <Chips
            label="Direction"
            value={trade.side}
            onChange={(side) => updateTrade(trade.id, { side })}
            options={[
              { value: "buy", label: "Buy" },
              { value: "sell", label: "Sell" },
            ]}
            className="w-40"
          />
        </div>
      </div>
    </Sheet>
  );
}
