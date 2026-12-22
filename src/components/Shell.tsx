import type { ReactNode } from "react";
import { BookOpen, ChartLine, Command, Crosshair, Flame, Lock, Moon, NotebookPen, Search, Settings2, Sun, Volume2, VolumeX } from "lucide-react";
import { ringsFor, vibeFor } from "../lib/discipline";
import { exportBackup } from "../lib/files";
import { chainStreak, computeXP, rankFor } from "../lib/protocol";
import { setSettings, useData, useStorageFailed } from "../lib/store";
import type { Tab } from "../types";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { Logo } from "./Logo";

const NAV: { id: Tab; label: string; icon: typeof Crosshair }[] = [
  { id: "today", label: "Today", icon: Crosshair },
  { id: "playbook", label: "Playbook", icon: BookOpen },
  { id: "journal", label: "Journal", icon: NotebookPen },
  { id: "stats", label: "Stats", icon: ChartLine },
  { id: "settings", label: "Settings", icon: Settings2 },
];

/** Theme change with a soft cross-fade where the browser supports it. */
function toggleTheme() {
  const dark = !document.documentElement.classList.contains("dark");
  const apply = () => {
    document.documentElement.classList.toggle("dark", dark);
    setSettings({ theme: dark ? "dark" : "light" });
  };
  if (document.startViewTransition) document.startViewTransition(apply);
  else apply();
}

const roundButton = "grid h-10 w-10 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink active:scale-90";

function ThemeButton() {
  const { settings } = useData();
  const dark = settings.theme === "dark" || (settings.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  return (
    <button type="button" aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme} className={roundButton}>
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Shell({ tab, go, onLock, children }: { tab: Tab; go: (t: Tab) => void; onLock: () => void; children: ReactNode }) {
  const data = useData();
  const actions = useActions();
  const failed = useStorageFailed();
  const chain = chainStreak(data);
  const rank = rankFor(computeXP(data));
  const state = vibeFor(data);
  const score = ringsFor(data).score;
  const locked = Boolean(data.profile?.passHash);
  const index = NAV.findIndex((n) => n.id === tab);

  return (
    <div className="min-h-dvh lg:pl-[17rem]">
      {/* Desktop: floating glass sidebar */}
      <aside className="glass fixed bottom-3 left-3 top-3 z-40 hidden w-64 flex-col rounded-[32px] p-3 lg:flex">
        <div className="flex items-center gap-3 px-2 py-2">
          <Logo className="h-10 w-10 drop-shadow-[0_6px_16px_rgb(255_100_60/0.5)]" />
          <span className="font-display text-xl font-extrabold tracking-tight">R Protocol</span>
        </div>
        <nav aria-label="Main" className="relative mt-4 flex flex-col gap-1">
          <span aria-hidden className="btn-glow absolute inset-x-0 top-0 h-12 rounded-2xl transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ transform: `translateY(${index * 52}px)` }} />
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => go(id)}
              className={cn("relative flex h-12 w-full items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition", tab === id ? "text-[#241100]" : "text-muted hover:text-ink")}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={actions.palette} className="mt-4 flex h-11 items-center gap-2 rounded-2xl border border-line px-3 text-sm text-muted hover:text-ink">
          <Search className="h-4 w-4" /> Quick actions
          <kbd className="ml-auto flex items-center gap-0.5 rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold">
            <Command className="h-3 w-3" />K
          </kbd>
        </button>
        <div className="mt-auto space-y-2">
          <button type="button" onClick={() => actions.open({ type: "vibe" })} className="w-full rounded-3xl bg-surface-2 p-3 text-left">
            <p className="flex items-center gap-2 text-sm font-bold">
              <span className="relative grid h-3 w-3 place-items-center">
                <span className="animate-ping-soft absolute h-3 w-3 rounded-full bg-[var(--a1)]" />
                <span className="h-3 w-3 rounded-full bg-[var(--a1)]" />
              </span>
              {state.label}
              <span className="ml-auto font-display text-lg tabular-nums">{score}</span>
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Flame className="h-3.5 w-3.5 text-accent" /> {chain}-day chain · {rank.current.name}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-gradient-to-r from-[#ffd76b] via-[#ff5c93] to-[#8b5cf6]" style={{ width: `${rank.progress * 100}%` }} />
            </div>
          </button>
          <div className="flex justify-between px-1">
            <ThemeButton />
            <button type="button" aria-label={data.settings.sound ? "Mute sounds" : "Turn sounds on"} onClick={() => setSettings({ sound: !data.settings.sound })} className={roundButton}>
              {data.settings.sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            {locked ? (
              <button type="button" aria-label="Lock" onClick={onLock} className={roundButton}>
                <Lock className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-10" />
            )}
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-gradient-to-b from-bg via-bg/85 to-bg/55 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <button type="button" onClick={() => go("today")} className="flex items-center gap-2.5">
          <Logo className="h-9 w-9 drop-shadow-[0_4px_12px_rgb(255_100_60/0.55)]" />
          <span className="font-display text-lg font-extrabold tracking-tight">R Protocol</span>
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => go("playbook")}
            aria-label={`${chain}-day chain. Open playbook`}
            className="mr-1 flex h-9 items-center gap-1 rounded-full bg-gradient-to-r from-[#ffd76b] to-[#ff5c5c] px-3 font-display text-sm font-extrabold tabular-nums text-[#2a0d00] shadow-[0_6px_18px_-6px_rgb(255_110_50/0.9)]"
          >
            <Flame className="h-4 w-4 fill-current" />
            {chain}
          </button>
          <button type="button" aria-label="Quick actions" onClick={actions.palette} className={roundButton}>
            <Search className="h-5 w-5" />
          </button>
          <ThemeButton />
          {locked && (
            <button type="button" aria-label="Lock" onClick={onLock} className={roundButton}>
              <Lock className="h-5 w-5" />
            </button>
          )}
        </div>
      </header>

      <main className="px-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] pt-2 lg:px-6 lg:pb-10 lg:pt-8">
        <div className="mx-auto max-w-6xl">
          {failed && (
            <div role="alert" className="mb-3 rounded-3xl border border-bad bg-bad-soft p-4 text-sm">
              <p className="font-bold text-bad">Storage is full. Your latest change isn't saved.</p>
              <p className="text-muted">Back up now, then delete a few screenshots from your journal.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={exportBackup} className="min-h-9 rounded-full bg-bad px-4 font-semibold text-white">
                  Download backup
                </button>
                <button type="button" onClick={() => go("journal")} className="min-h-9 rounded-full border border-line px-4 font-semibold">
                  Open journal
                </button>
              </div>
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Mobile: floating tab bar */}
      <nav aria-label="Main" className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] z-40 grid h-[4.25rem] grid-cols-5 rounded-full !bg-solid/80 p-1.5 lg:hidden">
        <span aria-hidden className="btn-glow absolute inset-y-1.5 left-1.5 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.5,1)]" style={{ width: "calc((100% - 0.75rem) / 5)", transform: `translateX(${index * 100}%)` }} />
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => go(id)}
            className={cn("relative flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-bold transition-colors", tab === id ? "text-[#241100]" : "text-muted")}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
