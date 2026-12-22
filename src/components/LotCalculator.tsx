import { useEffect, useState } from "react";
import { setSettings, setStop, useData } from "../lib/store";
import { Field, inputClass } from "./ui";

export const PAIRS: { pair: string; pip: number; stop: number; unit: string }[] = [
  { pair: "EURUSD", pip: 10, stop: 15, unit: "pips" },
  { pair: "GBPUSD", pip: 10, stop: 20, unit: "pips" },
  { pair: "AUDUSD", pip: 10, stop: 15, unit: "pips" },
  { pair: "NZDUSD", pip: 10, stop: 15, unit: "pips" },
  { pair: "USDJPY", pip: 6.7, stop: 20, unit: "pips" },
  { pair: "USDCAD", pip: 7.3, stop: 20, unit: "pips" },
  { pair: "USDCHF", pip: 11.2, stop: 15, unit: "pips" },
  { pair: "GBPJPY", pip: 6.7, stop: 30, unit: "pips" },
  { pair: "XAUUSD", pip: 10, stop: 40, unit: "pips of $0.10" },
  { pair: "US30", pip: 1, stop: 40, unit: "points" },
  { pair: "NAS100", pip: 1, stop: 30, unit: "points" },
];

export function NumberField({
  label,
  value,
  onCommit,
  min = 0.0001,
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onCommit: (n: number) => void;
  min?: number;
  suffix?: string;
  hint?: string;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value ? t : String(value)));
  }, [value]);
  return (
    <Field label={label} hint={hint}>
      <span className="relative block">
        <input
          className={`${inputClass} tabular-nums ${suffix ? "pr-14" : ""}`}
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".");
            setText(v);
            const n = Number(v);
            if (v.trim() !== "" && Number.isFinite(n) && n >= min) onCommit(n);
          }}
          onBlur={() => setText(String(value))}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
      </span>
    </Field>
  );
}

export function LotCalculator() {
  const data = useData();
  const { balance, riskPct } = data.settings;
  const [pair, setPair] = useState(() => {
    const last = data.memory.lastPair ?? data.memory.lotPair;
    return PAIRS.some((p) => p.pair === last) ? last : data.memory.lotPair;
  });
  const preset = PAIRS.find((p) => p.pair === pair) ?? PAIRS[0];
  const [stop, setStopText] = useState(() => String(data.memory.stops[pair] ?? preset.stop));
  const [pip, setPip] = useState(() => String(preset.pip));

  const choose = (next: string) => {
    const p = PAIRS.find((x) => x.pair === next)!;
    setPair(next);
    setStopText(String(data.memory.stops[next] ?? p.stop));
    setPip(String(p.pip));
    setStop(next, data.memory.stops[next] ?? p.stop);
  };

  const stopN = Number(stop);
  const pipN = Number(pip);
  const risk = (balance * riskPct) / 100;
  const valid = stopN > 0 && pipN > 0;
  // Always round down: never risk more than planned.
  const lots = valid ? Math.floor((risk / (stopN * pipN)) * 100 + 1e-9) / 100 : null;

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#8b5cf6] via-[#c026d3] to-[#ff5c5c] p-5 text-center text-white shadow-lg" aria-live="polite">
        <span aria-hidden className="skeleton-shine absolute inset-0 opacity-30" />
        <p className="relative font-display text-6xl font-extrabold tracking-tighter tabular-nums">{lots === null ? "–" : lots.toFixed(2)}</p>
        <p className="relative mt-1 text-sm text-white/85">
          lots · risking <span className="font-bold text-white tabular-nums">{risk.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span> on a {valid ? stopN : "–"}-
          {preset.unit === "points" ? "point" : "pip"} stop
        </p>
        {lots === 0 && <p className="relative mt-1 text-xs font-bold">Stop is too wide for this risk. Skip the trade or use micro sizing.</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pair">
          <select className={inputClass} value={pair} onChange={(e) => choose(e.target.value)}>
            {PAIRS.map((p) => (
              <option key={p.pair}>{p.pair}</option>
            ))}
          </select>
        </Field>
        <Field label={`Stop distance (${preset.unit === "points" ? "points" : "pips"})`} hint={preset.unit.includes("$") ? "Gold: 1 pip = $0.10" : undefined}>
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="decimal"
            value={stop}
            onChange={(e) => {
              setStopText(e.target.value);
              const n = Number(e.target.value);
              if (n > 0) setStop(pair, n);
            }}
          />
        </Field>
        <NumberField label="Balance" value={balance} onCommit={(n) => setSettings({ balance: n })} />
        <NumberField label="Risk per trade" value={riskPct} onCommit={(n) => setSettings({ riskPct: n })} suffix="%" />
        <div className="col-span-2">
          <Field label="Pip value per 1.00 lot" hint="Varies by broker and price. Check your contract specs.">
            <input className={`${inputClass} tabular-nums`} inputMode="decimal" value={pip} onChange={(e) => setPip(e.target.value)} />
          </Field>
        </div>
      </div>
    </div>
  );
}
