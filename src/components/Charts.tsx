import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Dices, Lock } from "lucide-react";
import { simulate, type GhostPoint } from "../lib/analysis";
import { dayKey, fmtDay, weekdayShort } from "../lib/date";
import { TRAITS, type Trait } from "../lib/discipline";
import { fmtR, round2 } from "../lib/protocol";
import type { DaySummary } from "../lib/stats";
import type { Trade } from "../types";
import { cn } from "../utils/cn";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function scales(values: number[], W: number, H: number, count: number) {
  const pad = { l: 34, r: 12, t: 14, b: 12 };
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const x = (i: number) => pad.l + (count <= 1 ? 0 : (i / (count - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const ticks = [0, max, min].filter((t, i) => i === 0 || (Math.abs(t) >= (max - min) * 0.14 && Math.round(t) !== 0));
  return { pad, x, y, ticks, min, max };
}

const path = (values: number[], x: (i: number) => number, y: (v: number) => number) =>
  values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");

function Grid({ ticks, y, x0, x1 }: { ticks: number[]; y: (v: number) => number; x0: number; x1: number }) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t === 0 ? undefined : "3 5"} />
          <text x={x0 - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
            {Math.round(t)}R
          </text>
        </g>
      ))}
    </>
  );
}

/** Cumulative R for you, plus the ghost who never broke a rule. */
export function GhostChart({ points }: { points: GhostPoint[] }) {
  const id = useId().replace(/:/g, "");
  const [ref, W] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const H = 240;
  const you = [0, ...points.map((p) => p.you)];
  const ghost = [0, ...points.map((p) => p.ghost)];
  const { pad, x, y, ticks } = scales([...you, ...ghost], W, H, you.length);
  const active = hover !== null ? points[hover] : null;
  const pick = (clientX: number, el: SVGElement) => {
    const ratio = (clientX - el.getBoundingClientRect().left - pad.l) / (W - pad.l - pad.r);
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (you.length - 1)) - 1)));
  };
  return (
    <div ref={ref} className="w-full">
      <svg
        width={W}
        height={H}
        className="block touch-pan-y overflow-visible"
        role="img"
        aria-label={`Your cumulative result ${fmtR(you[you.length - 1])}, disciplined ghost ${fmtR(ghost[ghost.length - 1])}, ${points.filter((p) => p.broke).length} rule breaks marked`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
      >
        <defs>
          <linearGradient id={`${id}-line`} x1="0" x2="1">
            <stop offset="0" stopColor="#ffb020" />
            <stop offset="1" stopColor="#ff4f8b" />
          </linearGradient>
          <linearGradient id={`${id}-area`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff7a45" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ff4f8b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <Grid ticks={ticks} y={y} x0={pad.l} x1={W - pad.r} />
        <path d={`${path(you, x, y)} L${x(you.length - 1)},${y(0)} L${x(0)},${y(0)}Z`} fill={`url(#${id}-area)`} />
        <path d={path(ghost, x, y)} fill="none" stroke="var(--good)" strokeWidth="2" strokeDasharray="5 5" strokeLinejoin="round" />
        <path d={path(you, x, y)} fill="none" stroke={`url(#${id}-line)`} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" style={{ filter: "drop-shadow(0 6px 10px rgb(255 100 80 / 0.45))" }} />
        {points.map((p, i) =>
          p.broke ? <path key={p.trade.id} d={`M${x(i + 1)},${y(p.you) - 6}l6,6l-6,6l-6,-6z`} fill="var(--bad)" stroke="var(--surface-solid)" strokeWidth="1.5" /> : null,
        )}
        {hover !== null && active && (
          <g>
            <line x1={x(hover + 1)} x2={x(hover + 1)} y1={pad.t} y2={H - pad.b} stroke="var(--muted)" strokeDasharray="2 3" />
            <circle cx={x(hover + 1)} cy={y(active.you)} r="5" fill="#ff7a45" stroke="white" strokeWidth="2" />
            <circle cx={x(hover + 1)} cy={y(active.ghost)} r="4" fill="var(--good)" stroke="white" strokeWidth="2" />
          </g>
        )}
      </svg>
      <p className="min-h-5 text-center text-xs tabular-nums text-muted">
        {active ? (
          <>
            {fmtDay(dayKey(active.trade.ts))} · {active.trade.pair} <span className={active.trade.r < 0 ? "text-bad" : "text-good"}>{fmtR(active.trade.r)}</span> · you {fmtR(active.you)} · ghost{" "}
            {fmtR(active.ghost)}
            {!active.taken && <span className="text-bad"> · ghost skipped</span>}
          </>
        ) : (
          "Touch the curve to compare any trade"
        )}
      </p>
    </div>
  );
}

/** Monte Carlo fan: the next 60 trades, dealt from your own history. */
export function FutureLab({ trades }: { trades: Trade[] }) {
  const [ref, W] = useWidth();
  const [seed, setSeed] = useState(7);
  const all = trades.map((t) => t.r);
  const clean = trades.filter((t) => t.followedPlan === true).map((t) => t.r);
  const key = all.join() + "|" + clean.join();
  const you = useMemo(() => (all.length >= 10 ? simulate(all, 60, 600, seed) : null), [key, seed]);
  const disciplined = useMemo(() => (clean.length >= 8 ? simulate(clean, 60, 600, seed + 1) : null), [key, seed]);

  if (!you) {
    return (
      <div className="mt-3 rounded-3xl border border-dashed border-line p-5 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted" />
        <p className="mt-2 text-sm font-semibold">Unlocks at 10 trades</p>
        <div className="mx-auto mt-3 h-2 max-w-48 rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-gradient-to-r from-[#ffc24b] to-[#ff5c93]" style={{ width: `${(all.length / 10) * 100}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted">{10 - all.length} to go</p>
      </div>
    );
  }

  const H = 200;
  const values = [...you.bands.flat(), ...(disciplined?.bands.flat() ?? [])];
  const { pad, x, y, ticks } = scales(values, W, H, you.bands.length);
  const fan = (bands: [number, number, number][]) =>
    `${path(bands.map((b) => b[2]), x, y)}${bands
      .map((b, i) => [i, b[0]] as const)
      .reverse()
      .map(([i, v]) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join("")}Z`;

  const stats = [
    { label: "Typical result", you: fmtR(Math.round(you.median)), ghost: disciplined && fmtR(Math.round(disciplined.median)) },
    { label: "Chance you're up", you: `${you.profitable}%`, ghost: disciplined && `${disciplined.profitable}%` },
    { label: "Chance of −10R slump", you: `${you.deepDrawdown}%`, ghost: disciplined && `${disciplined.deepDrawdown}%` },
  ];

  return (
    <div>
      <div ref={ref} className="mt-2 w-full">
        <svg width={W} height={H} className="block" role="img" aria-label={`Simulated next 60 trades: typical result ${fmtR(Math.round(you.median))}`}>
          <Grid ticks={ticks} y={y} x0={pad.l} x1={W - pad.r} />
          <path d={fan(you.bands)} fill="#ff7a45" fillOpacity="0.18" />
          {disciplined && <path d={fan(disciplined.bands)} fill="#2ff0a8" fillOpacity="0.16" />}
          <path d={path(you.bands.map((b) => b[1]), x, y)} fill="none" stroke="#ff7a45" strokeWidth="3" />
          {disciplined && <path d={path(disciplined.bands.map((b) => b[1]), x, y)} fill="none" stroke="var(--good)" strokeWidth="3" />}
        </svg>
      </div>
      <div className="mt-1 flex items-center justify-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-4 rounded-full bg-[#ff7a45]" /> You now
        </span>
        {disciplined && (
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-4 rounded-full bg-good" /> On-plan only
          </span>
        )}
        <button type="button" onClick={() => setSeed((s) => s + 2)} className="ml-2 flex min-h-9 items-center gap-1 rounded-full bg-surface-2 px-3 font-semibold text-ink">
          <Dices className="h-3.5 w-3.5" /> Re-deal
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-surface-2 p-2.5 text-center">
            <dt className="text-[11px] leading-tight text-muted">{s.label}</dt>
            <dd className="mt-1 font-display text-xl font-extrabold tabular-nums">{s.you}</dd>
            {s.ghost && <dd className="text-xs font-semibold tabular-nums text-good">{s.ghost} on plan</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] text-muted">A reshuffle of your past results, not a forecast.</p>
    </div>
  );
}

export function DnaRadar({ values, size = 250, light = false }: { values: Record<Trait, number>; size?: number; light?: boolean }) {
  const id = useId().replace(/:/g, "");
  const c = size / 2;
  const R = size / 2 - 42;
  const at = (i: number, r: number) => {
    const a = (i / TRAITS.length) * Math.PI * 2 - Math.PI / 2;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  const shape = (r: (t: Trait) => number) => TRAITS.map((t, i) => at(i, r(t)).join(",")).join(" ");
  const ink = light ? "white" : "var(--ink)";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto block max-w-full overflow-visible" role="img" aria-label={TRAITS.map((t) => `${t} ${values[t]}`).join(", ")}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd76b" />
          <stop offset="0.5" stopColor="#ff5c93" />
          <stop offset="1" stopColor="#7c5cff" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((k) => (
        <polygon key={k} points={shape(() => R * k)} fill="none" stroke={ink} strokeOpacity={k === 1 ? 0.25 : 0.1} />
      ))}
      {TRAITS.map((t, i) => {
        const [x, y] = at(i, R);
        const [lx, ly] = at(i, R + 22);
        return (
          <g key={t}>
            <line x1={c} y1={c} x2={x} y2={y} stroke={ink} strokeOpacity="0.1" />
            <text x={lx} y={ly - 2} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={ink}>
              {t}
            </text>
            <text x={lx} y={ly + 11} textAnchor="middle" fontSize="10" fill={ink} opacity="0.6">
              {values[t]}
            </text>
          </g>
        );
      })}
      <polygon points={shape((t) => Math.max(4, (values[t] / 100) * R))} fill={`url(#${id})`} fillOpacity="0.55" stroke={`url(#${id})`} strokeWidth="2.5" strokeLinejoin="round" />
      {TRAITS.map((t, i) => {
        const [x, y] = at(i, Math.max(4, (values[t] / 100) * R));
        return <circle key={t} cx={x} cy={y} r="3.5" fill="white" stroke="#ff5c93" strokeWidth="2" />;
      })}
    </svg>
  );
}

export function Donut({ value, from, to, label }: { value: number | null; from: string; to: string; label: string }) {
  const id = useId().replace(/:/g, "");
  const r = 34;
  const length = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const f = requestAnimationFrame(() => setShown(value ?? 0));
    return () => cancelAnimationFrame(f);
  }, [value]);
  return (
    <div className="relative h-[84px] w-[84px] shrink-0">
      <svg width="84" height="84" className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id}>
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="9" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={`url(#${id})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - shown / 100)} style={{ transition: "stroke-dashoffset 1.3s cubic-bezier(0.16,1,0.3,1)" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-lg font-extrabold tabular-nums">{value === null ? "–" : `${value}%`}</span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function WeekBars({ week }: { week: DaySummary[] }) {
  const peak = Math.max(1, ...week.map((d) => Math.abs(d.netR)));
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {week.map((d) => (
        <li key={d.key} className="flex flex-col items-center gap-1" aria-label={`${fmtDay(d.key)}: ${d.count} trades, ${fmtR(d.netR)}, ${d.breaks} rule breaks`}>
          <div className="relative h-28 w-full overflow-hidden rounded-full bg-surface-2/70">
            <span className="absolute inset-x-2 top-1/2 h-px bg-line" />
            {d.count > 0 && (
              <span
                className={cn(
                  "absolute inset-x-1 rounded-full transition-all duration-1000",
                  d.netR > 0 ? "bg-gradient-to-t from-[#12c98a] to-[#7dffce]" : d.netR < 0 ? "bg-gradient-to-b from-[#ff5d7e] to-[#e8103f]" : "bg-muted",
                )}
                style={d.netR >= 0 ? { bottom: "50%", height: `${Math.max(6, (d.netR / peak) * 46)}%` } : { top: "50%", height: `${Math.max(6, (-d.netR / peak) * 46)}%` }}
              />
            )}
          </div>
          <span className="text-[11px] font-bold tabular-nums">{d.count ? fmtR(d.netR).replace("R", "") : "·"}</span>
          <span className="text-[10px] text-muted">{weekdayShort(d.key)}</span>
          <span className={cn("h-1.5 w-1.5 rounded-full", d.breaks ? "bg-bad" : "bg-transparent")} />
        </li>
      ))}
    </ol>
  );
}

/** Average R per bucket, centred on zero. */
export function TimingBars({ rows }: { rows: { name: string; n: number; avg: number | null }[] }) {
  const peak = Math.max(0.5, ...rows.map((r) => Math.abs(r.avg ?? 0)));
  const best = [...rows].sort((a, b) => (b.avg ?? -99) - (a.avg ?? -99))[0]?.name;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2 text-sm">
          <span className="truncate font-semibold">
            {r.name} {r.name === best && rows.length > 1 && <span aria-label="best">👑</span>}
          </span>
          <span className="relative h-3 rounded-full bg-surface-2">
            <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
            <span
              className={cn("absolute inset-y-0 rounded-full", (r.avg ?? 0) >= 0 ? "bg-gradient-to-r from-[#12c98a] to-[#45e3ff]" : "bg-gradient-to-l from-[#ff5d7e] to-[#e8103f]")}
              style={(r.avg ?? 0) >= 0 ? { left: "50%", width: `${((r.avg ?? 0) / peak) * 50}%` } : { right: "50%", width: `${(-(r.avg ?? 0) / peak) * 50}%` }}
            />
          </span>
          <span className={cn("text-right text-xs font-bold tabular-nums", (r.avg ?? 0) >= 0 ? "text-good" : "text-bad")}>
            {fmtR(round2(r.avg ?? 0))}
            <span className="block text-[10px] font-medium text-muted">{r.n}×</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
