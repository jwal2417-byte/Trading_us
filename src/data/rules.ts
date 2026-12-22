export interface Rule {
  id: string;
  level: number;
  n: number;
  title: string;
  question: string;
  starter: string;
  sample: string;
}

export const LEVELS = [
  { n: 1, name: "Know your market", blurb: "What you trade, when, and what you ignore." },
  { n: 2, name: "Execution", blurb: "The exact setup, entry, stop and target." },
  { n: 3, name: "Protection", blurb: "The limits that keep you in the game." },
  { n: 4, name: "Mind and routine", blurb: "The person placing the orders." },
  { n: 5, name: "Review and grow", blurb: "How today makes tomorrow better." },
] as const;

type Seed = [title: string, question: string, starter: string, sample: string];

const SEEDS: Seed[][] = [
  [
    ["Instruments", "Which pairs do you trade, and which do you never touch?", "I only trade…", "I trade XAUUSD and EURUSD. No exotics, nothing I haven't journaled."],
    ["Session", "Which session and hours do you trade, in your own time?", "My window is…", "London open to New York lunch. Outside it, the charts stay closed."],
    ["Bias", "How do you decide the higher-timeframe bias?", "I decide direction by…", "H4 structure sets bias. Higher highs and lows: longs only. Unclear: no trade."],
    ["Key levels", "Which levels matter to you, and how do you mark them?", "Before the session I mark…", "Previous day high and low, weekly open and H4 zones, marked before the session."],
    ["News", "Which events keep you flat?", "I stay out when…", "No entries 30 minutes either side of CPI, NFP, FOMC and rate decisions."],
    ["No-trade days", "What kind of day do you skip entirely?", "I don't trade on days when…", "Bank holidays, days with no range, and days I slept badly."],
  ],
  [
    ["The setup", "Describe the one or two setups you're allowed to take.", "I only take…", "A sweep of the Asian range, then a break of structure with the H4 bias."],
    ["Context", "What must be true before you even look for an entry?", "I only look when…", "Price is at a marked level, in the direction of bias, during my session."],
    ["Entry trigger", "What exactly makes you click?", "I enter when…", "An M5 close back inside the range after the sweep. No close, no click."],
    ["Stop loss", "Where does your stop go, and why there?", "My stop goes…", "Beyond the sweep wick plus spread, where the idea is proven wrong."],
    ["Targets", "Where is your first target, and how do you manage the rest?", "I take profit at…", "Half at 1.5R at the next liquidity pool. The runner trails M15 structure."],
    ["Minimum reward", "What is the lowest reward-to-risk you'll accept?", "I pass if…", "2R to the first opposing level. If it isn't there, I pass."],
    ["Grading", "What separates an A+ setup from a B?", "An A+ has…", "A+: bias, level, sweep and session all line up. B: one is missing. C: I skip it."],
    ["Cancel", "When do you cancel a pending order?", "I cancel when…", "If price hits the target before filling me, or news is 30 minutes away."],
    ["Missed move", "What do you do when price runs without you?", "If I miss it, I…", "Nothing. I screenshot it and wait for the next one. I never chase."],
  ],
  [
    ["Risk", "How much do you risk per trade?", "I risk…", "1% of balance, sized with the calculator. Never rounded up."],
    ["Daily loss limit", "What is your daily loss limit, and what happens when you hit it?", "At minus…", "At −2R I close the platform. The next decision is tomorrow's."],
    ["Trade cap", "How many trades per day, at most?", "No more than…", "Two. My edge is in the best two, not the next five."],
    ["Winning stop", "When do you stop after winning?", "I stop when I'm up…", "At +3R I'm done. Greed gives green days back."],
    ["After a loss", "What do you do after a loss, before the next trade?", "After a loss I…", "Stand up, start the 15-minute timer, re-read my entry rule. Then decide."],
    ["Stops are final", "Finish the sentence: I never move my stop…", "I never move my stop…", "…further from entry. If I want to, the idea is already wrong."],
  ],
  [
    ["Pre-market", "What's your routine before the first chart?", "Before I open charts I…", "Coffee, calendar, levels, playbook. In that order, before the open."],
    ["FOMO", "How do you know you're in FOMO, and what's your counter-move?", "I know it's FOMO when…", "My hand goes to market order. I open this app and wait one candle."],
    ["Revenge", "What does revenge trading look like for you, and what breaks it?", "Revenge for me is…", "Bigger size right after a loss. A walk outside breaks it."],
    ["Not fit", "When are you not fit to trade?", "I don't trade if…", "Under 6 hours' sleep, after an argument, or when I need the money."],
    ["Shutdown", "How do you end your trading day?", "My day ends when…", "Every trade logged, one lesson for tomorrow, platform closed."],
  ],
  [
    ["Trade review", "What do you check after each trade?", "After every trade I…", "Did it match a setup? Was size right? How did I feel? Screenshot it."],
    ["Weekly review", "When and how do you review your week?", "Every week I…", "Friday close: stats, the worst rule break, one thing to fix next week."],
    ["Growth", "Which one habit are you building now, and how will you measure it?", "Right now I'm working on…", "Waiting for the candle close. Measured by plan-followed above 90%."],
  ],
];

export const RULES: Rule[] = SEEDS.flatMap((group, li) =>
  group.map(([title, question, starter, sample], i) => ({
    id: `L${li + 1}-${i + 1}`,
    level: li + 1,
    n: SEEDS.slice(0, li).reduce((s, g) => s + g.length, 0) + i + 1,
    title,
    question,
    starter,
    sample,
  })),
);

export const RULE_BY_ID: Record<string, Rule> = Object.fromEntries(RULES.map((r) => [r.id, r]));
