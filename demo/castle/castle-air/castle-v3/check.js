// Перевірка намірів каркаса (SPEC.md §3). Одна функція для панелі сторінки (index.html → renderCheck)
// і для консолі (check.mjs). Дублювати ці правила деінде не можна.
//
// errors   — порушення правил: консоль завершується з кодом 1.
// warnings — цілі етапу 1 (сходи ≤ 40 %, перехід ≤ 60 м, ухил похилих шляхів, однакові сусіди): лише попередження.

// incline — найбільший ухил відрізка пандуса, похилої галереї чи серпантину, % (1:6); без нього сходи
// можна було б «замінити», лише перейменувавши тип
export const TARGET = { stairShare: 40, transit: 60, incline: 17 };
export const INCLINED = ['ramp', 'gallery', 'serpentine'];
// кінець шляху стоїть на підлозі, якщо він не далі за ці допуски (м)
export const TOL = { y: 0.6, xz: 1.2 };

const LEVEL_BANDS = [[0,10],[10,25],[25,35],[35,45],[45,70]];

export function entriesWord(n){
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return `${n} вхід`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} входи`;
  return `${n} входів`;
}

// правила 1–2: особистий простір має рівно 1 вхід; неприватний ≥ 2, бажано ≥ 3
export function entryGrade(sp, n){
  if (sp.kind === 'private') return n === 1 ? 'ok' : 'bad';
  return n >= 3 ? 'great' : n >= 2 ? 'ok' : 'bad';
}

const len3 = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0]-pts[i-1][0], p[1]-pts[i-1][1], p[2]-pts[i-1][2]) : 0, 0);
const r1 = v => Math.round(v * 10) / 10;

/**
 * @param plan модуль plan.js (або об'єкт із тими самими полями): SPACES, LINKS, STREAM, footprint, polyDist.
 *             LINKS мають бути вже розв'язані (y:null → висота рельєфу), як це робить plan.js під час завантаження.
 */
export function checkPlan({ SPACES, LINKS, STREAM, footprint, polyDist }){
  const errors = [], warnings = [];
  const byId = Object.fromEntries(SPACES.map(s => [s.id, s]));
  const isSpace = id => !!byId[id];

  // ---- входи (правила 1–2) ----
  const deg = Object.fromEntries(SPACES.map(s => [s.id, 0]));
  for (const L of LINKS){
    for (const id of [L.a, L.b]){
      if (isSpace(id)) deg[id]++;
      else if (!id.startsWith('@')) errors.push(`Шлях ${L.a}→${L.b}: невідомий простір «${id}»`);
    }
  }
  const pub = SPACES.filter(s => s.kind !== 'private'), priv = SPACES.filter(s => s.kind === 'private');
  const bad = SPACES.filter(s => entryGrade(s, deg[s.id]) === 'bad');
  for (const s of bad) errors.push(`${s.name}: ${entriesWord(deg[s.id])}` + (s.kind === 'private' ? ' (особистий має рівно 1)' : ' (потрібно ≥ 2)'));
  const entries = { deg, pub: pub.length, priv: priv.length,
    ok2: pub.filter(s => entryGrade(s, deg[s.id]) !== 'bad').length, ok3: pub.filter(s => entryGrade(s, deg[s.id]) === 'great').length,
    privOk: priv.filter(s => entryGrade(s, deg[s.id]) !== 'bad').length, bad: bad.map(s => s.id) };

  // ---- кінці шляхів на підлозі ----
  // Виняток записують у даних: L.at = { a|b: рівень }, коли шлях навмисно приходить не на підлогу
  // (до основи вежі, на галерею). Рівень має бути в межах об'єму простору від base до y+h.
  const ends = { checked: 0, excepted: 0, maxDy: 0, maxXz: 0, bad: [] };
  for (const L of LINKS){
    for (const [end, id, p] of [['a', L.a, L.path[0]], ['b', L.b, L.path[L.path.length-1]]]){
      const s = byId[id]; if (!s) continue;
      ends.checked++;
      const at = L.at?.[end], want = at ?? s.y, tag = `${L.a}→${L.b} (${end}: ${s.name})`;
      const dy = Math.abs(p[1] - want), dxz = polyDist(p[0], p[2], footprint(s));
      if (at != null){
        ends.excepted++;
        if (at < (s.base ?? s.y) - TOL.y || at > s.y + s.h + TOL.y) { ends.bad.push(tag); errors.push(`Шлях ${tag}: рівень at=${at} поза об'ємом простору (${s.base ?? s.y}…${s.y + s.h})`); continue; }
      } else ends.maxDy = Math.max(ends.maxDy, dy);
      ends.maxXz = Math.max(ends.maxXz, dxz);
      if (dy > TOL.y) { ends.bad.push(tag); errors.push(`Шлях ${tag}: кінець на +${p[1]}, а ${at != null ? `at=${at}` : `підлога +${s.y}`}`); }
      else if (dxz > TOL.xz) { ends.bad.push(tag); errors.push(`Шлях ${tag}: кінець за ${r1(dxz)} м від контуру підлоги`); }
    }
  }

  // ---- шляхи: типи, частка сходів, найдовший перехід ----
  const types = {}; LINKS.forEach(l => types[l.type] = (types[l.type] || 0) + 1);
  const stairShare = Math.round((types.stair || 0) / LINKS.length * 100);
  if (stairShare > TARGET.stairShare) warnings.push(`Частка сходів ${stairShare}% (${types.stair} з ${LINKS.length}), ціль ≤ ${TARGET.stairShare}%`);
  // перехід без зупинки — шлях між двома просторами замку; підходи з острова й моря не рахуються
  const inner = LINKS.filter(l => isSpace(l.a) && isSpace(l.b)).map(l => ({ l, len: len3(l.path) })).sort((p, q) => q.len - p.len);
  const longest = inner[0] ? { a: inner[0].l.a, b: inner[0].l.b, type: inner[0].l.type, len: r1(inner[0].len) } : null;
  const tooLong = inner.filter(x => x.len > TARGET.transit).map(x => ({ a: x.l.a, b: x.l.b, len: r1(x.len) }));
  for (const x of tooLong) warnings.push(`Перехід ${byId[x.a].name} → ${byId[x.b].name}: ${x.len} м без зупинки, ціль ≤ ${TARGET.transit} м`);

  // ---- ухил похилих шляхів: найкрутіший відрізок ----
  const grade = pts => pts.reduce((m, p, i) => { if (!i) return m; const q = pts[i-1], h = Math.hypot(p[0]-q[0], p[2]-q[2]);
    return h > .01 ? Math.max(m, Math.abs(p[1]-q[1]) / h * 100) : m; }, 0);
  const slopes = LINKS.filter(l => INCLINED.includes(l.type)).map(l => ({ a: l.a, b: l.b, type: l.type, grade: r1(grade(l.path)) }));
  const steep = slopes.filter(x => x.grade > TARGET.incline);
  const nm = id => byId[id]?.name ?? id;
  for (const x of steep) warnings.push(`Похилий шлях ${nm(x.a)} → ${nm(x.b)}: ухил ${x.grade}%, ціль ≤ ${TARGET.incline}%`);
  const incline = { n: slopes.length, max: slopes.length ? Math.max(...slopes.map(x => x.grade)) : 0, steep };

  // ---- сусіди з однаковим масштабом, відкритістю й оглядом ----
  // L.alike — пару прийнято свідомо (значення — причина): рахується окремо, без попередження
  const same = [], alike = [];
  for (const L of LINKS){
    const p = byId[L.a], q = byId[L.b];
    if (p && q && p.scale === q.scale && p.openness === q.openness && p.view === q.view) (L.alike ? alike : same).push([p.id, q.id, L.alike]);
  }
  for (const [a, b] of same) warnings.push(`Сусіди ${byId[a].name} і ${byId[b].name}: однакові масштаб, відкритість і огляд`);

  // ---- описові числа (правило 3 і загальна картина) ----
  const floors = SPACES.map(s => s.y), tops = SPACES.map(s => s.y + s.h + (s.rise || 0));
  const count = key => { const c = {}; SPACES.forEach(s => c[s[key]] = (c[s[key]] || 0) + 1); return c; };
  const cross2 = (p,q,r,s) => { const o = (a,b,c) => Math.sign((b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]));
    return o(p,q,r) !== o(p,q,s) && o(r,s,p) !== o(r,s,q); };
  const hitsStream = pts => pts.some((p,i) => i && STREAM.some((s,j) => j && cross2(pts[i-1], p, STREAM[j-1], s)));
  const crossings = LINKS.filter(l => isSpace(l.a) && isSpace(l.b) && hitsStream(l.path.map(p => [p[0], p[2]]))).length
    + SPACES.filter(s => { const P = footprint(s); return hitsStream([...P, P[0]]); }).length;

  return {
    ok: errors.length === 0, errors, warnings,
    spaces: SPACES.length, links: LINKS.length,
    entries, ends,
    types, stairShare, longest, tooLong, incline, same, alike,
    floors: { min: Math.min(...floors), max: Math.max(...floors), top: Math.max(...tops) },
    bands: LEVEL_BANDS.map(([a,b]) => SPACES.filter(s => s.y >= a && s.y < b).length),
    crossings, scale: count('scale'), view: count('view'),
    bays: { n: SPACES.reduce((n, s) => n + (s.bays ? s.bays.length : 0), 0), spaces: SPACES.filter(s => s.bays).length },
  };
}
