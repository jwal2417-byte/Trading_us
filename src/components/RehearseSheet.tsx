import { useEffect, useRef, useState } from "react";
import { Check, Flame, Repeat } from "lucide-react";
import { LEVELS } from "../data/rules";
import { confetti } from "../lib/confetti";
import { activeRules, chainStreak, dayOf, fullStreak, nextUnwritten, rehearsalCounts, rehearsalQueue, replayCandidate } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { sfx } from "../lib/sound";
import { rehearse, useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { Orb } from "./Orb";
import { Button, Eyebrow, Sheet, TextLink } from "./ui";

const FACES = [
  "from-[#ffb020] via-[#ff7a1f] to-[#e8396a]",
  "from-[#ff5c93] via-[#e0267a] to-[#7c3aed]",
  "from-[#8b5cf6] via-[#6d28d9] to-[#1e1b7b]",
  "from-[#22d3ee] via-[#2563eb] to-[#312e81]",
  "from-[#2ee6a0] via-[#0d9488] to-[#0c4a6e]",
];

export function RehearseSheet({ read = false }: { read?: boolean }) {
  const data = useData();
  const actions = useActions();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [reading, setReading] = useState(read);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);

  const active = activeRules(data);
  const day = dayOf(data);
  const done = active.filter((r) => day.rehearsed.includes(r.id)).length;
  const remaining = rehearsalQueue(data);
  const unskipped = remaining.filter((q) => !skipped.includes(q.rule.id));
  // Once everything left has been skipped, bring them back, oldest skip first.
  const current = unskipped[0] ?? skipped.map((id) => remaining.find((q) => q.rule.id === id)).find(Boolean);

  const gotIt = () => {
    if (!current) return;
    setDrag(0);
    navigator.vibrate?.(10);
    const { completedNow } = rehearse(current.rule.id);
    if (completedNow) {
      sfx.success();
      confetti();
      actions.reward(rollReward("dayComplete"));
    } else sfx.commit();
  };
  const later = () => {
    if (!current) return;
    setDrag(0);
    setSkipped((s) => [...s.filter((id) => id !== current.rule.id), current.rule.id]);
  };

  const handlers = useRef({ gotIt, later });
  handlers.current = { gotIt, later };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") handlers.current.gotIt();
      if (e.key === "ArrowLeft") handlers.current.later();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!active.length) {
    const rule = nextUnwritten(data);
    return (
      <Sheet title="Rehearse" onClose={actions.close}>
        <div className="flex flex-col items-center py-4 text-center">
          <Orb vibe="calm" size={140} />
          <p className="font-display text-2xl font-extrabold">Nothing to rehearse yet</p>
          <p className="mt-1 text-sm text-muted">Rehearsal reads your own words back to you. Write one rule and you're in.</p>
          {rule && (
            <Button variant="primary" size="xl" className="mt-6 w-full" onClick={() => actions.open({ type: "rule", ruleId: rule.id })}>
              Write rule {rule.n}
            </Button>
          )}
          <TextLink className="mt-2" onClick={() => actions.open({ type: "samples" })}>
            Or start from sample rules
          </TextLink>
        </div>
      </Sheet>
    );
  }

  if (reading) {
    return (
      <Sheet title="Your protocol" onClose={actions.close} footer={<Button variant="primary" size="lg" className="w-full" onClick={actions.close}>Done reading</Button>}>
        <ol className="space-y-3">
          {active.map((r, i) => (
            <li key={r.id} className={cn("animate-rise rounded-3xl bg-gradient-to-br p-4 text-white", FACES[r.level - 1])} style={{ ["--i" as string]: Math.min(i, 8) }}>
              <p className="text-xs font-bold text-white/75">
                {r.n}. {r.title}
              </p>
              <p className="serif mt-1 text-2xl leading-snug">{data.rules[r.id]}</p>
            </li>
          ))}
        </ol>
      </Sheet>
    );
  }

  if (!current) {
    const unwritten = nextUnwritten(data);
    const replay = replayCandidate(data);
    return (
      <Sheet title="Protocol complete" onClose={actions.close}>
        <div className="flex flex-col items-center pb-2 text-center">
          <div className="relative">
            <Orb vibe="locked" size={170} />
            <span className="animate-pop absolute inset-0 grid place-items-center text-white">
              <Check className="h-14 w-14 drop-shadow-lg" strokeWidth={4} />
            </span>
          </div>
          <p className="font-display text-3xl font-extrabold tracking-tight">Every rule, rehearsed.</p>
          <p className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-surface-2 px-4 py-1.5 text-sm font-bold">
            <Flame className="h-4 w-4 fill-current text-accent" />
            {chainStreak(data)}-day chain · {fullStreak(data)} full in a row
          </p>
        </div>
        <Eyebrow className="mt-4">Next up</Eyebrow>
        <div className="mt-2 space-y-2">
          {replay && (
            <Button variant="primary" size="lg" className="w-full" onClick={() => actions.open({ type: "replay" })}>
              <Repeat className="h-5 w-5" /> Replay a past trade
            </Button>
          )}
          {unwritten && (
            <Button variant={replay ? "secondary" : "primary"} size="lg" className="w-full" onClick={() => actions.open({ type: "rule", ruleId: unwritten.id })}>
              Write rule {unwritten.n}: {unwritten.title}
            </Button>
          )}
          {!replay && !unwritten && (
            <Button variant="primary" size="lg" className="w-full" onClick={() => setReading(true)}>
              Read it through once, start to finish
            </Button>
          )}
          <div className="flex justify-center gap-4">
            {(replay || unwritten) && <TextLink onClick={() => setReading(true)}>Read all your rules</TextLink>}
            <TextLink onClick={actions.wrapped}>See your week</TextLink>
          </div>
        </div>
      </Sheet>
    );
  }

  const rule = current.rule;
  const count = rehearsalCounts(data)[rule.id];
  return (
    <Sheet
      title={`Rehearse · ${done + 1} of ${active.length}`}
      onClose={actions.close}
      footer={
        <div>
          <Button variant="primary" size="xl" className="w-full" onClick={gotIt}>
            <Check className="h-6 w-6" strokeWidth={3} /> I'll trade this
          </Button>
          <div className="flex justify-between">
            <TextLink onClick={later}>Later</TextLink>
            <TextLink onClick={() => actions.open({ type: "rule", ruleId: rule.id })}>Edit wording</TextLink>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex gap-0.5" aria-hidden>
        {active.map((r) => (
          <span key={r.id} className={cn("h-1.5 flex-1 rounded-full transition-all", day.rehearsed.includes(r.id) ? "bg-gradient-to-r from-[#ffd76b] to-[#ff5c93]" : r.id === rule.id ? "bg-ink/40" : "bg-surface-2")} />
        ))}
      </div>
      <div className="relative pb-4">
        <div aria-hidden className="absolute inset-x-8 bottom-0 h-20 rounded-[32px] bg-surface-2" />
        <div aria-hidden className="absolute inset-x-4 bottom-2 h-20 rounded-[32px] bg-surface-2" />
        <div
          key={rule.id}
          className={cn("animate-rise relative flex min-h-80 touch-pan-y select-none flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br p-6 text-white shadow-2xl", FACES[rule.level - 1])}
          style={drag ? { transform: `translateX(${drag}px) rotate(${drag / 26}deg)` } : undefined}
          onPointerDown={(e) => {
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => start.current !== null && setDrag(e.clientX - start.current)}
          onPointerUp={() => {
            start.current = null;
            if (drag > 90) gotIt();
            else if (drag < -90) later();
            else setDrag(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
        >
          <span aria-hidden className="absolute -right-2 -top-6 font-display text-[9rem] font-extrabold leading-none opacity-15">
            {rule.n}
          </span>
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-widest text-white/80">
              {LEVELS[rule.level - 1].name} · {rule.title}
            </p>
            <p className="mt-2 text-sm text-white/80">{rule.question}</p>
          </div>
          <p className="serif relative my-5 text-[2rem] leading-[1.12] drop-shadow">{data.rules[rule.id]}</p>
          <p className="relative text-center text-xs font-semibold text-white/75">
            {current.why ? `Shown now because ${current.why}.` : count ? `You've committed to this ${count}× before.` : "Swipe right to commit, left for later."}
          </p>
          {drag > 40 && <span className="absolute left-5 top-5 -rotate-12 rounded-xl border-4 border-white px-3 text-xl font-black">COMMIT</span>}
          {drag < -40 && <span className="absolute right-5 top-5 rotate-12 rounded-xl border-4 border-white px-3 text-xl font-black">LATER</span>}
        </div>
      </div>
    </Sheet>
  );
}
