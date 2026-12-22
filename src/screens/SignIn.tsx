import { useEffect, useState, type ReactNode } from "react";
import { Delete, Sparkles } from "lucide-react";
import { useActions } from "../components/actions";
import { Logo } from "../components/Logo";
import { Orb } from "../components/Orb";
import { Button, Toggle, inputClass } from "../components/ui";
import { markUnlocked, verifyPasscode, withPasscode } from "../lib/auth";
import type { Vibe } from "../lib/discipline";
import { loadDemo } from "../lib/demo";
import { restoreBackup } from "../lib/files";
import { getData, resetAll, setProfile, useData } from "../lib/store";
import type { Profile } from "../types";
import { cn } from "../utils/cn";

export function SignIn({ onDone }: { onDone: () => void }) {
  const { profile } = useData();
  return profile?.passHash ? <Lock profile={profile} onDone={onDone} /> : <Welcome onDone={onDone} />;
}

function Frame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <div className="relative flex flex-1 flex-col items-center justify-center py-2 text-center">{children}</div>
      <div className="pb-safe relative">{footer}</div>
    </main>
  );
}

const MOODS: [Vibe, string][] = [
  ["calm", "Calm"],
  ["heated", "Heating up"],
  ["stop", "Stop"],
  ["cooling", "Cooling down"],
  ["locked", "Locked in"],
];

const FEATURES = ["◎ Discipline rings", "⚖️ The Gate", "🌊 Breathe mode", "👻 Ghost trader", "✨ Weekly Wrapped", "🧬 Trader DNA", "🕒 Market clock"];

function Welcome({ onDone }: { onDone: () => void }) {
  const actions = useActions();
  const [name, setName] = useState("");
  const [usePass, setUsePass] = useState(false);
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [mood, setMood] = useState(0);
  const ready = !usePass || pass.length >= 4;

  useEffect(() => {
    const t = setInterval(() => setMood((m) => (m + 1) % MOODS.length), 2600);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.vibe = MOODS[mood][0];
  }, [mood]);

  const create = async (demo: boolean) => {
    if (!ready) return;
    setBusy(true);
    const base: Profile = { name: name.trim() || "Trader", createdAt: Date.now() };
    const profile = await withPasscode(base, usePass ? pass : null);
    markUnlocked(true);
    setProfile(profile);
    if (demo) loadDemo();
    onDone();
  };

  return (
    <Frame
      footer={
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create(false);
          }}
          className="glass space-y-2.5 rounded-[30px] p-3.5"
        >
          <input className={inputClass} placeholder="Your name (Trader)" aria-label="Your name" value={name} maxLength={30} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
          <Toggle checked={usePass} onChange={setUsePass} label="Lock with a passcode" hint="Screen lock only, not encryption" />
          {usePass && (
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              aria-label="Passcode, 4 to 8 digits"
              placeholder="4–8 digits"
              className={cn(inputClass, "text-center tracking-[0.4em]")}
              value={pass}
              onChange={(e) => setPass(e.target.value.replace(/\D/g, "").slice(0, 8))}
              autoFocus
            />
          )}
          <Button type="submit" variant="primary" size="xl" className="w-full" disabled={!ready || busy}>
            Start my protocol
          </Button>
          <div className="flex gap-2">
            <Button size="md" className="min-h-12 flex-1" disabled={!ready || busy} onClick={() => void create(true)}>
              <Sparkles className="h-4 w-4 text-accent" /> Try with demo data
            </Button>
            <label className="inline-flex min-h-12 cursor-pointer items-center rounded-full bg-surface-2 px-4 text-sm font-semibold hover:brightness-110">
              Restore
              <span className="sr-only"> a backup</span>
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void restoreBackup(file).then((res) => {
                    if (!res.ok) return actions.toast(res.error);
                    if (!getData().profile) setProfile({ name: name.trim() || "Trader", createdAt: Date.now() });
                    markUnlocked(true);
                    onDone();
                  });
                }}
              />
            </label>
          </div>
        </form>
      }
    >
      <div className="relative">
        <Orb vibe={MOODS[mood][0]} size={168} />
        <span key={mood} className="animate-pop glass absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold">
          {MOODS[mood][1]}
        </span>
      </div>
      <p className="animate-rise mt-1 flex items-center gap-2 font-display text-base font-extrabold">
        <Logo className="h-6 w-6" /> R Protocol
      </p>
      <h1 className="animate-rise mt-1.5 font-display text-[2.35rem] font-extrabold leading-[0.95] tracking-[-0.04em]" style={{ ["--i" as string]: 1 }}>
        Trade your rules,
        <br />
        <span className="serif text-gradient text-[1.15em] tracking-normal">not your mood.</span>
      </h1>
      <div className="no-scrollbar animate-rise relative mt-4 w-screen max-w-md overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]" style={{ ["--i" as string]: 2 }}>
        <ul className="flex w-max animate-[marquee_26s_linear_infinite] gap-2">
          {[...FEATURES, ...FEATURES].map((f, i) => (
            <li key={i} aria-hidden={i >= FEATURES.length} className="glass whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold">
              {f}
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

function Lock({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const actions = useActions();
  const length = profile.passLen ?? 4;
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);

  const press = (d: string) => {
    setWrong(false);
    setCode((c) => (c.length < length ? c + d : c));
  };

  useEffect(() => {
    if (code.length !== length) return;
    let live = true;
    void verifyPasscode(profile, code).then((ok) => {
      if (!live) return;
      if (ok) {
        markUnlocked(true);
        onDone();
      } else {
        setWrong(true);
        setCode("");
        navigator.vibrate?.(60);
      }
    });
    return () => {
      live = false;
    };
  }, [code, length, profile, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, [role=dialog]")) return;
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === "Backspace") setCode((c) => c.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const key = "glass min-h-16 rounded-full font-display text-2xl font-extrabold active:scale-90 transition";

  return (
    <Frame
      footer={
        <div className="grid grid-cols-3 gap-2.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" className={key} onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <button
            type="button"
            className="min-h-16 text-sm font-semibold text-muted"
            onClick={() =>
              actions.confirm({
                title: "Forgot your passcode?",
                body: "The only way in is to erase this device's R Protocol data. If you have a backup file, you can restore it afterwards.",
                confirmLabel: "Erase",
                danger: true,
                requireText: "ERASE",
                onConfirm: resetAll,
              })
            }
          >
            Forgot?
          </button>
          <button type="button" className={key} onClick={() => press("0")}>
            0
          </button>
          <button type="button" aria-label="Delete digit" className="grid min-h-16 place-items-center text-muted" onClick={() => setCode((c) => c.slice(0, -1))}>
            <Delete className="h-6 w-6" />
          </button>
        </div>
      }
    >
      <Orb vibe={wrong ? "stop" : "calm"} size={170} />
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        Welcome back, <span className="serif text-gradient">{profile.name}</span>
      </h1>
      <p className="text-sm text-muted">Rules first. Charts second.</p>
      <div className="mt-6 flex gap-3" aria-label={`${code.length} of ${length} digits entered`}>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={cn("h-4 w-4 rounded-full border-2 transition", wrong ? "border-bad" : "border-accent", i < code.length && "scale-125 bg-accent")} />
        ))}
      </div>
      <p role="alert" className="mt-3 min-h-5 text-sm font-bold text-bad">
        {wrong ? "Wrong passcode. Breathe, then try again." : ""}
      </p>
    </Frame>
  );
}
