// Консольна перевірка каркаса: node check.mjs (у теці теми).
// Дані — plan.js, правила — check.js; ту саму функцію бере панель «Перевірка намірів» на сторінці.
import * as plan from './plan.js';
import { checkPlan, TARGET } from './check.js';

const r = checkPlan(plan);
const name = id => plan.SPACES.find(s => s.id === id)?.name ?? id;
const out = [
  `Каркас: ${r.spaces} просторів, ${r.links} шляхів`,
  `Входи: неприватні з ≥2 — ${r.entries.ok2}/${r.entries.pub}, з ≥3 — ${r.entries.ok3}; особисті з одним — ${r.entries.privOk}/${r.entries.priv}`,
  `Кінці шляхів: ${r.ends.checked} перевірено, ${r.ends.excepted} з явним at:, на своєму рівні ${r.ends.checked - r.ends.bad.length}/${r.ends.checked}`,
  `Частка сходів: ${r.stairShare}% (${r.types.stair || 0} з ${r.links}), ціль ≤ ${TARGET.stairShare}%`,
  `Найдовший перехід без зупинки: ${r.longest ? `${r.longest.len} м (${name(r.longest.a)} → ${name(r.longest.b)})` : '—'}, ціль ≤ ${TARGET.transit} м`,
  `Найкрутіший похилий шлях (пандус, галерея, серпантин; ${r.incline.n}): ${r.incline.max}%, ціль ≤ ${TARGET.incline}%`,
  `Сусіди з однаковими масштабом, відкритістю й оглядом: ${r.same.length}` + (r.alike.length ? `; свідомо прийнято ${r.alike.length}: ` + r.alike.map(([a, b, why]) => `${name(a)} — ${name(b)} (${why})`).join('; ') : ''),
  `Рівні підлог: +${r.floors.min}…+${r.floors.max} м, найвища точка +${r.floors.top} м; за висотою (0–10/10–25/25–35/35–45/45+): ${r.bands.join(' / ')}`,
  `Переходів через потік: ${r.crossings}`,
  r.perimeter ? `Периметр: ${r.perimeter.length} м; простори всередині ${r.perimeter.inside}/${r.spaces}, на лінії: ${r.perimeter.onLine.map(name).join(', ') || '—'}; `
    + `шляхи назовні крізь лінію: ${r.perimeter.exits.map(([a, b]) => `${name(a)} → ${plan.EXTERNAL[b] ?? name(b)}`).join(', ') || '—'}` : 'Периметр: немає в даних',
];
console.log(out.join('\n'));
if (r.warnings.length) console.log('\nПопередження (' + r.warnings.length + '):\n' + r.warnings.map(w => '  ⚠ ' + w).join('\n'));
if (r.errors.length) console.error('\nПорушення (' + r.errors.length + '):\n' + r.errors.map(e => '  ✗ ' + e).join('\n'));
process.exitCode = r.ok ? 0 : 1;
