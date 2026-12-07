#!/usr/bin/env node
// WebKit check at iPhone sizes: walks the main routes, screenshots each, and fails on
// console errors or anything wider than the screen. Chromium hides iOS-only bugs; this doesn't.
//
//   bun run dev   (or bun run preview)
//   node scripts/iphone-check.mjs [baseUrl] [outDir] [--size=393x852] [--size=375x667] [--demo]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { webkit } from 'playwright';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const [base = 'http://localhost:5173/dlybst/', out = '.playwright/iphone'] = args.filter((a) => !a.startsWith('--'));
const sizes = flags.filter((f) => f.startsWith('--size=')).map((f) => f.slice(7).split('x').map(Number));
if (!sizes.length) sizes.push([393, 852], [375, 667]);
const demo = flags.includes('--demo');

const ROUTES = [
  '', 'add/expense', 'add/workout', 'add/ride', 'add/food', 'add/sleep', 'add/contact', 'add/chore', 'add/journal',
  'life', 'life/money', 'life/money/budget', 'life/money/stats', 'life/train', 'life/train/progress', 'life/train/log',
  'life/sleep', 'life/people', 'life/home', 'life/journal',
  'stats', 'stats/trophies', 'settings', 'settings/data',
];

let failed = 0;
const browser = await webkit.launch();
for (const [w, h] of sizes) {
  const dir = join(out, `${w}x${h}`);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(base);
  // First run: welcome → modules → start.
  const start = page.getByRole('button', { name: 'Get started' });
  if (await start.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
    await start.click();
    await page.getByRole('button', { name: /^Start with/ }).click();
    await page.locator('nav.tabs').waitFor();
  }
  if (demo) {
    await page.evaluate(() => window.__dlybstDemo?.());
    await page.waitForTimeout(800);
    // Demo data unlocks milestones: dismiss the celebration sheets.
    for (let i = 0; i < 5; i++) {
      const nice = page.getByRole('button', { name: 'Nice' });
      if (!(await nice.isVisible().catch(() => false))) break;
      await nice.click();
      await page.waitForTimeout(300);
    }
  }

  for (const r of ROUTES) {
    await page.goto(`${base}#/${r}`);
    await page.waitForTimeout(900);
    const over = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const bad = [];
      for (const el of document.querySelectorAll('body *')) {
        const b = el.getBoundingClientRect();
        if (b.width && (b.right > vw + 1 || b.left < -1) && !el.closest('.hscroll, .sheet-wrap, svg')) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(b.left)}→${Math.round(b.right)}`);
      }
      return { scroll: document.documentElement.scrollWidth > vw, bad: bad.slice(0, 5) };
    });
    if (!(await page.locator('nav.tabs').count())) {
      failed++;
      console.log(`✗ ${w}x${h} #/${r}: app shell did not render`);
    }
    const name = r ? r.replaceAll('/', '_') : 'today';
    await page.screenshot({ path: join(dir, `${name}.png`) });
    const problems = [...(over.scroll ? [`page scrolls sideways`] : []), ...over.bad];
    if (problems.length) {
      failed++;
      console.log(`✗ ${w}x${h} #/${r}: ${problems.join('; ')}`);
    }
  }
  if (errors.length) {
    failed++;
    console.log(`✗ ${w}x${h} console:\n  ${[...new Set(errors)].join('\n  ')}`);
  }
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} problem(s). Screenshots in ${out}` : `✓ All routes fit at ${sizes.map((s) => s.join('x')).join(', ')}. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);
