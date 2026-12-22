import { useEffect, useRef, useState, type ReactNode } from "react";
import { Share2, X } from "lucide-react";
import { weekRecap } from "../lib/analysis";
import { dayKey } from "../lib/date";
import { scoreLabel } from "../lib/discipline";
import { download } from "../lib/files";
import { fmtR } from "../lib/protocol";
import { computeStats } from "../lib/stats";
import { renderStatsImage } from "../lib/statsImage";
import { getData } from "../lib/store";
import { DnaRadar } from "./Charts";
import { CountUp } from "./motion";

const SECONDS = 6;

export const MOOD_EMOJI = { Calm: "😌", Focused: "🎯", FOMO: "😬", Revenge: "😤", Anxious: "😰" } as const;

/** Your week as swipeable stories. */
export function Wrapped({ onClose }: { onClose: () => void }) {
  const [recap] = useState(() => weekRecap(getData()));
  const [slide, setSlide] = useState(0);
  const [held, setHeld] = useState(false);
  const pressedAt = useRef(0);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const share = async () => {
    const data = getData();
    download(`r-protocol-week-${dayKey()}.png`, await renderStatsImage(computeStats(data.trades), data.profile?.name ?? "Trader", true));
  };

  const big = "font-display text-[7rem] font-extrabold leading-none tracking-[-0.06em] tabular-nums";
  const label = "text-lg font-semibold text-white/80";
  const slides: { bg: string; body: ReactNode }[] = [
    {
      bg: "linear-gradient(165deg,#ff9a1f 0%,#ff3d81 52%,#5b21b6 100%)",
      body: (
        <>
          <p className="font-display text-6xl font-extrabold leading-[0.9] tracking-tight">
            Your week, <span className="serif text-7xl">wrapped.</span>
          </p>
          <p className="mt-4 text-white/80">
            {recap.from} – {recap.to}
          </p>
          <p className="mt-10 text-2xl font-bold">You showed up {recap.daysActive} of 7 days.</p>
        </>
      ),
    },
    {
      bg: "linear-gradient(165deg,#0b0730 0%,#4338ca 55%,#06b6d4 100%)",
      body: (
        <>
          <p className={label}>Average discipline score</p>
          <p className={big}>
            <CountUp value={recap.score} />
          </p>
          <p className="serif text-5xl">{scoreLabel(recap.score)}.</p>
          <p className="mt-8 text-xl font-bold">{recap.fullDays} full-protocol {recap.fullDays === 1 ? "day" : "days"}</p>
        </>
      ),
    },
    {
      bg: recap.netR >= 0 ? "linear-gradient(165deg,#022c22 0%,#059669 55%,#a3f75a 100%)" : "linear-gradient(165deg,#2a0010 0%,#be123c 55%,#ff7a45 100%)",
      body: (
        <>
          <p className={label}>Net result</p>
          <p className="font-display text-[5.5rem] font-extrabold leading-none tracking-[-0.05em] tabular-nums">
            <CountUp value={recap.netR} format={(v) => fmtR(Math.round(v * 10) / 10)} />
          </p>
          <p className="mt-2 text-xl font-bold">
            from {recap.trades} {recap.trades === 1 ? "trade" : "trades"}
          </p>
          {recap.best && (
            <div className="mt-10 rounded-3xl bg-black/25 p-4 backdrop-blur">
              <p className="text-sm text-white/70">Best rep of the week</p>
              <p className="font-display text-2xl font-extrabold">
                {recap.best.pair} {fmtR(recap.best.r)}
              </p>
              <p className="text-sm">{recap.best.followedPlan ? "Taken on plan. That's the repeatable part." : "Off plan, so don't count on it."}</p>
            </div>
          )}
        </>
      ),
    },
    {
      bg: "linear-gradient(165deg,#1e0533 0%,#a21caf 55%,#ff5c93 100%)",
      body: (
        <>
          <p className={label}>Plan followed</p>
          <p className={big}>
            {recap.followedPct === null ? "–" : <CountUp value={recap.followedPct} />}
            <span className="text-5xl">%</span>
          </p>
          <p className="mt-6 text-2xl font-bold leading-snug">
            {recap.offPlanCount === 0
              ? "Not a single off-plan trade."
              : recap.offPlanR <= 0
                ? `${recap.offPlanCount} off-plan ${recap.offPlanCount === 1 ? "trade" : "trades"} cost you ${fmtR(recap.offPlanR)}.`
                : `${recap.offPlanCount} off-plan ${recap.offPlanCount === 1 ? "trade" : "trades"} made ${fmtR(recap.offPlanR)}. Luck, not edge.`}
          </p>
        </>
      ),
    },
    {
      bg: "linear-gradient(165deg,#3b1200 0%,#ea580c 55%,#ffd76b 100%)",
      body: (
        <>
          <p className={label}>You mostly traded</p>
          <p className="animate-float mt-2 text-[8rem] leading-none">{recap.mood ? MOOD_EMOJI[recap.mood] : "🧘"}</p>
          <p className="serif mt-2 text-6xl">{recap.mood ?? "Untagged"}.</p>
          <p className="mt-8 text-xl font-bold">
            {recap.urges} {recap.urges === 1 ? "urge" : "urges"} survived
          </p>
        </>
      ),
    },
    {
      bg: "linear-gradient(165deg,#0a0614 0%,#2e1065 60%,#7c3aed 100%)",
      body: (
        <>
          <p className={label}>Your trader type</p>
          <p className="serif mt-1 text-5xl">{recap.dna.name}</p>
          <p className="mt-1 text-white/80">{recap.dna.tagline}</p>
          <div className="mt-4">
            <DnaRadar values={recap.dna.values} light size={280} />
          </div>
        </>
      ),
    },
    {
      bg: "linear-gradient(165deg,#021b2b 0%,#0e7490 50%,#2ff0a8 100%)",
      body: (
        <>
          <p className={label}>One thing for next week</p>
          <p className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-tight">{recap.focus ? `“${recap.focus}”` : recap.dna.tip}</p>
          {recap.focus && <p className="mt-4 text-white/80">It slipped more than any other check.</p>}
          <div className="relative z-10 mt-12 flex flex-col gap-2">
            <button type="button" onClick={() => void share()} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-white font-display text-lg font-bold text-[#0b0614]">
              <Share2 className="h-5 w-5" /> Save share card
            </button>
            <button type="button" onClick={onClose} className="min-h-12 rounded-full bg-black/25 font-semibold">
              Done
            </button>
          </div>
        </>
      ),
    },
  ];
  const last = slides.length - 1;
  const next = () => setSlide((s) => Math.min(last, s + 1));
  const prev = () => setSlide((s) => Math.max(0, s - 1));
  const hold = {
    onPointerDown: () => {
      pressedAt.current = Date.now();
      setHeld(true);
    },
    onPointerUp: () => setHeld(false),
    onPointerCancel: () => setHeld(false),
  };
  // Keyboard clicks (detail 0) always move; long presses only paused.
  const tap = (move: () => void) => (e: { detail: number }) => (e.detail === 0 || Date.now() - pressedAt.current < 350) && move();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setSlide((s) => Math.min(last, s + 1));
      if (e.key === "ArrowLeft") setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, last]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Your week, wrapped" className="fixed inset-0 z-[57] flex justify-center bg-black/90">
      <div className="relative h-full w-full max-w-md overflow-hidden text-white transition-[background] duration-500 sm:my-4 sm:h-[calc(100%-2rem)] sm:rounded-[36px]" style={{ background: slides[slide].bg }}>
        <div className="absolute inset-x-4 top-[max(env(safe-area-inset-top),0.75rem)] z-20 flex gap-1">
          {slides.map((_, i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              <span
                className="block h-full origin-left bg-white"
                style={{
                  transform: i < slide ? "scaleX(1)" : i > slide || !still ? "scaleX(0)" : "scaleX(1)",
                  animation: i === slide && !still && i < last ? `story-fill ${SECONDS}s linear forwards` : i === slide && i === last ? "story-fill 0.3s linear forwards" : undefined,
                  animationPlayState: held ? "paused" : "running",
                }}
                onAnimationEnd={() => i === slide && i < last && next()}
              />
            </span>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-[calc(max(env(safe-area-inset-top),0.75rem)+0.75rem)] z-30 grid h-11 w-11 place-items-center rounded-full bg-black/25 backdrop-blur">
          <X className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Previous" onClick={tap(prev)} {...hold} className="absolute inset-y-0 left-0 z-0 w-1/3" />
        <button type="button" aria-label="Next" onClick={tap(next)} {...hold} className="absolute inset-y-0 right-0 z-0 w-2/3" />
        <div key={slide} className="animate-rise pointer-events-none relative z-10 flex h-full flex-col justify-center px-8 [&_button]:pointer-events-auto">
          {slides[slide].body}
        </div>
      </div>
    </div>
  );
}
