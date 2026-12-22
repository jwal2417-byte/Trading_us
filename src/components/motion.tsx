import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronsRight } from "lucide-react";
import { sfx } from "../lib/sound";
import { cn } from "../utils/cn";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Numbers that roll up to their value. */
export function CountUp({ value, format = (v) => String(Math.round(v)), duration = 1100 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    const started = performance.now();
    const a = from.current;
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - started) / duration);
      const next = p === 1 ? value : a + (value - a) * (1 - Math.pow(1 - p, 4));
      from.current = next;
      setShown(next);
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <>{format(shown)}</>;
}

const RING_COLORS: [string, string][] = [
  ["#ffd76b", "#ff8a1f"],
  ["#ff6cb0", "#9b6bff"],
  ["#38e1ff", "#2ff0a8"],
];

/** Three concentric activity rings: mind, routine, control. */
export function Rings({ values, size = 240, stroke = 13, children }: { values: [number, number, number]; size?: number; stroke?: number; children?: ReactNode }) {
  const id = useId().replace(/:/g, "");
  const [shown, setShown] = useState<[number, number, number]>([0, 0, 0]);
  const [a, b, c] = values;
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown([a, b, c]));
    return () => cancelAnimationFrame(frame);
  }, [a, b, c]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden>
        {RING_COLORS.map(([from, to], i) => {
          const r = size / 2 - stroke / 2 - i * (stroke + 4);
          const length = 2 * Math.PI * r;
          const v = Math.min(1, shown[i]);
          return (
            <g key={from}>
              <defs>
                <linearGradient id={`${id}-${i}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor={from} />
                  <stop offset="1" stopColor={to} />
                </linearGradient>
              </defs>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={to} strokeOpacity="0.16" strokeWidth={stroke} />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={`url(#${id}-${i})`}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={length}
                strokeDashoffset={length * (1 - v)}
                strokeOpacity={v > 0 ? 1 : 0}
                style={{ transition: "stroke-dashoffset 1.3s cubic-bezier(0.16,1,0.3,1), stroke-opacity 0.3s", filter: `drop-shadow(0 0 ${v >= 1 ? 9 : 4}px ${to}99)` }}
              />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}


/**
 * Swipe to commit. A tap or the keyboard works too, so dragging is never required.
 */
export function SlideToCommit({ label, onCommit, compact = false }: { label: string; onCommit: () => void; compact?: boolean }) {
  const KNOB = compact ? 52 : 62;
  const track = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ from: number; moved: boolean } | null>(null);
  const [x, setX] = useState(0);
  const [done, setDone] = useState(false);
  const [dragging, setDragging] = useState(false);

  const max = () => (track.current ? track.current.clientWidth - KNOB - 14 : 0);

  const commit = useCallback(() => {
    if (done) return;
    setDone(true);
    setX(max());
    navigator.vibrate?.(14);
    sfx.commit();
    setTimeout(() => {
      onCommit();
      setDone(false);
      setX(0);
    }, 240);
  }, [done, onCommit]);

  return (
    <button
      ref={track}
      type="button"
      aria-label={label}
      className={cn("relative block w-full touch-pan-y select-none overflow-hidden rounded-full border border-line bg-surface-2", compact ? "h-16" : "h-[4.75rem]")}
      onClick={(e) => e.detail === 0 && commit()}
      onPointerDown={(e) => {
        drag.current = { from: e.clientX - x, moved: false };
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current || done) return;
        const next = Math.max(0, Math.min(max(), e.clientX - drag.current.from));
        if (next > 6) drag.current.moved = true;
        setX(next);
      }}
      onPointerUp={() => {
        const state = drag.current;
        drag.current = null;
        setDragging(false);
        if (!state) return;
        if (!state.moved || x > max() * 0.7) commit();
        else setX(0);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
        setX(0);
      }}
    >
      <span
        aria-hidden
        className="btn-glow absolute inset-y-[6px] left-[6px] rounded-full"
        style={{ width: x + KNOB, transition: dragging ? "none" : "width 0.35s cubic-bezier(0.16,1,0.3,1)" }}
      />
      <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 font-display text-xl font-bold tracking-tight">
        <span style={{ opacity: Math.max(0, 1 - x / 140) }}>{label}</span>
      </span>
      <span aria-hidden className="skeleton-shine pointer-events-none absolute inset-0 rounded-full opacity-40" />
      <span
        aria-hidden
        className="absolute left-[6px] top-[6px] grid place-items-center rounded-full bg-white text-[#2a1600] shadow-xl"
        style={{ width: KNOB, height: KNOB, transform: `translateX(${x}px)`, transition: dragging ? "none" : "transform 0.35s cubic-bezier(0.16,1,0.3,1)" }}
      >
        {done ? <Check className="h-7 w-7" strokeWidth={3} /> : <ChevronsRight className={cn("h-7 w-7", !dragging && "animate-nudge")} strokeWidth={2.5} />}
      </span>
    </button>
  );
}
