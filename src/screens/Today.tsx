import { useEffect, useState } from "react";
import { Calculator, Check, ChevronRight, OctagonX, Plus, ShieldCheck, Sparkles, Wind, type LucideIcon } from "lucide-react";
import { useActions, useIsDesktop, useNow } from "../components/actions";
import { CountUp, Rings } from "../components/motion";
import { NextMove } from "../components/NextMove";
import { Orb } from "../components/Orb";
import { SessionClock } from "../components/SessionClock";
import { SwipeRow } from "../components/TradeRow";
import { Button, Card, CardTitle, Segmented, TextLink } from "../components/ui";
import { CHECKLIST, PHASE_LABEL } from "../data/checklist";
import { reminders } from "../data/notifications";
import { confetti } from "../lib/confetti";
import { dayKey, fmtCountdown, hm, isWeekend, lastNDays } from "../lib/date";
import { hasDemo, removeDemo } from "../lib/demo";
import { ringsClosed, ringsFor, scoreLabel, vibeFor, type Rings as RingsData, type VibeState } from "../lib/discipline";
import { currentPhase, dayOf, evaluateLimits, fmtR, replayCandidate, tradesOn, type LimitState } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { sfx } from "../lib/sound";
import { dismissTip, setCelebrated, toggleCheck, useData } from "../lib/store";
import type { Phase, Settings } from "../types";
import { cn } from "../utils/cn";

export function Today({ onReview }: { onReview: () => void }) {
  const data = useData();
  const actions = useActions();
  const desktop = useIsDesktop();
  const now = useNow(data.cooldown ? 1000 : 30_000);
  const today = dayKey(now);
  const limits = evaluateLimits(tradesOn(data, today), data.settings);
  const phase = currentPhase(data.settings, new Date(now));
  const resting = data.settings.weekendsOff && isWeekend(today);
  const rings = ringsFor(data, today, new Date(now));
  const state = vibeFor(data, now);
  const closed = ringsClosed(rings);

  // Closing all three rings is the day's big moment, celebrated once.
  useEffect(() => {
    if (!closed || data.memory.celebrated === today) return;
    setCelebrated(today);
    confetti();
    sfx.success();
    actions.toast("All three rings closed. Locked in.");
  }, [closed, today, data.memory.celebrated, actions]);

  const [hello, accent] = limits.tripped
    ? ["Step away,", "champion"]
    : resting
      ? ["Rest day,", "recharge"]
      : phase === "pre"
        ? ["Good morning,", data.profile?.name ?? "Trader"]
        : phase === "in"
          ? ["Stay sharp,", data.profile?.name ?? "Trader"]
          : ["Debrief time,", data.profile?.name ?? "Trader"];

  const hero = <Hero rings={rings} state={state} />;
  const limitsRow = <Limits limits={limits} s={data.settings} />;

  return (
    <div className="flex min-h-[calc(100dvh-10.5rem)] flex-col lg:min-h-0">
      <header className="animate-rise mb-3">
        <p className="text-sm font-medium text-muted">{new Date(now).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="font-display text-[2rem] font-extrabold leading-[0.95] tracking-[-0.035em] lg:text-5xl">
          {hello} <span className="serif text-gradient text-[1.1em] tracking-normal">{accent}</span>
        </h1>
      </header>

      {limits.tripped && <StopBanner limits={limits} rules={data.rules} />}

      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4">
        <div className="space-y-3 lg:space-y-4">
          {hero}
          {!desktop && limitsRow}
          {!desktop && <Tools now={now} />}
          {desktop && <SessionClock i={2} />}
          {desktop && <Tips onReview={onReview} />}
        </div>
        <div className="mt-3 space-y-3 lg:mt-0 lg:space-y-4">
          {desktop && <NextMove variant="card" />}
          {desktop && limitsRow}
          {desktop && <Tools now={now} />}
          {!desktop && <SessionClock i={3} />}
          {!desktop && <Tips onReview={onReview} />}
          <TradesToday />
          <Checklist phase={phase} />
        </div>
      </div>

      {!desktop && (
        <>
          <div className="h-4 shrink-0" />
          <NextMove variant="dock" />
        </>
      )}
    </div>
  );
}

function Hero({ rings, state }: { rings: RingsData; state: VibeState }) {
  const actions = useActions();
  const legend = [
    { name: "Mind", note: rings.mindLabel, dot: "bg-gradient-to-br from-[#ffd76b] to-[#ff8a1f]" },
    { name: "Routine", note: rings.routineLabel, dot: "bg-gradient-to-br from-[#ff6cb0] to-[#9b6bff]" },
    { name: "Control", note: rings.controlLabel, dot: "bg-gradient-to-br from-[#38e1ff] to-[#2ff0a8]" },
  ];
  return (
    <Card i={0} className="relative overflow-hidden">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => actions.open({ type: "vibe" })} className="flex min-h-9 items-center gap-2 rounded-full bg-surface-2 pl-3 pr-2 text-sm font-bold">
          <span className="relative grid h-2.5 w-2.5 place-items-center">
            <span className="animate-ping-soft absolute h-2.5 w-2.5 rounded-full bg-[var(--a1)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--a1)]" />
          </span>
          {state.label}
          <ChevronRight className="h-4 w-4 text-muted" />
        </button>
        <span className="text-xs font-semibold text-muted">{scoreLabel(rings.score)}</span>
      </div>
      <button type="button" aria-label={`Discipline score ${rings.score}. Open your state`} onClick={() => actions.open({ type: "vibe" })} className="mx-auto mt-2 block rounded-full">
        <Rings values={[rings.mind, rings.routine, rings.control]} size={232} stroke={12}>
          <div className="relative grid place-items-center">
            <Orb vibe={state.vibe} size={138} />
            <div className="absolute inset-0 grid place-content-center text-center text-white [text-shadow:0_2px_14px_rgb(30_0_40/0.65)]">
              <span className="font-display text-5xl font-extrabold leading-none tracking-tighter tabular-nums">
                <CountUp value={rings.score} />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-90">score</span>
            </div>
          </div>
        </Rings>
      </button>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {legend.map((l) => (
          <li key={l.name} className="rounded-2xl bg-surface-2/70 px-2 py-2 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs font-bold">
              <span className={cn("h-2.5 w-2.5 rounded-full", l.dot)} /> {l.name}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-muted">{l.note}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function StopBanner({ limits, rules }: { limits: LimitState; rules: Record<string, string> }) {
  const actions = useActions();
  const ruleFor = { loss: "L3-2", trades: "L3-3", target: "L3-4", streak: "L3-5" } as const;
  const quote = limits.trips.map((t) => rules[ruleFor[t.key]]).find(Boolean);
  return (
    <div role="alert" className="animate-pop relative mb-3 overflow-hidden rounded-[30px] bg-gradient-to-br from-[#ff1f4b] via-[#c8003c] to-[#6b0020] p-5 text-white shadow-[0_20px_50px_-16px_rgb(255_20_70/0.8)] lg:mb-4">
      <div aria-hidden className="hazard absolute inset-0 opacity-60" />
      <div className="relative flex items-center gap-4">
        <OctagonX className="h-11 w-11 shrink-0" strokeWidth={2.2} />
        <div className="min-w-0">
          <p className="font-display text-3xl font-extrabold leading-none tracking-tight">STOP TRADING</p>
          <p className="mt-1.5 text-sm font-medium text-white/90">{limits.trips.map((t) => t.text).join(" · ")}</p>
        </div>
      </div>
      {quote && <p className="serif relative mt-3 text-xl leading-snug">“{quote}”</p>}
      <button type="button" onClick={actions.breathe} className="relative mt-3 flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#8a0028]">
        <Wind className="h-4 w-4" /> Breathe it out
      </button>
    </div>
  );
}

function Limits({ limits, s }: { limits: LimitState; s: Settings }) {
  const hit = (k: string) => limits.trips.some((t) => t.key === k);
  const span = s.maxLossR + s.targetR;
  const pos = Math.min(1, Math.max(0, (limits.netR + s.maxLossR) / span));
  const zero = s.maxLossR / span;
  const tile = (bad: boolean) => cn("glass rounded-[24px] px-3 py-3", bad && "border-bad/70 !bg-bad-soft");
  const segments = (used: number, max: number, bad: boolean) => (
    <div className="mt-2 flex gap-1" aria-hidden>
      {Array.from({ length: Math.min(max, 8) }, (_, i) => (
        <span
          key={i}
          className={cn("h-2.5 flex-1 rounded-full transition-all duration-700", i < used ? (bad ? "bg-gradient-to-r from-[#ff5d7e] to-[#e8103f]" : "bg-gradient-to-r from-[#ffd76b] to-[#ff7a45]") : "bg-surface-2")}
        />
      ))}
    </div>
  );
  const netHit = hit("loss") || hit("target");
  return (
    <div className="animate-rise grid grid-cols-3 gap-2" style={{ ["--i" as string]: 1 }} aria-label="Daily limits">
      <div className={tile(hit("trades"))}>
        <p className="text-[11px] font-semibold text-muted">Trades</p>
        <p className="font-display text-3xl font-extrabold tabular-nums">
          {limits.count}
          <span className="text-base text-muted">/{s.maxTrades}</span>
        </p>
        {segments(limits.count, s.maxTrades, hit("trades"))}
      </div>
      <div className={tile(netHit && limits.netR < 0)}>
        <p className="text-[11px] font-semibold text-muted">Net R</p>
        <p className={cn("font-display text-3xl font-extrabold tabular-nums", limits.netR > 0 ? "text-good" : limits.netR < 0 ? "text-bad" : "")}>{fmtR(limits.netR)}</p>
        <div className="relative mt-2 h-2.5 rounded-full bg-surface-2" aria-label={`Net R between ${fmtR(-s.maxLossR)} and ${fmtR(s.targetR)}`}>
          <span
            className={cn("absolute inset-y-0 rounded-full transition-all duration-700", limits.netR < 0 ? "bg-gradient-to-l from-[#ff5d7e] to-[#e8103f]" : "bg-gradient-to-r from-[#12c98a] to-[#45e3ff]")}
            style={{ left: `${Math.min(pos, zero) * 100}%`, width: `${Math.abs(pos - zero) * 100}%` }}
          />
          <span className="absolute -top-0.5 h-3.5 w-0.5 rounded-full bg-muted" style={{ left: `${zero * 100}%` }} />
        </div>
        <p className="mt-0.5 flex justify-between text-[9px] tabular-nums text-muted">
          <span>{fmtR(-s.maxLossR)}</span>
          <span>{fmtR(s.targetR)}</span>
        </p>
      </div>
      <div className={tile(hit("streak"))}>
        <p className="text-[11px] font-semibold text-muted">Loss streak</p>
        <p className="font-display text-3xl font-extrabold tabular-nums">
          {limits.lossStreak}
          <span className="text-base text-muted">/{s.maxConsecLosses}</span>
        </p>
        {segments(limits.lossStreak, s.maxConsecLosses, hit("streak") || limits.lossStreak >= s.maxConsecLosses)}
      </div>
    </div>
  );
}

function Tool({ icon: Icon, title, sub, gradient, onClick }: { icon: LucideIcon; title: string; sub: string; gradient: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("group relative flex min-h-[6.5rem] flex-col justify-end overflow-hidden rounded-[26px] bg-gradient-to-br p-4 text-left text-white shadow-lg transition active:scale-95", gradient)}>
      <Icon aria-hidden className="absolute -right-3 -top-3 h-20 w-20 opacity-20 transition duration-500 group-hover:rotate-12 group-hover:scale-110" />
      <Icon className="mb-auto h-6 w-6 drop-shadow" />
      <span className="mt-2 font-display text-lg font-extrabold leading-tight tracking-tight drop-shadow">{title}</span>
      <span className="text-xs font-medium text-white/85 tabular-nums">{sub}</span>
    </button>
  );
}

function Tools({ now }: { now: number }) {
  const data = useData();
  const actions = useActions();
  const running = Boolean(data.cooldown && data.cooldown.endsAt > now);
  const survived = data.urges.filter((u) => u.outcome === "resisted").length;
  const risk = (data.settings.balance * data.settings.riskPct) / 100;
  return (
    <div className="animate-rise grid grid-cols-2 gap-2 lg:grid-cols-4" style={{ ["--i" as string]: 2 }}>
      <Tool icon={ShieldCheck} title="The Gate" sub="Grade it before you click" gradient="from-[#f97316] via-[#f04452] to-[#d61f72]" onClick={() => actions.open({ type: "gate" })} />
      <Tool
        icon={Wind}
        title="Breathe"
        sub={running ? `${fmtCountdown(data.cooldown!.endsAt - now)} left` : survived ? `${survived} urges survived` : `${data.settings.cooldownMin}-min reset`}
        gradient="from-[#0ea5e9] via-[#4f6ef7] to-[#6d28d9]"
        onClick={actions.breathe}
      />
      <Tool icon={Calculator} title="Lot size" sub={`Risking ${risk.toLocaleString(undefined, { maximumFractionDigits: 0 })} per trade`} gradient="from-[#8b5cf6] via-[#c026d3] to-[#f43f8e]" onClick={() => actions.open({ type: "calculator" })} />
      <Tool icon={Sparkles} title="Wrapped" sub="Your week in stories" gradient="from-[#059669] via-[#0d9488] to-[#0284c7]" onClick={actions.wrapped} />
    </div>
  );
}

function Tips({ onReview }: { onReview: () => void }) {
  const data = useData();
  const today = dayKey();
  const unreviewed = data.trades.filter((t) => t.followedPlan === null && dayKey(t.ts) !== today).length;

  const pre = reminders(data).find((r) => r.id === "pre");
  const marketDays = lastNDays(9).filter((k) => !isWeekend(k)).slice(-5);
  const early = pre ? marketDays.filter((k) => data.opens[k] !== undefined && data.opens[k] < pre.minutes).length : 0;
  const hasNudge = data.settings.notifications || data.dismissedTips.includes("ics");
  const graduate = pre && hasNudge && early >= 4 && !data.dismissedTips.includes("keep-pre");

  return (
    <>
      {graduate && (
        <Card className="rim">
          <p className="font-display text-lg font-bold">You beat your reminder {early} of the last 5 days</p>
          <p className="mt-0.5 text-sm text-muted">You opened before {hm(pre.minutes)} on your own. The habit is yours now.</p>
          <div className="mt-3 flex gap-2">
            <Button variant="primary" size="sm" onClick={() => dismissTip("mute-pre")}>
              Retire the morning nudge
            </Button>
            <Button variant="ghost" size="sm" onClick={() => dismissTip("keep-pre")}>
              Keep it
            </Button>
          </div>
        </Card>
      )}
      {unreviewed > 0 && (
        <Card className="flex items-center justify-between gap-3 py-3">
          <p className="text-sm">
            <span className="font-bold">{unreviewed}</span> past {unreviewed === 1 ? "trade needs" : "trades need"} a yes or no on the plan.
          </p>
          <Button variant="primary" size="sm" onClick={onReview}>
            Review
          </Button>
        </Card>
      )}
      {hasDemo(data) && (
        <Card className="flex items-center justify-between gap-3 !py-2.5">
          <p className="text-xs text-muted">✨ You're exploring demo data.</p>
          <TextLink onClick={removeDemo}>Remove it</TextLink>
        </Card>
      )}
    </>
  );
}

function TradesToday() {
  const data = useData();
  const actions = useActions();
  const trades = tradesOn(data).reverse();
  return (
    <Card i={4} className="pb-2">
      <CardTitle
        aside={
          <Button variant="secondary" size="sm" onClick={() => actions.open({ type: "trade" })}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        }
      >
        Today's trades
      </CardTitle>
      {trades.length ? (
        <ul className="mt-1 divide-y divide-line">
          {trades.map((t) => (
            <li key={t.id}>
              <SwipeRow trade={t} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted">No trades yet. Not trading is a position too. 🧘</p>
      )}
    </Card>
  );
}

function Checklist({ phase }: { phase: Phase }) {
  const data = useData();
  const actions = useActions();
  const day = dayOf(data);
  const [segment, setSegment] = useState<Phase>(phase);
  const items = CHECKLIST.filter((c) => c.phase === segment);
  const doneIn = (p: Phase) => CHECKLIST.filter((c) => c.phase === p && day.checks.includes(c.id)).length;
  const totalIn = (p: Phase) => CHECKLIST.filter((c) => c.phase === p).length;
  const order: Phase[] = ["pre", "in", "post"];
  const nextPhase = order.find((p) => p !== segment && doneIn(p) < totalIn(p));

  return (
    <Card i={5}>
      <CardTitle aside={<span className="text-sm font-bold tabular-nums text-muted">{day.checks.length}/14</span>}>Daily checklist</CardTitle>
      <Segmented<Phase>
        label="Checklist phase"
        className="mt-3"
        value={segment}
        onChange={setSegment}
        options={order.map((p) => ({
          value: p,
          label: (
            <>
              <span className="block text-xs">{PHASE_LABEL[p]}</span>
              <span className={cn("block text-[11px] tabular-nums", doneIn(p) === totalIn(p) ? "text-good" : "text-muted")}>
                {doneIn(p)}/{totalIn(p)}
              </span>
            </>
          ),
        }))}
      />
      <ul key={segment} className="mt-2">
        {items.map((c, i) => {
          const on = day.checks.includes(c.id);
          return (
            <li key={c.id} className="animate-rise" style={{ ["--i" as string]: i / 2 }}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => {
                  sfx.tap();
                  navigator.vibrate?.(6);
                  if (toggleCheck(c.id).phaseCompletedNow) {
                    sfx.success();
                    actions.reward(rollReward("phase"));
                  }
                }}
                className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left"
              >
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition duration-300",
                    on ? "scale-110 border-transparent bg-gradient-to-br from-[#ff6cb0] to-[#9b6bff] text-white shadow-[0_4px_14px_-4px_rgb(160_90_255/0.9)]" : "border-line",
                  )}
                >
                  {on && <Check className="animate-pop h-4 w-4" strokeWidth={3.5} />}
                </span>
                <span className={cn("text-sm font-medium transition", on && "text-muted line-through decoration-2")}>{c.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {doneIn(segment) === totalIn(segment) && (
        <div className="mt-2 rounded-2xl bg-good/10 p-3 text-center">
          <p className="text-sm font-bold text-good">{PHASE_LABEL[segment]} complete ✓</p>
          {nextPhase ? (
            <TextLink onClick={() => setSegment(nextPhase)}>Look ahead to {PHASE_LABEL[nextPhase].toLowerCase()}</TextLink>
          ) : replayCandidate(data) ? (
            <TextLink onClick={() => actions.open({ type: "replay" })}>All three done. Replay a trade</TextLink>
          ) : (
            <TextLink onClick={() => actions.open({ type: "rehearse", read: true })}>All three done. Read your playbook</TextLink>
          )}
        </div>
      )}
    </Card>
  );
}
