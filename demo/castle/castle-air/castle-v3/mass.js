// Об'ємна модель (blockout) замку v3: стіни з товщиною, отвори дверей і вікон, плити з люками, сходинки, дахи.
// Будується лише з SPACES/LINKS (plan.js), другого опису геометрії немає. Чиста математика без THREE:
// модель бере сторінка (index.html → buildMass) і консольна перевірка проходів (node mass.mjs).
//
// Тверді тіла, крізь які не можна пройти: стіни (сегменти з товщиною), горизонтальні плити (підлоги,
// пласкі дахи) з люками, мур і живопліт периметра. Похилі дахи (gable/pyramid/dome) — лише поверхні для ока,
// у перевірку не входять.

export const WALL = 0.4;          // товщина стіни, м
export const SLAB = 0.3;          // товщина підлоги й плаского даху, м
export const POST = 0.35;         // переріз стовпа відкритого простору, м
export const PARAPET = 1.1;       // висота огорожі відкритого двору, м
// тіло людини для перевірки проходів: радіус і вертикальний проміжок над підлогою маршруту
// (нижні 0,35 м — крок через поріг чи край плити; верх — голова з запасом над очима 1,7 м)
export const BODY = { r: 0.2, low: 0.35, high: 1.9 };
export const DOOR = { pad: 0.3, min: 1.0, head: 2.3 };   // отвір = ширина шляху + pad, висота над підлогою маршруту
export const WINDOW = { sill: 0.9, top: 2.3, width: 1.2, every: 3.2 };

const r2 = v => Math.round(v * 100) / 100;
const EYE_H = 1.7;                // висота очей (walk.js → EYE) для перевірки погляду понад периметром
export const FENCE_PIECE = 1;     // периметр будується шматками по 1 м: хвіртка — шматки, яких торкається маршрут

/** Тип оболонки простору: closed — суцільні стіни; court — відкритий двір з огорожею або стінами
 *  (дах none); posts — відкритий павільйон: стовпи й дах. */
export function shellOf(sp){
  if (!sp.open) return 'closed';
  return sp.roof === 'none' ? 'court' : 'posts';
}
// висота твердої частини стін над підлогою
export function wallTop(sp){
  const s = shellOf(sp);
  if (s === 'closed') return sp.h;
  if (s === 'court') return sp.h >= 3 ? sp.h : Math.min(sp.h, PARAPET);
  return 0;
}

/**
 * Точки підлоги маршруту, яким іде людина: точка огляду простору → path → точка огляду сусіда.
 * Кінець із at: (вхід на рівні основи вежі, галереї) стоїть на самій точці шляху. Ту саму логіку бере
 * сторінка (routeEnd у index.html), тож отвори ріжуться під справжній маршрут камери.
 */
export function endFloor(link, side, byId){
  const sp = byId[link[side]], p = side === 'a' ? link.path[0] : link.path[link.path.length - 1];
  return sp && link.at?.[side] == null ? [sp.eye[0], sp.y, sp.eye[1]] : p;
}
export function routePoints(link, byId){
  return [endFloor(link, 'a', byId), ...link.path, endFloor(link, 'b', byId)];
}
// точки маршруту через крок step (м) по горизонталі з висотою підлоги
export function sampleRoute(pts, step = 0.2){
  const out = [];
  for (let i = 0; i < pts.length - 1; i++){
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const k = Math.max(1, Math.ceil(len / step));
    for (let s = i ? 1 : 0; s <= k; s++){ const t = s / k; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  }
  return out;
}

// тіло людини над підлогою маршруту y перетинає проміжок висот lo…hi
export const bodyIn = (y, lo, hi) => y + BODY.high > lo && y + BODY.low < hi;
function inPoly(x, z, P){ let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [xi, zi] = P[i], [xj, zj] = P[j];
  if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }

// Відкидає початок ламаної до точки, де вона виходить з контуру P (якщо починається всередині).
export function trimStart(pts, P){
  if (!inPoly(pts[0][0], pts[0][2], P)) return pts;
  for (let i = 0; i < pts.length - 1; i++){
    const a = pts[i], b = pts[i + 1];
    if (inPoly(b[0], b[2], P)) continue;
    let lo = 0, hi = 1;                                   // межа на відрізку: бісекція по inPoly
    for (let k = 0; k < 30; k++){ const m = (lo + hi) / 2; inPoly(a[0] + (b[0] - a[0]) * m, a[2] + (b[2] - a[2]) * m, P) ? lo = m : hi = m; }
    const t = (lo + hi) / 2;
    return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], ...pts.slice(i + 1)];
  }
  return [];
}
// Бічні вектори вершин ламаної на площині xz для зміщення на o метрів убік: p + m·o. На зламі —
// бісектриса, подовжена на 1/cos половини кута (косе з'єднання без клинів), але не більше ніж утричі.
export function miters(pts){
  const n = pts.length, seg = [];
  for (let i = 0; i < n - 1; i++){ const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][2] - pts[i][2], l = Math.hypot(dx, dz) || 1; seg.push([-dz / l, dx / l]); }
  return pts.map((_, i) => {
    const a = seg[Math.max(0, i - 1)], b = seg[Math.min(n - 2, i)];
    let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z);
    if (l < 1e-6) return b;
    x /= l; z /= l; const c = x * b[0] + z * b[1], k = 1 / Math.max(c, 1 / 3);
    return [x * k, z * k];
  });
}

/**
 * @param plan { SPACES, LINKS, footprint, centroid } з plan.js (LINKS уже розв'язані: y:null → рельєф);
 *             з PERIMETER і groundH модель має ще й периметр маєтку (fence, hedges)
 * @returns {{ walls, slabs, posts, roofs, steps, strips, openings, spaces }}
 *   walls  — { space, a:[x,z], b:[x,z], y0, y1, t } суцільні шматки стін між отворами
 *   slabs  — { space, kind:'floor'|'roof', P, y0, y1, holes:[[x0,z0,x1,z1]] }
 *   posts  — { space, x, z, y0, y1, s }; skipped — стовпи, які не поставлено, бо їх торкається маршрут
 *   roofs  — { space, tris:[[x,y,z]×3] } похилі дахи (лише для ока)
 *   steps  — { link, top:[[x,y,z]×4], rise } сходинки з косими стиками на поворотах
 *   strips — { link, a, b, w, type } пласкі відрізки сходів між маршами
 *   ways   — { link, type, w, h, deck, sides } решта шляхів суцільною стрічкою (див. miters)
 *   openings — { space, link?, edge, kind:'door'|'window'|'bay', u0, u1, y0, y1 } для звіту
 *   fence, hedges — шматки муру й живоплоту периметра { space:'perimeter', a, b, y0, y1, t };
 *   gates — хвіртки { link, kind:'fence'|'hedge', n } — де маршрут перетинає периметр
 */
export function buildMassModel({ SPACES, LINKS, footprint, centroid, PERIMETER, groundH }){
  const byId = Object.fromEntries(SPACES.map(s => [s.id, s]));
  const walls = [], slabs = [], posts = [], roofs = [], steps = [], strips = [], openings = [];

  // ---- отвори дверей: де маршрут (з точками огляду на кінцях) перетинає контур свого простору ----
  const doorsOf = {};                       // id → [{ edge, u0, u1, y0, y1, link }]
  const hatchesOf = {};                     // id → [[x0,z0,x1,z1]] — люки в плитах
  for (const L of LINKS){
    const pts = routePoints(L, byId), w = Math.max(DOOR.min, (L.w ?? 2) + DOOR.pad);
    const head = Math.max(DOOR.head, (L.h ?? 0) + 0.1);
    for (const id of [L.a, L.b]){
      const sp = byId[id]; if (!sp) continue;
      const P = footprint(sp), n = P.length;
      const yLo = (sp.base ?? sp.y) - SLAB, yHi = sp.y + Math.max(sp.h, wallTop(sp));
      // отвір охоплює всю ділянку маршруту, де тіло ближче до стіни, ніж її пів товщини + радіус тіла:
      // на крутих сходах, косих перетинах і біля кутів тіло торкається стіни не лише на її лінії
      const S = sampleRoute(pts, 0.1), near = WALL / 2 + BODY.r + 0.05;
      for (let e = 0; e < n; e++){
        const a = P[e], b = P[(e + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
        let run = null;
        const flush = () => { if (!run) return;
          const lo = Math.min(...run.y), hi = Math.max(...run.y);
          (doorsOf[id] ??= []).push({ edge: e, u0: Math.max(-WALL / 2, Math.min(...run.u) - w / 2), u1: Math.min(len + WALL / 2, Math.max(...run.u) + w / 2),
            y0: (Math.abs(lo - sp.y) < 0.6 ? Math.min(lo, sp.y) : lo) - 0.05, y1: hi + head, link: `${L.a}→${L.b}` });
          run = null; };
        for (const s of S){
          const dx = s[0] - a[0], dz = s[2] - a[1], u = dx * ux + dz * uz, v = dx * uz - dz * ux;
          const touch = Math.abs(v) < near && u > -near && u < len + near && bodyIn(s[1], yLo, yHi);
          if (touch) (run ??= { u: [], y: [] }, run.u.push(u), run.y.push(s[1])); else flush();
        }
        flush();
      }
      // люк: маршрут пронизує площину підлоги чи плаского даху всередині контуру
      const planes = [[sp.y, sp.y - SLAB, sp.y]]; if (sp.roof === 'flat') planes.push([sp.y + sp.h, sp.y + sp.h, sp.y + sp.h + SLAB]);
      for (const [yy, lo, hi] of planes){
        const hit = S.filter(s => inPoly(s[0], s[2], P) && bodyIn(s[1], lo, hi));
        if (!hit.length) continue;
        const m = w / 2 + 0.2, xs = hit.map(s => s[0]), zs = hit.map(s => s[2]);
        (hatchesOf[id] ??= []).push({ y: yy, r: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] });
      }
    }
  }

  const skipped = [], routes = LINKS.map(L => ({ id: `${L.a}→${L.b}`, w: L.w ?? 2, S: sampleRoute(routePoints(L, byId), 0.1) }));
  for (const sp of SPACES){
    const P = footprint(sp), n = P.length, shell = shellOf(sp), [cx, cz] = centroid(P);
    const top = wallTop(sp), y0 = sp.y, base = sp.base ?? sp.y;
    // вертикальні межі стін: ствол/подіум від base, над підлогою — оболонка
    const bands = [];
    if (base < y0 && !(sp.float && sp.side === 'water')) bands.push([base - SLAB, y0]);
    if (top > 0) bands.push([y0, y0 + top]);
    // віконні отвори (u уздовж ребра), ніші (bays) — теж отвори від сидіння до верху
    const ops = (doorsOf[sp.id] || []).map(d => ({ ...d, kind: 'door' }));
    if (shell === 'closed' && sp.openness >= 1 && sp.side !== 'under'){
      for (let e = 0; e < n; e++){
        const a = P[e], b = P[(e + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const k = Math.floor((len - 0.8) / WINDOW.every); if (k < 1) continue;
        for (let j = 0; j < k; j++){
          const mid = len * (j + 0.5) / k, u0 = mid - WINDOW.width / 2, u1 = mid + WINDOW.width / 2;
          if (ops.some(o => o.edge === e && o.u0 < u1 + 0.3 && u0 < o.u1 + 0.3)) continue;
          ops.push({ edge: e, u0, u1, y0: y0 + WINDOW.sill, y1: y0 + Math.min(WINDOW.top, sp.h - 0.4), kind: 'window' });
        }
      }
    }
    for (const [e, t] of sp.bays || []){
      const a = P[e], b = P[(e + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      ops.push({ edge: e, u0: t * len - 0.85, u1: t * len + 0.85, y0: y0 + 0.45, y1: y0 + 2.4, kind: 'bay' });
    }
    for (const o of ops) openings.push({ space: sp.id, ...o });

    for (let e = 0; e < n; e++){
      const a = P[e], b = P[(e + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      const at = u => [r2(a[0] + ux * u), r2(a[1] + uz * u)];
      const mine = ops.filter(o => o.edge === e);
      // кути замикаємо: стіна виступає на пів товщини за вершини
      const cuts = [...new Set([-WALL / 2, len + WALL / 2, ...mine.flatMap(o => [o.u0, o.u1])])]
        .filter(u => u >= -WALL / 2 && u <= len + WALL / 2).sort((p, q) => p - q);
      for (const [lo, hi] of bands){
        for (let i = 0; i < cuts.length - 1; i++){
          const u0 = cuts[i], u1 = cuts[i + 1], um = (u0 + u1) / 2; if (u1 - u0 < 0.02) continue;
          // вертикальні проміжки, які лишаються твердими після вирізання отворів над цим шматком
          let solid = [[lo, hi]];
          for (const o of mine) if (o.u0 < um && um < o.u1){
            solid = solid.flatMap(([s0, s1]) => {
              const c0 = Math.max(s0, o.y0), c1 = Math.min(s1, o.y1);
              if (c0 >= c1) return [[s0, s1]];
              return [[s0, c0], [c1, s1]].filter(([p, q]) => q - p > 0.08);
            });
          }
          for (const [s0, s1] of solid) walls.push({ space: sp.id, a: at(u0), b: at(u1), y0: r2(s0), y1: r2(s1), t: WALL });
        }
      }
    }
    // стовпи павільйону й опори мосту над яром; стовп, якого торкається маршрут, не ставиться (skipped)
    const post = (p, lo, hi, s) => {
      const by = routes.find(R => R.S.some(q => bodyIn(q[1], lo, hi) && Math.max(Math.abs(q[0] - p[0]), Math.abs(q[2] - p[1])) < s / 2 + BODY.r));
      if (by) skipped.push({ space: sp.id, link: by.id, x: p[0], z: p[1] }); else posts.push({ space: sp.id, x: p[0], z: p[1], y0: lo, y1: hi, s });
    };
    if (shell === 'posts') for (const p of P) post(p, y0, y0 + sp.h, POST);
    if (sp.float && sp.side === 'water' && base < y0) for (const p of P) post(p, base, y0 - SLAB, 1.2);
    // плити: підлога (крім колодязя — у нього дно на рівні y) і пласкі дахи
    const holes = yy => (hatchesOf[sp.id] || []).filter(h => h.y === yy).map(h => h.r.map(r2));
    slabs.push({ space: sp.id, kind: 'floor', P, y0: y0 - SLAB, y1: y0, holes: holes(y0) });
    if (sp.roof === 'flat') slabs.push({ space: sp.id, kind: 'roof', P, y0: y0 + sp.h, y1: y0 + sp.h + SLAB, holes: holes(y0 + sp.h) });
    // похилі дахи
    const y1 = y0 + sp.h, r = sp.rise || 0, tris = [];
    const V = (x, y, z) => [r2(x), r2(y), r2(z)];
    if (sp.roof === 'pyramid'){
      const ap = V(cx, y1 + r, cz);
      for (let i = 0; i < n; i++){ const p = P[i], q = P[(i + 1) % n]; tris.push([V(p[0], y1, p[1]), V(q[0], y1, q[1]), ap]); }
    } else if (sp.roof === 'dome'){
      const mid = P.map(p => V(cx + (p[0] - cx) * .62, y1 + r * .68, cz + (p[1] - cz) * .62)), ap = V(cx, y1 + r, cz);
      for (let i = 0; i < n; i++){ const j = (i + 1) % n, ti = V(P[i][0], y1, P[i][1]), tj = V(P[j][0], y1, P[j][1]);
        tris.push([ti, tj, mid[j]], [ti, mid[j], mid[i]], [mid[i], mid[j], ap]); }
    } else if (sp.roof === 'gable'){
      const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const c00 = V(x0, y1, z0), c01 = V(x0, y1, z1), c10 = V(x1, y1, z0), c11 = V(x1, y1, z1);
      if (sp.axis === 'x'){
        const A = V(x0, y1 + r, (z0 + z1) / 2), B = V(x1, y1 + r, (z0 + z1) / 2);
        tris.push([c00, c10, B], [c00, B, A], [c01, c11, B], [c01, B, A], [c00, c01, A], [c10, c11, B]);
      } else {
        const A = V((x0 + x1) / 2, y1 + r, z0), B = V((x0 + x1) / 2, y1 + r, z1);
        tris.push([c00, c01, B], [c00, B, A], [c10, c11, B], [c10, B, A], [c00, c10, A], [c01, c11, B]);
      }
    }
    if (tris.length) roofs.push({ space: sp.id, tris });
  }

  // ---- шляхи: сходинки для сходів, суцільна стрічка для решти ----
  // ways — одна стрічка на шлях: deck — точки настилу (у сходів лише пласкі відрізки є смугами, решта —
  // сходинки), sides — той самий шлях, обрізаний по контурах кінцевих просторів: стіни тунелю, щілини,
  // бортики й дах галереї закінчуються на стіні простору, а не заходять усередину.
  const ways = [], turns = [];
  for (const L of LINKS){
    if (L.type === 'water') continue;
    const id = `${L.a}→${L.b}`, w = L.w ?? 2;
    const pts = L.path.slice();
    const landings=[];
    for (const side of L.type==='stair'?['a','b']:[]){
      const sp = byId[L[side]]; if (!sp || L.at?.[side] != null) continue;
      const end = side === 'a' ? pts[0] : pts.at(-1), P=footprint(sp);
      if (Math.abs(end[1]-sp.y) > .05) continue;
      const eye=endFloor(L,side,byId), length=Math.hypot(eye[0]-end[0],eye[2]-end[2]);
      if (length<.05) continue;
      // Share a flat lip between the stair and the room, including a hatch edge.
      const reach=Math.min(length,1.7), q=reach/length;
      const inner=[end[0]+(eye[0]-end[0])*q,sp.y,end[2]+(eye[2]-end[2])*q];
      if (inPoly(inner[0],inner[2],P)) landings.push({link:id,a:inner,b:end,w,type:L.type});
    }
    strips.push(...landings);
    // At a sharp bend a short tread cannot absorb a full miter: its
    // corners cross over and leave a hole. Finish each flight square and
    // join them with one level landing, shared by rendering and walking.
    const bends = new Map(), reach = w*.5;
    if (L.type==='stair' && L.turnLandings) for (let i=1;i<pts.length-1;i++){
      const [a,p,b]=pts.slice(i-1,i+2), u=[p[0]-a[0],p[2]-a[2]], v=[b[0]-p[0],b[2]-p[2]];
      const l=Math.hypot(...u), r=Math.hypot(...v);
      if (Math.min(l,r)<w || Math.min(Math.abs(a[1]-p[1]),Math.abs(b[1]-p[1]))<.05 ||
          (u[0]*v[0]+u[1]*v[1])/(l*r)>.5) continue;
      const shift=(d,s)=>[p[0]+d[0]*s,p[1],p[2]+d[1]*s];
      const ends=[shift(u,-reach/l),shift(v,reach/r)];
      bends.set(i,ends);
      for (const [j,d,len] of [[0,u,l],[1,v,r]]){
        // Two square-ended sections overlap at the bend. Lower the second
        // surface slightly to avoid z-fighting without creating a step.
        const [x,y,z]=ends[j], dy=j*.004, nx=-d[1]/len*reach, nz=d[0]/len*reach;
        const q=shift(d,(j?-1:1)*reach/len);
        const top=[[x+nx,y-dy,z+nz],[q[0]+nx,y-dy,q[2]+nz],[q[0]-nx,y-dy,q[2]-nz],[x-nx,y-dy,z-nz]];
        turns.push({link:id,top:j ? top.reverse() : top});
      }
    }
    const offsets = miters(pts);
    for (let i = 0; i < pts.length - 1; i++){
      const a = bends.get(i)?.[1] ?? pts[i], b = bends.get(i+1)?.[0] ?? pts[i+1], dy = b[1] - a[1];
      if (L.type === 'stair' && Math.abs(dy) > 0.05){
        const k = Math.max(1, Math.round(Math.abs(dy) / 0.18));
        for (let s = 0; s < k; s++){
          const t0 = s / k, t1 = (s + 1) / k, lerp = t => [a[0] + (b[0] - a[0]) * t, a[1] + dy * t, a[2] + (b[2] - a[2]) * t];
          // проступ сходинки на висоті її верху: на підйомі — верх кінця кроку, на спуску — початку
          const p0 = lerp(t0), p1 = lerp(t1), yTop = Math.max(p0[1], p1[1]);
          const dx=b[0]-a[0], dz=b[2]-a[2], len=Math.hypot(dx,dz)||1;
          const n=[-dz/len,dx/len];
          const corner=(p,m,sign)=>[p[0]+m[0]*w*sign/2,yTop,p[2]+m[1]*w*sign/2];
          const n0=s===0&&!bends.has(i)?offsets[i]:n, n1=s===k-1&&!bends.has(i+1)?offsets[i+1]:n;
          const top=[corner(p0,n0,1),corner(p1,n1,1),corner(p1,n1,-1),corner(p0,n0,-1)];
          steps.push({ link: id, top, rise: Math.abs(dy) / k });
        }
      } else if (L.type === 'stair') strips.push({ link: id, a, b, w, type: L.type });
    }
    if (L.type === 'stair') continue;
    let sides = pts;
    if (byId[L.a]) sides = trimStart(sides, footprint(byId[L.a]));
    if (byId[L.b]) sides = trimStart(sides.slice().reverse(), footprint(byId[L.b])).reverse();
    ways.push({ link: id, type: L.type, w, h: L.h, deck: pts, sides });
  }
  const { fence, hedges, gates } = PERIMETER && groundH ? buildPerimeter(PERIMETER, groundH, SPACES.map(footprint), routes)
    : { fence: [], hedges: [], gates: [] };
  return { walls, slabs, posts, skipped, roofs, steps, strips, turns, ways, openings, fence, hedges, gates, byId };
}

/**
 * Периметр маєтку: мур по лінії PERIMETER.line і живопліт ззовні на відстані hedge.off, шматками по FENCE_PIECE.
 * Шматок стоїть на рельєфі (низ на 0,3 м нижче землі, верх — висота над середнім рельєфом шматка). Шматка
 * немає, якщо його середина в контурі простору (брама замикає лінію своїми стінами), або якщо його торкається
 * маршрут: тіло людини чи ширина шляху з запасом DOOR.pad — так з'являються хвіртки.
 */
export function buildPerimeter(PERIMETER, groundH, prints, routes){
  const line = PERIMETER.line.map(([x, z]) => [x, 0, z]), m = miters(line);
  // назовні — бік, протилежний центру маєтку (центроїд лінії, замкненої морем)
  const cx = line.reduce((s, p) => s + p[0], 0) / line.length, cz = (line.reduce((s, p) => s + p[2], 0) + 2 * PERIMETER.closeZ) / (line.length + 2);
  const k = Math.hypot(line[1][0] + m[1][0] - cx, line[1][2] + m[1][1] - cz) > Math.hypot(line[1][0] - cx, line[1][2] - cz) ? 1 : -1;
  const hedgeLine = line.map((p, i) => [p[0] + m[i][0] * k * PERIMETER.hedge.off, 0, p[2] + m[i][1] * k * PERIMETER.hedge.off]);
  const boxes = routes.map(R => { const xs = R.S.map(s => s[0]), zs = R.S.map(s => s[2]);
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  const gates = [];
  const pieces = (pts, { h, t }, kind) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(len / FENCE_PIECE));
      for (let j = 0; j < n; j++){
        const p = [a[0] + (b[0] - a[0]) * j / n, a[2] + (b[2] - a[2]) * j / n], q = [a[0] + (b[0] - a[0]) * (j + 1) / n, a[2] + (b[2] - a[2]) * (j + 1) / n];
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (prints.some(P => inPoly(mid[0], mid[1], P))) continue;
        const gp = groundH(p[0], p[1]), gq = groundH(q[0], q[1]), y0 = Math.min(gp, gq) - 0.3, y1 = (gp + gq) / 2 + h;
        const by = routes.findIndex((R, ri) => { const near = t / 2 + Math.max(BODY.r, (R.w + DOOR.pad) / 2), bx = boxes[ri];
          if (mid[0] < bx[0] - near - 1 || mid[0] > bx[2] + near + 1 || mid[1] < bx[1] - near - 1 || mid[1] > bx[3] + near + 1) return false;
          return R.S.some(s => bodyIn(s[1], y0, y1) && segDist2(s[0], s[2], p, q) < near); });
        if (by >= 0){
          const g = gates.find(g => g.link === routes[by].id && g.kind === kind);
          if (g) g.n++; else gates.push({ link: routes[by].id, kind, n: 1 });
          continue;
        }
        out.push({ space: 'perimeter', a: p.map(r2), b: q.map(r2), y0: r2(y0), y1: r2(y1), t, hedge: kind === 'hedge' });
      }
    }
    return out;
  };
  return { fence: pieces(line, PERIMETER.wall, 'fence'), hedges: pieces(hedgeLine, PERIMETER.hedge.w != null ? { h: PERIMETER.hedge.h, t: PERIMETER.hedge.w } : PERIMETER.hedge, 'hedge'), gates };
}
function segDist2(x, z, a, b){ const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / ((dx * dx + dz * dz) || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); }

/**
 * Чи закриває периметр погляди (SPEC.md, етап 2а: межа читається, але не відгороджує вид). Промінь не має
 * проходити нижче верху муру чи живоплоту там, де перетинає їх у плані. Рельєф і будівлі тут не рахуються.
 * Два набори поглядів:
 *   court — з очей подвір'я брами на кожен наземний простір (центр контуру, 1 м над підлогою);
 *   look  — перший погляд кожного простору (eye → look): панорами назовні йдуть понад периметром.
 * Погляди з-за муру (з підходів з острова) сюди не входять: на гребені пагорба будь-який мур ховає низькі
 * далекі простори, які й так закриває рельєф.
 * @returns {{ sights:{court,look}, blocked:[{ set, from, to, by:'fence'|'hedge', at:[x,z] }] }}
 */
export function perimeterView(plan, model){
  const { byId, fence, hedges } = model, pieces = [...fence, ...hedges], blocked = [];
  const ground = plan.SPACES.filter(s => s.side !== 'under');
  const target = sp => { const [x, z] = plan.centroid(plan.footprint(sp)); return [x, sp.y + 1, z]; };
  const eyeOf = sp => [sp.eye[0], sp.y + EYE_H, sp.eye[1]];
  const sight = (set, from, to, p, q) => {
    for (const w of pieces){
      const d = (q[0] - p[0]) * (w.b[1] - w.a[1]) - (q[2] - p[2]) * (w.b[0] - w.a[0]); if (Math.abs(d) < 1e-9) continue;
      const u = ((w.a[0] - p[0]) * (w.b[1] - w.a[1]) - (w.a[1] - p[2]) * (w.b[0] - w.a[0])) / d;
      const v = ((w.a[0] - p[0]) * (q[2] - p[2]) - (w.a[1] - p[2]) * (q[0] - p[0])) / d;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (p[1] + (q[1] - p[1]) * u < w.y1){ blocked.push({ set, from, to, by: w.hedge ? 'hedge' : 'fence', at: [r2(p[0] + (q[0] - p[0]) * u), r2(p[2] + (q[2] - p[2]) * u)] }); return; }
    }
  };
  const court = byId.court, sights = { court: 0, look: 0 };
  if (court) for (const sp of ground) if (sp.id !== 'court'){ sights.court++; sight('court', 'court', sp.id, eyeOf(court), target(sp)); }
  for (const sp of plan.SPACES){ sights.look++; sight('look', sp.id, 'look', eyeOf(sp), sp.look); }
  return { sights, blocked };
}

/**
 * Перевірка проходів: людина (BODY) іде кожним маршрутом routePoints і не перетинає жодного твердого
 * тіла моделі — ні стін (своїх і чужих просторів), ні стовпів, ні плит поза люками. Не залежить від того,
 * як модель ріже отвори: міряє готові тіла.
 * @returns {{ routes, samples, hits:[{ link, what, space, at:[x,y,z] }] }}
 */
export function checkPassages(plan, model = buildMassModel(plan)){
  const { walls, slabs, posts, byId } = model, hits = [];
  const solid = [...walls, ...(model.fence || []), ...(model.hedges || [])];
  let samples = 0;
  // стіна — прямокутний брусок a→b товщиною t: тіло радіуса r торкається його, якщо центр у бруску, розширеному на r
  const inWall = (x, z, w) => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], len = Math.hypot(dx, dz) || 1;
    const u = ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / len, v = ((x - w.a[0]) * dz - (z - w.a[1]) * dx) / len;
    return u > -BODY.r && u < len + BODY.r && Math.abs(v) < w.t / 2 + BODY.r; };
  const overlaps = bodyIn;
  for (const L of plan.LINKS){
    const id = `${L.a}→${L.b}`, S = sampleRoute(routePoints(L, byId), 0.1);
    samples += S.length;
    const seen = new Set();
    const note = (what, space, s) => { const k = what + space; if (seen.has(k)) return; seen.add(k);
      hits.push({ link: id, what, space, at: s.map(r2) }); };
    for (const s of S){
      for (const w of solid) if (overlaps(s[1], w.y0, w.y1) && inWall(s[0], s[2], w)) note(w.space === 'perimeter' ? (w.hedge ? 'живопліт' : 'мур') : 'стіна', w.space, s);
      for (const p of posts) if (overlaps(s[1], p.y0, p.y1) && Math.max(Math.abs(s[0] - p.x), Math.abs(s[2] - p.z)) < p.s / 2 + BODY.r) note('стовп', p.space, s);
      for (const sl of slabs){
        if (!overlaps(s[1], sl.y0, sl.y1) || !inPoly(s[0], s[2], sl.P)) continue;
        if (sl.holes.some(h => s[0] > h[0] && s[0] < h[2] && s[2] > h[1] && s[2] < h[3])) continue;
        note(sl.kind === 'floor' ? 'підлога' : 'дах', sl.space, s);
      }
    }
  }
  return { routes: plan.LINKS.length, samples, hits };
}
