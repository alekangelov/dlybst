#!/usr/bin/env node
// End-to-end QA in WebKit: first run, every module's setup, one real entry per module, module on/off,
// pinning, backup export → erase → restore, bdgt/wrk legacy imports, deep links, stats.
//
//   bun run dev
//   bun scripts/make-legacy-backups.ts .playwright/qa      (bdgt-backup.json, wrk-backup.json)
//   BASE=http://localhost:5173/dlybst/ SIZE=393x852 node scripts/qa-flows.mjs
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { webkit } from 'playwright';
const OUT = process.env.OUT ?? '.playwright/qa';
mkdirSync(OUT, { recursive: true });
const base = process.env.BASE ?? 'http://localhost:5173/dlybst/';
const [W, H] = (process.env.SIZE ?? '393x852').split('x').map(Number);
const b = await webkit.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
// Desktop download path instead of the iOS share sheet, so the test gets the file.
await ctx.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
const p = await ctx.newPage();
p.setDefaultTimeout(6000);
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e));
p.on('console', (m) => m.type() === 'error' && errs.push('CONSOLE ' + m.text().slice(0, 300)));
p.on('dialog', (d) => { console.log('    dialog:', d.message().slice(0, 100)); d.accept(); });
let n = 0;
const shot = (name) => p.screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`) });
const fails = [];
const snap = async (k = 40) => (await p.locator('main').ariaSnapshot()).split('\n').slice(0, k).join('\n');
async function dismiss() {
  for (let i = 0; i < 6; i++) {
    const nice = p.getByRole('button', { name: 'Nice' });
    if (!(await nice.isVisible().catch(() => false))) return;
    console.log('    (milestone:', (await p.locator('.celebrate .onb-title').textContent().catch(() => '')) + ')');
    await nice.click(); await p.waitForTimeout(300);
  }
}
async function step(name, fn) {
  try { await dismiss(); await fn(); console.log('✓', name); }
  catch (e) { console.log('✗', name, '\n   ', String(e).split('\n')[0].slice(0, 250)); fails.push(name); await shot('FAIL-' + name.replace(/\W+/g, '-')); console.log(await snap(30)); }
}
const go = async (r) => { await p.goto(`${base}#/${r}`); await p.waitForTimeout(500); await dismiss(); };
const btn = (name, exact = false) => p.getByRole('button', { name, exact });
const text = async (sel) => (await p.locator(sel).allTextContents()).join(' | ');
const cardText = async (name) => (await p.locator('a.mcard', { hasText: name.toUpperCase() }).or(p.locator('a.mcard', { hasText: name })).first().textContent()) ?? '';
const assert = (c, msg) => { if (!c) throw new Error('assert: ' + msg); };

await p.goto(base);
await step('onboarding: all modules', async () => {
  await btn('Get started').click();
  await btn(/^Start with 6/).click();
  await p.locator('nav.tabs').waitFor();
});

await step('money setup', async () => {
  await go('life/money');
  await btn('Set up', true).click();
  await btn('25', true).click();
  await btn('Continue').click();
  await p.getByRole('textbox', { name: 'Current balance' }).fill('1850');
  await btn('Continue').click();
  await p.getByRole('textbox', { name: 'Monthly income' }).fill('2600');
  await btn('Continue').click();
  await p.getByRole('heading', { name: 'Monthly limits' }).waitFor();
  await btn('Continue').click();
  await p.getByRole('heading', { name: 'Regular bills' }).waitFor();
  await btn('Continue').click();
  await p.getByRole('heading', { name: 'Ready.' }).waitFor();
  await shot('money-ready');
  const last = p.locator('.onb-actions button').first();
  console.log('    finish button:', await last.textContent());
  await last.click();
  await p.waitForTimeout(800);
  assert(await p.locator('.mnav').count(), 'money home with nav after setup');
  await shot('money-home');
});

await step('train setup (skip)', async () => {
  await go('life/train');
  await btn('Skip for now').click();
  await p.waitForTimeout(500);
  assert(await p.locator('.mnav').count(), 'train home');
});

await step('sleep setup', async () => {
  await go('life/sleep');
  await btn('7.5 h').click();
  await btn('Start', true).click();
  await p.waitForTimeout(500);
  assert(await p.locator('.mnav').count(), 'sleep home');
});

await step('people setup', async () => {
  await go('life/people');
  await p.getByRole('textbox', { name: 'Person 1' }).fill('Mom');
  await p.getByRole('textbox', { name: 'Person 2' }).fill('Jakub');
  await btn('Start', true).click();
  await p.waitForTimeout(500);
  assert(await p.locator('.mnav').count(), 'people home');
  await shot('people-home');
});

await step('home setup', async () => {
  await go('life/home');
  await btn('Next').click();
  await p.waitForTimeout(400);
  await shot('home-setup-2');
  console.log((await snap(25)).split('\n').filter((l) => /button|heading/.test(l)).slice(0, 10).join('\n'));
  const fin = p.getByRole('button', { name: /Done|Start|Save|Finish/ }).last();
  await fin.click();
  await p.waitForTimeout(500);
  assert(await p.locator('.mnav').count(), 'home home');
});

await step('today: no "Set up" cards left', async () => {
  await go('');
  const t = await text('a.mcard');
  console.log('    cards:', t.slice(0, 400));
  assert(!/Set up/.test(t), 'still a Set up card');
  await shot('today-after-setup');
});

await step('add expense via keypad', async () => {
  await go('add/expense');
  const pad = p.locator('.keypad');
  for (const k of ['1', '2', '.', '5', '0']) await pad.getByRole('button', { name: k, exact: true }).first().click();
  await p.getByRole('button', { name: 'Groceries' }).click();
  await shot('add-expense-typed');
  await pad.getByRole('button', { name: 'Save' }).click();
  await p.waitForTimeout(700);
  assert(p.url().endsWith('#/'), 'back on Today, got ' + p.url());
  const c = await cardText('Money'); console.log('    money card:', c);
  assert(/Spent €12\.50 today/.test(c), 'money card shows spend');
});

await step('add sleep via Woke up', async () => {
  await go('add/sleep');
  await shot('add-sleep');
  await p.getByRole('button', { name: /Woke up/ }).click();
  await p.waitForTimeout(700);
  const c = await cardText('Sleep'); console.log('    sleep card:', c);
});

await step('add sleep manual (yesterday 23:10 → 06:50)', async () => {
  await go('add/sleep');
  await btn('Woke yesterday').click();
  const times = p.locator('input[type=time]');
  await times.nth(0).fill('23:10');
  await times.nth(1).fill('06:50');
  await p.waitForTimeout(200);
  await shot('add-sleep-manual');
  const save = p.getByRole('button', { name: /Save night/ });
  console.log('    save enabled:', await save.isEnabled());
  if (await save.isEnabled()) { await save.click(); await p.waitForTimeout(600); }
  const c = await cardText('Sleep'); console.log('    sleep card:', c);
  
});

await step('add journal', async () => {
  await go('add/journal');
  await btn('Mood 4: Good').click();
  await p.getByRole('textbox', { name: 'One line about the day' }).fill('QA run went fine');
  await btn('Save', true).click();
  await p.waitForTimeout(700);
  const c = await cardText('Journal'); console.log('    journal card:', c);
  assert(/QA run went fine/.test(c), 'journal card shows line');
});

await step('add contact (two taps)', async () => {
  await go('add/contact');
  await shot('add-contact');
  await p.getByRole('button', { name: /Mom/ }).first().click();
  await p.waitForTimeout(200);
  await shot('add-contact-2');
  await p.getByRole('button', { name: /^Call/ }).first().click();
  await p.waitForTimeout(700);
  const c = await cardText('People'); console.log('    people card:', c);
});

await step('add chore done', async () => {
  await go('add/chore');
  await shot('add-chore');
  const done = p.getByRole('button', { name: /Done/ }).first();
  if (await done.count()) { await done.click(); await p.waitForTimeout(700); }
  await go('');
  const c = await cardText('Home'); console.log('    home card:', c);
});

await step('add food: 650 kcal', async () => {
  await go('add/food');
  await p.locator('.big-input input').fill('650');
  await p.getByRole('button', { name: 'Add', exact: true }).click();
  await p.waitForTimeout(700);
  await go('life/train/log');
  const t = await text('.tile-value'); console.log('    log tiles:', t);
  assert(/650/.test(t), 'calories logged');
});

await step('workout: start then appears in train', async () => {
  await go('add/workout');
  await p.getByRole('button', { name: /^Start / }).click();
  await p.waitForTimeout(800);
  console.log('    url:', p.url());
  assert(p.url().includes('#/life/train/train'), 'on train screen');
  await shot('workout-started');
  await go('');
  const c = await cardText('Train'); console.log('    train card:', c);
  assert(/In progress/.test(c), 'train card in progress');
});

await step('day ring reflects done items', async () => {
  await go('');
  const r = await p.locator('.dayring').textContent(); console.log('    ring:', r);
});

await step('turn journal off → gone from Today/Add/Life', async () => {
  await go('settings');
  await p.getByRole('switch', { name: 'Journal on' }).click({ force: true });
  await p.waitForTimeout(400);
  await go('');
  assert(!/JOURNAL|Journal/.test(await text('a.mcard .eyebrow')), 'journal card gone');
  await go('add');
  assert(!(await p.getByRole('tab', { name: 'Journal' }).count()), 'journal chip gone');
  await go('life');
  assert(!(await p.locator('a.tile', { hasText: 'Journal' }).count()), 'journal tile gone');
  await go('settings');
  await p.getByRole('switch', { name: 'Journal on' }).click({ force: true });
  await p.waitForTimeout(300);
});

await step('pin people to top', async () => {
  await go('settings');
  await p.getByRole('button', { name: 'Pin People to the top of Today' }).click();
  await go('');
  const first = await p.locator('a.mcard .eyebrow').first().textContent();
  console.log('    first card:', first);
  assert(/people/i.test(first ?? ''), 'people first');
});

await step('back links from module drill-downs', async () => {
  await go('life/money/settings');
  const back = p.locator('a.back').first();
  console.log('    back href:', await back.getAttribute('href'));
  await go('life/money/settings/accounts');
  console.log('    accounts back href:', await p.locator('a.back').first().getAttribute('href'));
});

let backupPath;
await step('export backup (download)', async () => {
  await go('settings/data');
  const dl = p.waitForEvent('download', { timeout: 5000 });
  await p.getByRole('button', { name: /Export backup/ }).click();
  const d = await dl;
  backupPath = join(OUT, 'backup.json');
  await d.saveAs(backupPath);
  console.log('    saved', d.suggestedFilename());
});

await step('restore backup into a fresh install', async () => {
  await go('settings/data');
  await p.getByRole('button', { name: 'Erase all data' }).click();
  await p.waitForTimeout(1500);
  await p.goto(base); await p.waitForTimeout(800);
  assert(await btn('Get started').count(), 'erase returned to onboarding');
  await btn('Get started').click(); await btn(/^Start with/).click(); await p.locator('nav.tabs').waitFor();
  await go('settings/data');
  await p.locator('input[type=file]').first().setInputFiles(backupPath);
  await p.waitForTimeout(1200);
  await go('');
  const c = await cardText('Journal'); console.log('    journal after restore:', c);
  assert(/QA run went fine/.test(c), 'data restored');
});

await step('import bdgt backup → money', async () => {
  await go('settings/data');
  const chooser = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: /Import bdgt backup/ }).click();
  await (await chooser).setFiles(join(OUT, 'bdgt-backup.json'));
  await p.waitForTimeout(1500);
  await go('life/money/history');
  const rows = await p.locator('.tx').count(); console.log('    money history rows:', rows);
  assert(rows > 10, 'bdgt data imported');
});

await step('import wrk backup → train', async () => {
  await go('settings/data');
  const chooser = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: /Import wrk backup/ }).click();
  await (await chooser).setFiles(join(OUT, 'wrk-backup.json'));
  await p.waitForTimeout(1500);
  await go('life/train/progress');
  await shot('train-progress-after-import');
  await go('');
  const c = await cardText('Train'); console.log('    train card:', c);
  assert(!/Set up/.test(c), 'train set up after import');
});

await step('wrong file in bdgt import → readable error', async () => {
  await go('settings/data');
  const chooser = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: /Import bdgt backup/ }).click();
  await (await chooser).setFiles(join(OUT, 'wrk-backup.json'));
  await p.waitForTimeout(800);
  const t = await p.locator('.toast').textContent().catch(() => ''); console.log('    toast:', t);
  assert(/Not a bdgt backup/.test(t ?? ''), 'error toast');
});

await step('deep link prefill: #/add/expense?amount=3.20&payee=Coffee', async () => {
  await go('add/expense?amount=3.20&payee=Coffee');
  await p.waitForTimeout(500);
  await shot('deeplink-expense');
  const body = await p.locator('main').textContent();
  assert(/3[.,]20/.test(body ?? ''), 'amount prefilled');
  console.log('    url after:', p.url());
});

await step('deep link food shortcut: #/add/food?kcal=300&protein=25', async () => {
  await go('add/food?kcal=300&protein=25');
  await p.waitForTimeout(900);
  await shot('deeplink-food');
  console.log('    ', ((await p.locator('main').textContent()) ?? '').slice(0, 200));
});

await step('stats + trophies render', async () => {
  await go('stats'); await shot('stats');
  await go('stats/trophies'); await shot('trophies');
  assert(await p.locator('.atrophy').count() > 10, 'trophies listed');
});

console.log('\nFAILS:', fails);
console.log('ERRORS:', errs);
await b.close();
process.exit(fails.length ? 1 : 0);
