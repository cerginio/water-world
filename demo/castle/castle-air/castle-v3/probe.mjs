// Проба сторінки в браузері: node probe.mjs [png]  (у теці теми; стенд http://localhost:5199 має працювати).
// Відкриває index.html в Edge через Playwright з кореня Ultra-Water, друкує панель «Перевірка намірів»,
// помилки консолі й робить знімок стартового огляду 1600×950 (за замовчуванням у тимчасову теку).
// Підписи: скільки видно, скільки пар накладається (з прямокутників DOM), чи згорнуте житлове ядро;
// потім клік по підпису «⌂ Дім» і те саме зблизька (знімок *-home.png).
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(new URL('../../../../package.json', import.meta.url));
const { chromium } = require('playwright');
const url = process.env.CV3_URL ?? 'http://localhost:5199/demo/castle/castle-air/castle-v3/index.html';
const shot = process.argv[2] ?? join(tmpdir(), 'castle-v3-overview.png');

const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const t0 = Date.now();
await page.goto(url);
await page.waitForFunction(() => document.querySelector('#check')?.innerText.length > 50, null, { timeout: 30000 });
await page.waitForTimeout(2500);
console.log(`Готово за ${Date.now() - t0} мс · полотен: ${await page.locator('canvas').count()} · підписів: ${await page.locator('.lbl').count()}`);
console.log(await page.locator('#check').innerText());
await page.screenshot({ path: shot });
console.log('Знімок: ' + shot);
const labels = async tag => { const l = await page.evaluate(() => window.__labels());
  console.log(`Підписи (${tag}): видно ${l.visible}, накладань ${l.overlaps.length}, ядро ${l.groups.home ? 'згорнуте' : 'розгорнуте'}`);
  for (const o of l.overlaps) console.log('  ✗ ' + o);
  return l; };
const start = await labels('старт');
await page.locator('.lbl.grp').click();
await page.waitForTimeout(2500);
const near = await labels('після кліку «⌂ Дім»');
const home = ['Вітальня з каміном', 'Ганок дому', 'Стіл для гостей', 'Льох-комора', 'Тайник', 'Келія читання', 'Майстерня'];
const missing = home.filter(n => !near.shown.some(t => t.endsWith(n)));
console.log(missing.length ? 'Не видно зблизька: ' + missing.join(', ') : 'Зблизька видно всі 7 підписів ядра');
const shotHome = shot.replace(/\.png$/, '') + '-home.png';
await page.screenshot({ path: shotHome });
console.log('Знімок: ' + shotHome);
const labelFail = start.overlaps.length + near.overlaps.length + missing.length;
// 404 на /favicon.ico — тека теми не має іконки, це не помилка сторінки
const real = errors.filter(e => !/status of 404/.test(e));
console.log(real.length ? 'Помилки консолі:\n' + real.join('\n') : 'Помилок консолі немає');
await browser.close();
process.exitCode = real.length || labelFail ? 1 : 0;
