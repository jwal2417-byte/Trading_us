import { useEffect, useRef, useState } from "react";
import { BookOpen, Calculator, ChartLine, Crosshair, Moon, NotebookPen, Plus, Repeat, Search, Settings2, ShieldCheck, Sparkles, Volume2, Wind, type LucideIcon } from "lucide-react";
import { getData, setSettings } from "../lib/store";
import { cn } from "../utils/cn";
import { useActions } from "./actions";

interface Command {
  label: string;
  words: string;
  icon: LucideIcon;
  run: () => void;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const actions = useActions();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const go = (tab: Parameters<typeof actions.go>[0]) => () => {
    actions.close();
    actions.go(tab);
  };

  const commands: Command[] = [
    { label: "Run The Gate", words: "grade setup check urge trade", icon: ShieldCheck, run: () => actions.open({ type: "gate" }) },
    { label: "Log a trade", words: "add journal result", icon: Plus, run: () => actions.open({ type: "trade" }) },
    { label: "Rehearse rules", words: "playbook practice", icon: Repeat, run: () => actions.open({ type: "rehearse" }) },
    { label: "Breathe", words: "cooldown calm urge tilt", icon: Wind, run: () => actions.breathe() },
    { label: "Lot size calculator", words: "position risk", icon: Calculator, run: () => actions.open({ type: "calculator" }) },
    { label: "Your week, wrapped", words: "recap summary stories", icon: Sparkles, run: () => actions.wrapped() },
    { label: "Go to Today", words: "home", icon: Crosshair, run: go("today") },
    { label: "Go to Playbook", words: "rules", icon: BookOpen, run: go("playbook") },
    { label: "Go to Journal", words: "trades calendar", icon: NotebookPen, run: go("journal") },
    { label: "Go to Stats", words: "charts analytics ghost dna", icon: ChartLine, run: go("stats") },
    { label: "Go to Settings", words: "backup export limits", icon: Settings2, run: go("settings") },
    {
      label: "Switch theme",
      words: "dark light mode",
      icon: Moon,
      run: () => setSettings({ theme: document.documentElement.classList.contains("dark") ? "light" : "dark" }),
    },
    { label: "Toggle sound", words: "mute audio", icon: Volume2, run: () => setSettings({ sound: !getData().settings.sound }) },
  ];

  const q = query.trim().toLowerCase();
  const results = commands.filter((c) => !q || `${c.label} ${c.words}`.toLowerCase().includes(q));

  const run = (c: Command | undefined) => {
    if (!c) return;
    onClose();
    c.run();
  };

  useEffect(() => {
    input.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-[#07040f]/55 backdrop-blur-md" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Quick actions" className="animate-rise relative w-full max-w-md overflow-hidden rounded-[28px] border border-line bg-solid/95 shadow-2xl backdrop-blur-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-5 w-5 text-muted" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls="commands"
            aria-label="Search actions"
            value={query}
            placeholder="What do you need?"
            className="min-h-14 flex-1 bg-transparent outline-none"
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(results.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter") run(results[index]);
            }}
          />
        </div>
        <ul id="commands" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
          {results.map((c, i) => {
            const Icon = c.icon;
            return (
              <li key={c.label} role="option" aria-selected={i === index}>
                <button
                  type="button"
                  onClick={() => run(c)}
                  onPointerEnter={() => setIndex(i)}
                  className={cn("flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-sm font-semibold", i === index && "bg-surface-2")}
                >
                  <span className={cn("grid h-8 w-8 place-items-center rounded-xl", i === index ? "btn-glow" : "bg-surface-2")}>
                    <Icon className="h-4 w-4" />
                  </span>
                  {c.label}
                </button>
              </li>
            );
          })}
          {!results.length && <li className="p-6 text-center text-sm text-muted">Nothing matches. Try “gate” or “breathe”.</li>}
        </ul>
      </div>
    </div>
  );
}
