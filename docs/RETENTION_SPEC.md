# R Protocol: product and retention specification

## 0. Product brief

**What it does.** A trading discipline app. You write your rules in your own words, rehearse them each market day, get told to stop at your limits, and journal every trade in R.

**Who it's for.** Discretionary day traders (FX, gold, indices; retail or prop-firm) who have a strategy and keep breaking it. Their problem is the click they shouldn't have made.

**Constraints.** No server, account, broker link or analytics. Everything stays in `localStorage`. Sign-in is a local profile with an optional passcode.

*The `[DESCRIBE YOUR APP HERE]` slot in the brief was left blank, so this spec uses the R Protocol description.*

---

## 1. Retention loop summary

```
ITCH                 ONE MOVE               VARIABLE PAYOFF         STORED VALUE
urge to click   →    swipe "I'll trade  →   a holographic card, →   your rules, journal,
open bell            this", tap a result,   sometimes (never         streaks, DNA, ghost,
slow afternoon       or run The Gate        for profit)              vault
     ▲                                                                    │
     └──────── a sharper trigger: your own words, your own patterns ◄─────┘
```

**R Protocol is the pause between the urge and the click, and every pause makes the next one more personal.** All loops reward process. Nothing pays out for profit or for trading more, and no "next up" card ever suggests another trade.

### 1.1 The six rules applied

#### ① The Itch

- **Internal trigger:** the urge to get in (FOMO as price runs, revenge after a loss, boredom in a slow session). Secondary: nerves before the open, replaying the day in the evening.
- **Somewhere to put the urge:** *The Gate* grades the setup before the click, and *Breathe* rides the urge out. Both are on the launch screen and are home-screen shortcuts.
- **External triggers:** section 2.6, timed to feelings and quoting the user's own rules.
- **Graduation:** if the user opens before the morning nudge on 4 of the last 5 weekdays, the app offers to retire it.

#### ② The Lazy Thumb

- **Core action, the Rep:** swipe "I'll trade this" on your own rule (a tap works too).
- **Second action:** one tap on −1, BE, +1, +2 or +3 saves a trade. R is the only required field.
- **Low bar for done:** one rep keeps the **Chain**. Every active rule earns a **Full** day. Weekends don't break either.
- **Placement:** the Next Move dock sits in the thumb zone above the tab bar.

#### ③ The Paved Path

The app opens on Today with the **Next Move** already chosen:

1. Cooldown running → Breathe with me
2. Limit hit, no cooldown since → **Stop**
3. A trade with no plan answer → Followed it / Broke it
4. No rules → Write rule 1
5. By session time: pre-market rehearses, then the checklist; in session, rehearsal and checklist come before the first trade, then the result pad; after the close, the post-market checklist
6. Nothing left → Your week, wrapped

| Decision | Smart default |
|---|---|
| Name, passcode, theme | "Trader", off, follow the system |
| Checklist tab | Current session phase |
| "Read my playbook" item | Ticks itself when rehearsal completes |
| Pair, direction, time | Last used, last used, now |
| Grade | From The Gate, if run in the last 4 hours |
| Followed plan | "No" if a limit was already hit, otherwise unset |
| Mood | Unset |
| Rehearsal order | Rules that answer what just happened, then least rehearsed |
| Lot size | Balance 10,000, risk 1%, last pair and stop, preset pip value |
| Limits | 2 trades, −2R, +3R, 2 losses in a row, 15-minute cooldown |

**Deliberate non-defaults:** the app fills in what it can know. It never guesses mood or plan, because guessed answers would corrupt the plan-versus-impulse statistics.

#### ④ The Slot Machine

| Action | Chance of a card |
|---|---|
| Full protocol | 65% |
| Urge survived (Gate walk-away) | 50% |
| Cooldown finished | 40% |
| Plan question answered (yes or no) | 30% |
| Checklist phase completed | 30% |
| Rule written, trade replayed | 20% |

- **Pity timer:** after 4 misses the next eligible action pays.
- **Gold:** an unclaimed milestone. **Rare:** a pattern from your data. **Common:** your own rule quoted back, or a maxim.
- **Delayed surprise:** after a day where you hit a limit and stopped, a gold "You stopped" card.
- Cards flip in with a 3D tilt and holographic foil. Trades logged after a STOP never roll for one.
- **Fixed celebrations:** confetti when all three rings close (once a day), on a full protocol, an A+ setup and gold cards.

#### ⑤ The Bottomless Pit

Every dead end queues a learning action (section 2.5). Trading has one deliberate stopping cue: **STOP TRADING**, then "Close the charts".

#### ⑥ The Piggy Bank

| Stored value | Why it's hard to leave |
|---|---|
| Up to 29 rules in your own words, on a level-by-level journey | Weeks of thought that nobody else can write |
| "Rehearsed 25×" per rule, chain and full streaks | Visible repetition |
| Tagged journal with screenshots, P&L calendar | A personal dataset |
| Ghost trader and Future Lab | Gets sharper with every honest trade |
| Trader DNA (Preparation, Patience, Control, Composure, Honesty) | An identity that moves with behaviour |
| Card vault, urges survived, rank | A record of the hard days |

Points: rule written 10, rep 2, checklist tick 2, full day 20, reviewed trade 5 (capped at the daily trade limit), urge survived 10 and cooldown finished 5 (each capped at 3 a day). Ranks: Observer, Apprentice, Operator, Steward, Professional, Protocol. Backup and CSV export are always one tap away.

---

## 2. Screen-by-screen specification

### 2.0 Flow

```
First run:  Welcome → Today [Write rule 1 | samples] → Rehearse
Daily:      Open → (passcode) → Today / Next Move → … → Done → Wrapped
Before a trade:  The Gate → A+/A/B: size it → result pad   |   C/No: walk away → card
After a loss:    Post-action → Breathe → rate the urge → Today
```

Navigation: a floating sidebar on desktop, a floating five-tab bar on mobile, and quick actions on ⌘K / Ctrl+K or the search button.

### 2.1 Sign-in

A living orb cycles through its moods above "Trade your rules, *not your mood.*" Name, passcode toggle, **Start my protocol**, *Try with demo data*, *Restore*. Returning with a passcode shows a thumb-zone keypad.

### 2.2 Launch screen (Today)

1. Greeting by phase: "Good morning / Stay sharp / Debrief time, *{name}*", "Rest day", or "Step away".
2. **Hero:** three rings around the orb and today's score.
   - *Mind* is the share of active rules rehearsed.
   - *Routine* is the share of checklist items due so far.
   - *Control* starts full and loses 35% per off-plan trade, 8% per unreviewed one and a further 20% after a STOP.
   - Score = 35% Mind + 30% Routine + 35% Control.
3. **State:** Calm, Steady, Heating up, Stop, Cooling down or Locked in. The orb, rings backdrop and aurora change with it. Tapping opens the tilt meter with the reasons (losses in a row, a FOMO tag, a fast re-entry and so on).
4. Limits: trades, net R, loss streak.
5. Tiles: The Gate, Breathe, Lot size, Wrapped.
6. Market clock: a 24-hour dial of Sydney, Tokyo, London and New York in local time, with daylight saving and the London × New York overlap.
7. Today's trades (swipe left to delete), checklist.
8. **Next Move dock.**

**STOP banner:** hazard stripes, the reasons, the user's matching rule, and *Breathe it out*. Logging stays open.

### 2.3 Core action screens

- **Rehearsal:** stacked full-colour cards with your answer large. Swipe right commits, left means later.
- **The Gate:** eight swipeable questions, each quoting your rule. Setup, stop, news and state of mind are deal-breakers. Verdict: A+ (8/8), A (7), B (6), C (5 or fewer), or **No trade**. A closed gate after a STOP offers only Breathe.
- **Breathe:** rate the urge 1–10, box breathing (4-4-4-4) with the orb, your rules on screen, optional synthesised ocean sound, then rate again. "From 7 to 3."
- **Log / edit trade:** R chips plus exact value, pair, direction, plan, grade, mood, time, notes, screenshot.

### 2.4 Post-action screen

The result very large with one line ("A cost of business, not a debt to win back."), a STOP block when tripped, **Did you follow your plan?**, mood as five emoji tiles, grade, direction. Primary: *Stop here and breathe*, *Breathe for 15 minutes* after a loss, or *Done · next step*.

### 2.5 Empty and edge states

| Where | What it says | Where it leads |
|---|---|---|
| Journal empty | Your ledger starts here | Log, demo data, rehearse |
| Search finds nothing | Nothing matches | Clear filters, latest trades |
| End of journal | Now learn from one | Trade replay (from the next day) |
| Stats empty | Your curve starts with one trade | Log or demo |
| Future Lab, few trades | Unlocks at 10 trades | Progress bar |
| Empty vault slots | Drops from discipline, never profit | Rehearse |
| Rehearsal finished | Every rule, rehearsed | Replay, write, read, week |
| Locked level | Finish Level N to unlock | Write that rule |
| Gate after STOP | Closed for today | Breathe it out |
| Cooldown done | Still want it back? | Run The Gate |
| Storage full | Your latest change isn't saved | Back up, open journal |
| Bad backup | Your current data is untouched | Choose again |
| App error | That screen broke | Reload, download backup |

### 2.6 Notification templates

| Feeling | Default time | Title | Body (your matching rule replaces it) |
|---|---|---|---|
| Anticipation | 07:45 | The open is close. Rehearse first. | Before the chart pulls you in: 60 seconds with your own rules. |
| Boredom, FOMO | 12:30 | Slow chart? That's when the itch starts. | Boredom isn't a setup. Run The Gate before you click. |
| Rumination | 17:15, Mon–Thu | Did you trade your plan? | Close the loop while it's fresh. |
| Reflection | 17:15, Friday | Week closed. Which rule broke? | Pick one thing to fix on Monday. |
| Loss aversion | 20:00, if nothing done | Your {n}-day chain ends at midnight. | One rule rehearsed keeps it. |
| Revenge | Cooldown ends in background | 15 minutes done. | That's revenge talking. Run The Gate first. |

At most three scheduled nudges a day plus the chain warning. Morning and mid-session nudges go silent after a STOP. Never "We miss you", and no invented social proof. In-app notifications need the app running; **Add to calendar** covers the four timed nudges when it's closed.

---

## 3. UI placement and visual rules

1. One primary action per screen, in the bottom third, full width.
2. The dock sits above the floating tab bar. Playbook and Journal pin their primary button in the same spot.
3. Dragging is never required: every swipe has a tap or keyboard equivalent.
4. The common answer sits under the right thumb ("Followed it", "Yes").
5. See at the top, act at the bottom. Toasts appear at the top on mobile.
6. Destructive actions can be undone, or need RESET typed.
7. Targets: chips 44 px or more, checklist rows 48 px, primary 64 px or more.
8. Colour carries state: the aurora, orb and rings share one palette per state, and text always sits on a solid or heavily tinted surface.
9. Amber stays the brand and action colour. Mint means kept, coral means broken.
10. Reduced-motion settings stop the aurora, orb, confetti and story timers.

---

## 4. Data and tracking signals

All on device.

| Signal | Captured | Personalises |
|---|---|---|
| First open each day | App open | Retiring the morning nudge |
| Reps per rule per day | Rehearsal | Order, "rehearsed N×", streaks, Mind ring |
| Checklist ticks | Checklist | Routine ring, weakest link, Wrapped focus |
| Trade: R, pair, direction, time | Log | Defaults, curves, session and weekday performance |
| Plan, mood, grade | Post-action | Ghost, plan vs. impulse, tilt meter, DNA |
| Notes, screenshot | Edit | Replay priority |
| Urges, Gate verdicts | The Gate, Breathe | Urges survived, grade prefill |
| Urge rating before and after | Breathe | "Your urges drop N points while you wait" |
| Replay verdicts, cards seen | Replay, rewards | No repeats, pity timer |

**Measuring success without analytics:** plan-followed %, STOP days with no further trade, and full days per week.

---

## 5. Architecture and limits

| Layer | Files |
|---|---|
| Content | `src/data/` |
| Logic | `src/lib/protocol.ts` (limits, next move, streaks), `discipline.ts` (rings, state, DNA), `analysis.ts` (ghost, Monte Carlo, calendar, recap), `sessions.ts` |
| State | `src/lib/store.ts`, validated on load and restore |
| Effects | `orb` (WebGL, CSS fallback), `sound.ts` and `confetti.ts` (generated, no asset files) |
| Screens | `src/screens/`, `src/components/` |
| Offline | `public/sw.js`, `public/manifest.webmanifest` |

Know before relying on it:
- The passcode is a screen lock, not encryption.
- No sync. Move between devices with a JSON backup.
- About 5 MB of storage, so a few dozen screenshots.
- Clearing browser data erases everything. On iPhone, add the app to the Home Screen.
- The market clock uses typical session hours and ignores holidays.
- Future Lab reshuffles your past results. It is not a forecast.
- Install and offline need HTTPS (or localhost).
