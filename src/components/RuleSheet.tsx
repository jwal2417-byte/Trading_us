import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { LEVELS, RULE_BY_ID } from "../data/rules";
import { levelProgress, nextUnwritten } from "../lib/protocol";
import { rollReward } from "../lib/rewards";
import { getData, useData, writeRule } from "../lib/store";
import { useActions } from "./actions";
import { Button, Sheet, TextLink, inputClass } from "./ui";

export function RuleSheet({ ruleId }: { ruleId: string }) {
  const data = useData();
  const actions = useActions();
  const rule = RULE_BY_ID[ruleId];
  const [text, setText] = useState(data.rules[ruleId] ?? "");
  const [example, setExample] = useState(false);

  const otherUnwritten = levelProgress(data)
    .filter((l) => l.unlocked)
    .flatMap((l) => l.rules)
    .some((r) => r.id !== ruleId && !data.rules[r.id]?.trim());
  const level = levelProgress(data)[rule.level - 1];
  const completesLevel = level.rules.every((r) => r.id === ruleId || data.rules[r.id]?.trim()) && rule.level < LEVELS.length;
  const offerNext = otherUnwritten || (completesLevel && !data.rules[ruleId]?.trim());

  const save = (andNext: boolean) => {
    const before = levelProgress(getData()).filter((l) => l.unlocked).length;
    const isNew = !getData().rules[ruleId]?.trim() && Boolean(text.trim());
    writeRule(ruleId, text);
    const unlocked = levelProgress(getData()).filter((l) => l.unlocked).length;
    if (unlocked > before) actions.toast(`Level ${unlocked} unlocked: ${LEVELS[unlocked - 1].name}`);
    if (isNew) actions.reward(rollReward("rule"));
    const next = andNext ? nextUnwritten(getData()) : undefined;
    if (next) actions.open({ type: "rule", ruleId: next.id });
    else actions.close();
  };

  return (
    <Sheet
      title={`Rule ${rule.n} of 29`}
      onClose={actions.close}
      footer={
        <div>
          <Button variant="primary" size="lg" className="w-full" disabled={!text.trim()} onClick={() => save(offerNext)}>
            {offerNext ? "Save & next rule" : "Save rule"}
          </Button>
          <div className="flex justify-between">
            <TextLink onClick={actions.close}>Cancel</TextLink>
            {offerNext && text.trim() && <TextLink onClick={() => save(false)}>Save only</TextLink>}
            {data.rules[ruleId] && !text.trim() && <TextLink onClick={() => save(false)}>Remove rule</TextLink>}
          </div>
        </div>
      }
    >
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#ffb020] via-[#ff4f8b] to-[#7c3aed] p-5 text-white">
        <span aria-hidden className="absolute -right-2 -top-7 font-display text-[7rem] font-extrabold leading-none opacity-20">
          {rule.n}
        </span>
        <p className="relative text-xs font-bold uppercase tracking-widest text-white/80">
          {LEVELS[rule.level - 1].name} · {rule.title}
        </p>
        <label htmlFor="rule-text" className="relative mt-2 block font-display text-2xl font-extrabold leading-tight tracking-tight">
          {rule.question}
        </label>
      </div>
      <textarea
        id="rule-text"
        autoFocus
        className={`${inputClass} serif mt-3 min-h-32 !text-2xl leading-snug`}
        placeholder={rule.starter}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) save(offerNext);
        }}
      />
      <p className="mt-1 text-xs text-muted">In your own words. You'll read this back every market day.</p>
      {example ? (
        <div className="mt-3 rounded-3xl bg-surface-2 p-4 text-sm">
          <p className="italic">“{rule.sample}”</p>
          <Button variant="ghost" size="sm" className="mt-1 -ml-2 text-accent-strong" onClick={() => setText(rule.sample)}>
            Use as a starting point
          </Button>
        </div>
      ) : (
        <Button variant="ghost" size="sm" className="mt-2 -ml-2" onClick={() => setExample(true)}>
          <Lightbulb className="h-4 w-4" /> Show an example
        </Button>
      )}
    </Sheet>
  );
}
