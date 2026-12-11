// Консольна перевірка об'ємної моделі: node mass.mjs (у теці теми).
// Модель — mass.js з тих самих SPACES/LINKS (plan.js), що й каркас. Скрипт міряє готові тіла:
// людина (BODY) іде кожним шляхом від точки огляду до точки огляду і не перетинає стін, стовпів і плит.
import * as plan from './plan.js';
import { buildMassModel, checkPassages, BODY } from './mass.js';

const m = buildMassModel(plan), r = checkPassages(plan, m);
const name = id => plan.SPACES.find(s => s.id === id)?.name ?? id;
const count = k => m.openings.filter(o => o.kind === k).length;
console.log([
  `Модель: ${m.walls.length} шматків стін, ${m.slabs.length} плит (люків ${m.slabs.reduce((n, s) => n + s.holes.length, 0)}), ${m.posts.length} стовпів, ${m.roofs.length} похилих дахів`,
  `Отвори: дверей ${count('door')}, вікон ${count('window')}, ніш ${count('bay')}; сходинок ${m.steps.length}, суцільних стрічок шляхів ${m.ways.length}, пласких маршів ${m.strips.length}`,
  `Стовпів не поставлено на маршрутах: ${m.skipped.length}` + (m.skipped.length ? ' — ' + m.skipped.map(p => `${name(p.space)} (${p.link.split('→').map(name).join(' → ')})`).join('; ') : ''),
  `Проходи: ${r.routes} шляхів, ${r.samples} точок через 0,1 м; тіло r=${BODY.r} м, ${BODY.low}…${BODY.high} м над підлогою`,
  `Крізь тверде тіло: ${r.hits.length}`,
].join('\n'));
for (const h of r.hits) console.error(`  ✗ ${h.link.split('→').map(name).join(' → ')}: ${h.what} «${name(h.space)}» біля (${h.at.join(', ')})`);
process.exitCode = r.hits.length ? 1 : 0;
