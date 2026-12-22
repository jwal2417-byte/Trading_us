import { createContext, useContext, useEffect, useState } from "react";
import type { RewardCard, Tab } from "../types";

export type SheetState =
  | { type: "trade"; tradeId?: string; r?: number }
  | { type: "postlog"; tradeId: string }
  | { type: "rehearse"; read?: boolean }
  | { type: "rule"; ruleId: string }
  | { type: "gate" }
  | { type: "vibe" }
  | { type: "samples" }
  | { type: "replay" }
  | { type: "calculator" };

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  requireText?: string;
  onConfirm: () => void;
}

export interface Actions {
  open: (s: SheetState) => void;
  close: () => void;
  toast: (message: string, action?: { label: string; run: () => void }) => void;
  reward: (card: RewardCard | null) => void;
  confirm: (o: ConfirmOptions) => void;
  logTrade: (r: number) => void;
  deleteTrade: (id: string) => void;
  go: (tab: Tab) => void;
  /** Full-screen breathing cooldown. Starts a cooldown if none is running. */
  breathe: () => void;
  wrapped: () => void;
  palette: () => void;
}

export const ActionsContext = createContext<Actions | null>(null);

export function useActions() {
  const a = useContext(ActionsContext);
  if (!a) throw new Error("ActionsProvider missing");
  return a;
}

/** Current time, re-rendering every `ms` and whenever the tab becomes visible. */
export function useNow(ms = 30_000) {
  const [, tick] = useState(0);
  useEffect(() => {
    const bump = () => tick((n) => n + 1);
    const t = setInterval(bump, ms);
    document.addEventListener("visibilitychange", bump);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", bump);
    };
  }, [ms]);
  return Date.now();
}

export function useIsDesktop() {
  const query = "(min-width: 1024px)";
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return match;
}
