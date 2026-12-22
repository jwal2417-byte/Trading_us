import { useEffect, useRef, useState } from "react";
import { Anchor, ArrowUpRight, Brain, CalendarX, Check, Compass, Hand, Scale, Shield, Target, Wind, X, type LucideIcon } from "lucide-react";
import { confetti } from "../lib/confetti";
import { evaluateLimits, tradesOn } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { sfx } from "../lib/sound";
import { logUrge, saveGate, setNextGrade, useData } from "../lib/store";
import type { Grade } from "../types";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { LotCalculator } from "./LotCalculator";
import { Orb } from "./Orb";
import { Button, Sheet, TextLink } from "./ui";

const CRITERIA: { id: string; question: string; rule: string; icon: LucideIcon; critical?: boolean; short: string }[] = [
  { id: "setup", question: "Is this one of your setups?", rule: "L2-1", icon: Target, critical: true, short: "Not your setup" },
  { id: "bias", question: "With the higher-timeframe bias?", rule: "L1-3", icon: Compass, short: "Against bias" },
  { id: "level", question: "At a level you marked before?", rule: "L1-4", icon: Anchor, short: "No level" },
  { id: "trigger", question: "Has your trigger actually printed?", rule: "L2-3", icon: ArrowUpRight, short: "No trigger" },
  { id: "stop", question: "Is your stop already decided?", rule: "L2-4", icon: Shield, critical: true, short: "No stop" },
  { id: "reward", question: "At least 2R to the target?", rule: "L2-6", icon: Scale, short: "Thin reward" },
  { id: "news", question: "Clear of high-impact news?", rule: "L1-5", icon: CalendarX, critical: true, short: "News risk" },
  { id: "mind", question: "Calm, not chasing or winning it back?", rule: "L4-2", icon: Brain, critical: true, short: "Tilted" },
];

type Verdict = Grade | "NO";

const VERDICTS: Record<Verdict, { headline: string; body: string; gradient: string }> = {
  "A+": { headline: "Textbook.", body: "Everything lines up. Size it and let it work.", gradient: "from-[#2ff0a8] via-[#38d9ff] to-[#8b5cf6]" },
  A: { headline: "Take it.", body: "One box short of perfect. Keep the risk exact.", gradient: "from-[#a3f75a] via-[#2ff0a8] to-[#38d9ff]" },
  B: { headline: "Think twice.", body: "Is it worth one of your limited trades?", gradient: "from-[#ffd76b] via-[#ffab1f] to-[#ff7a45]" },
  C: { headline: "Skip it.", body: "Too many boxes empty. The next one is coming.", gradient: "from-[#ff9a5a] via-[#ff5c93] to-[#c026d3]" },
  NO: { headline: "No trade.", body: "A must-have is missing. Walking away is the win.", gradient: "from-[#ff2d55] via-[#e8103f] to-[#7a0022]" },
};

/** Grade the setup before the click. Critical misses veto the trade. */
export function GateSheet() {
  const data = useData();
  const actions = useActions();
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [drag, setDrag] = useState(0);
  const [sizing, setSizing] = useState(false);
  const start = useRef<number | null>(null);
  const limits = evaluateLimits(tradesOn(data), data.settings);
  const index = answers.length;
  const done = index >= CRITERIA.length;
  const failed = CRITERIA.filter((_, i) => answers[i] === false);
  const passed = answers.filter(Boolean).length;
  const verdict: Verdict | null = !done ? null : failed.some((c) => c.critical) ? "NO" : passed >= 8 ? "A+" : passed === 7 ? "A" : passed === 6 ? "B" : "C";

  const answer = (yes: boolean) => {
    if (done) return;
    setDrag(0);
    sfx.tap();
    navigator.vibrate?.(8);
    setAnswers((a) => [...a, yes]);
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") answerRef.current(true);
      if (e.key === "ArrowLeft") answerRef.current(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!verdict) return;
    saveGate(verdict);
    if (verdict === "A+" || verdict === "A" || verdict === "B") setNextGrade(verdict);
    if (verdict === "A+") {
      sfx.success();
      confetti();
    }
    if (verdict === "NO" || verdict === "C") sfx.stop();
  }, [verdict]);

  const walkAway = () => {
    logUrge("resisted");
    actions.close();
    actions.reward(rollReward("urge"));
    actions.toast("Walked away. That one counts.");
  };

  if (limits.tripped) {
    return (
      <Sheet title="The Gate" onClose={actions.close}>
        <div className="flex flex-col items-center py-4 text-center">
          <Orb vibe="stop" size={150} />
          <p className="mt-2 font-display text-3xl font-extrabold tracking-tight">Closed for today.</p>
          <p className="mt-1 text-sm text-muted">{limits.trips.map((t) => t.text).join(" · ")}</p>
          <Button
            variant="danger"
            size="xl"
            className="mt-6 w-full"
            onClick={() => {
              logUrge("resisted");
              actions.close();
              actions.breathe();
            }}
          >
            <Wind className="h-6 w-6" /> Breathe it out
          </Button>
        </div>
      </Sheet>
    );
  }

  if (sizing) {
    return (
      <Sheet
        title="Size it"
        onClose={actions.close}
        footer={
          <Button variant="primary" size="lg" className="w-full" onClick={actions.close}>
            Sized. Stop goes in with the entry.
          </Button>
        }
      >
        <LotCalculator />
      </Sheet>
    );
  }

  if (verdict) {
    const v = VERDICTS[verdict];
    const take = verdict === "A+" || verdict === "A" || verdict === "B";
    return (
      <Sheet
        title="Verdict"
        onClose={actions.close}
        footer={
          take ? (
            <div>
              <Button
                variant="primary"
                size="xl"
                className="w-full"
                onClick={() => {
                  logUrge("setup");
                  setSizing(true);
                }}
              >
                Size the trade
              </Button>
              <div className="flex justify-center">
                <TextLink onClick={walkAway}>I'll pass anyway</TextLink>
              </div>
            </div>
          ) : (
            <div>
              <Button variant="primary" size="xl" className="w-full" onClick={walkAway}>
                <Hand className="h-6 w-6" /> Walk away
              </Button>
              <div className="flex justify-center">
                <TextLink
                  onClick={() => {
                    logUrge("resisted");
                    actions.close();
                    actions.breathe();
                  }}
                >
                  Breathe it out first
                </TextLink>
              </div>
            </div>
          )
        }
      >
        <div className="text-center">
          <div className={cn("animate-pop mx-auto grid h-40 w-40 place-items-center rounded-[44px] bg-gradient-to-br text-white shadow-2xl", v.gradient)}>
            <span className="font-display text-7xl font-extrabold tracking-tighter drop-shadow-lg">{verdict}</span>
          </div>
          <p className="mt-4 font-display text-3xl font-extrabold tracking-tight">{v.headline}</p>
          <p className="mt-1 text-sm text-muted">{v.body}</p>
          {failed.length > 0 && (
            <ul className="mt-4 flex flex-wrap justify-center gap-2">
              {failed.map((c) => (
                <li key={c.id} className={cn("flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", c.critical ? "bg-bad-soft text-bad" : "bg-surface-2 text-muted")}>
                  <X className="h-3 w-3" /> {c.short}
                </li>
              ))}
            </ul>
          )}
          {take && <p className="mt-4 text-xs text-muted">Grade {verdict} will be attached to your next logged trade.</p>}
          <TextLink className="mt-1" onClick={() => setAnswers([])}>
            Run it again
          </TextLink>
        </div>
      </Sheet>
    );
  }

  const c = CRITERIA[index];
  const Icon = c.icon;
  const quote = data.rules[c.rule];

  return (
    <Sheet
      title="The Gate"
      onClose={actions.close}
      footer={
        <div>
          <div className="grid grid-cols-2 gap-3">
            <Button size="xl" className="border-0 bg-bad-soft text-bad" onClick={() => answer(false)}>
              <X className="h-7 w-7" strokeWidth={3} /> No
            </Button>
            <Button size="xl" className="bg-gradient-to-r from-[#2ff0a8] to-[#38d9ff] text-[#022a1c]" onClick={() => answer(true)}>
              <Check className="h-7 w-7" strokeWidth={3} /> Yes
            </Button>
          </div>
          <div className="flex justify-center">
            <TextLink
              onClick={() => {
                logUrge("resisted");
                actions.close();
                actions.breathe();
              }}
            >
              It's just an itch. Breathe instead
            </TextLink>
          </div>
        </div>
      }
    >
      <div className="flex gap-1" aria-label={`Question ${index + 1} of ${CRITERIA.length}`}>
        {CRITERIA.map((k, i) => (
          <span key={k.id} className={cn("h-1.5 flex-1 rounded-full transition", i < index ? (answers[i] ? "bg-good" : "bg-bad") : i === index ? "bg-ink/40" : "bg-surface-2")} />
        ))}
      </div>
      <div className="relative mt-4 h-[300px]">
        {index + 1 < CRITERIA.length && <div aria-hidden className="absolute inset-x-5 bottom-0 top-5 rounded-[32px] border border-line bg-surface-2/60" />}
        <div
          key={c.id}
          className="animate-rise absolute inset-x-0 bottom-4 top-0 flex touch-pan-y select-none flex-col items-center justify-center rounded-[32px] border border-line bg-solid p-6 text-center shadow-xl"
          style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 22}deg)` } : undefined}
          onPointerDown={(e) => {
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => start.current !== null && setDrag(e.clientX - start.current)}
          onPointerUp={() => {
            start.current = null;
            if (drag > 90) answer(true);
            else if (drag < -90) answer(false);
            else setDrag(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
        >
          <span className="grid h-16 w-16 place-items-center rounded-[22px] bg-gradient-to-br from-[#ffd76b] via-[#ff7a45] to-[#8b5cf6] text-white shadow-lg">
            <Icon className="h-8 w-8" />
          </span>
          {c.critical && <span className="mt-3 rounded-full bg-bad-soft px-2.5 py-0.5 text-[11px] font-bold text-bad">Deal-breaker</span>}
          <p className="mt-3 font-display text-[1.7rem] font-extrabold leading-[1.05] tracking-tight">{c.question}</p>
          {quote && <p className="serif mt-3 line-clamp-3 text-lg text-muted">“{quote}”</p>}
          {drag > 30 && <span className="absolute left-5 top-5 -rotate-12 rounded-xl border-4 border-good px-3 text-2xl font-black text-good">YES</span>}
          {drag < -30 && <span className="absolute right-5 top-5 rotate-12 rounded-xl border-4 border-bad px-3 text-2xl font-black text-bad">NO</span>}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">Swipe right for yes, left for no.</p>
    </Sheet>
  );
}
