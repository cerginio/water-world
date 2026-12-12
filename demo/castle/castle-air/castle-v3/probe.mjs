// Проба сторінки в браузері: node probe.mjs [png]  (у теці теми; стенд http://localhost:5199 має працювати).
// Відкриває index.html в Edge через Playwright з кореня Ultra-Water, друкує панель «Перевірка намірів»,
// помилки консолі й робить знімок стартового огляду 1600×950 (за замовчуванням у тимчасову теку).
// Підписи: скільки видно, скільки пар накладається (з прямокутників DOM), чи згорнуте житлове ядро;
// потім клік по підпису «⌂ Дім» і те саме зблизька (знімок *-home.png).
// Об'єм: ?model=mass, лічильники window.__mass (разом із периметром), знімок *-mass.png, клік назад у каркас.
// Погляди: ?views=check рахує промені на сторінці (window.__views) і звіряє числа з node views.mjs.
// Також проганяє журнал камери в обох напрямках і звіряє покриття з LINKS.
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as plan from './plan.js';
import { buildMassModel } from './mass.js';
import { checkViews, COURT_SHARE } from './views.js';
const { LINKS } = plan;
import { EYE, WALK_LIMITS } from './walk.js';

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
// об'ємна модель: той самий огляд у режимі «Об'єм» (?model=mass), лічильники з window.__mass і знімок *-mass.png
const massUrl = new URL(url); massUrl.searchParams.set('model', 'mass');
await page.goto(massUrl.href);
await page.waitForFunction(() => window.__mass?.().visible, null, { timeout: 30000 });
await page.waitForTimeout(2500);
const mass = await page.evaluate(() => window.__mass());
const massBtn = (await page.locator('#mModel').innerText()).trim();
console.log(`Об'єм: кнопка «${massBtn}», мешів ${mass.meshes}, стін ${mass.walls}, плит ${mass.slabs} (люків ${mass.holes}), стовпів ${mass.posts}, сходинок ${mass.steps}, дверей ${mass.doors}, вікон ${mass.windows}; периметр: муру ${mass.fence}, живоплоту ${mass.hedges}, хвірток ${mass.gates}`);
const shotMass = shot.replace(/\.png$/, '') + '-mass.png';
await page.screenshot({ path: shotMass });
console.log('Знімок: ' + shotMass);
await page.locator('#mModel').click();
const back = await page.evaluate(() => window.__mass());
console.log(`Після кліку: модель ${back.model}, об'єм ${back.visible ? 'видно' : 'сховано'}`);
const massFail = !(mass.visible && mass.meshes > 0 && mass.walls > 0 && mass.fence > 0 && mass.hedges > 0 && massBtn === 'Об’єм' && back.model === 'frame' && !back.visible);
if (massFail) console.error('✗ Перемикач «каркас ↔ об\'єм» або модель не працює');
// ключові погляди: ті самі числа, що й node views.mjs
const viewsUrl = new URL(url); viewsUrl.searchParams.set('views', 'check');
await page.goto(viewsUrl.href);
await page.locator('#views[data-done="true"]').waitFor({ timeout: 60000 });
const pv = await page.evaluate(() => window.__views()), nv = checkViews(plan, buildMassModel(plan));
console.log(`Погляди на сторінці: відкрито ${pv.views - pv.blocked}/${pv.views}, приховане видно з ${pv.hidden} з ${pv.eyes} точок, з подвір'я ${pv.court.seen}/${pv.court.total} (${pv.court.share}%), ${pv.ms} мс`);
const viewsSame = pv.views === nv.views.length && pv.blocked === nv.blocked.length && pv.hidden === nv.hidden.length && pv.eyes === nv.eyes && pv.court.seen === nv.court.seen.length;
if (!viewsSame) console.error('✗ Числа поглядів на сторінці не збігаються з node views.mjs');
const viewsFail = !viewsSame || pv.blocked || pv.hidden || pv.court.share < COURT_SHARE;
if (pv.court.share < COURT_SHARE) console.error(`✗ З подвір'я брами видно ${pv.court.share}%, ціль ≥ ${COURT_SHARE}%`);
const batchUrl = new URL(url);
batchUrl.searchParams.set('walk', 'all');
const walkStart = Date.now();
await page.setViewportSize({ width: 1100, height: 650 });
await page.goto(batchUrl.href);
try {
  await page.locator('#walkLog[data-done="true"]').waitFor({ timeout: 90000 });
} catch (error) {
  console.error(await page.locator('#walkStatus').textContent({ timeout: 1000 }).catch(() => ''),
    errors.join('\n'));
  await browser.close();
  throw error;
}
const rows = await page.locator('#walkRows tr').evaluateAll(elements => elements.map(row => ({
  ...row.dataset,
  values: Array.from(row.cells).slice(1).map(cell => Number(cell.textContent)),
})));
const expectedRoutes = LINKS.flatMap(({ a, b }) => [`${a}→${b}`, `${b}→${a}`]);
const actualRoutes = rows.map(row => `${row.from}→${row.to}`);
const coverage = actualRoutes.length === expectedRoutes.length
  && actualRoutes.every((route, i) => route === expectedRoutes[i]);
const badWalks = rows.filter(({ ok, values: [time, clearance, rate, acceleration] }) =>
  ok !== 'true' || !(time > 0 && clearance >= EYE - .01 && rate <= WALK_LIMITS.turnRate + .1
    && acceleration <= WALK_LIMITS.turnAcceleration + .1));
const column = index => rows.map(row => row.values[index]);
console.log(`${await page.locator('#walkStatus').innerText()} · ${Date.now() - walkStart} мс`);
console.log(`Проходи: ${Math.min(...column(0))}–${Math.max(...column(0))} с; кліренс ≥ ${Math.min(...column(1))} м; поворот ≤ ${Math.max(...column(2))} °/с; зміна швидкості повороту ≤ ${Math.max(...column(3))} °/с²`);
if (!coverage) console.error('У журналі пропущені або зайві напрямки');
for (const row of badWalks) console.error(`✗ ${row.from} → ${row.to}: ${row.values.join(' · ')}`);
// 404 на /favicon.ico — тека теми не має іконки, це не помилка сторінки
const real = errors.filter(e => !/status of 404/.test(e));
console.log(real.length ? 'Помилки консолі:\n' + real.join('\n') : 'Помилок консолі немає');
await browser.close();
process.exitCode = real.length || labelFail || massFail || viewsFail || !coverage || badWalks.length ? 1 : 0;
