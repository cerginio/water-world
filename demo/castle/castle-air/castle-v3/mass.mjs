// Консольна перевірка об'ємної моделі: node mass.mjs (у теці теми).
// Модель — mass.js з тих самих SPACES/LINKS (plan.js), що й каркас. Скрипт міряє готові тіла:
// людина (BODY) іде кожним шляхом від точки огляду до точки огляду і не перетинає стін, стовпів і плит.
import * as plan from './plan.js';
import { buildMassModel, checkPassages, perimeterView, BODY } from './mass.js';

const m = buildMassModel(plan), r = checkPassages(plan, m), view = perimeterView(plan, m);
const name = id => id === 'perimeter' ? plan.PERIMETER.name : plan.SPACES.find(s => s.id === id)?.name ?? plan.EXTERNAL[id] ?? id;
const gateLinks = [...new Set(m.gates.map(g => g.link))];
const count = k => m.openings.filter(o => o.kind === k).length;
console.log([
  `Модель: ${m.walls.length} шматків стін, ${m.slabs.length} плит (люків ${m.slabs.reduce((n, s) => n + s.holes.length, 0)}), ${m.posts.length} стовпів, ${m.roofs.length} похилих дахів`,
  `Отвори: дверей ${count('door')}, вікон ${count('window')}, ніш ${count('bay')}; сходинок ${m.steps.length}, суцільних стрічок шляхів ${m.ways.length}, пласких маршів ${m.strips.length}`,
  `Стовпів не поставлено на маршрутах: ${m.skipped.length}` + (m.skipped.length ? ' — ' + m.skipped.map(p => `${name(p.space)} (${p.link.split('→').map(name).join(' → ')})`).join('; ') : ''),
  `Проходи: ${r.routes} шляхів, ${r.samples} точок через 0,1 м; тіло r=${BODY.r} м, ${BODY.low}…${BODY.high} м над підлогою`,
  `Периметр: муру ${m.fence.length} шматків по 1 м, живоплоту ${m.hedges.length}; хвіртки під маршрутами: ${gateLinks.length}`
    + (gateLinks.length ? ' — ' + gateLinks.map(l => l.split('→').map(name).join(' → ')).join('; ') : ''),
  `Периметр закриває поглядів: ${view.blocked.length} з ${view.sights.court + view.sights.look} `
    + `(з подвір'я брами на простори ${view.sights.court}, перших поглядів просторів назовні ${view.sights.look})`,
  `Крізь тверде тіло: ${r.hits.length}`,
].join('\n'));
for (const b of view.blocked) console.error(`  ✗ ${b.set === 'look' ? `перший погляд «${name(b.from)}»` : `погляд ${name(b.from)} → ${name(b.to)}`} закриває ${b.by === 'hedge' ? 'живопліт' : 'мур'} біля (${b.at.join(', ')})`);
for (const h of r.hits) console.error(`  ✗ ${h.link.split('→').map(name).join(' → ')}: ${h.what} «${name(h.space)}» біля (${h.at.join(', ')})`);
process.exitCode = r.hits.length || view.blocked.length ? 1 : 0;
