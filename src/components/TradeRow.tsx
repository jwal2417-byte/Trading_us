import { useRef, useState } from "react";
import { Check, CircleHelp, Trash2, TriangleAlert } from "lucide-react";
import { fmtTime } from "../lib/date";
import { fmtR } from "../lib/protocol";
import type { Trade } from "../types";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { MOOD_EMOJI } from "./Wrapped";

export function TradeRow({ trade }: { trade: Trade }) {
  const actions = useActions();
  const tone = trade.r > 0 ? "text-good" : trade.r < 0 ? "text-bad" : "text-muted";
  return (
    <button
      type="button"
      onClick={() => actions.open({ type: "trade", tradeId: trade.id })}
      aria-label={`Edit ${trade.pair} trade, ${fmtR(trade.r)}`}
      className="flex min-h-[4.25rem] w-full items-center gap-3 py-2 text-left"
    >
      {trade.screenshot ? (
        <img src={trade.screenshot} alt="" className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-line" />
      ) : (
        <span
          className={cn(
            "grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br font-display text-xs font-extrabold uppercase text-white",
            trade.r > 0 ? "from-[#12c98a] to-[#0ea5e9]" : trade.r < 0 ? "from-[#ff5d7e] to-[#c0103a]" : "from-[#8f87a5] to-[#5d5672]",
          )}
        >
          {trade.side ?? "–"}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{trade.pair}</span>
          {trade.grade && <span className={cn("rounded-md px-1.5 py-px text-[10px] font-extrabold", trade.grade.startsWith("A") ? "btn-glow shadow-none" : "bg-surface-2 text-muted")}>{trade.grade}</span>}
          {trade.mood && (
            <span className="text-sm" aria-label={trade.mood} role="img">
              {MOOD_EMOJI[trade.mood]}
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-muted">
          {fmtTime(trade.ts)}
          {trade.side && trade.screenshot ? ` · ${trade.side}` : ""}
          {trade.afterStop ? " · after STOP" : ""}
          {trade.notes ? ` · ${trade.notes}` : ""}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className={cn("font-display text-xl font-extrabold tabular-nums", tone)}>{fmtR(trade.r)}</span>
        {trade.followedPlan === false ? (
          <span className="flex items-center gap-0.5 text-[10px] font-semibold text-bad">
            <TriangleAlert className="h-3 w-3" /> broke
          </span>
        ) : trade.followedPlan === true ? (
          <span className="flex items-center gap-0.5 text-[10px] font-semibold text-good">
            <Check className="h-3 w-3" /> on plan
          </span>
        ) : (
          <span className="flex items-center gap-0.5 text-[10px] font-semibold text-accent-strong">
            <CircleHelp className="h-3 w-3" /> review
          </span>
        )}
      </span>
    </button>
  );
}

/** Swipe left to delete (with undo); tap to edit. */
export function SwipeRow({ trade }: { trade: Trade }) {
  const actions = useActions();
  const [x, setX] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  // Read the distance from a ref: a quick swipe can end before state has re-rendered.
  const travel = useRef(0);
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div aria-hidden className={cn("absolute inset-0 flex items-center justify-end rounded-2xl bg-gradient-to-l from-[#e8103f] to-transparent pr-5 text-white transition-opacity", x < -10 ? "opacity-100" : "opacity-0")}>
        <Trash2 className={cn("h-6 w-6 transition-transform", x < -110 && "scale-125")} />
      </div>
      <div
        className="relative touch-pan-y"
        style={{ transform: `translateX(${x}px)`, transition: start.current ? "none" : "transform 0.3s cubic-bezier(0.16,1,0.3,1)" }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
          swiped.current = false;
          travel.current = 0;
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current.x;
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - start.current.y)) {
            if (!swiped.current) e.currentTarget.setPointerCapture(e.pointerId);
            swiped.current = true;
          }
          if (swiped.current) {
            travel.current = Math.min(0, Math.max(-160, dx));
            setX(travel.current);
          }
        }}
        onPointerUp={() => {
          start.current = null;
          if (travel.current < -110) actions.deleteTrade(trade.id);
          travel.current = 0;
          setX(0);
        }}
        onPointerCancel={() => {
          start.current = null;
          setX(0);
        }}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        <TradeRow trade={trade} />
      </div>
    </div>
  );
}
