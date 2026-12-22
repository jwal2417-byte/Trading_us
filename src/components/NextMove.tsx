import { useState, type ReactNode } from "react";
import { Check, Ellipsis, PenLine, Play, Repeat, ShieldCheck, Sparkles, Wind } from "lucide-react";
import { PHASE_LABEL } from "../data/checklist";
import { fmtCountdown } from "../lib/date";
import { activeRules, fmtR, nextMove, nextUnwritten, rehearsalQueue, replayCandidate } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { sfx } from "../lib/sound";
import { cancelCooldown, rehearse, startCooldown, toggleCheck, updateTrade, useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useActions, useNow } from "./actions";
import { SlideToCommit } from "./motion";
import { Button, TextLink } from "./ui";

const PAD = [
  { r: -1, label: "−1", tone: "from-[#ff5d7e] to-[#e8103f] text-white" },
  { r: 0, label: "BE", tone: "from-[#8f87a5] to-[#5d5672] text-white" },
  { r: 1, label: "+1", tone: "from-[#7dffce] to-[#2ee6a0] text-[#022818]" },
  { r: 2, label: "+2", tone: "from-[#3ef0b0] to-[#12c9c0] text-[#022818]" },
  { r: 3, label: "+3", tone: "from-[#45e3ff] to-[#6d8bff] text-[#04103a]" },
];

export function NextMove({ variant }: { variant: "dock" | "card" }) {
  const data = useData();
  const actions = useActions();
  const cooling = Boolean(data.cooldown && data.cooldown.endsAt > Date.now());
  const now = useNow(cooling ? 1000 : 30_000);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [logging, setLogging] = useState(false);
  const move = nextMove(data, skipped, now);
  const skip = (id: string) => setSkipped((s) => new Set(s).add(id));
  const logLink = <TextLink onClick={() => setLogging(true)}>Closed a trade?</TextLink>;

  let eyebrow: ReactNode;
  let title: ReactNode;
  let primary: ReactNode;
  let links: ReactNode;
  let danger = false;
  let key: string = move.kind;

  if (logging || move.kind === "log") {
    key = "log";
    eyebrow = "Closed a trade? Tap the result in R";
    title = null;
    primary = (
      <div className="grid grid-cols-6 gap-1.5">
        {PAD.map((p) => (
          <button
            key={p.r}
            type="button"
            aria-label={`Log ${fmtR(p.r)}`}
            onClick={() => {
              setLogging(false);
              sfx.tap();
              actions.logTrade(p.r);
            }}
            className={cn("h-16 rounded-[20px] bg-gradient-to-b font-display text-2xl font-extrabold tabular-nums shadow-lg transition active:scale-90", p.tone)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          aria-label="Log another result"
          onClick={() => {
            setLogging(false);
            actions.open({ type: "trade" });
          }}
          className="grid h-16 place-items-center rounded-[20px] border border-line bg-surface-2 text-muted active:scale-90"
        >
          <Ellipsis className="h-6 w-6" />
        </button>
      </div>
    );
    const pending = rehearsalQueue(data, now).length;
    links = (
      <>
        {variant === "dock" && <TextLink onClick={() => actions.open({ type: "gate" })}>The Gate</TextLink>}
        <TextLink onClick={() => actions.open({ type: "calculator" })}>Lot size</TextLink>
        {!logging && pending > 0 && <TextLink onClick={() => actions.open({ type: "rehearse" })}>Rehearse ({pending} left)</TextLink>}
        {logging && <TextLink onClick={() => setLogging(false)}>Back</TextLink>}
      </>
    );
  } else if (move.kind === "cooldown") {
    const queue = rehearsalQueue(data, now);
    eyebrow = "Cooldown running. Hands off.";
    title = <span className="bg-gradient-to-r from-[#22d3ee] to-[#818cf8] bg-clip-text font-display text-5xl font-extrabold tabular-nums text-transparent">{fmtCountdown(data.cooldown!.endsAt - now)}</span>;
    primary = (
      <Button variant="primary" size="xl" className="w-full" onClick={() => actions.breathe()}>
        <Wind className="h-6 w-6" /> Breathe with me
      </Button>
    );
    links = (
      <>
        <TextLink
          onClick={() =>
            actions.confirm({
              title: "End cooldown early?",
              body: "The urge usually peaks and passes before the timer does. Still want to end it?",
              confirmLabel: "End it",
              onConfirm: cancelCooldown,
            })
          }
        >
          End early
        </TextLink>
        {queue.length > 0 && <TextLink onClick={() => actions.open({ type: "rehearse" })}>Rehearse</TextLink>}
        {logLink}
      </>
    );
  } else if (move.kind === "stop") {
    danger = true;
    eyebrow = "Limit reached. Session over.";
    title = "Stop trading. The next click is the expensive one.";
    primary = (
      <Button
        variant="danger"
        size="xl"
        className="w-full"
        onClick={() => {
          sfx.stop();
          startCooldown();
          actions.breathe();
        }}
      >
        <Wind className="h-6 w-6" /> {data.settings.cooldownMin}-min cooldown
      </Button>
    );
    links = (
      <>
        <TextLink onClick={() => actions.open({ type: "gate" })}>The Gate</TextLink>
        <TextLink onClick={() => setLogging(true)}>Took another? Log it</TextLink>
      </>
    );
  } else if (move.kind === "review") {
    const t = move.trade;
    key = `review-${t.id}`;
    eyebrow = "Finish that trade with one tap";
    title = (
      <>
        {t.pair} <span className={t.r < 0 ? "text-bad" : "text-good"}>{fmtR(t.r)}</span>: did you follow your plan?
      </>
    );
    const answer = (followedPlan: boolean) => {
      updateTrade(t.id, { followedPlan });
      sfx.commit();
      actions.reward(rollReward("review"));
    };
    primary = (
      <div className="grid grid-cols-[2fr_3fr] gap-2">
        <Button size="xl" className="bg-bad-soft text-bad" onClick={() => answer(false)}>
          Broke it
        </Button>
        <Button variant="primary" size="xl" onClick={() => answer(true)}>
          Followed it
        </Button>
      </div>
    );
    links = (
      <>
        <TextLink onClick={() => actions.open({ type: "trade", tradeId: t.id })}>Add details</TextLink>
        <TextLink onClick={() => skip(t.id)}>Later</TextLink>
        {logLink}
      </>
    );
  } else if (move.kind === "write") {
    eyebrow = `Start your playbook · rule ${move.rule.n} of 29`;
    title = move.rule.question;
    primary = (
      <Button variant="primary" size="xl" className="w-full" onClick={() => actions.open({ type: "rule", ruleId: move.rule.id })}>
        <PenLine className="h-6 w-6" /> Write it in my words
      </Button>
    );
    links = (
      <>
        <TextLink onClick={() => actions.open({ type: "samples" })}>Use sample rules</TextLink>
        {logLink}
      </>
    );
  } else if (move.kind === "rehearse") {
    const { rule, why } = move.item;
    key = `rehearse-${rule.id}`;
    eyebrow = why ? `Because ${why} · ${move.done + 1}/${move.total}` : `Rehearse ${move.done + 1} of ${move.total} · ${rule.title}`;
    title = <span className="line-clamp-3">{data.rules[rule.id]}</span>;
    primary = (
      <SlideToCommit
        compact={variant === "dock"}
        label="I'll trade this"
        onCommit={() => {
          const { completedNow } = rehearse(rule.id);
          if (completedNow) {
            sfx.success();
            actions.reward(rollReward("dayComplete"));
            actions.toast(`Full protocol: all ${activeRules(data).length} rules rehearsed`);
          }
        }}
      />
    );
    links = (
      <>
        {logLink}
        <TextLink onClick={() => actions.open({ type: "rehearse" })}>
          <Play className="mr-1 inline h-3.5 w-3.5" />
          Full rehearsal
        </TextLink>
      </>
    );
  } else if (move.kind === "check") {
    const { item } = move;
    key = `check-${item.id}`;
    eyebrow = `${PHASE_LABEL[item.phase]} checklist · ${move.done} of ${move.total} done`;
    title = item.text;
    primary = (
      <SlideToCommit
        compact={variant === "dock"}
        label="Done"
        onCommit={() => {
          const { phaseCompletedNow } = toggleCheck(item.id);
          if (phaseCompletedNow) {
            sfx.success();
            actions.reward(rollReward("phase"));
          }
        }}
      />
    );
    links = (
      <>
        <TextLink onClick={() => skip(item.id)}>Skip for now</TextLink>
        {logLink}
      </>
    );
  } else {
    const replay = replayCandidate(data);
    const unwritten = nextUnwritten(data);
    eyebrow = "Protocol complete";
    title = (
      <>
        That's today done. <span className="serif text-gradient">Close the charts.</span>
      </>
    );
    primary = (
      <Button variant="primary" size="xl" className="w-full" onClick={() => actions.wrapped()}>
        <Sparkles className="h-6 w-6" /> Your week, wrapped
      </Button>
    );
    links = (
      <>
        {replay && (
          <TextLink onClick={() => actions.open({ type: "replay" })}>
            <Repeat className="mr-1 inline h-3.5 w-3.5" />
            Replay a trade
          </TextLink>
        )}
        {unwritten && <TextLink onClick={() => actions.open({ type: "rule", ruleId: unwritten.id })}>Write rule {unwritten.n}</TextLink>}
        {logLink}
      </>
    );
  }

  const Icon = move.kind === "done" ? Check : ShieldCheck;

  return (
    <section
      aria-label="Your next move"
      className={cn(
        variant === "dock" ? "sticky bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] z-30 mt-auto" : "",
        "rim rounded-[32px]",
      )}
    >
      <div
        className={cn(
          "rounded-[inherit] border p-3 shadow-[0_24px_60px_-20px_rgb(20_0_40/0.55)] backdrop-blur-2xl",
          danger ? "border-bad/60 bg-solid/90" : "border-line bg-solid/85",
          variant === "card" && "p-6",
        )}
      >
        <div key={key} className="animate-rise">
          <p className={cn("flex items-center gap-2 px-1 text-[11px] font-semibold", danger ? "text-bad" : "text-accent-strong")}>
            <Icon className="h-3.5 w-3.5" /> {eyebrow}
          </p>
          {title && <p className={cn("mt-1 px-1 font-display font-bold leading-[1.15] tracking-tight", variant === "card" ? "text-3xl" : "line-clamp-2 text-lg")}>{title}</p>}
          <div className="mt-2.5">{primary}</div>
          <div className={cn("flex items-center justify-center gap-x-5", variant === "dock" && "-mb-1.5 [&>button]:min-h-8 [&>button]:text-[13px]")}>{links}</div>
        </div>
      </div>
    </section>
  );
}
