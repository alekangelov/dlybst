# dly: kickoff brief

> One app for the whole day: money, training, sleep, people, home, journal. Built from **bdgt** (`../bdgt`) and **wrk** (`../wrk`), which it replaces. Same stack, same design language (`docs/DESIGN.md`, Iron · Mono), same workflow.

## Why one app
- On iPhone every home-screen web app has its **own storage**: wrk and bdgt can never see each other's data. In one app they can, which unlocks the feature no single-purpose app has: **cross-module insights** ("you spend 34% more after nights under 6 h", "lifts stall in weeks you sleep < 7 h").
- One install, one backup, one Today, one streak system, one design kit instead of copies.

## Non-negotiables (from bdgt/wrk)
- PWA on GitHub Pages, offline-first, installable. Base path `/dly/`. Hash router.
- All data on device (Dexie). No accounts, no backend, no analytics. JSON backup/restore + backup reminder.
- Design: `docs/DESIGN.md` exactly. Lessons: `--vp-gap` iOS 26 fix, `100dvh`, inputs ≥ 17px, 44px targets, `animation-fill-mode: backwards` near fixed elements, **bars animate scale only (size with insets, never inline transform)**, buttons never wrap, amounts use `whole: 'auto'` in tight spots, test in **WebKit at 393×852** (iPhone 14 Pro), not only Chromium.
- Logic in pure, tested functions; screens never compute domain logic inline. Money in integer cents.
- Commit to `main`; `bunx tsc --noEmit && bun run test && bun run build` before push; Actions deploys.

## The five-second rule, kept
A blended app dies if Today becomes a wall. Rules:
- **Today = one compact card per enabled module**, each with exactly one hero ("€29 safe", "Push 1 · 52 min", "Sleep debt 1h 10m", "Call Mom · 23 days", "Filter due"). Tap → that module. Cards ordered by **what needs you now** (overdue/actionable first), user can pin order.
- One **day ring** at the top: share of today's module "dos" done (logged spend or no-spend, trained or rest day, sleep logged, nobody overdue, chores done, journal line).
- Modules can be turned off; a disabled module vanishes everywhere.

## Navigation (4 tabs)
**Today · Add · Life · Stats**
- **Add:** one sheet, type chips first (Expense · Set/Workout · Ride · Food · Sleep · Contact · Chore · Journal), then that module's fast-entry form. Expense keeps bdgt's keypad flow. Remembers last type; deep links `#/add/expense?amount=…`, `#/add/sleep?…`.
- **Life:** grid of module tiles (hero number + icon) → each module's own screens (bdgt's Budget/Recurring/Wishlist, wrk's Train/Queue/Ride timer, …). Drill-down = push transition inside the Life tab.
- **Stats:** Overview (day-ring history, combined week score, **Insights**) + per-module stats + Trophies (all milestones).
- Settings from the gear on Today: modules on/off, per-module settings, data.

## Architecture
```
src/
  core/         router, PWA boot, db (Dexie), backup, dates, money, toast, model plumbing
  ui/           kit, charts, icons, app.css (+ module css)          ← one shared kit
  modules/
    money/      ← bdgt (domain/, db/, screens/, card.tsx, add.tsx, stats.tsx)
    train/      ← wrk lifting + rides + nutrition/weight
    sleep/  people/  home/  journal/
  insights/     cross-module correlations (pure, tested)
  shell/        Today, Add sheet, Life grid, Stats, Settings, Onboarding
```
**Module contract** (`src/core/module.ts`):
```ts
interface Module {
  id: 'money' | 'train' | 'sleep' | 'people' | 'home' | 'journal';
  name: string; icon: LucideIcon;
  tables: Record<string, string>;            // Dexie store schemas, prefixed `${id}_`
  seed?(db): Promise<void>;
  useModel(): ModuleModel | undefined;       // live data + derived numbers
  Card: FC<{ m }>;                           // Today card (one hero)
  AddForm?: FC<{ onDone }>;                  // in the Add sheet
  routes: (path: string[]) => ReactNode;     // under #/life/<id>/…
  stats?: FC; onboarding?: FC;
  todo?(m): { done: boolean; label: string }[];   // feeds the day ring
  weekScore?(m, week): { score: number; parts: … }; // feeds the combined score
  milestones?(m): Milestone[];
  daily?(m, from, to): Map<ISODate, Record<string, number>>; // metrics for insights
  importLegacy?(json): Promise<number>;      // wrk / bdgt backup import
}
```
Screens load per module with `import()` (lazy): only Today cards and Add forms are in the main bundle.

**DB:** one Dexie database `dly`, tables namespaced per module (`money_transactions`, `train_workouts`, …), shared `settings` (enabled modules, card order, day-ring history, celebrated milestones, lastBackupAt). Schema version bumps when modules add tables.

## Modules
**money** = bdgt as is (safe to spend, budgets + rollover, recurring, detective, wishlist, afford, CSV import, goals, net worth, heatmap, no-spend). Card: safe-to-spend + spent today. Todo: spend logged or no-spend.

**train** = wrk as is (queue, progression, RIR, PRs, rest timer, interval timer, rides, adaptive TDEE, weight trend, goals). Card: next session or today's ride + weekly score ring. Todo: trained/rode/rest day per plan.

**sleep** (new): log bed + wake in two taps (defaults from history; "Woke up" button logs now). Optional quality 1–5, naps. Domain: duration, **sleep debt** (rolling 14 days vs target), consistency (σ of midpoint), tonight's target bedtime, social jetlag. Card: last night + debt. Todo: logged last night. Milestones: 7 nights on target, consistency streaks.

**people** (new): person {name, cadence, last contact, birthday, notes, gift ideas}. "Overdue" queue sorted by days over cadence; one-tap log (call / text / met). Birthday reminders 7 days ahead. Card: most overdue person or upcoming birthday. Todo: nobody overdue. Milestones: 30 days nobody overdue.

**home** (new): chores/admin items with cadence or due date (filters, car service, plants, insurance renewal, passport/ID expiry, warranty end). **Reuses money's recurring engine** (anchor days, catch-up, done/skip). Card: due today/overdue count. Todo: nothing overdue.

**journal** (new): one line a day + mood 1–5 (+ optional tags). Mood heatmap (same component as money's), "on this day" from earlier years, streak. Card: today's prompt or written line. Todo: wrote today.

## Cross-module insights (the reason to blend)
Pure functions over each module's `daily()` metrics: for each pair (e.g. sleep hours → next-day spend, sleep → lift progression, mood ↔ spend, training days ↔ mood) compute effect size with simple bucketed comparisons (below/above median) and only show results with ≥ 21 days of paired data and a meaningful difference. Phrase plainly, never causal: "On days after < 6 h sleep you spent €18 more (n = 24)". Stats → Overview → Insights; best one surfaces on Today weekly.

## Migration
- Settings → Data → **Import wrk backup** / **Import bdgt backup**: maps their tables into `train_*` / `money_*`, keeps ids, merges settings. Idempotent (re-import replaces that module's data after confirm).
- wrk and bdgt stay live until dly has their full feature set; then their READMEs point here.

## Build order
1. Scaffold `dly` from bdgt (config, kit, charts, PWA, Pages workflow), restructure into core/ui/shell, module contract, lazy routes, combined Today/Add/Life/Stats shells, WebKit check script (`scripts/iphone-check.mjs`).
2. **money** module: move bdgt code under `modules/money`, adapt to contract; bdgt backup import. All bdgt tests pass.
3. **train** module: port wrk (domain + db + screens), adapt to contract and shared kit; wrk backup import. All wrk tests pass.
4. Day ring + combined week score + unified Trophies.
5. **sleep**. 6. **people**. 7. **home**. 8. **journal**.
9. Cross-module insights.
10. Onboarding: pick modules, then each module's short setup.
11. QA in WebKit at 393×852 and 375×667, README showcase.

## Open questions
- Name: `dly` (placeholder; rename before the repo exists).
- Day ring: equal weight per module, or let the user weight them?
- Should dly also replace the wrk/bdgt URLs (redirect) once complete, or leave them running?
