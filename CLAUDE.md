# dlybst

One personal iPhone PWA for the whole day: money (from `../bdgt`), training (from `../wrk`), sleep, people, home, journal, plus cross-module insights. React 19, TypeScript strict, Vite, Dexie (IndexedDB, on-device only), bun, Vitest. Deployed to GitHub Pages (`/dlybst/`) on every push to `main`. Brief: `INIT.md`.

- **Design:** all UI follows `docs/DESIGN.md` (Iron · Mono). Bars animate scale only; size them with insets, never an inline `transform`. `animation-fill-mode: backwards` near fixed elements. Inputs ≥ 17px, targets ≥ 44px, buttons never wrap.
- **Structure:** `src/core` (router, db, backup, dates, money, toast, module contract), `src/ui` (shared kit, charts, CSS), `src/shell` (Today, Add, Life, Stats, Settings, Onboarding), `src/modules/<id>` (one folder per module), `src/insights` (cross-module, pure).
- **Module contract:** `src/core/module.ts`. Register a module in `src/modules/index.ts` and its tables in `src/modules/stores.ts`. Screens/Stats/AddForm are `lazy()`; only `index.tsx` (Card, tile, todo…) is in the main bundle.
- **DB:** one Dexie database `dlybst`; module tables are prefixed (`money_transactions`). Modules use `scoped(db, prefix, TABLES)` so their code keeps short names (`db.transactions`). New tables or indexes → bump the version in `src/core/appDb.ts` (add a `.version(n)`), never edit an old one once shipped.
- **Routing:** module code writes paths as if it were the whole app (`href('settings/goals')`); its `router.ts` maps them under `#/life/<id>/…`. Kit links read the base from `BaseContext`.
- **Logic** lives in pure functions with tests; screens never compute domain logic inline. Money is integer cents.
- **Workflow:** commit straight to `main`. Before pushing: `bunx tsc --noEmit && bun run test && bun run build`. UI changes: `bun run dev`, then `node scripts/iphone-check.mjs http://localhost:5173/dlybst/ --demo` (WebKit at 393×852 and 375×667). Flows: `bun scripts/make-legacy-backups.ts .playwright/qa && BASE=http://localhost:5173/dlybst/ node scripts/qa-flows.mjs` (setup, one entry per module, on/off, backup/restore, legacy imports, deep links).
- **WebKit gotchas found in QA:** form controls overlaid on custom UI need explicit `width/height: 100%` (WebKit ignores `inset: 0` on them); never let a blur-commit change layout above a button (the tap gets lost).
