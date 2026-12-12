// Консольна перевірка ключових поглядів: node views.mjs (у теці теми).
// Погляди — поле views у SPACES (plan.js), промінь — views.js по об'ємній моделі mass.js; ту саму функцію бере панель сторінки.
import * as plan from './plan.js';
import { buildMassModel } from './mass.js';
import { checkViews, COURT_SHARE } from './views.js';

const t0 = Date.now(), r = checkViews(plan, buildMassModel(plan));
const name = id => plan.SPACES.find(s => s.id === id)?.name ?? plan.EXTERNAL[id] ?? id;
const by = h => `${h.what}${h.space && h.space !== 'perimeter' ? ` «${name(h.space)}»` : ''} біля (${h.at.join(', ')})`;
const hiddenBy = Object.entries(Object.groupBy(r.hidden, h => `${h.space}|${h.link}`));
console.log([
  `Погляди: ${r.views.length} у ${plan.SPACES.length} просторах; закрито ${r.blocked.length}` + (r.badCount.length ? `; не 1–3 погляди: ${r.badCount.map(c => `${name(c.space)} (${c.n})`).join(', ')}` : ''),
  `Приховані простори: ${plan.SPACES.filter(s => s.hidden).map(s => s.name).join(', ')}; точок очей на стежках ${r.eyes}, з яких видно ${r.hidden.length}`,
  r.court ? `З подвір'я брами видно ${r.court.seen.length} з ${r.court.total} наземних просторів (${r.court.share}%), ціль ≥ ${COURT_SHARE}%` + (r.court.unseen.length ? `; не видно: ${r.court.unseen.map(name).join(', ')}` : '') : 'Подвір\'я брами: немає в даних',
  `Час: ${((Date.now() - t0) / 1000).toFixed(1)} с`,
].join('\n'));
for (const v of r.blocked) console.error(`  ✗ ${name(v.space)}, погляд ${v.i + 1} на «${v.what}»: закриває ${by(v.blocked)}`);
for (const [k, list] of hiddenBy){ const [s, l] = k.split('|');
  console.error(`  ✗ «${name(s)}» видно зі шляху ${l.split('→').map(name).join(' → ')}: ${list.length} точок, перша (${list[0].at.join(', ')})`); }
process.exitCode = r.ok ? 0 : 1;
