import { ISLAND_SIZE } from '../../../islandHeight.js'
import { TERRAIN_SEGMENTS } from '../../../terrainGrid.js'
import { lagoonLand } from '../../../lagoonHeight.js'
import { decorBlocked, lagoonDecor } from '../../../lagoonDecor.js'
import * as plan from './plan.js'

const { local, world, places, routes, slabs } = plan
const step = ISLAND_SIZE / TERRAIN_SEGMENTS
const beds = routes.filter(p => p.length && p.y < 64)
function smooth(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

function ground(x, z, original, land) {
  const ridge = (cx, cz, w, d) => Math.exp(-(((x-cx)/w)**2 + ((z-cz)/d)**2))
  const raised = original + 18*ridge(-50,-45,35,34) + 12*ridge(38,-52,30,31) + 10*ridge(-30,18,50,50)
  // Віяло огляду із Зали двох горизонтів до західного саду.
  const along = Math.max(0, Math.min(59, z+55))
  let cap = 39 - along*.42 + Math.max(0, Math.abs(x+5+along*.74)-5-along*.25)*1.45
    + Math.max(0, -55-z, z-4)*1.5
  for (const { x: X, y: Y, z: Z, w, d } of plan.pads) {
    const dist = Math.hypot(Math.max(0, Math.abs(x-X)-w/2), Math.max(0, Math.abs(z-Z)-d/2))
    cap = Math.min(cap, Y - 1.6 + dist*1.12)
  }
  for (const { u, v, sx, sz, length, y, Y, width } of beds) {
    const t = Math.max(0, Math.min(length, (x-u)*sx + (z-v)*sz))
    const dist = Math.hypot(x-u-t*sx, z-v-t*sz)
    cap = Math.min(cap, y + (Y-y)*t/length - 2 + Math.max(0, dist-width/2)*1.25)
  }
  const fade = smooth((108-x)/8) * smooth((land-4)/18) * smooth(Math.min(x+112,115-x,z+113,115-z)/25)
  return original + fade*(Math.max(.15, Math.min(cap, raised)) - original)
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
    fit({ x, z, y, w: .2, d: routes.find(r => r.b === id).width }, true)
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
  return plan.pads.some(p => Math.abs(x - p.x) <= p.w / 2 + 2 && Math.abs(z - p.z) <= p.d / 2 + 2)
    || routes.some(({ u, v, sx, sz, length, width, y, Y }) => {
      const t = Math.max(0, Math.min(length, (x - u) * sx + (z - v) * sz))
      const half = y === Y && y < 64 ? (y === 24 ? 5.5 : 4) : width / 2
      return Math.hypot(x - u - t * sx, z - v - t * sz) <= half + 2
    })
}

export function prepareSite(baseMap) {
  if (baseMap.id !== 'lagoon') throw new Error('Castle IV requires Lagoon')
  const height = (x, z) => ground(...local(x, z), baseMap.heightAt(x, z), lagoonLand(x, z))
  const correction = fitGrid(height)
  function heightAt(X, Z) {
    const [x, z] = local(X, Z)
    const original = baseMap.heightAt(X, Z)
    if (x < -112 || x > 115 || z < -113 || z > 115) return original
    const land = lagoonLand(X, Z)
    if (land <= 4) return original
    return ground(x, z, original, land) + correction(X, Z) * smooth((land - 4) / 2) * smooth((115 - x) / 2)
  }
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
    ...baseMap, heightAt, decor: getDecor,
    blocked: (x, z) => occupies(x, z) || (blocked ??= decorBlocked(getDecor()))(x, z),
  })
  return { map, plan, occupies }
}
