import { useEffect, useState } from "react";
import { ImagePlus, Trash2, X } from "lucide-react";
import { compressImage } from "../lib/files";
import { dayKey, toLocalInput } from "../lib/date";
import { evaluateLimits, fmtR, tradesOn } from "../lib/protocol";
import { GRADES, MOODS, addTrade, updateTrade, useData } from "../lib/store";
import type { Grade, Mood, Side } from "../types";
import { cn } from "../utils/cn";
import { useActions } from "./actions";
import { Button, Chips, Field, Sheet, inputClass } from "./ui";
import { MOOD_EMOJI } from "./Wrapped";

const R_CHIPS = [-2, -1, -0.5, 0, 1, 2, 3];

export function TradeSheet({ tradeId, initialR }: { tradeId?: string; initialR?: number }) {
  const data = useData();
  const actions = useActions();
  const existing = tradeId ? data.trades.find((t) => t.id === tradeId) : undefined;
  const [tripped] = useState(() => evaluateLimits(tradesOn(data), data.settings).tripped);

  const [r, setR] = useState(existing ? String(existing.r) : initialR !== undefined ? String(initialR) : "");
  const [pair, setPair] = useState(existing?.pair ?? data.memory.lastPair ?? "EURUSD");
  const [side, setSide] = useState<Side | null>(existing ? existing.side : (data.memory.lastSide ?? "buy"));
  const initialPlan = existing ? existing.followedPlan : tripped ? false : null;
  const [followed, setFollowed] = useState<"yes" | "no" | null>(initialPlan === null ? null : initialPlan ? "yes" : "no");
  const [grade, setGrade] = useState<Grade | null>(existing?.grade ?? null);
  const [mood, setMood] = useState<Mood | null>(existing?.mood ?? null);
  const [initialWhen] = useState(() => toLocalInput(existing?.ts ?? Date.now()));
  const [when, setWhen] = useState(initialWhen);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [shot, setShot] = useState(existing?.screenshot);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const value = Number(r.replace(",", ".").replace("−", "-"));
  const valid = r.trim() !== "" && Number.isFinite(value) && Math.abs(value) <= 100;

  const recentPairs = [...new Set([...data.trades].sort((a, b) => b.ts - a.ts).map((t) => t.pair))].slice(0, 4);
  const pairChips = recentPairs.length ? recentPairs : ["EURUSD", "XAUUSD", "GBPUSD"];

  const attach = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setShot(await compressImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add that image.");
    } finally {
      setBusy(false);
    }
  };

  // Paste a chart screenshot straight from the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) {
        e.preventDefault();
        void attach(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const save = () => {
    if (!valid) {
      setError("Enter the result in R. It's the only required field.");
      return;
    }
    const parsed = new Date(when).getTime();
    // The picker only has minute precision. Keep exact time (and trade order) unless it was changed.
    const untouched = when === initialWhen || !Number.isFinite(parsed);
    const fields = {
      r: value,
      ts: untouched ? (existing?.ts ?? Date.now()) : parsed,
      pair: pair.trim().toUpperCase() || "EURUSD",
      side,
      grade,
      mood,
      followedPlan: followed === null ? null : followed === "yes",
      notes: notes.trim(),
      screenshot: shot,
    };
    if (existing) {
      if (!updateTrade(existing.id, fields)) {
        setError("Storage is full. Remove the screenshot, or export a backup from Settings.");
        return;
      }
      actions.close();
      actions.toast("Trade updated");
      return;
    }
    const trade = addTrade(fields);
    if (dayKey(trade.ts) === dayKey()) actions.open({ type: "postlog", tradeId: trade.id });
    else {
      actions.close();
      actions.toast(`${fmtR(trade.r)} added to your journal`);
    }
  };

  return (
    <Sheet
      title={existing ? "Edit trade" : "Log trade"}
      onClose={actions.close}
      footer={
        <div className="flex gap-2">
          {existing && (
            <Button variant="outline" size="lg" aria-label="Delete trade" className="text-bad" onClick={() => actions.deleteTrade(existing.id)}>
              <Trash2 className="h-5 w-5" />
            </Button>
          )}
          <Button variant="primary" size="lg" className="flex-1" onClick={save} disabled={busy}>
            {valid ? `Save ${fmtR(value)}` : "Save trade"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-medium text-bad">
            {error}
          </p>
        )}

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">
            Result in R <span className="text-accent-strong">· required</span>
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {R_CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setR(String(c));
                  setError("");
                }}
                className={cn(
                  "min-h-13 rounded-2xl font-display text-sm font-extrabold tabular-nums transition active:scale-90",
                  valid && value === c
                    ? c < 0
                      ? "scale-105 bg-gradient-to-b from-[#ff5d7e] to-[#e8103f] text-white shadow-lg"
                      : c > 0
                        ? "scale-105 bg-gradient-to-b from-[#7dffce] to-[#12c98a] text-[#022818] shadow-lg"
                        : "scale-105 bg-muted text-bg"
                    : c < 0
                      ? "bg-bad-soft text-bad"
                      : c > 0
                        ? "bg-good/10 text-good"
                        : "bg-surface-2 text-muted",
                )}
              >
                {c > 0 ? `+${c}` : c === 0 ? "BE" : `−${Math.abs(c)}`}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Button
              variant="outline"
              aria-label="Flip sign"
              onClick={() => setR((v) => (v.startsWith("-") ? v.slice(1) : v ? `-${v}` : "-"))}
              className="w-14 font-display text-lg"
            >
              ±
            </Button>
            <input
              className={`${inputClass} font-display text-lg tabular-nums`}
              inputMode="decimal"
              placeholder="Exact R, e.g. 1.7"
              aria-label="Exact result in R"
              value={r}
              onChange={(e) => setR(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
        </div>

        <div>
          <Field label="Pair">
            <input className={`${inputClass} uppercase`} value={pair} onChange={(e) => setPair(e.target.value)} maxLength={20} />
          </Field>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pairChips.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPair(p)}
                className={cn("min-h-11 rounded-full px-4 text-xs font-bold", pair.toUpperCase() === p ? "btn-glow" : "bg-surface-2 text-muted")}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Direction</p>
          <Chips
            label="Direction"
            value={side}
            onChange={setSide}
            options={[
              { value: "buy", label: "Buy" },
              { value: "sell", label: "Sell" },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">
            Followed your plan?
            {tripped && !existing && <span className="text-bad"> · a limit is already hit, so “No” is pre-selected</span>}
          </p>
          <Chips
            label="Followed plan"
            value={followed}
            onChange={setFollowed}
            options={[
              { value: "yes", label: "Yes", tone: "good" },
              { value: "no", label: "No", tone: "bad" },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Setup grade</p>
          <Chips label="Grade" value={grade} onChange={setGrade} options={GRADES.map((g) => ({ value: g, label: g }))} />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">State of mind</p>
          <Chips label="State of mind" value={mood} onChange={setMood} options={MOODS.map((m) => ({ value: m, label: `${MOOD_EMOJI[m]} ${m}` }))} className="[&>button]:flex-none" />
        </div>

        <Field label="When">
          <input type="datetime-local" className={inputClass} value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>

        <Field label="Notes">
          <textarea className={`${inputClass} min-h-20`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you see? What did you feel?" />
        </Field>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Screenshot</p>
          {shot ? (
            <div className="relative">
              <img src={shot} alt="Trade screenshot" className="max-h-64 w-full rounded-3xl object-contain ring-1 ring-line" />
              <Button variant="secondary" size="sm" className="absolute right-2 top-2" onClick={() => setShot(undefined)}>
                <X className="h-4 w-4" /> Remove
              </Button>
            </div>
          ) : (
            <label className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line text-sm font-semibold text-muted transition hover:border-accent hover:text-ink">
              <ImagePlus className="h-5 w-5" />
              {busy ? "Compressing…" : "Add chart screenshot (or paste)"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => void attach(e.target.files?.[0])} />
            </label>
          )}
        </div>
      </div>
    </Sheet>
  );
}
