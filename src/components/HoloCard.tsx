import { useRef, type PointerEvent } from "react";
import { Gem, Lightbulb, Lock, Quote, Trophy } from "lucide-react";
import { dayKey, fmtDay } from "../lib/date";
import type { RewardCard } from "../types";
import { cn } from "../utils/cn";

const ICONS = { insight: Lightbulb, milestone: Trophy, mirror: Quote, maxim: Gem };

const FACES = {
  gold: "bg-[linear-gradient(150deg,#3d2600,#b8740a_38%,#ffd76b_52%,#b8740a_66%,#2b1900)] text-white",
  rare: "bg-[linear-gradient(150deg,#1d1145,#5b3df5_45%,#22b8e6_70%,#140a33)] text-white",
  common: "bg-[linear-gradient(150deg,#2a2238,#453a5c_55%,#201a2c)] text-white",
};

/** Collectible card with a 3D tilt and holographic foil. */
export function HoloCard({ card, className, large = false }: { card: RewardCard; className?: string; large?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const Icon = ICONS[card.kind];
  const move = (e: PointerEvent) => {
    const el = ref.current!;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
    el.style.transform = `perspective(700px) rotateX(${(0.5 - py) * 16}deg) rotateY(${(px - 0.5) * 16}deg) scale(1.02)`;
  };
  const rest = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <div
      ref={ref}
      onPointerMove={move}
      onPointerLeave={rest}
      onPointerUp={rest}
      onPointerCancel={rest}
      className={cn("relative isolate flex flex-col overflow-hidden rounded-[26px] border border-white/20 p-4 shadow-xl transition-transform duration-200 ease-out", FACES[card.rarity], large ? "min-h-80 p-6" : "min-h-52", className)}
    >
      {card.rarity !== "common" && (
        <span
          aria-hidden
          className="absolute inset-0 -z-10 opacity-40 mix-blend-color-dodge"
          style={{ backgroundImage: "repeating-linear-gradient(115deg, #ff5c93 0%, #ffd76b 8%, #2ff0a8 16%, #45e3ff 24%, #b39dff 32%, #ff5c93 40%)", backgroundSize: "300% 300%", backgroundPosition: "var(--mx, 30%) var(--my, 30%)" }}
        />
      )}
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_var(--mx,30%)_var(--my,20%),rgb(255_255_255/0.45),transparent_45%)]" />
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-white/75">
        <span>{card.rarity}</span>
        <span>{fmtDay(dayKey(card.ts))}</span>
      </div>
      <Icon className={cn("mx-auto my-auto drop-shadow-lg", large ? "h-16 w-16" : "h-9 w-9")} />
      <h3 className={cn("font-display font-extrabold leading-tight tracking-tight drop-shadow", large ? "text-2xl" : "text-base")}>{card.title}</h3>
      <p className={cn("mt-1 text-white/85", large ? "text-base" : "line-clamp-4 text-xs")}>{card.body}</p>
    </div>
  );
}

export function LockedCard() {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-[26px] border-2 border-dashed border-line text-center text-muted">
      <Lock className="h-6 w-6" />
      <p className="mt-2 font-display text-3xl font-extrabold">?</p>
      <p className="px-3 text-xs">Drops from discipline, never profit</p>
    </div>
  );
}
