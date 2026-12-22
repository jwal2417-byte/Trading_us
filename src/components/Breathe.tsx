import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { MAXIMS } from "../data/checklist";
import { fmtCountdown } from "../lib/date";
import { activeRules } from "../lib/protocol";
import { startAmbient } from "../lib/sound";
import { getData, rateUrge, useData } from "../lib/store";
import { cn } from "../utils/cn";
import { useNow } from "./actions";
import { Orb } from "./Orb";

const PHASES = ["Breathe in", "Hold", "Breathe out", "Hold"];

/** Box breathing over the cooldown, with urge ratings before and after. */
export function Breathe({ onClose }: { onClose: () => void }) {
  const data = useData();
  const now = useNow(250);
  const [startedAt] = useState(() => getData().cooldown?.startedAt ?? 0);
  const [rated] = useState(() => Boolean(getData().cooldownLog.find((c) => c.ts === startedAt)?.urgeBefore));
  const [step, setStep] = useState<"rate" | "breathe" | "after">(rated ? "breathe" : "rate");
  const [began, setBegan] = useState(() => (rated ? Date.now() : 0));
  const [soundOn, setSoundOn] = useState(false);
  const ambient = useRef<ReturnType<typeof startAmbient> | null>(null);

  const entry = data.cooldownLog.find((c) => c.ts === startedAt);
  const left = data.cooldown ? Math.max(0, data.cooldown.endsAt - now) : 0;
  const total = data.settings.cooldownMin * 60_000;
  const elapsed = step === "breathe" ? (now - began) / 1000 : 0;
  const phase = Math.floor((elapsed % 16) / 4);
  const expanded = step === "breathe" && phase < 2;

  const rules = activeRules(data).map((r) => data.rules[r.id]);
  const quotes = rules.length ? rules : MAXIMS;
  const quote = quotes[Math.floor(elapsed / 16) % quotes.length];

  useEffect(() => {
    if (step === "breathe" && !data.cooldown) setStep("after");
  }, [step, data.cooldown]);

  useEffect(() => {
    if (soundOn) ambient.current = startAmbient();
    return () => {
      ambient.current?.stop();
      ambient.current = null;
    };
  }, [soundOn]);

  useEffect(() => {
    ambient.current?.breathe(expanded ? 1 : 0);
  }, [expanded, soundOn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const begin = () => {
    setBegan(Date.now());
    setStep("breathe");
  };

  const scale = step === "breathe" ? (expanded ? 1.08 : 0.72) : 0.85;
  const drops = data.cooldownLog.filter((c) => c.urgeBefore && c.urgeAfter).map((c) => c.urgeBefore! - c.urgeAfter!);
  const averageDrop = drops.length ? drops.reduce((a, b) => a + b, 0) / drops.length : 0;

  return (
    <div role="dialog" aria-modal="true" aria-label="Breathe" className="fixed inset-0 z-[55] flex flex-col overflow-y-auto bg-[#06040d] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_55%_at_50%_42%,rgb(56_189_248/0.22),transparent_70%),radial-gradient(60%_40%_at_50%_100%,rgb(99_102_241/0.28),transparent)]" />

      <div className="relative flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1rem)]">
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-pressed={soundOn}
          className="flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold backdrop-blur"
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          {soundOn ? "Ocean on" : "Ocean sound"}
        </button>
        <span className="font-display text-lg font-bold tabular-nums text-white/70">{left ? fmtCountdown(left) : "00:00"}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full bg-white/10">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="relative grid h-[290px] w-[290px] place-items-center">
          <svg width="290" height="290" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="145" cy="145" r="141" fill="none" stroke="white" strokeOpacity="0.1" strokeWidth="3" />
            <circle
              cx="145"
              cy="145"
              r="141"
              fill="none"
              stroke="#45e3ff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={886}
              strokeDashoffset={886 * (1 - left / total)}
              style={{ transition: "stroke-dashoffset 0.3s linear" }}
            />
          </svg>
          <div style={{ transform: `scale(${scale})`, transition: "transform 4s cubic-bezier(0.45,0,0.55,1)" }}>
            <Orb vibe="cooling" size={250} />
          </div>
          {step === "breathe" && (
            <p key={phase} className="animate-rise absolute font-display text-2xl font-bold drop-shadow-[0_2px_12px_rgb(0_0_0/0.6)]" aria-live="polite">
              {PHASES[phase]}
            </p>
          )}
        </div>

        {step === "rate" && (
          <div className="animate-rise mt-6 w-full max-w-sm">
            <h2 className="font-display text-3xl font-extrabold tracking-tight">
              How loud is the <span className="serif text-[#8ff0ff]">urge?</span>
            </h2>
            <Scale
              onPick={(n) => {
                rateUrge(startedAt, "urgeBefore", n);
                begin();
              }}
            />
            <button type="button" onClick={begin} className="mt-3 min-h-10 text-sm text-white/60">
              Skip, just breathe
            </button>
          </div>
        )}

        {step === "breathe" && (
          <div className="mt-6 min-h-24 w-full max-w-sm">
            <p key={quote} className="animate-rise serif text-2xl leading-snug text-white/85">
              “{quote}”
            </p>
          </div>
        )}

        {step === "after" && (
          <div className="animate-rise mt-6 w-full max-w-sm">
            {entry?.urgeAfter ? (
              <>
                <h2 className="font-display text-3xl font-extrabold tracking-tight">
                  {entry.urgeBefore ? (
                    <>
                      From {entry.urgeBefore} to <span className="text-[#8ff0ff]">{entry.urgeAfter}</span>
                    </>
                  ) : (
                    "Noted."
                  )}
                </h2>
                <p className="mt-2 text-white/70">
                  {averageDrop > 0 ? `On average your urges drop ${averageDrop.toFixed(1)} points while you wait.` : "That's what waiting does."}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-3xl font-extrabold tracking-tight">
                  And <span className="serif text-[#8ff0ff]">now?</span>
                </h2>
                <Scale onPick={(n) => rateUrge(startedAt, "urgeAfter", n)} />
              </>
            )}
          </div>
        )}
      </div>

      <div className="pb-safe relative px-5">
        <button
          type="button"
          onClick={step === "breathe" ? () => setStep("after") : onClose}
          className="mx-auto block min-h-14 w-full max-w-sm rounded-full border border-white/20 bg-white/10 font-display text-lg font-bold backdrop-blur"
        >
          {step === "breathe" ? "I feel calmer" : "Back to the app"}
        </button>
      </div>
    </div>
  );
}

function Scale({ onPick }: { onPick: (n: number) => void }) {
  return (
    <div className="mt-4 grid grid-cols-5 gap-2" role="group" aria-label="Urge strength from 1 to 10">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onPick(n)}
          className={cn("h-12 rounded-2xl font-display text-lg font-bold text-[#06040d] transition active:scale-90")}
          style={{ background: `hsl(${170 - (n - 1) * 18} 90% 66%)` }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
