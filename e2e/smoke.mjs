// Browser smoke test + accessibility check for a built site.
//
//   pnpm build && pnpm serve --port 3214 --no-open     # in one terminal
//   pnpm e2e                                           # chromium, firefox and webkit
//   pnpm e2e webkit https://jagadeshjamjala.github.io/de-interview-handbook
//
// First run only: pnpm exec playwright-core install chromium firefox webkit
// Exits non-zero if any step fails, a page throws, or axe finds WCAG A/AA violations.
import * as pw from 'playwright-core';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {parse} from 'yaml';

const ENGINES = ['chromium', 'firefox', 'webkit'];
const engines = ENGINES.includes(process.argv[2]) ? [process.argv[2]] : ENGINES;
const B = (
  process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3214/de-interview-handbook'
).replace(/\/$/, '');
const question = (path) =>
  parse(readFileSync(fileURLToPath(new URL(`../questions/${path}`, import.meta.url)), 'utf8'));
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
// Pages checked with axe in light and dark mode at phone and desktop width.
const AXE_PAGES = [
  '/',
  '/docs/start-here/which-de-are-you',
  '/docs/rounds/sql',
  '/docs/rounds/etl-integration',
  '/docs/rounds/tools/cloud-platforms',
  '/questions',
  '/planner',
  '/mock',
  '/flashcards',
  '/radar',
  '/drills',
  '/canvas',
  '/playground',
];

let failed = false;

async function smoke(name) {
  const browser = await pw[name].launch();
  const page = await (
    await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true})
  ).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  const results = [];
  const step = async (label, fn) => {
    try {
      results.push([label, await fn()]);
    } catch (e) {
      failed = true;
      results.push([label, 'FAIL ' + String(e.message).split('\n')[0].slice(0, 140)]);
    }
  };
  const setCode = async (scope, code) => {
    await scope.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.insertText(code);
  };
  const expect = (ok, text) => {
    if (!ok) throw new Error(text);
    return text;
  };

  await step('sql playground', async () => {
    const q = question('sql/sql-flag-daily-volume-anomalies.yaml');
    await page.goto(B + '/questions');
    await page.waitForLoadState('networkidle');
    const card = page.locator(`article#${q.id}`);
    await card.getByRole('button', {name: 'Try it in the SQL playground'}).click();
    await card.getByRole('button', {name: 'Check my answer'}).waitFor({timeout: 60000});
    await card
      .locator('text=Loading SQL engine')
      .waitFor({state: 'detached', timeout: 90000})
      .catch(() => {});
    await setCode(card, q.solution.sql);
    await card.getByRole('button', {name: 'Check my answer'}).click();
    const status = card.getByRole('status').filter({hasText: /Correct|differ|rows|rror/});
    await status.waitFor({timeout: 60000});
    const text = (await status.innerText()).split('\n')[0];
    return expect(text.includes('Correct'), text);
  });
  await step('python playground', async () => {
    const q = question('python/python-row-count-anomaly-detector.yaml');
    const card = page.locator(`#${q.id}`);
    await card.getByRole('button', {name: 'Try it in the Python playground'}).click();
    await card.getByRole('button', {name: 'Run tests'}).waitFor();
    await page.waitForFunction(
      (id) => !document.querySelector(`#${id} button.button--primary`)?.disabled,
      q.id,
      {timeout: 180000},
    );
    await setCode(card, q.solution.python);
    await card.getByRole('button', {name: 'Run tests'}).click();
    const status = card.getByRole('status').filter({hasText: /passed|failed|rror|Timed/});
    await status.waitFor({timeout: 60000});
    const text = await status.innerText();
    return expect(text.includes('passed'), text);
  });
  await step('planner + ics', async () => {
    await page.goto(B + '/planner?role=etl');
    await page.waitForSelector('text=Week 1');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', {name: 'Download calendar (.ics)'}).click(),
    ]);
    const ics = readFileSync(await download.path(), 'utf8');
    const events = (ics.match(/BEGIN:VEVENT/g) || []).length;
    return expect(ics.startsWith('BEGIN:VCALENDAR') && events > 0, `ics ok, ${events} events`);
  });
  await step('flashcards', async () => {
    await page.goto(B + '/flashcards');
    await page.waitForSelector('text=Show answer');
    await page.keyboard.press('Space');
    const back = await page.locator('section[aria-label=Flashcard] [class^=back]').innerText();
    await page.keyboard.press('3');
    return expect(back.length > 40, 'answer shown, rated with the keyboard');
  });
  await step('canvas', async () => {
    await page.goto(B + '/canvas');
    await page.waitForSelector('text=Self-review');
    for (const label of ['Postgres (OLTP)', 'Kafka', 'Warehouse', 'dbt', 'BI dashboard'])
      await page.click(`button:has-text("+ ${label}")`);
    const boxes = page.locator('[role=group]');
    for (let i = 0; i < 4; i++) {
      await boxes.nth(i).locator('button:has-text("Connect")').click();
      await boxes
        .nth(i + 1)
        .locator('button:has-text("Link here")')
        .click();
    }
    const a = await boxes.nth(0).boundingBox();
    await boxes.nth(0).focus();
    await page.keyboard.press('ArrowDown');
    const b = await boxes.nth(0).boundingBox();
    const c0 = await boxes.nth(2).boundingBox();
    await page.mouse.move(c0.x + 30, c0.y + 10);
    await page.mouse.down();
    await page.mouse.move(c0.x + 30, c0.y + 150, {steps: 6});
    await page.mouse.up();
    const c1 = await boxes.nth(2).boundingBox();
    const ok = (await page.locator('text=Every stage is present').count()) === 1;
    await page.click('button:has-text("Clear canvas")');
    return expect(ok && b.y > a.y && c1.y > c0.y, 'connect, arrow keys and drag work');
  });
  await step('radar → planner', async () => {
    await page.goto(B + '/radar');
    await page.waitForSelector('svg[role=img]');
    await page.check('input[name=streaming][value="1"]');
    await page.click('text=Build my DE 75 plan');
    await page.waitForURL(/planner/);
    await page.waitForSelector('text=Week 1'); // let the planner finish loading before leaving
    const weak = new URL(page.url()).searchParams.get('w') ?? '';
    await page.goto(B + '/radar');
    await page.click('text=Reset ratings');
    return expect(weak.includes('kafka'), `w= ${weak.split(',').length} topics`);
  });
  await step('drills', async () => {
    await page.goto(B + '/drills');
    await page.click('text=The finance dashboard is 3 hours late');
    for (let i = 0; i < 12 && !(await page.isVisible('text=Debrief')); i++)
      await page.locator('[class*=choices] button').first().click();
    return (await page.locator('text=decision points').innerText()).trim();
  });
  await step('mock', async () => {
    await page.goto(B + '/mock');
    await page.getByRole('button', {name: 'Start mock interview'}).click();
    const header = page.locator('text=/Question 1 of \\d+/');
    await header.waitFor({timeout: 30000});
    return (await header.innerText()).trim();
  });
  await step('search', async () => {
    await page.goto(B + '/');
    await page.waitForLoadState('networkidle');
    await page.locator('input[type=search], .navbar__search-input').first().fill('watermark');
    const suggestion = page.locator('.aa-suggestion, [class*="suggestion"]');
    await suggestion.first().waitFor({timeout: 15000});
    return `${await suggestion.count()} suggestions`;
  });
  await step('theme toggle', async () => {
    await page.goto(B + '/');
    const toggle = page.locator('[class*=colorModeToggle] button');
    for (let i = 0; i < 2; i++) await toggle.click();
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.reload();
    const after = await page.evaluate(() => document.documentElement.dataset.theme);
    return expect(theme === after, `${theme}, kept after reload`);
  });

  console.log(`== ${name}`);
  for (const [label, result] of results) console.log(`  ${label.padEnd(18)} ${result}`);
  if (errors.length) failed = true;
  console.log('  page errors:', errors.length ? errors.join(' || ') : 'none');
  await browser.close();
}

async function accessibility() {
  const browser = await pw.chromium.launch();
  console.log('== axe (WCAG 2 A/AA), chromium');
  for (const scheme of ['light', 'dark']) {
    for (const width of [375, 1280]) {
      const page = await (
        await browser.newContext({colorScheme: scheme, viewport: {width, height: 900}})
      ).newPage();
      const problems = [];
      for (const path of AXE_PAGES) {
        await page.goto(B + path);
        await page.waitForTimeout(500);
        await page.addScriptTag({content: AXE});
        const violations = await page.evaluate(async () =>
          (await window.axe.run(document, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(
            (v) => `${v.id} (${v.nodes[0].target})`,
          ),
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        if (violations.length) problems.push(`${path}: ${violations.join(', ')}`);
        if (overflow) problems.push(`${path}: horizontal overflow`);
      }
      if (problems.length) failed = true;
      console.log(
        `  ${scheme} ${width}px: ${problems.length ? problems.join(' | ') : `${AXE_PAGES.length} pages clean`}`,
      );
    }
  }
  await browser.close();
}

for (const name of engines) await smoke(name);
await accessibility();
process.exit(failed ? 1 : 0);
