import { reefHeight } from './reef.js'
import { ISLAND_SIZE } from '../../../islandHeight.js'
import { TERRAIN_SEGMENTS } from '../../../terrainGrid.js'
import { lagoonLand } from '../../../lagoonHeight.js'
import { decorBlocked, lagoonDecor } from '../../../lagoonDecor.js'
import { fbm, ridged } from '../../../noise.js'
import * as plan from './plan.js'

const { local, world, places, routes, slabs } = plan
const step = ISLAND_SIZE / TERRAIN_SEGMENTS

function smooth(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

// Лінії вододілів від верхів’я до моря. Вузол — x, z, півширина,
// підйом над підніжжям. Форма острова не залежить від будівель.
const spurs = [
  [[-268,-196,82,35],[-182,-248,107,82],[-132,-220,72,48],[-108,-172,54,10]],
  [[-247,-172,58,14],[-217,-103,58,27],[-172,-72,39,9],[-154,-42,46,15],[-125,51,43,9]],
  [[-74,-101,32,12],[-59,-79,38,24],[-47,-42,40,16],[-68,12,52,10],[-35,86,39,2]],
  [[-16,-396,101,39],[62,-312,124,91],[143,-278,116,55],[260,-314,70,26]],
  [[61,-292,86,53],[97,-203,88,31],[59,-125,69,34],[42,-61,47,19],[70,13,35,3]],
  [[196,-250,70,19],[280,-176,105,66],[358,-63,68,29],[294,57,51,7]],
  [[313,-114,74,26],[228,-85,63,21],[172,-32,45,6]],
  [[-43,-46,32,9],[7,-9,30,8],[6,45,22,2]],
]

function ground(x, z, original, land) {
  if (land <= 12) return original
  // Похилі шари породи розривають прямі лінії та створюють малі відроги.
  const u = x + 17 * fbm(x*.012, z*.009, 3, 41)
  const v = z + 12 * fbm(x*.009, z*.014, 3, 57)
  let relief = 0
  for (const line of spurs) {
    for (let i=1; i<line.length; i++) {
      const [a,b,w,h] = line[i-1], [c,d,W,H] = line[i]
      const dx=c-a, dz=d-b
      const t = Math.max(0, Math.min(1, ((u-a)*dx+(v-b)*dz)/(dx*dx+dz*dz)))
      const r = Math.hypot(u-a-t*dx, v-b-t*dz)/(w+t*(W-w))
      relief = Math.max(relief, (h+t*(H-h)) * (1-smooth((r-.12)/.88)))
    }
  }
  const shelf = 20 * (1 - Math.exp(-land/105))
  const folds = ridged((u+.42*v)*.026, v*.012, 4, 17) - .45
  const height = shelf + relief * (1 + .34*folds) + 3.8*fbm(u*.023,v*.023,3,7)
  const blend = smooth((land-12)/65)
  return original + blend * (Math.max(1,height) - original)
}

// У межах трикутника висота лінійна. Досить обмежити її у вершинах
// багатокутника перетину з плитою, навіть коли жоден вузол не під плитою.
function clip(points, axis, sign, edge) {
  const result = []
  let a = points.at(-1)
  for (const b of points) {
    const da = sign * (a[axis] - edge), db = sign * (b[axis] - edge)
    if ((da > 0) !== (db > 0)) {
      const t = da / (da - db)
      result.push(a.map((value, i) => value + t * (b[i] - value)))
    }
    if (db <= 0) result.push(b)
    a = b
  }
  return result
}

const key = (i, j) => i * (TERRAIN_SEGMENTS + 1) + j

function fitGrid(height) {
  const nodes = new Map()
  function node(i, j) {
    const k = key(i, j)
    if (!nodes.has(k)) {
      const X = i * step, Z = j * step
      const [x, z] = local(X, Z)
      nodes.set(k, { x, z, h: height(X, Z), delta: 0, protected: lagoonLand(X, Z) <= 4 })
    }
    return nodes.get(k)
  }

  function fit({ x, z, w, d, y, thickness = 0 }, landing = false) {
    const [X, Z] = world(x, z)
    const radius = Math.hypot(w, d) / 2
    for (let i = Math.floor((X - radius) / step); i <= Math.floor((X + radius) / step); i++) {
      for (let j = Math.floor((Z - radius) / step); j <= Math.floor((Z + radius) / step); j++) {
        const a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), e = node(i + 1, j + 1)
        for (const tri of [[a, b, c], [e, b, c]]) {
          let poly = tri.map(n => [n.x, n.z, n.h + n.delta, n.protected ? 0 : 1])
          for (const sign of [-1, 1]) {
            poly = clip(poly, 0, sign, x + sign * w / 2)
            poly = clip(poly, 1, sign, z + sign * d / 2)
          }
          if (!poly.length) continue
          // Частка змінних вузлів у барицентричній інтерполяції біля берега.
          let drop = 0
          if (!landing) {
            for (const [, , h, weight] of poly) {
              const excess = h - (y - thickness - .01)
              if (excess <= 0) continue
              if (weight < 1e-8) throw new Error('Castle IV intersects protected shore')
              drop = Math.max(drop, excess / weight)
            }
          }
          for (const n of tri) {
            if (!n.protected) n.delta = landing ? y - n.h : n.delta - drop
          }
        }
      }
    }
  }

  for (const id of ['beach', 'dunes']) {
    const [, x, y, z] = places[id]
    const approach = routes.find(r => r.b === id)
    fit({ x, z, y, w: .2, d: approach.steps?.at(-1).d ?? approach.width }, true)
  }
  for (const slab of slabs) fit(slab)
  const delta = (i, j) => nodes.get(key(i, j))?.delta ?? 0
  // Неперервна поправка між вузлами для декору, карт глибин і камери.
  return (x, z) => {
    const i = Math.floor(x / step), j = Math.floor(z / step)
    const u = smooth(x / step - i), v = smooth(z / step - j)
    const row = b => (1 - u) * delta(i, b) + u * delta(i + 1, b)
    return (1 - v) * row(j) + v * row(j + 1)
  }
}

function occupies(X, Z) {
  const [x, z] = local(X, Z)
  return plan.apron.some(p=>Math.abs(p.x-x)<=p.w/2+2 && Math.abs(p.z-z)<=p.d/2+2)
    || plan.pads.some(p => Math.abs(x - p.x) <= p.w / 2 + 2 && Math.abs(z - p.z) <= p.d / 2 + 2)
    || routes.some(({ u, v, sx, sz, length, width, y, Y, kx, kz, steps }) => {
      if (steps) return steps.some(p=>Math.abs(p.x-x)<=p.w/2+2 && Math.abs(p.z-z)<=p.d/2+2)
      const t = Math.max(0, Math.min(length, (x - u) * sx + (z - v) * sz))
      const half = y === Y && y < 64 ? (y === 24 ? 5.5 : 4) : width / 2
      return Math.hypot(x - u - t * (sx+sz*kx), z - v - t * (sz+sx*kz)) <= half + 2
    })
}

export function prepareSite(baseMap) {
  if (baseMap.id !== 'lagoon') throw new Error('Castle IV requires Lagoon')
  const height = (x, z) => ground(...local(x, z), baseMap.heightAt(x, z), lagoonLand(x, z))
  const correction = fitGrid(height)
  function siteHeight(X, Z, withReef) {
    const [x, z] = local(X, Z)
    const original = baseMap.heightAt(X, Z)
    const land = lagoonLand(X, Z)
    if (land <= 4) return withReef ? reefHeight(x,z,original) : original
    const h = ground(x, z, original, land)
    if (x < -112 || x > 115 || z < -113 || z > 115) return h
    return h + correction(X, Z) * smooth((land - 4) / 2) * smooth((115 - x) / 2)
  }
  // Long waves follow the lagoon shelf, not the narrow trenches cut for the wreck.
  // Keep the full relief for terrain, ground contact and underwater scenery.
  const heightAt = (X,Z) => siteHeight(X,Z,true)
  const waveBed = (X,Z) => siteHeight(X,Z,false)
  let decor, blocked
  function getDecor() {
    if (!decor) {
      decor = lagoonDecor(heightAt)
      decor.palms = decor.palms.filter(p => {
        const [x, z] = local(p.x, p.z)
        const along = z + 55
        const inView = along >= 0 && along <= 59 && Math.abs(x + 5 + along*.74) <= 5 + along*.25
        return !inView && !occupies(p.x, p.z)
      })
    }
    return decor
  }
  const map = Object.freeze({
    ...baseMap, rockySlopes: true, reefCenter: world(38,180), heightAt, decor: getDecor,
    blocked: (x, z) => occupies(x, z) || (blocked ??= decorBlocked(getDecor()))(x, z),
  })
  return { map, plan, occupies, waveBed }
}
