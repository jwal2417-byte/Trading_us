import { useState } from "react";
import { Repeat } from "lucide-react";
import { dayKey, fmtDay } from "../lib/date";
import { fmtR, replayCandidate } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { addReplay, getData, useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { Button, Eyebrow } from "./ui";

/** Continuation loop: review past decisions instead of looking for new trades. */
export function ReplayCard({ className }: { className?: string }) {
  const data = useData();
  const actions = useActions();
  const [currentId, setCurrentId] = useState(() => replayCandidate(data)?.id);
  const [last, setLast] = useState("");
  const trade = data.trades.find((t) => t.id === currentId) ?? replayCandidate(data);
  if (!trade) return null;

  const answer = (again: boolean) => {
    addReplay(trade.id, again);
    setLast(
      again === (trade.followedPlan !== false)
        ? again
          ? "Noted. That's a pattern worth repeating."
          : "Noted. Good that you can see it now."
        : again
          ? "Noted. It broke the plan, so watch that one."
          : "Noted. A plan trade you'd skip is worth a rule tweak.",
    );
    actions.reward(rollReward("replay"));
    setCurrentId(replayCandidate(getData(), trade.id)?.id);
  };

  const replayedToday = data.replays.filter((r) => dayKey(r.ts) === dayKey()).length;

  return (
    <div className={cn("glass rim rounded-[28px] p-4", className)}>
      <div className="flex items-center justify-between">
        <Eyebrow className="flex items-center gap-1.5 text-accent-strong">
          <Repeat className="h-3.5 w-3.5" /> Trade replay
        </Eyebrow>
        {replayedToday > 0 && <span className="text-xs text-muted">{replayedToday} today</span>}
      </div>
      <div key={trade.id} className="animate-rise mt-2">
        <div className="flex items-baseline justify-between">
          <p className="font-semibold">
            {trade.pair} {trade.side ?? ""} <span className="text-sm font-normal text-muted">· {fmtDay(dayKey(trade.ts))}</span>
          </p>
          <p className={cn("font-display text-3xl font-extrabold tabular-nums", trade.r > 0 ? "text-good" : trade.r < 0 ? "text-bad" : "")}>{fmtR(trade.r)}</p>
        </div>
        <p className="mt-1 text-xs text-muted">
          {[trade.grade && `Graded ${trade.grade}`, trade.mood && `Felt ${trade.mood}`, trade.followedPlan === false && "Broke the plan", trade.followedPlan === true && "On plan"]
            .filter(Boolean)
            .join(" · ") || "No tags"}
        </p>
        {trade.screenshot && <img src={trade.screenshot} alt="" className="mt-2 max-h-48 w-full rounded-2xl object-cover" />}
        {trade.notes && <p className="serif mt-2 rounded-2xl bg-surface-2 p-3 text-lg">“{trade.notes}”</p>}
      </div>
      <p className="mt-3 text-sm font-semibold">Knowing only what you knew then, would you take it again?</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button size="lg" className="bg-bad-soft text-bad" onClick={() => answer(false)}>
          No
        </Button>
        <Button size="lg" className="bg-good/15 text-good" onClick={() => answer(true)}>
          Yes
        </Button>
      </div>
      {last && <p className="mt-2 text-center text-xs text-muted">{last}</p>}
    </div>
  );
}
