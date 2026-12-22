import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useActions, useNow } from "./components/actions";
import { ActionsProvider } from "./components/AppActions";
import { Shell } from "./components/Shell";
import { reminders } from "./data/notifications";
import { isUnlocked, markUnlocked } from "./lib/auth";
import { dayKey, minutesOfDay } from "./lib/date";
import { vibeFor } from "./lib/discipline";
import { notify } from "./lib/pwa";
import { chainStreak, evaluateLimits, showedUp, tradesOn } from "./lib/protocol";
import { rollReward, stopRespectedReward } from "./lib/rewards";
import { finishCooldown, getData, recordOpen, useData } from "./lib/store";
import { Journal, type JournalFilter } from "./screens/Journal";
import { Playbook } from "./screens/Playbook";
import { Settings } from "./screens/Settings";
import { SignIn } from "./screens/SignIn";
import { Stats } from "./screens/Stats";
import { Today } from "./screens/Today";
import type { Tab, ThemePref } from "./types";

const TABS: Tab[] = ["today", "playbook", "journal", "stats", "settings"];
const readTab = (): Tab => {
  const t = window.location.hash.replace(/^#\/?/, "") as Tab;
  return TABS.includes(t) ? t : "today";
};

function useTheme(theme: ThemePref) {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#08060f" : "#faf5ef");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}

/** The living backdrop: aurora colours follow your state of mind. */
function Ambient() {
  const data = useData();
  const now = useNow(data.cooldown ? 1000 : 30_000);
  const { vibe } = vibeFor(data, now);
  useEffect(() => {
    document.documentElement.dataset.vibe = data.profile ? vibe : "calm";
  }, [vibe, data.profile]);
  return (
    <>
      <div className="aurora" aria-hidden>
        <i />
        <i />
        <i />
        <div className="grain" />
      </div>
    </>
  );
}

export default function App() {
  const data = useData();
  const [tab, setTab] = useState<Tab>(readTab);
  const [unlocked, setUnlocked] = useState(isUnlocked);
  const [filter, setFilter] = useState<JournalFilter>("all");
  useTheme(data.settings.theme);

  useEffect(() => {
    const onHash = () => {
      const apply = () => {
        setTab(readTab());
        window.scrollTo(0, 0);
      };
      if (document.startViewTransition) document.startViewTransition(() => flushSync(apply));
      else apply();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((t: Tab) => {
    window.location.hash = `/${t}`;
  }, []);

  // A "To review" deep link shouldn't stick after leaving the journal.
  useEffect(() => {
    if (tab !== "journal") setFilter("all");
  }, [tab]);

  const unlock = useCallback(() => setUnlocked(true), []);
  const lock = useCallback(() => {
    markUnlocked(false);
    setUnlocked(false);
  }, []);
  const review = () => {
    setFilter("review");
    go("journal");
  };

  const signedIn = Boolean(data.profile) && (!data.profile?.passHash || unlocked);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [signedIn]);

  return (
    <>
      <Ambient />
      <ActionsProvider key={signedIn ? "in" : "out"} go={go}>
        {!signedIn ? (
          <SignIn onDone={unlock} />
        ) : (
          <>
            <Background />
            <Shell tab={tab} go={go} onLock={lock}>
              {tab === "today" && <Today onReview={review} />}
              {tab === "playbook" && <Playbook />}
              {tab === "journal" && <Journal filter={filter} setFilter={setFilter} />}
              {tab === "stats" && <Stats onReview={review} />}
              {tab === "settings" && <Settings onLock={lock} />}
            </Shell>
          </>
        )}
      </ActionsProvider>
    </>
  );
}

/** App-wide effects: launch bookkeeping, cooldown completion, reminders, deep links. */
function Background() {
  const data = useData();
  const actions = useActions();

  useEffect(() => {
    recordOpen();
    actions.reward(stopRespectedReward());

    // Home-screen shortcuts: ?action=gate | rehearse | log | breathe
    const action = new URLSearchParams(window.location.search).get("action");
    if (action) {
      if (action === "log") actions.open({ type: "trade" });
      if (action === "rehearse") actions.open({ type: "rehearse" });
      if (action === "gate" || action === "urge") actions.open({ type: "gate" });
      if (action === "breathe") actions.breathe();
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  }, [actions]);

  const endsAt = data.cooldown?.endsAt;
  useEffect(() => {
    if (!endsAt) return;
    const done = () => {
      if (getData().cooldown?.endsAt !== endsAt) return;
      finishCooldown();
      navigator.vibrate?.([120, 60, 120]);
      actions.toast("Cooldown done. Still want it back?", { label: "Run The Gate", run: () => actions.open({ type: "gate" }) });
      const { settings } = getData();
      if (document.hidden && settings.notifications) {
        void notify(`${settings.cooldownMin} minutes done.`, "Still want it back? That's revenge talking. Run The Gate first.", "rp-cooldown");
      }
      actions.reward(rollReward("cooldown"));
    };
    const t = setTimeout(done, Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(t);
  }, [endsAt, actions]);

  const notifications = data.settings.notifications;
  useEffect(() => {
    if (!notifications) return;
    const KEY = "rprotocol:fired";
    const tick = () => {
      const d = getData();
      const now = new Date();
      const today = dayKey(now);
      const weekday = now.getDay();
      const weekend = weekday === 0 || weekday === 6;
      if (weekend && d.settings.weekendsOff) return;
      const mins = minutesOfDay(now);
      let fired: { day?: string; ids?: string[] } = {};
      try {
        fired = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      } catch {
        /* start fresh */
      }
      const ids = fired.day === today ? (fired.ids ?? []) : [];
      const stopped = evaluateLimits(tradesOn(d, today), d.settings).tripped;
      const due = reminders(d)
        .filter((r) => r.days.includes(weekday))
        .filter((r) => mins >= r.minutes && mins < r.minutes + 10 && !ids.includes(r.id))
        .filter((r) => !(stopped && (r.id === "pre" || r.id === "mid")))
        .map((r) => ({ id: r.id as string, title: r.title, body: r.body }));
      const chain = chainStreak(d);
      if (mins >= 20 * 60 && mins < 20 * 60 + 10 && chain > 0 && !showedUp(d, today) && !ids.includes("chain")) {
        due.push({ id: "chain", title: `Your ${chain}-day chain ends at midnight.`, body: "One rule rehearsed keeps it. Ten seconds." });
      }
      if (!due.length) return;
      due.forEach((n) => void notify(n.title, n.body, `rp-${n.id}`));
      localStorage.setItem(KEY, JSON.stringify({ day: today, ids: [...ids, ...due.map((n) => n.id)] }));
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [notifications]);

  return null;
}
