import { useState, type ReactNode } from "react";
import { ChartLine, Copy, Download, Ghost, Play, Sparkles } from "lucide-react";
import { useActions } from "../components/actions";
import { DnaRadar, Donut, FutureLab, GhostChart, TimingBars, WeekBars } from "../components/Charts";
import { HoloCard, LockedCard } from "../components/HoloCard";
import { CountUp } from "../components/motion";
import { Button, Card, CardTitle, EmptyState, PageTitle, TextLink } from "../components/ui";
import { ghostTrader, timing } from "../lib/analysis";
import { dayKey } from "../lib/date";
import { loadDemo } from "../lib/demo";
import { dnaFor } from "../lib/discipline";
import { download } from "../lib/files";
import { computeXP, fmtR, rankFor, round2 } from "../lib/protocol";
import { computeInsights, computeStats, type Stats as StatsData } from "../lib/stats";
import { renderStatsImage } from "../lib/statsImage";
import { useData } from "../lib/store";
import { cn } from "../utils/cn";

export function Stats({ onReview }: { onReview: () => void }) {
  const data = useData();
  const actions = useActions();
  const s = computeStats(data.trades);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageTitle
        title="Your"
        accent="edge"
        sub="Process first. Results follow."
        action={
          <Button variant="primary" onClick={actions.wrapped}>
            <Play className="h-4 w-4 fill-current" /> Wrapped
          </Button>
        }
      />
      {!s.total ? (
        <div className="space-y-3">
          <EmptyState icon={<ChartLine className="h-7 w-7" />} title="Your curve starts with one trade" body="Log a result in R to unlock the ghost trader, your trader DNA and the Future Lab.">
            <Button variant="primary" size="lg" onClick={() => actions.open({ type: "trade" })}>
              Log a trade
            </Button>
            <Button variant="secondary" onClick={loadDemo}>
              Preview with demo data
            </Button>
          </EmptyState>
          <Vault />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <NetHero s={s} />
          <Donuts s={s} onReview={onReview} />
          <GhostCard />
          <Comparison s={s} />
          <Week s={s} />
          <DnaCard />
          <Card i={5}>
            <CardTitle aside={<span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">600 futures</span>}>Future Lab</CardTitle>
            <p className="text-xs text-muted">Your next 60 trades, re-dealt from your own history.</p>
            <FutureLab trades={data.trades} />
          </Card>
          <Timing />
          <Patterns />
          <div className="lg:col-span-2">
            <Vault />
          </div>
          <Share s={s} />
        </div>
      )}
    </div>
  );
}

function NetHero({ s }: { s: StatsData }) {
  const values = [0, ...s.curve.map((p) => p.cum)];
  const min = Math.min(...values);
  const max = Math.max(...values, 1);
  const line = values.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, values.length - 1)) * 300},${70 - ((v - min) / (max - min || 1)) * 60}`).join("");
  return (
    <div className="animate-rise relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#f2660a] via-[#f0316f] to-[#6d28d9] p-5 text-white shadow-[0_24px_60px_-24px_rgb(255_61_129/0.8)]">
      <span aria-hidden className="skeleton-shine absolute inset-0 opacity-30" />
      <p className="relative text-sm font-semibold text-white/80">Net result</p>
      <p className="relative font-display text-7xl font-extrabold leading-none tracking-tighter tabular-nums">
        <CountUp value={s.netR} format={(v) => fmtR(Math.round(v * 10) / 10)} />
      </p>
      <svg viewBox="0 0 300 76" preserveAspectRatio="none" className="relative mt-3 h-20 w-full" aria-hidden>
        <path d={`${line} L300,76 L0,76Z`} fill="white" fillOpacity="0.16" />
        <path d={line} fill="none" stroke="white" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <dl className="relative mt-2 grid grid-cols-3 gap-2 text-center">
        {[
          ["Trades", String(s.total)],
          ["W · L · BE", `${s.wins}·${s.losses}·${s.breakeven}`],
          ["Per trade", fmtR(round2(s.netR / s.total))],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/15 py-2 backdrop-blur">
            <dt className="text-[11px] font-semibold text-white/75">{k}</dt>
            <dd className="font-display text-lg font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Donuts({ s, onReview }: { s: StatsData; onReview: () => void }) {
  const item = (title: string, value: number | null, from: string, to: string, sub: ReactNode) => (
    <Card className="flex flex-1 items-center gap-4 !p-4">
      <Donut value={value} from={from} to={to} label={title} />
      <div className="min-w-0">
        <p className="font-display text-lg font-bold">{title}</p>
        <div className="text-xs text-muted">{sub}</div>
      </div>
    </Card>
  );
  return (
    <div className="animate-rise flex flex-col gap-3" style={{ ["--i" as string]: 1 }}>
      {item("Win rate", s.winRate, "#2ff0a8", "#45e3ff", "Wins ÷ all trades")}
      {item(
        "Plan followed",
        s.followedPct,
        "#ffd76b",
        "#ff4f8b",
        s.unanswered ? (
          <TextLink className="min-h-0 px-0 text-xs text-accent-strong" onClick={onReview}>
            {s.unanswered} unreviewed →
          </TextLink>
        ) : (
          "All trades reviewed"
        ),
      )}
    </div>
  );
}

function GhostCard() {
  const data = useData();
  const ghost = ghostTrader(data);
  const better = ghost.gap > 0;
  return (
    <Card i={2} className="rim lg:col-span-2">
      <CardTitle
        aside={
          <span className="flex items-center gap-1.5 rounded-full bg-good/15 px-3 py-1 text-xs font-bold text-good">
            <Ghost className="h-3.5 w-3.5" /> Ghost trader
          </span>
        }
      >
        You vs. disciplined you
      </CardTitle>
      <p className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight">
        {ghost.skipped === 0 ? (
          <>You and your ghost are identical. No rule breaks. 👻</>
        ) : better ? (
          <>
            Breaking your rules cost you <span className="text-gradient">{fmtR(ghost.gap).replace("+", "")}</span>.
          </>
        ) : (
          <>Your rule breaks happened to pay {fmtR(-ghost.gap)}. Luck, not edge.</>
        )}
      </p>
      <p className="text-xs text-muted">
        The ghost takes only your on-plan trades and stops when a limit trips. It skipped {ghost.skipped} {ghost.skipped === 1 ? "trade" : "trades"}.
      </p>
      <div className="mt-2 flex gap-4 text-xs font-semibold">
        <span className="flex items-center gap-1.5">
          <i className="h-1.5 w-5 rounded-full bg-gradient-to-r from-[#ffb020] to-[#ff4f8b]" /> You {fmtR(ghost.you)}
        </span>
        <span className="flex items-center gap-1.5 text-good">
          <i className="h-0 w-5 border-t-2 border-dashed border-good" /> Ghost {fmtR(ghost.ghost)}
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <i className="h-2 w-2 rotate-45 bg-bad" /> rule break
        </span>
      </div>
      <div className="mt-2">
        <GhostChart points={ghost.points} />
      </div>
    </Card>
  );
}

function Comparison({ s }: { s: StatsData }) {
  const scale = Math.max(0.5, Math.abs(s.avgFollowed ?? 0), Math.abs(s.avgBroke ?? 0));
  const rows = [
    { label: "Following the plan", value: s.avgFollowed, n: s.followedCount },
    { label: "Breaking the plan", value: s.avgBroke, n: s.brokeCount },
  ];
  return (
    <Card i={3}>
      <CardTitle>Plan vs. impulse</CardTitle>
      <p className="text-xs text-muted">Average R per trade</p>
      <div className="mt-3 space-y-3">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex items-end justify-between">
              <span className="text-sm font-semibold">
                {r.label} <span className="text-xs font-normal text-muted">({r.n})</span>
              </span>
              <span className={cn("font-display text-3xl font-extrabold tabular-nums", r.value === null ? "text-muted" : r.value >= 0 ? "text-good" : "text-bad")}>
                {r.value === null ? "–" : fmtR(r.value)}
              </span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-surface-2">
              {r.value !== null && (
                <div
                  className={cn("h-full rounded-full transition-all duration-1000", r.value >= 0 ? "bg-gradient-to-r from-[#12c98a] to-[#45e3ff]" : "bg-gradient-to-r from-[#ff5d7e] to-[#e8103f]")}
                  style={{ width: `${Math.max(4, (Math.abs(r.value) / scale) * 100)}%` }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Week({ s }: { s: StatsData }) {
  const trades = s.week.reduce((a, d) => a + d.count, 0);
  const breaks = s.week.reduce((a, d) => a + d.breaks, 0);
  const net = s.week.reduce((a, d) => a + d.netR, 0);
  return (
    <Card i={4}>
      <CardTitle aside={<span className="text-xs tabular-nums text-muted">{`${trades} ${trades === 1 ? "trade" : "trades"} · ${fmtR(net)} · ${breaks} ${breaks === 1 ? "break" : "breaks"}`}</span>}>Last 7 days</CardTitle>
      <div className="mt-3">
        <WeekBars week={s.week} />
      </div>
    </Card>
  );
}

function DnaCard() {
  const data = useData();
  const dna = dnaFor(data);
  return (
    <Card i={5} className="text-center">
      <p className="text-xs font-semibold text-muted">Your trader DNA · last 30 days</p>
      <p className="serif text-gradient mt-1 text-5xl leading-none">{dna.name}</p>
      <p className="mt-1 text-sm">{dna.tagline}</p>
      <div className="mt-2">
        <DnaRadar values={dna.values} size={260} />
      </div>
      <p className="mt-1 rounded-2xl bg-surface-2 px-3 py-2 text-sm">
        <span className="font-bold">Level up:</span> {dna.tip}
      </p>
    </Card>
  );
}

function Timing() {
  const data = useData();
  const t = timing(data.trades);
  return (
    <Card i={6}>
      <CardTitle>When you trade best</CardTitle>
      <p className="mb-2 text-xs text-muted">Average R by session</p>
      <TimingBars rows={t.sessions} />
      <p className="mb-2 mt-4 text-xs text-muted">Average R by weekday</p>
      <TimingBars rows={t.weekdays} />
    </Card>
  );
}

function Patterns() {
  const data = useData();
  const insights = computeInsights(data);
  const reviewed = data.trades.filter((t) => t.followedPlan !== null && t.mood).length;
  return (
    <Card i={7}>
      <CardTitle>Patterns we spotted</CardTitle>
      <ul className="mt-2 space-y-2">
        {insights.map((i, n) => (
          <li key={i.title} className="flex gap-3 rounded-2xl bg-surface-2 p-3">
            <span className="text-2xl" aria-hidden>
              {["💸", "🧠", "🎯", "🔗", "🛡️"][n % 5]}
            </span>
            <span>
              <span className="block text-sm font-bold">{i.title}</span>
              <span className="text-sm text-muted">{i.body}</span>
            </span>
          </li>
        ))}
      </ul>
      {reviewed < 8 && (
        <div className="mt-2 rounded-2xl border border-dashed border-line p-3">
          <p className="text-sm font-semibold">Mood patterns sharpen at 8 tagged trades</p>
          <div className="mt-2 h-2 rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gradient-to-r from-[#ffc24b] to-[#ff5c93]" style={{ width: `${(reviewed / 8) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">{8 - reviewed} to go. Tag mood and plan when you log.</p>
        </div>
      )}
      {!insights.length && reviewed >= 8 && <p className="mt-2 text-sm text-muted">No clear pattern yet. Keep tagging honestly.</p>}
    </Card>
  );
}

function Vault() {
  const data = useData();
  const actions = useActions();
  const [all, setAll] = useState(false);
  const xp = computeXP(data);
  const rank = rankFor(xp);
  const cards = all ? data.vault : data.vault.slice(0, 4);
  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-muted">Rank</p>
          <p className="font-display text-4xl font-extrabold tracking-tight">
            <span className="text-gradient">{rank.current.name}</span>
          </p>
        </div>
        <p className="text-right text-xs text-muted">
          {xp} process points{rank.next ? ` · ${rank.next.min - xp} to ${rank.next.name}` : ""}
          <br />
          Never earned from profit
        </p>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-gradient-to-r from-[#ffd76b] via-[#ff5c93] to-[#8b5cf6] transition-all duration-1000" style={{ width: `${rank.progress * 100}%` }} />
      </div>
      <h3 className="mt-5 font-display text-lg font-bold">Vault · {data.vault.length} cards</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cards.map((c) => (
          <HoloCard key={c.id} card={c} />
        ))}
        {!all && Array.from({ length: Math.max(data.vault.length ? 0 : 2, 4 - cards.length) }, (_, i) => <LockedCard key={i} />)}
      </div>
      <div className="mt-2 flex justify-center gap-4">
        {data.vault.length > 4 && <TextLink onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${data.vault.length}`}</TextLink>}
        <TextLink onClick={() => actions.open({ type: "rehearse" })}>Earn a card: rehearse</TextLink>
      </div>
    </Card>
  );
}

function Share({ s }: { s: StatsData }) {
  const data = useData();
  const actions = useActions();
  const [busy, setBusy] = useState(false);
  const name = data.profile?.name ?? "Trader";
  const render = () => renderStatsImage(s, name, document.documentElement.classList.contains("dark"));

  const save = async () => {
    setBusy(true);
    try {
      download(`r-protocol-stats-${dayKey()}.png`, await render());
    } catch {
      actions.toast("Couldn't create the image in this browser");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    setBusy(true);
    try {
      if (!navigator.clipboard || typeof ClipboardItem === "undefined") throw new Error("unsupported");
      // Pass the promise so Safari keeps the user-gesture permission.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": render() })]);
      actions.toast("Image copied. Paste it anywhere.");
    } catch {
      try {
        download(`r-protocol-stats-${dayKey()}.png`, await render());
        actions.toast("Couldn't copy here, so it was downloaded instead");
      } catch {
        actions.toast("Couldn't create the image in this browser");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center lg:col-span-2">
      <div className="flex-1">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Sparkles className="h-5 w-5 text-accent" /> Share your stats
        </p>
        <p className="text-sm text-muted">A poster for your accountability partner. No screenshots or notes included.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" size="lg" disabled={busy} onClick={save}>
          <Download className="h-5 w-5" /> Download
        </Button>
        <Button variant="secondary" size="lg" className="whitespace-nowrap px-3" disabled={busy} onClick={copy}>
          <Copy className="h-5 w-5 shrink-0" /> Copy image
        </Button>
      </div>
    </Card>
  );
}
