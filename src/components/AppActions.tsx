import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Repeat, ShieldCheck, Wind } from "lucide-react";
import { confetti } from "../lib/confetti";
import { ringsFor, scoreLabel, vibeFor } from "../lib/discipline";
import { rehearsalQueue } from "../lib/protocol";
import { sfx } from "../lib/sound";
import { addTrade, fillSamples, getData, removeTrade, restoreTrade, startCooldown, useData } from "../lib/store";
import type { RewardCard, Tab } from "../types";
import { cn } from "../utils/cn";
import { ActionsContext, useActions, type Actions, type ConfirmOptions, type SheetState } from "./actions";
import { Breathe } from "./Breathe";
import { CommandPalette } from "./CommandPalette";
import { GateSheet } from "./GateSheet";
import { HoloCard } from "./HoloCard";
import { LotCalculator } from "./LotCalculator";
import { Orb } from "./Orb";
import { PostLogSheet } from "./PostLogSheet";
import { RehearseSheet } from "./RehearseSheet";
import { ReplayCard } from "./ReplayCard";
import { RuleSheet } from "./RuleSheet";
import { TradeSheet } from "./TradeSheet";
import { Button, Sheet, inputClass } from "./ui";
import { Wrapped } from "./Wrapped";

interface ToastState {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

export function ActionsProvider({ children, go }: { children: ReactNode; go: (t: Tab) => void }) {
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [overlay, setOverlay] = useState<"breathe" | "wrapped" | "palette" | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [card, setCard] = useState<RewardCard | null>(null);
  const [confirm, setConfirm] = useState<ConfirmOptions | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  const actions = useMemo<Actions>(
    () => ({
      open: (s) => {
        setOverlay(null);
        setSheet(s);
      },
      close: () => setSheet(null),
      toast: (message, action) => setToast({ id: Date.now(), message, action }),
      reward: (c) => c && setCard(c),
      confirm: setConfirm,
      logTrade: (r) => {
        const trade = addTrade({ r });
        navigator.vibrate?.(12);
        setSheet({ type: "postlog", tradeId: trade.id });
      },
      deleteTrade: (id) => {
        const removed = removeTrade(id);
        setSheet(null);
        if (removed) setToast({ id: Date.now(), message: "Trade deleted", action: { label: "Undo", run: () => restoreTrade(removed) } });
      },
      go,
      breathe: () => {
        const { cooldown } = getData();
        if (!cooldown || cooldown.endsAt <= Date.now()) startCooldown();
        setSheet(null);
        setOverlay("breathe");
      },
      wrapped: () => {
        setSheet(null);
        setOverlay("wrapped");
      },
      palette: () => setOverlay("palette"),
    }),
    [go],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 6500 : 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlay((o) => (o === "palette" ? null : "palette"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ActionsContext.Provider value={actions}>
      {children}

      {sheet?.type === "trade" && <TradeSheet key={sheet.tradeId ?? "new"} tradeId={sheet.tradeId} initialR={sheet.r} />}
      {sheet?.type === "postlog" && <PostLogSheet key={sheet.tradeId} tradeId={sheet.tradeId} />}
      {sheet?.type === "rehearse" && <RehearseSheet read={sheet.read} />}
      {sheet?.type === "rule" && <RuleSheet key={sheet.ruleId} ruleId={sheet.ruleId} />}
      {sheet?.type === "gate" && <GateSheet />}
      {sheet?.type === "vibe" && <VibeSheet />}
      {sheet?.type === "samples" && <SamplesSheet onClose={actions.close} onFilled={(n) => actions.toast(n ? `${n} sample rules added. Make them yours.` : "Nothing blank to fill")} />}
      {sheet?.type === "replay" && (
        <Sheet
          title="Replay"
          onClose={actions.close}
          footer={
            <Button variant="ghost" size="lg" className="w-full" onClick={rehearsalQueue(getData()).length ? () => actions.open({ type: "rehearse" }) : actions.close}>
              {rehearsalQueue(getData()).length ? "Back to rehearsal" : "Done for now"}
            </Button>
          }
        >
          <ReplayCard />
        </Sheet>
      )}
      {sheet?.type === "calculator" && (
        <Sheet title="Lot size" onClose={actions.close}>
          <LotCalculator />
        </Sheet>
      )}

      {overlay === "breathe" && <Breathe onClose={closeOverlay} />}
      {overlay === "wrapped" && <Wrapped onClose={closeOverlay} />}
      {overlay === "palette" && <CommandPalette onClose={closeOverlay} />}

      {confirm && <ConfirmDialog options={confirm} onClose={() => setConfirm(null)} />}
      {card && <RewardReveal card={card} onClose={() => setCard(null)} />}

      {/* Top of screen on mobile, so a toast never covers the thumb-zone action. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.5rem)] z-[70] flex justify-center px-4 lg:bottom-6 lg:top-auto">
        {toast && (
          <div key={toast.id} className="animate-rise pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-semibold text-bg shadow-2xl">
            <span className="py-1.5">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="btn-glow min-h-9 shrink-0 whitespace-nowrap rounded-full px-4 font-bold"
                onClick={() => {
                  toast.action!.run();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ActionsContext.Provider>
  );
}

/** Why the orb looks the way it does, and what to do about it. */
function VibeSheet() {
  const data = useData();
  const state = vibeFor(data);
  const rings = ringsFor(data);
  const actions = useActions();
  const rows = [
    { label: "Mind", value: rings.mind, note: rings.mindLabel, color: "from-[#ffd76b] to-[#ff8a1f]" },
    { label: "Routine", value: rings.routine, note: rings.routineLabel, color: "from-[#ff6cb0] to-[#9b6bff]" },
    { label: "Control", value: rings.control, note: rings.controlLabel, color: "from-[#38e1ff] to-[#2ff0a8]" },
  ];
  return (
    <Sheet title="Your state" onClose={actions.close}>
      <div className="flex flex-col items-center text-center">
        <Orb vibe={state.vibe} size={150} />
        <p className="font-display text-3xl font-extrabold tracking-tight">{state.label}</p>
        <div className="mt-3 w-full">
          <div className="flex justify-between text-xs font-semibold text-muted">
            <span>Calm</span>
            <span>Tilt meter</span>
            <span>Tilt</span>
          </div>
          <div className="relative mt-1 h-3 rounded-full bg-gradient-to-r from-[#2ff0a8] via-[#ffc24b] to-[#ff1f4b]">
            <span className="absolute -top-1 h-5 w-5 -translate-x-1/2 rounded-full border-4 border-white bg-[#1b1226] shadow-lg transition-all duration-700" style={{ left: `${Math.max(3, Math.min(97, state.tilt * 100))}%` }} />
          </div>
        </div>
        {state.reasons.length > 0 ? (
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {state.reasons.map((r) => (
              <li key={r} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold">
                {r}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">No warning signs today. Keep it that way.</p>
        )}
      </div>
      <div className="mt-5 rounded-3xl bg-surface-2 p-4">
        <p className="flex items-baseline justify-between font-display font-bold">
          <span>
            Score <span className="text-2xl tabular-nums">{rings.score}</span>
          </span>
          <span className="text-sm text-muted">{scoreLabel(rings.score)}</span>
        </p>
        {rows.map((r) => (
          <div key={r.label} className="mt-2.5">
            <p className="flex justify-between text-xs">
              <span className="font-bold">{r.label}</span>
              <span className="text-muted">{r.note}</span>
            </p>
            <div className="mt-1 h-2 rounded-full bg-surface-2">
              <div className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-700", r.color)} style={{ width: `${r.value * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 pb-2">
        <Button className="h-20 flex-col rounded-3xl" onClick={actions.breathe}>
          <Wind className="h-6 w-6 text-cyan" /> Breathe
        </Button>
        <Button className="h-20 flex-col rounded-3xl" onClick={() => actions.open({ type: "gate" })}>
          <ShieldCheck className="h-6 w-6 text-accent-strong" /> The Gate
        </Button>
        <Button className="h-20 flex-col rounded-3xl" onClick={() => actions.open({ type: "rehearse" })}>
          <Repeat className="h-6 w-6 text-pink" /> Rehearse
        </Button>
      </div>
    </Sheet>
  );
}

function SamplesSheet({ onClose, onFilled }: { onClose: () => void; onFilled: (n: number) => void }) {
  const fill = (levels: number[]) => {
    onFilled(fillSamples(levels));
    onClose();
  };
  return (
    <Sheet title="Sample rule set" onClose={onClose}>
      <p className="text-sm text-muted">A starting point for a disciplined intraday trader. Only blank rules are filled, so your own words are never overwritten.</p>
      <div className="mt-4 space-y-2 pb-2">
        <Button variant="primary" size="lg" className="w-full" onClick={() => fill([1])}>
          Fill Level 1 only (6 rules)
        </Button>
        <Button variant="secondary" size="lg" className="w-full" onClick={() => fill([1, 2, 3, 4, 5])}>
          Fill all 29 blank rules
        </Button>
      </div>
    </Sheet>
  );
}

function ConfirmDialog({ options, onClose }: { options: ConfirmOptions; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const ready = !options.requireText || typed.trim().toUpperCase() === options.requireText;
  return (
    <Sheet
      title={options.title}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={options.danger ? "danger" : "primary"}
            size="lg"
            disabled={!ready}
            onClick={() => {
              onClose();
              options.onConfirm();
            }}
          >
            {options.confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-sm text-muted">{options.body}</p>
      {options.requireText && (
        <input
          className={cn(inputClass, "mt-3")}
          aria-label={`Type ${options.requireText} to confirm`}
          placeholder={`Type ${options.requireText} to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoCapitalize="characters"
        />
      )}
    </Sheet>
  );
}

function RewardReveal({ card, onClose }: { card: RewardCard; onClose: () => void }) {
  useEffect(() => {
    sfx.card();
    if (card.rarity === "gold") confetti();
  }, [card]);

  // Capture phase: Escape closes the card, not the sheet underneath it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[65] flex flex-col items-center justify-center p-8" role="dialog" aria-modal="true" aria-label="Card unlocked">
      <div className="absolute inset-0 bg-[#05020c]/80 backdrop-blur-md" onClick={onClose} />
      <div aria-hidden className="pointer-events-none absolute h-[520px] w-[520px] animate-[rim-spin_9s_linear_infinite] rounded-full opacity-40 blur-2xl" style={{ background: "conic-gradient(from var(--angle), transparent, #ffb020, transparent 40%, #ff4f8b, transparent 75%, #7c5cff, transparent)" }} />
      <p className="animate-rise relative mb-4 font-display text-lg font-bold text-white">
        {card.rarity === "gold" ? "✨ Gold card" : card.rarity === "rare" ? "Rare card" : "New card"} · saved to your vault
      </p>
      <div className="animate-flip relative w-full max-w-xs">
        <HoloCard card={card} large />
      </div>
      <Button variant="primary" size="lg" className="animate-rise relative mt-6 w-full max-w-xs" onClick={onClose} autoFocus>
        Keep going
      </Button>
    </div>
  );
}
