// SCENE-ENVIRONMENT E5b (spec §5.7 p.2–3, §7 p.9): the mood widget 1.1 — buttons without
// `click`, the strings from the host.
//   1. mouse: a press on the round button opens the widget, a second folds it; a press that
//      slides off the button and lifts outside does nothing.
//   2. keyboard: Enter and Space on the round button open and fold; Space and Enter on «Day flow»
//      switch the flow on and off; a held Space (auto-repeat) acts once.
//   3. touch (hasTouch, 412×915): a tap opens the widget exactly once (no double toggle), a tap on
//      the invitation unfolds it, a tap on «Day flow» switches the flow on.
//   4. the host's strings: the anchor's name under the mouse follows a live language switch
//      (uk → en → es: «Штиль», «Calm», «Calma», not the anchor's id), the widget's `lang` too.
// Needs the stand on localhost:5199. Writes nothing. ~20 s.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');

const BASE = process.env.PROBE_BASE ?? 'http://localhost:5199/';
const t0 = performance.now();
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11'] });
const report = [], errors = [];
async function open(context, query) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${query}: ${m.text()}`); });
  await page.goto(new URL(query, BASE).href);
  await page.waitForFunction(() => window.app?.mood && document.getElementById('moodPad'), {}, { timeout: 120000 });
  await page.waitForTimeout(300);
  return page;
}
const expanded = (page) => page.evaluate(() => document.querySelector('#moodPad .mood-button').getAttribute('aria-expanded') === 'true');
const flowOn = (page) => page.evaluate(() => window.app.mood.state().flow);

try {
  // ── 1. mouse ────────────────────────────────────────────────────────────────────────────
  const desk = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'uk-UA' });
  const page = await open(desk, '?desktop&controls&lang=uk');
  {
    await page.click('#moodPad .mood-button');
    await page.waitForTimeout(300);
    assert.equal(await expanded(page), true, 'mouse: a press opens the widget');
    await page.click('#moodPad .mood-button');
    await page.waitForTimeout(300);
    assert.equal(await expanded(page), false, 'mouse: a second press folds it');
    const b = await page.locator('#moodPad .mood-button').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 300, b.y + b.height / 2 + 200, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.equal(await expanded(page), false, 'mouse: a press that slides off and lifts outside does nothing');
    report.push('mouse: press opens, press folds, slide-off does nothing');
  }

  // ── 2. keyboard ─────────────────────────────────────────────────────────────────────────
  {
    await page.focus('#moodPad .mood-button');
    await page.keyboard.press('Enter');
    assert.equal(await expanded(page), true, 'keyboard: Enter on the button opens');
    await page.keyboard.press(' ');
    assert.equal(await expanded(page), false, 'keyboard: Space on the button folds');
    await page.keyboard.press(' ');
    assert.equal(await expanded(page), true, 'keyboard: Space on the button opens');
    await page.focus('#moodPad .mood-flow');
    await page.keyboard.press(' ');
    await page.waitForTimeout(100);
    assert.equal(await flowOn(page), true, 'keyboard: Space on «Плин дня» switches the flow on');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await flowOn(page), false, 'keyboard: Enter on «Плин дня» switches it off');
    // a held key: one keydown + auto-repeats → one action
    await page.keyboard.down(' ');
    for (let i = 0; i < 3; i++) await page.focus('#moodPad .mood-flow').then(() => page.evaluate(() => document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true }))));
    await page.keyboard.up(' ');
    await page.waitForTimeout(100);
    assert.equal(await flowOn(page), true, 'keyboard: a held Space acts once (the flow on, not toggled back)');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await expanded(page), false, 'keyboard: Esc folds');
    report.push('keyboard: Enter/Space open and fold, Space/Enter toggle the flow, a held Space acts once, Esc folds');
  }

  // ── 4. the host's strings follow a live language switch ─────────────────────────────────
  {
    await page.click('#moodPad .mood-button');
    const w = await page.locator('#moodPad .mood-window').boundingBox();
    await page.mouse.move(w.x + w.width * 0.85, w.y + w.height * 0.85);   // over A9 — Calm
    await page.waitForTimeout(200);
    const names = [];
    for (const lang of ['uk', 'en', 'es']) {
      await page.evaluate((l) => window.app.setLocale(l), lang);
      names.push(await page.evaluate(() => {
        const r = document.getElementById('moodPad');
        return `${r.lang}:${r.querySelector('.mood-name').textContent}:${r.querySelector('.mood-quiet').textContent}`;
      }));
    }
    assert.deepEqual(names, ['uk:Штиль:Затихнути', 'en:Calm:Quiet down', 'es:Calma:Calmar'], 'the name and the strings follow the language');
    report.push(`host strings: ${names.join(', ')}`);
  }

  // ── 3. touch ────────────────────────────────────────────────────────────────────────────
  {
    const phone = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, locale: 'uk-UA' });
    const p = await open(phone, '?lang=uk');
    await p.tap('#moodPad .mood-button');
    await p.waitForTimeout(500);
    assert.equal(await expanded(p), true, 'touch: a tap opens the widget once (no double toggle)');
    const folded = () => p.evaluate(() => document.querySelector('#moodPad .mood-invite').classList.contains('short'));
    // the first gesture folds the invitation; a tap opens it again
    await p.evaluate(() => window.app.mood.set(1, -1, 0.3));
    const arc = await p.locator('#moodPad .mood-arc').boundingBox();
    await p.touchscreen.tap(arc.x + arc.width / 2, arc.y + arc.height * 0.2);
    await p.waitForTimeout(300);
    assert.equal(await folded(), true, 'touch: the first gesture folds the invitation');
    await p.tap('#moodPad .mood-invite');
    await p.waitForTimeout(300);
    assert.equal(await folded(), false, 'touch: a tap unfolds the invitation');
    await p.tap('#moodPad .mood-flow');
    await p.waitForTimeout(300);
    assert.equal(await flowOn(p), true, 'touch: a tap on «Плин дня» switches the flow on');
    await p.tap('#moodPad .mood-button');
    await p.waitForTimeout(500);
    assert.equal(await expanded(p), false, 'touch: a tap folds the widget');
    await phone.close();
    report.push('touch: tap opens once, gesture folds the invitation, tap unfolds it, tap on the flow, tap folds');
  }
  assert.deepEqual(errors, [], 'no page errors');
} finally {
  await browser.close();
}
for (const line of report) console.log(line);
console.log(`probe-scene-env-moodpad PASS (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
