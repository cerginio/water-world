// Ключові погляди (SPEC.md, етап 2): промінь від точки очей до цілі по об'ємній моделі mass.js і рельєфу.
// Чиста математика без THREE: модуль бере і консоль (node views.mjs), і сторінка (панель «Погляди»).
import { routePoints, sampleRoute, wallTop, miters } from './mass.js';

export const EYE_H = 1.7;                 // висота очей над підлогою (walk.js → EYE)
export const COURT_SHARE = 80;            // з подвір'я брами видно щонайменше стільки відсотків просторів
const END = 0.3;                          // останні 0,3 м променя не рахуються: ціль-точка може лежати на поверхні
const GROUND = { step: 0.5, tol: 0.15 };  // рельєф міряється через 0,5 м; промінь нижче землі більш ніж на 0,15 м закритий
const HIDDEN_STEP = 1;                    // крок точок очей на стежках для перевірки прихованих просторів, м
const r2 = v => Math.round(v * 100) / 100;

function inPoly(x, z, P){ let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [xi, zi] = P[i], [xj, zj] = P[j];
  if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }

/** Ціль погляду: id простору (рядок або { to }) чи { at:[x,y,z], what }. Повертає точки, з яких достатньо побачити одну. */
export function viewTarget(v, plan){
  const id = typeof v === 'string' ? v : v.to;
  if (id){
    const sp = plan.SPACES.find(s => s.id === id); if (!sp) return null;
    return { space: id, what: sp.name, points: spacePoints(sp, plan) };
  }
  return { space: null, what: v.what ?? v.at.join(', '), points: [v.at] };
}
/** Точки простору, які видно ззовні: центр на висоті 1 м, верх стін або даху, кути на половині висоти стін. */
export function spacePoints(sp, plan){
  const P = plan.footprint(sp), [cx, cz] = plan.centroid(P), top = Math.max(1, wallTop(sp));
  return [[cx, sp.y + 1, cz], [cx, sp.y + top + (sp.rise || 0) / 2, cz], ...P.map(([x, z]) => [x, sp.y + Math.max(1, top / 2), z])];
}
/** Нутро простору: центр і точки підлоги, зсунуті на третину до центру, на висоті 1 м. Для прихованих просторів
 *  рахується саме нутро, а їхні стіни (у таємного саду — стіни розколини) закривають погляд, як і будь-які інші. */
export function innerPoints(sp, plan){
  const P = plan.footprint(sp), [cx, cz] = plan.centroid(P);
  return [[cx, sp.y + 1, cz], ...P.map(([x, z]) => [cx + (x - cx) * 2 / 3, sp.y + 1, cz + (z - cz) * 2 / 3])];
}
export const eyeOf = sp => [sp.eye[0], sp.y + EYE_H, sp.eye[1]];
/** Точка очей погляду: from:[x,z] — де стати в просторі (край тераси, вікно), інакше точка очей простору. */
export const viewEye = (sp, v) => v && v.from ? [v.from[0], sp.y + EYE_H, v.from[1]] : eyeOf(sp);

// Стіни й дах шляхів так, як їх малює сторінка (buildMass в index.html): тунель — стіни 0,3 м і дах,
// щілина — стіни 0,6 м до 4,5 м, міст і обхід мурів — поручні 0,2 м до 1,1 м, галерея — поручні й дах.
// Кожен відрізок — брусок; на похилому відрізку брусок охоплює висоти обох кінців.
const WAY_SOLIDS = {
  tunnel: (h, hw) => [[hw + .15, .3, -.25, h], [-hw - .15, .3, -.25, h], [0, 2 * hw + .6, h, h + .3]],
  crack: (h, hw) => [[hw + .3, .6, -.25, 4.5], [-hw - .3, .6, -.25, 4.5]],
  bridge: (h, hw) => [[hw + .1, .2, -.25, 1.1], [-hw - .1, .2, -.25, 1.1]],
  gallery: (h, hw) => [[hw + .075, .15, -.25, 1], [-hw - .075, .15, -.25, 1], [0, 2 * hw + .4, 2.6, 2.8]],
};
WAY_SOLIDS.rampart = WAY_SOLIDS.bridge;
export function wayBoxes(ways){
  const out = [];
  for (const W of ways || []){
    const make = WAY_SOLIDS[W.type]; if (!make || W.sides.length < 2) continue;
    const pts = W.sides, m = miters(pts);
    for (const [o, t, lo, hi] of make(W.h ?? 2.6, W.w / 2))
      for (let i = 0; i < pts.length - 1; i++){
        const a = [pts[i][0] + m[i][0] * o, pts[i][2] + m[i][1] * o], b = [pts[i + 1][0] + m[i + 1][0] * o, pts[i + 1][2] + m[i + 1][1] * o];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 1e-3) continue;
        out.push({ space: 'link:' + W.link, a, ux: dx / len, uz: dz / len, len, t,
          y0: Math.min(pts[i][1], pts[i + 1][1]) + lo, y1: Math.max(pts[i][1], pts[i + 1][1]) + hi,
          grade: [pts[i][1], pts[i + 1][1], lo, hi], what: W.type === 'crack' ? 'стіна щілини' : W.type === 'tunnel' ? 'тунель' : 'поручні' });
      }
  }
  return out;
}

/** Тверді тіла моделі для променя: стіни, мур і живопліт, стіни й дахи шляхів, стовпи, плити з люками, похилі дахи.
 *  Сходинки й настил шляхів не рахуються: вони лежать під ногами. */
export function solidsOf(model){
  const boxes = [...model.walls, ...(model.fence || []), ...(model.hedges || [])].map(w => {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], len = Math.hypot(dx, dz) || 1;
    return { space: w.space, a: w.a, ux: dx / len, uz: dz / len, len, t: w.t, y0: w.y0, y1: w.y1, what: w.space === 'perimeter' ? (w.hedge ? 'живопліт' : 'мур') : 'стіна' };
  });
  boxes.push(...wayBoxes(model.ways));
  for (const p of model.posts) boxes.push({ space: p.space, a: [p.x - p.s / 2, p.z], ux: 1, uz: 0, len: p.s, t: p.s, y0: p.y0, y1: p.y1, what: 'стовп' });
  return { boxes, slabs: model.slabs, tris: model.roofs.flatMap(r => r.tris.map(t => ({ space: r.space, t }))) };
}

// інтервал параметра s∈[0,1], на якому лінійна величина f0 + (f1 - f0)·s лежить у [lo, hi]
function clip(f0, f1, lo, hi, I){
  const d = f1 - f0;
  if (Math.abs(d) < 1e-12) return f0 >= lo && f0 <= hi ? I : null;
  let s0 = (lo - f0) / d, s1 = (hi - f0) / d; if (s0 > s1) [s0, s1] = [s1, s0];
  const a = Math.max(I[0], s0), b = Math.min(I[1], s1); return a < b ? [a, b] : null;
}
function triHit(p, d, [a, b, c]){
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
  const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-12) return -1;
  const f = 1 / det, s = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const u = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]); if (u < 0 || u > 1) return -1;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
  const v = f * (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]); if (v < 0 || u + v > 1) return -1;
  return f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]);
}

/**
 * Перша перешкода на промені p → q або null. skip — id просторів, чиї тіла не рахуються (простір-ціль).
 * free — контури, у яких не рахується рельєф (простір очей і простір-ціль: підземні й врізані в схил).
 */
export function firstHit(p, q, S, groundH, { skip = [], free = [] } = {}){
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), sMax = 1 - END / L;
  if (sMax <= 0) return null;
  let best = null;
  const take = (s, what, space) => { if (s > 1e-4 && s < sMax && (!best || s < best.s)) best = { s, what, space }; };
  for (const w of S.boxes){
    if (skip.includes(w.space)) continue;
    // локальні координати бруска: u уздовж, v поперек, y
    const u = (x, z) => (x - w.a[0]) * w.ux + (z - w.a[1]) * w.uz, v = (x, z) => (x - w.a[0]) * w.uz - (z - w.a[1]) * w.ux;
    let I = clip(p[1], q[1], w.y0, w.y1, [0, 1]);
    if (I) I = clip(u(p[0], p[2]), u(q[0], q[2]), 0, w.len, I);
    if (I) I = clip(v(p[0], p[2]), v(q[0], q[2]), -w.t / 2, w.t / 2, I);
    if (I) take(I[0], w.what, w.space);
  }
  for (const sl of S.slabs){
    if (skip.includes(sl.space)) continue;
    const I = clip(p[1], q[1], sl.y0, sl.y1, [0, 1]); if (!I) continue;
    const n = Math.max(2, Math.ceil((I[1] - I[0]) * L / 0.25));
    for (let i = 0; i <= n; i++){
      const s = I[0] + (I[1] - I[0]) * i / n, x = p[0] + d[0] * s, z = p[2] + d[2] * s;
      if (!inPoly(x, z, sl.P) || sl.holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3])) continue;
      take(s, sl.kind === 'floor' ? 'підлога' : 'дах', sl.space); break;
    }
  }
  const dn = [d[0] / L, d[1] / L, d[2] / L];
  for (const { space, t } of S.tris) if (!skip.includes(space)){ const s = triHit(p, dn, t) / L; if (s > 0) take(s, 'дах', space); }
  // рельєф: від точки очей до першої перешкоди
  const end = best ? best.s : sMax, n = Math.ceil(end * L / GROUND.step);
  for (let i = 1; i < n; i++){
    const s = end * i / n, x = p[0] + d[0] * s, y = p[1] + d[1] * s, z = p[2] + d[2] * s;
    if (free.some(P => inPoly(x, z, P))) continue;
    if (y < groundH(x, z) - GROUND.tol){ best = { s, what: 'рельєф', space: null }; break; }
  }
  return best && { what: best.what, space: best.space, at: [p[0] + d[0] * best.s, p[1] + d[1] * best.s, p[2] + d[2] * best.s].map(r2) };
}

/** Чи видно ціль із точки from: видно хоч одну точку цілі. Повертає null або першу перешкоду до найближчої точки. */
function sees(from, target, S, plan, free){
  const skip = target.space && !target.inner ? [target.space] : [];
  const tFree = target.space ? [plan.footprint(plan.SPACES.find(s => s.id === target.space))] : [];
  let first = null;
  for (const q of target.points){
    const h = firstHit(from, q, S, plan.groundH, { skip, free: [...free, ...tFree] });
    if (!h) return null;
    first ??= h;
  }
  return first;
}

/** Перша видима точка цілі погляду v простору sp (куди навести камеру), інакше перша точка цілі. */
export function visiblePoint(plan, S, sp, v){
  const target = viewTarget(v, plan); if (!target) return null;
  const from = viewEye(sp, v), skip = target.space ? [target.space] : [];
  const free = [plan.footprint(sp), ...(target.space ? [plan.footprint(plan.SPACES.find(s => s.id === target.space))] : [])];
  return target.points.find(q => !firstHit(from, q, S, plan.groundH, { skip, free })) ?? target.points[0];
}

/**
 * Звіт перевірки видимості (SPEC.md, етап 2; правило 7):
 *   views  — ключові погляди кожного простору: { space, i, what, blocked:null|{what,space,at} };
 *   hidden — точки очей на стежках, з яких видно прихований простір: { space, link, at };
 *   court  — які простори видно з точки очей подвір'я брами (наземні, не приховані).
 */
export function checkViews(plan, model){
  const S = solidsOf(model), byId = Object.fromEntries(plan.SPACES.map(s => [s.id, s]));
  const views = [], counts = [];
  for (const sp of plan.SPACES){
    const list = sp.views || [];
    counts.push({ space: sp.id, n: list.length });
    list.forEach((v, i) => {
      const target = viewTarget(v, plan);
      if (!target){ views.push({ space: sp.id, i, what: String(v), blocked: { what: 'немає такого простору', space: null, at: [] } }); return; }
      const P = plan.footprint(sp);
      if (v.from && !inPoly(v.from[0], v.from[1], P)){ views.push({ space: sp.id, i, what: target.what, blocked: { what: 'точка from поза простором', space: sp.id, at: v.from } }); return; }
      views.push({ space: sp.id, i, what: target.what, to: target.space, from: v.from, blocked: sees(viewEye(sp, v), target, S, plan, [P]) });
    });
  }
  const badCount = counts.filter(c => c.n < 1 || c.n > 3);

  // приховані простори: з кожної точки очей на кожному маршруті (крім тих, що ведуть у сам простір)
  const hidden = [];
  let eyes = 0;
  for (const H of plan.SPACES.filter(s => s.hidden)){
    const target = { space: H.id, inner: true, points: innerPoints(H, plan) };
    for (const L of plan.LINKS){
      if (L.a === H.id || L.b === H.id) continue;
      const pts = sampleRoute(routePoints(L, byId), HIDDEN_STEP);
      const free = [L.a, L.b].filter(id => byId[id]).map(id => plan.footprint(byId[id]));
      for (const s of pts){
        eyes++;
        const from = [s[0], s[1] + EYE_H, s[2]];
        if (!sees(from, target, S, plan, free.filter(P => inPoly(s[0], s[2], P)))) hidden.push({ space: H.id, link: `${L.a}→${L.b}`, at: from.map(r2) });
      }
    }
  }

  const court = byId.court && (() => {
    const all = plan.SPACES.filter(s => s.id !== 'court' && s.side !== 'under' && !s.hidden);
    const seen = [], unseen = [];
    for (const sp of all) (sees(eyeOf(byId.court), viewTarget(sp.id, plan), S, plan, [plan.footprint(byId.court)]) ? unseen : seen).push(sp.id);
    return { total: all.length, seen, unseen, share: Math.round(seen.length / all.length * 100) };
  })();

  const blocked = views.filter(v => v.blocked);
  const ok = !blocked.length && !hidden.length && !badCount.length && (!court || court.share >= COURT_SHARE);
  return { views, blocked, badCount, hidden, eyes, court, ok };
}
