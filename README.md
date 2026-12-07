# dlybst

One app for the whole day, on an iPhone: **money, training, sleep, people, home, journal**. One look each morning tells you what needs you; everything stays on the phone.

It replaces [bdgt](../bdgt) (money) and [wrk](../wrk) (training). As one app, the modules can see each other's data, which makes **cross-module insights** possible: "After nights under 6.5 h you spent €18 more".

<p>
  <img src="docs/screens/today.png" width="200" alt="Today: day ring and one card per module">
  <img src="docs/screens/add_expense.png" width="200" alt="Add: type chips, then the expense keypad">
  <img src="docs/screens/life.png" width="200" alt="Life: a tile per module">
  <img src="docs/screens/stats.png" width="200" alt="Stats: combined week score and day ring history">
</p>

## Today, Add, Life, Stats

- **Today:** a **day ring** shows the share of today's to-dos you've done: spending logged, trained or rested, sleep logged, nobody overdue, chores done, a journal line. Below it is one compact card per module, each with a single headline number ("€29 safe", "Push 1 · 40 min", "Call Grandma", "2 things due"). Cards are sorted by what needs you now, and you can pin any to the top. A weekly insight and a backup reminder sit at the bottom.
- **Add:** type chips first (Expense · Workout · Ride · Food · Sleep · Contact · Chore · Journal), then that module's fast-entry form. It remembers the last type you used, and deep links like `#/add/expense?amount=3.20&payee=Starbucks` or `#/add/food?kcal=650` work for iOS Shortcuts.
- **Life:** a tile per module. Each opens that module's own screens (budget, wishlist, training queue, ride timer, sleep history, people, chores, journal entries…).
- **Stats:** a combined week score, day ring history, insights, a section per module, and **Trophies** across every module.
- **Settings** (gear on Today): turn modules on and off (an off module disappears everywhere, but its data stays), pin cards, open each module's settings, and manage backup, restore and import.

## Modules

| | |
|---|---|
| **Money** (bdgt) | Safe to spend today, budgets with rollover, recurring bills, subscription detective, wishlist with a cooling-off period, "Can I afford it?", CSV import, goals, spending heatmap, no-spend days. Accounts in **several currencies**, each its own pot (own safe to spend, budgets, stats; no conversion, optional manual rates for a rough total). **Net worth** across cash, savings, investments, **real estate, land, vehicles** and loans/mortgages, valued by dated snapshots. |
| **Train** (wrk) | Lifting queue with progression, RIR, PRs, rest timer, interval ride timer, rides, adaptive TDEE, weight trend, goals. |
| **Sleep** | Bed and wake in two taps (or one "Woke up" tap), rolling 14-day sleep debt, rhythm consistency, tonight's target bedtime, social jetlag. |
| **People** | How often you want to be in touch with each person, an overdue queue with one-tap call/text/met, birthday reminders 7 days ahead, gift ideas. |
| **Home** | Chores and admin dates (filters, plants, car service, insurance, passport/ID expiry, warranties) on the same recurrence engine as money's bills. Done or skip, with catch-up. |
| **Journal** | One line a day plus a mood, daily prompt, streaks, "on this day", mood heatmap, mood by weekday and by tag. |

<p>
  <img src="docs/screens/life_sleep.png" width="160" alt="Sleep">
  <img src="docs/screens/life_people.png" width="160" alt="People">
  <img src="docs/screens/life_home.png" width="160" alt="Home">
  <img src="docs/screens/life_journal.png" width="160" alt="Journal">
  <img src="docs/screens/life_money.png" width="160" alt="Money">
</p>

## Insights

Each module offers daily numbers: sleep hours, spending, mood, training days, days with contact, chores done. For every cross-module pair, dlybst splits the days into below and above the median (or 0 and 1) and compares the averages. A result only appears with **at least 21 paired days**, at least 7 days in each group, and a clear standardised difference. Results are phrased as patterns, never as causes, and show their n.

## Private by design

An installable PWA (GitHub Pages, `/dlybst/`). All data is stored on the phone in one IndexedDB database. There are no accounts, servers or analytics.

- **Backup:** one JSON backup holds every module. A reminder appears after 14 days without one.
- **Moving in from the old apps:** use **Import bdgt backup** and **Import wrk backup** under Settings → Data. Importing again replaces that module's data.

## Stack

Vite · React 19 · TypeScript (strict) · Dexie · vite-plugin-pwa · lucide-react · Vitest + fake-indexeddb · Playwright (WebKit check) · bun. Design language: [`docs/DESIGN.md`](docs/DESIGN.md). Architecture and module contract: [`CLAUDE.md`](CLAUDE.md), [`src/core/module.ts`](src/core/module.ts).

```sh
bun install
bun run dev                 # http://localhost:5173/dlybst/
bun run test
bunx tsc --noEmit && bun run build
node scripts/iphone-check.mjs http://localhost:5173/dlybst/ --demo   # WebKit at 393×852 and 375×667
```

Settings → Data → **Load demo data** fills every module with about ten weeks of sample data.
