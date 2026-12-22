import { useState, type ReactNode } from "react";
import { Bell, Calculator, CalendarPlus, Clock, Database, Download, FileDown, FileJson, Lock, Palette, ShieldAlert, Smartphone, Trash2, Upload, UserRound, Volume2, type LucideIcon } from "lucide-react";
import { useActions } from "../components/actions";
import { LotCalculator, NumberField } from "../components/LotCalculator";
import { Button, Card, Chips, Field, IconTile, PageTitle, Toggle, inputClass } from "../components/ui";
import { reminders } from "../data/notifications";
import { verifyPasscode, withPasscode } from "../lib/auth";
import { hm } from "../lib/date";
import { hasDemo, loadDemo, removeDemo } from "../lib/demo";
import { exportBackup, exportCSV, exportCalendar, restoreBackup, storageUsedKB } from "../lib/files";
import { sfx } from "../lib/sound";
import { notificationsSupported, promptInstall, requestNotifications, useInstall } from "../lib/pwa";
import { DEFAULT_SETTINGS, dismissTip, resetAll, setProfile, setSettings, update, useData } from "../lib/store";
import type { ThemePref } from "../types";

function Section({ title, sub, icon: Icon, colors, children }: { title: string; sub?: string; icon: LucideIcon; colors: [string, string]; children: ReactNode }) {
  return (
    <Card className="animate-rise break-inside-avoid">
      <div className="flex items-center gap-3">
        <IconTile from={colors[0]} to={colors[1]}>
          <Icon className="h-5 w-5" />
        </IconTile>
        <div>
          <h2 className="font-display text-lg font-bold leading-tight tracking-tight">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </Card>
  );
}

export function Settings({ onLock }: { onLock: () => void }) {
  const data = useData();
  const s = data.settings;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageTitle title="Settings" accent="& tools" sub="Set once. The protocol runs on these." />
      <div className="space-y-3 lg:columns-2 lg:gap-3 lg:space-y-0 lg:[&>*]:mb-3">
        <Section title="Lot-size calculator" sub="Balance × risk ÷ (stop × pip value)" icon={Calculator} colors={["#8b5cf6", "#f43f8e"]}>
          <LotCalculator />
        </Section>

        <Section title="Account and limits" sub="STOP TRADING appears when any limit is hit." icon={ShieldAlert} colors={["#ff2d55", "#ff7a45"]}>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="Account balance" value={s.balance} onCommit={(balance) => setSettings({ balance })} />
            <NumberField label="Risk per trade" value={s.riskPct} onCommit={(riskPct) => setSettings({ riskPct })} suffix="%" />
            <NumberField label="Max trades per day" value={s.maxTrades} min={1} onCommit={(n) => setSettings({ maxTrades: Math.round(n) })} />
            <NumberField label="Losses in a row" value={s.maxConsecLosses} min={1} onCommit={(n) => setSettings({ maxConsecLosses: Math.round(n) })} />
            <NumberField label="Daily loss limit" value={s.maxLossR} min={0.25} onCommit={(maxLossR) => setSettings({ maxLossR })} suffix="−R" />
            <NumberField label="Daily target" value={s.targetR} min={0.25} onCommit={(targetR) => setSettings({ targetR })} suffix="+R" />
            <NumberField label="Cooldown" value={s.cooldownMin} min={1} onCommit={(n) => setSettings({ cooldownMin: Math.round(n) })} suffix="min" />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setSettings({
                maxTrades: DEFAULT_SETTINGS.maxTrades,
                maxLossR: DEFAULT_SETTINGS.maxLossR,
                targetR: DEFAULT_SETTINGS.targetR,
                maxConsecLosses: DEFAULT_SETTINGS.maxConsecLosses,
                cooldownMin: DEFAULT_SETTINGS.cooldownMin,
              })
            }
          >
            Restore default limits
          </Button>
        </Section>

        <Session />
        <Reminders />

        <Section title="Look and feel" icon={Palette} colors={["#ff9a1f", "#ff3d81"]}>
          <Chips<ThemePref>
            label="Theme"
            value={s.theme}
            onChange={(theme) => theme && setSettings({ theme })}
            options={[
              { value: "system", label: "System" },
              { value: "dark", label: "Dark" },
              { value: "light", label: "Light" },
            ]}
          />
          <Toggle
            checked={s.sound}
            onChange={(sound) => {
              setSettings({ sound });
              if (sound) setTimeout(sfx.success, 0);
            }}
            label="Sounds"
            hint="Soft synth cues for reps, wins and STOP"
          />
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Volume2 className="h-3.5 w-3.5" /> Press ⌘K / Ctrl+K anywhere for quick actions.
          </p>
        </Section>

        <ProfileSection onLock={onLock} />
        <InstallSection />
        <DataSection />
      </div>
      <p className="py-4 text-center text-xs text-muted">R Protocol keeps everything on this device. No account, no broker link, no server.</p>
    </div>
  );
}

function Session() {
  const { settings: s } = useData();
  return (
    <Section title="Session" sub="Decides which step Today shows first." icon={Clock} colors={["#0ea5e9", "#6366f1"]}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Session starts">
          <input type="time" className={inputClass} value={s.sessionStart} onChange={(e) => e.target.value && setSettings({ sessionStart: e.target.value })} />
        </Field>
        <Field label="Session ends">
          <input type="time" className={inputClass} value={s.sessionEnd} onChange={(e) => e.target.value && setSettings({ sessionEnd: e.target.value })} />
        </Field>
      </div>
      <Toggle checked={s.weekendsOff} onChange={(weekendsOff) => setSettings({ weekendsOff })} label="Weekends don't break chains" hint="Markets are closed. Rest counts." />
    </Section>
  );
}

function Reminders() {
  const data = useData();
  const actions = useActions();
  const list = reminders(data);
  const muted = data.dismissedTips.filter((t) => t.startsWith("mute-"));

  const toggle = async (on: boolean) => {
    if (!on) return setSettings({ notifications: false });
    if (await requestNotifications()) {
      setSettings({ notifications: true });
      actions.toast("Nudges on while R Protocol is running");
    } else {
      actions.toast("Notifications are blocked. Use calendar reminders instead.");
    }
  };

  return (
    <Section title="Reminders" sub="Timed to the feeling, in your own words." icon={Bell} colors={["#f59e0b", "#ef4444"]}>
      {notificationsSupported() && (
        <Toggle
          checked={data.settings.notifications}
          onChange={(v) => void toggle(v)}
          label="Notifications while the app runs"
          hint="Cooldown finished, session nudges. Silent after a STOP."
        />
      )}
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        onClick={() => {
          exportCalendar();
          if (!data.dismissedTips.includes("ics")) dismissTip("ics");
          actions.toast("Open the file to add reminders to your calendar");
        }}
      >
        <CalendarPlus className="h-5 w-5" /> Add to calendar (.ics)
      </Button>
      <p className="text-xs text-muted">With no server, your calendar is what reaches you when the app is closed.</p>
      <ul className="divide-y divide-line">
        {list.map((r) => (
          <li key={r.id} className="flex gap-3 py-2.5">
            <span className="w-11 shrink-0 font-display text-sm font-bold tabular-nums text-accent-strong">{hm(r.minutes)}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] uppercase tracking-wide text-muted">
                {r.moment}
                {r.id === "week" && " · Fridays"}
              </span>
              <span className="block text-sm font-semibold">{r.title}</span>
              <span className="line-clamp-2 text-xs text-muted">{r.body}</span>
            </span>
            <Button variant="ghost" size="sm" aria-label={`Turn off: ${r.title}`} onClick={() => dismissTip(`mute-${r.id}`)}>
              Off
            </Button>
          </li>
        ))}
      </ul>
      {muted.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => update((d) => ({ ...d, dismissedTips: d.dismissedTips.filter((t) => !t.startsWith("mute-")) }))}>
          Restore {muted.length} muted
        </Button>
      )}
    </Section>
  );
}

function ProfileSection({ onLock }: { onLock: () => void }) {
  const data = useData();
  const actions = useActions();
  const profile = data.profile!;
  const locked = Boolean(profile.passHash);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");

  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 8);

  const apply = async (remove: boolean) => {
    setError("");
    if (locked && !(await verifyPasscode(profile, current))) return setError("Current passcode doesn't match.");
    if (!remove && next.length < 4) return setError("Use at least 4 digits.");
    setProfile(await withPasscode(profile, remove ? null : next));
    setCurrent("");
    setNext("");
    actions.toast(remove ? "Passcode removed" : "Passcode saved");
  };

  return (
    <Section title="Profile and sign-in" sub="The passcode locks the screen; it doesn't encrypt data." icon={UserRound} colors={["#14b8a6", "#2563eb"]}>
      <Field label="Name">
        <input className={inputClass} value={profile.name} maxLength={30} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {locked && (
          <Field label="Current passcode">
            <input type="password" inputMode="numeric" autoComplete="current-password" className={inputClass} value={current} onChange={(e) => setCurrent(digits(e.target.value))} />
          </Field>
        )}
        <Field label={locked ? "New passcode" : "Passcode (4–8 digits)"}>
          <input type="password" inputMode="numeric" autoComplete="new-password" className={inputClass} value={next} onChange={(e) => setNext(digits(e.target.value))} />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void apply(false)} disabled={!next}>
          {locked ? "Change passcode" : "Set passcode"}
        </Button>
        {locked && (
          <>
            <Button variant="outline" onClick={() => void apply(true)} disabled={!current}>
              Remove
            </Button>
            <Button variant="outline" onClick={onLock}>
              <Lock className="h-4 w-4" /> Lock now
            </Button>
          </>
        )}
      </div>
    </Section>
  );
}

function InstallSection() {
  const state = useInstall();
  return (
    <Section title="Install" sub="Works offline once installed or visited." icon={Smartphone} colors={["#10b981", "#0ea5e9"]}>
      {state === "installed" ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-good">
          <Smartphone className="h-5 w-5" /> Installed on this device
        </p>
      ) : (
        <>
          <Button variant="primary" size="lg" className="w-full" disabled={state !== "available"} onClick={() => void promptInstall()}>
            <Download className="h-5 w-5" /> Install app
          </Button>
          {state === "ios" && <p className="text-sm text-muted">On iPhone or iPad: tap Share, then “Add to Home Screen”.</p>}
          {state === "manual" && <p className="text-sm text-muted">If the button is inactive, use your browser menu → “Install” or “Add to Home screen”.</p>}
        </>
      )}
    </Section>
  );
}

function DataSection() {
  const data = useData();
  const actions = useActions();
  const demo = hasDemo(data);

  const restore = (file: File) =>
    actions.confirm({
      title: "Restore this backup?",
      body: `It replaces the journal, playbook and settings on this device with “${file.name}”. Your sign-in stays.`,
      confirmLabel: "Restore",
      onConfirm: () =>
        void restoreBackup(file).then((res) => actions.toast(res.ok ? `Restored ${res.trades} trades` : res.error)),
    });

  return (
    <Section title="Your data" sub={`${data.trades.length} trades · about ${storageUsedKB()} KB used`} icon={Database} colors={["#64748b", "#334155"]}>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={exportBackup}>
          <FileJson className="h-4 w-4" /> Backup JSON
        </Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface-2 px-4 text-sm font-semibold focus-within:outline-2 focus-within:outline-accent">
          <Upload className="h-4 w-4" /> Restore
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) restore(file);
              e.target.value = "";
            }}
          />
        </label>
        <Button variant="secondary" onClick={exportCSV} disabled={!data.trades.length}>
          <FileDown className="h-4 w-4" /> Export CSV
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            if (demo) removeDemo();
            else loadDemo();
            actions.toast(demo ? "Demo data removed" : "Demo data added. Your own entries are untouched.");
          }}
        >
          {demo ? "Remove demo" : "Load demo data"}
        </Button>
      </div>
      <Button
        variant="ghost"
        className="w-full text-bad hover:text-bad"
        onClick={() =>
          actions.confirm({
            title: "Erase everything?",
            body: "This deletes your profile, playbook, journal, screenshots and streaks from this device. It can't be undone. Download a backup first if you might want them back.",
            confirmLabel: "Erase",
            danger: true,
            requireText: "RESET",
            onConfirm: resetAll,
          })
        }
      >
        <Trash2 className="h-4 w-4" /> Full reset
      </Button>
    </Section>
  );
}
