import { useState } from "react";
import { Check, Flame, Lock, PenLine, Play, Sparkles, Trophy } from "lucide-react";
import { useActions } from "../components/actions";
import { Button, Card, CardTitle, PageTitle, Segmented } from "../components/ui";
import { RULES, type Rule } from "../data/rules";
import { dayKey, fromKey, lastNDays } from "../lib/date";
import { activeRules, chainStreak, dayOf, dayStatus, fullStreak, isWritten, levelProgress, nextUnwritten, rehearsalCounts, type LevelProgress } from "../lib/protocol";
import { useData } from "../lib/store";
import { cn } from "../utils/cn";

const LEVEL_COLORS = [
  ["#ffd76b", "#ff7a1f"],
  ["#ff8fb8", "#f43f5e"],
  ["#c4a1ff", "#6d28d9"],
  ["#5eeaff", "#2563eb"],
  ["#8dffd0", "#059669"],
];
const gradient = (level: number) => `linear-gradient(135deg, ${LEVEL_COLORS[level - 1][0]}, ${LEVEL_COLORS[level - 1][1]})`;

export function Playbook() {
  const data = useData();
  const actions = useActions();
  const levels = levelProgress(data);
  const active = activeRules(data);
  const day = dayOf(data);
  const done = active.filter((r) => day.rehearsed.includes(r.id)).length;
  const written = RULES.filter((r) => isWritten(data, r.id)).length;
  const next = nextUnwritten(data);
  const [view, setView] = useState<"journey" | "list">("journey");

  const primary = active.length
    ? {
        label: done < active.length ? `Rehearse today · ${done}/${active.length}` : "Day complete · read again",
        run: () => actions.open({ type: "rehearse", read: done >= active.length }),
      }
    : next
      ? { label: "Write your first rule", run: () => actions.open({ type: "rule", ruleId: next.id }) }
      : null;

  return (
    <div className="flex min-h-[calc(100dvh-10.5rem)] flex-col lg:min-h-0">
      <PageTitle
        title="Your"
        accent="playbook"
        sub={`${written} of ${RULES.length} rules in your own words`}
        action={
          written < RULES.length && (
            <Button variant="outline" size="sm" onClick={() => actions.open({ type: "samples" })}>
              <Sparkles className="h-4 w-4 text-accent" /> Samples
            </Button>
          )
        }
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-4">
        <div className="space-y-3 lg:sticky lg:top-6">
          <Progress levels={levels} written={written} />
          <History />
          {primary && (
            <Button variant="primary" size="xl" className="hidden w-full lg:flex" onClick={primary.run}>
              <Play className="h-5 w-5 fill-current" /> {primary.label}
            </Button>
          )}
        </div>

        <div className="mt-4 lg:mt-0">
          <Segmented
            label="Playbook view"
            value={view}
            onChange={setView}
            options={[
              { value: "journey", label: "Journey" },
              { value: "list", label: "All rules" },
            ]}
          />
          <div key={view} className="mt-3 space-y-3">
            {view === "journey" ? <Journey levels={levels} /> : levels.map((l) => <RuleList key={l.n} level={l} />)}
            {!next && (
              <Card className="text-center">
                <Trophy className="mx-auto h-10 w-10 text-accent" />
                <p className="mt-2 font-display text-2xl font-extrabold">All {RULES.length} written.</p>
                <p className="text-sm text-muted">The best rules get rewritten after a bad day.</p>
                <Button variant="secondary" className="mt-3" onClick={() => actions.open({ type: "rule", ruleId: RULES[(new Date().getDate() * 7) % RULES.length].id })}>
                  Stress-test a rule
                </Button>
              </Card>
            )}
          </div>
        </div>
      </div>

      {primary && (
        <>
          <div className="h-4 shrink-0 lg:hidden" />
          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.6rem)] z-30 mt-auto lg:hidden">
            <Button variant="primary" size="xl" className="w-full" onClick={primary.run}>
              <Play className="h-5 w-5 fill-current" /> {primary.label}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Progress({ levels, written }: { levels: LevelProgress[]; written: number }) {
  const data = useData();
  return (
    <Card i={0} className="overflow-hidden">
      <div className="flex items-end justify-between">
        <p className="font-display text-6xl font-extrabold leading-none tracking-tighter">
          {written}
          <span className="text-2xl text-muted">/29</span>
        </p>
        <div className="flex gap-2">
          <Streak icon={<Flame className="h-4 w-4 fill-current" />} n={chainStreak(data)} label="chain" from="#ffd76b" to="#ff5c5c" />
          <Streak icon={<Check className="h-4 w-4" strokeWidth={3.5} />} n={fullStreak(data)} label="full" from="#8dffd0" to="#22c1c3" />
        </div>
      </div>
      <div className="mt-4 flex gap-1" aria-label={`${written} of 29 rules written`}>
        {levels.map((l) => (
          <span key={l.n} className="h-3 overflow-hidden rounded-full bg-surface-2" style={{ flex: l.rules.length }}>
            <span className="block h-full rounded-full transition-all duration-1000" style={{ width: `${(l.written / l.rules.length) * 100}%`, background: gradient(l.n) }} />
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">One rep keeps the chain. Every written rule makes a full day.</p>
    </Card>
  );
}

function Streak({ icon, n, label, from, to }: { icon: React.ReactNode; n: number; label: string; from: string; to: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl px-3 py-1.5 text-[#1f0d00]" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <span className="flex items-center gap-1 font-display text-xl font-extrabold tabular-nums">
        {icon}
        {n}
      </span>
      <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </div>
  );
}

function History() {
  const data = useData();
  const today = dayKey();
  const styles = {
    full: "bg-gradient-to-b from-[#ffd76b] to-[#ff6a3d] text-[#2a1000] shadow-[0_6px_16px_-6px_rgb(255_120_40/0.9)]",
    partial: "bg-accent-soft text-accent-strong ring-2 ring-inset ring-accent",
    pending: "border-2 border-dashed border-accent text-accent-strong",
    rest: "text-muted/50",
    missed: "bg-surface-2 text-muted",
  };
  return (
    <Card i={1}>
      <CardTitle aside={<span className="text-xs text-muted">{data.settings.weekendsOff ? "Weekends rest" : "Every day counts"}</span>}>Last 14 days</CardTitle>
      <ol className="mt-3 grid grid-cols-7 gap-1.5">
        {lastNDays(14, today).map((key, i) => {
          const status = dayStatus(data, key, today);
          const d = fromKey(key);
          return (
            <li
              key={key}
              title={`${d.toLocaleDateString()}: ${status}`}
              aria-label={`${d.toLocaleDateString()}: ${status === "partial" ? "showed up" : status}`}
              className={cn("animate-rise flex aspect-[3/4] flex-col items-center justify-center rounded-full text-[10px] font-bold leading-tight", styles[status])}
              style={{ ["--i" as string]: i / 5 }}
            >
              <span className="opacity-70">{d.toLocaleDateString([], { weekday: "narrow" })}</span>
              <span className="text-sm tabular-nums">{d.getDate()}</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const OFFSETS = [0, 62, 96, 62, 0, -62, -96, -62];
const STEP = 118;

function Journey({ levels }: { levels: LevelProgress[] }) {
  const data = useData();
  const actions = useActions();
  const day = dayOf(data);
  const nextRule = nextUnwritten(data);
  const toRehearse = activeRules(data).find((r) => !day.rehearsed.includes(r.id));

  return (
    <>
      {levels.map((level) => {
        const startIndex = level.rules[0].n - 1;
        const points = level.rules.map((_, i) => ({ x: 160 + OFFSETS[(startIndex + i) % OFFSETS.length], y: 40 + i * STEP }));
        const d = points
          .map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `C${points[i - 1].x} ${points[i - 1].y + STEP / 2} ${p.x} ${p.y - STEP / 2} ${p.x} ${p.y}`))
          .join(" ");
        return (
          <section key={level.n} aria-label={`Level ${level.n}: ${level.name}`}>
            <div className={cn("relative overflow-hidden rounded-[28px] p-4 text-white shadow-lg", !level.unlocked && "opacity-70 saturate-50")} style={{ background: gradient(level.n) }}>
              <span aria-hidden className="absolute -bottom-7 right-3 font-display text-[7rem] font-extrabold leading-none opacity-20">
                {level.n}
              </span>
              <p className="text-xs font-bold uppercase tracking-widest text-white/80">Level {level.n}</p>
              <p className="font-display text-2xl font-extrabold tracking-tight drop-shadow">{level.name}</p>
              <p className="flex items-center gap-1.5 text-sm font-medium text-white/90">
                {!level.unlocked && <Lock className="h-3.5 w-3.5" />}
                {level.unlocked ? `${level.written}/${level.rules.length} written · ${level.blurb}` : `Write all of Level ${level.n - 1} to unlock`}
              </p>
            </div>
            <div className="relative mx-auto my-2 w-[320px]" style={{ height: level.rules.length * STEP }}>
              <svg width="320" height={level.rules.length * STEP} className="absolute inset-0" aria-hidden>
                <path d={d} fill="none" stroke="var(--ink)" strokeOpacity="0.14" strokeWidth="10" strokeLinecap="round" />
                <path d={d} fill="none" stroke={LEVEL_COLORS[level.n - 1][1]} strokeOpacity={level.unlocked ? 0.7 : 0.2} strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
              </svg>
              {level.rules.map((rule, i) => (
                <Node
                  key={rule.id}
                  rule={rule}
                  x={points[i].x}
                  y={points[i].y}
                  unlocked={level.unlocked}
                  text={data.rules[rule.id]}
                  rehearsed={day.rehearsed.includes(rule.id)}
                  bubble={rule.id === nextRule?.id ? "Write me" : rule.id === toRehearse?.id ? "Rehearse" : undefined}
                  onClick={() => {
                    if (!level.unlocked) return actions.toast(`Finish Level ${level.n - 1} to unlock`);
                    if (rule.id === toRehearse?.id) return actions.open({ type: "rehearse" });
                    actions.open({ type: "rule", ruleId: rule.id });
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Node({ rule, x, y, unlocked, text, rehearsed, bubble, onClick }: { rule: Rule; x: number; y: number; unlocked: boolean; text?: string; rehearsed: boolean; bubble?: string; onClick: () => void }) {
  const status = !unlocked ? "locked" : !text ? "unwritten" : rehearsed ? "done" : "written";
  return (
    <div className="absolute flex w-32 flex-col items-center" style={{ left: x - 64, top: y - 34 }}>
      {bubble && (
        <span aria-hidden className="animate-float absolute -top-7 z-10 rounded-full bg-ink px-3 py-1 text-[11px] font-extrabold text-bg shadow-lg">
          {bubble}
        </span>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={`Rule ${rule.n}: ${rule.title}. ${status === "done" ? "Rehearsed today" : status === "written" ? "Written" : status === "locked" ? "Locked" : "Not written yet"}`}
        className={cn(
          "relative grid h-[68px] w-[68px] place-items-center rounded-full font-display text-xl font-extrabold transition active:translate-y-1 active:shadow-none",
          status === "done" && "bg-gradient-to-br from-[#8dffd0] to-[#10b981] text-[#02261a] shadow-[0_7px_0_#057a55]",
          status === "written" && "text-white",
          status === "unwritten" && "border-[3px] border-dashed bg-solid text-ink shadow-[0_6px_0_var(--line)]",
          status === "locked" && "bg-surface-2 text-muted shadow-[0_6px_0_var(--line)]",
        )}
        style={
          status === "written"
            ? { background: gradient(rule.level), boxShadow: `0 7px 0 ${LEVEL_COLORS[rule.level - 1][1]}99` }
            : status === "unwritten"
              ? { borderColor: LEVEL_COLORS[rule.level - 1][1] }
              : undefined
        }
      >
        {bubble && <span aria-hidden className="animate-ping-soft absolute inset-0 rounded-full border-4" style={{ borderColor: LEVEL_COLORS[rule.level - 1][1] }} />}
        {status === "done" ? <Check className="h-8 w-8" strokeWidth={4} /> : status === "locked" ? <Lock className="h-5 w-5" /> : status === "unwritten" ? <PenLine className="h-6 w-6" /> : rule.n}
      </button>
      <span className={cn("mt-2.5 max-w-28 text-center text-[11px] font-bold leading-tight", status === "locked" && "text-muted")}>{rule.title}</span>
    </div>
  );
}

function RuleList({ level }: { level: LevelProgress }) {
  const data = useData();
  const actions = useActions();
  const day = dayOf(data);
  const counts = rehearsalCounts(data);
  const previous = levelProgress(data)[level.n - 2];
  const nextRule = nextUnwritten(data);
  return (
    <Card className={cn("overflow-hidden !p-0", !level.unlocked && "opacity-75")}>
      <div className="flex items-center gap-3 p-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl font-display text-lg font-extrabold text-white" style={{ background: gradient(level.n) }}>
          {level.unlocked ? level.n : <Lock className="h-4 w-4" />}
        </span>
        <span className="flex-1">
          <span className="block font-display font-bold">{level.name}</span>
          <span className="text-xs text-muted">{level.blurb}</span>
        </span>
        <span className="text-sm font-bold tabular-nums">
          {level.written}/{level.rules.length}
        </span>
      </div>
      <div className="border-t border-line px-4 pb-2">
        {level.unlocked ? (
          <ul className="divide-y divide-line">
            {level.rules.map((rule) => {
              const text = data.rules[rule.id];
              const rehearsed = day.rehearsed.includes(rule.id);
              return (
                <li key={rule.id}>
                  <button type="button" onClick={() => actions.open({ type: "rule", ruleId: rule.id })} className="flex min-h-14 w-full items-start gap-3 py-2.5 text-left">
                    <span
                      className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums", rehearsed ? "bg-gradient-to-br from-[#8dffd0] to-[#10b981] text-[#02261a]" : "bg-surface-2 text-muted")}
                      aria-label={rehearsed ? "Rehearsed today" : undefined}
                    >
                      {rehearsed ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : rule.n}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-muted">
                        {rule.title}
                        {text && counts[rule.id] ? <span className="font-medium"> · rehearsed {counts[rule.id]}×</span> : null}
                      </span>
                      {text ? <span className="serif line-clamp-2 text-lg leading-snug">{text}</span> : <span className="text-sm text-muted">{rule.question}</span>}
                    </span>
                    {!text && <PenLine className="mt-1 h-4 w-4 shrink-0 text-accent" />}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="py-3 text-center">
            <p className="text-sm">
              Write {previous.rules.length - previous.written} more in <span className="font-bold">{previous.name}</span> to unlock.
            </p>
            {nextRule && (
              <Button variant="secondary" className="mt-2" onClick={() => actions.open({ type: "rule", ruleId: nextRule.id })}>
                Write rule {nextRule.n}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
