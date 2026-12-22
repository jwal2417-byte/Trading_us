import { useState } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { monthGrid } from "../lib/analysis";
import { dayKey, fmtDay } from "../lib/date";
import { fmtR, round2, tradesOn } from "../lib/protocol";
import { useData } from "../lib/store";
import { cn } from "../utils/cn";
import { TradeRow } from "./TradeRow";
import { Card } from "./ui";

/** Month heatmap: colour is the result, the gold ring is a full protocol day. */
export function CalendarView() {
  const data = useData();
  const today = dayKey();
  const [back, setBack] = useState(0);
  const [selected, setSelected] = useState(today);
  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() - back);
  const { lead, days } = monthGrid(data, base.getFullYear(), base.getMonth());
  const month = days.reduce((s, d) => round2(s + d.netR), 0);
  const full = days.filter((d) => d.full).length;
  const green = days.filter((d) => d.netR > 0).length;
  const red = days.filter((d) => d.netR < 0).length;
  const peak = Math.max(1, ...days.map((d) => Math.abs(d.netR)));
  const day = data.days[selected];
  const trades = tradesOn(data, selected);

  const step = (delta: number) => {
    setBack((b) => Math.max(0, b + delta));
  };

  return (
    <div className="space-y-3">
      <Card i={0}>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Previous month" onClick={() => step(1)} className="grid h-11 w-11 place-items-center rounded-full bg-surface-2">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <h2 className="font-display text-xl font-extrabold tracking-tight">{base.toLocaleDateString([], { month: "long", year: "numeric" })}</h2>
            <p className="text-xs text-muted">
              <span className={cn("font-bold", month > 0 ? "text-good" : month < 0 ? "text-bad" : "")}>{fmtR(month)}</span> · {green} green · {red} red · {full} full days
            </p>
          </div>
          <button type="button" aria-label="Next month" disabled={back === 0} onClick={() => step(-1)} className="grid h-11 w-11 place-items-center rounded-full bg-surface-2 disabled:opacity-30">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`x${i}`} />
          ))}
          {days.map((d, i) => {
            const strength = 0.25 + 0.75 * (Math.abs(d.netR) / peak);
            const background = d.count
              ? d.netR > 0
                ? `linear-gradient(145deg, rgb(18 201 138 / ${strength}), rgb(56 217 255 / ${strength * 0.8}))`
                : d.netR < 0
                  ? `linear-gradient(145deg, rgb(255 60 100 / ${strength}), rgb(232 16 63 / ${strength * 0.8}))`
                  : "var(--surface-2)"
              : d.active
                ? "var(--accent-soft)"
                : undefined;
            return (
              <button
                key={d.key}
                type="button"
                aria-label={`${d.date}: ${d.count ? `${d.count} trades, ${fmtR(d.netR)}` : d.active ? "showed up" : "no activity"}${d.full ? ", full protocol" : ""}`}
                aria-pressed={selected === d.key}
                onClick={() => setSelected(d.key)}
                className={cn(
                  "animate-rise relative flex aspect-square flex-col items-center justify-center rounded-xl text-ink transition hover:scale-105",
                  !background && "border border-dashed border-line",
                  d.full && "ring-2 ring-[#ffc24b]",
                  selected === d.key && "scale-105 outline-2 outline-offset-2 outline-ink",
                )}
                style={{ background, ["--i" as string]: i / 4 }}
              >
                <span className={cn("text-[11px] tabular-nums", d.key === today && "rounded-full bg-ink px-1.5 text-bg")}>{d.date}</span>
                {d.count > 0 && <span className="text-[10px] font-extrabold leading-none tabular-nums">{fmtR(d.netR).replace("R", "")}</span>}
                {d.breaks > 0 && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-white ring-1 ring-bad" />}
              </button>
            );
          })}
        </div>
      </Card>

      <Card i={1}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">{fmtDay(selected)}</h3>
          {day?.complete && (
            <span className="btn-glow flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5" /> Full protocol
            </span>
          )}
        </div>
        <p className="text-xs text-muted">
          {day ? `${day.rehearsed.length} rules rehearsed · ${day.checks.length}/14 checklist` : "No rehearsal or checklist"}
        </p>
        {trades.length ? (
          <ul className="mt-1 divide-y divide-line">
            {trades.map((t) => (
              <li key={t.id}>
                <TradeRow trade={t} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">No trades. Patience counts too.</p>
        )}
      </Card>
    </div>
  );
}
