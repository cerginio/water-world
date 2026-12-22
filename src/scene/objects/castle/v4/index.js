import { dryInterior } from './dryInterior.js'
import { architecture } from './architecture.js'
import { world, local, rotation } from './plan.js'

const up = Object.freeze({ x: 0, y: 1, z: 0 })

// Group nearby spans before running the exact skewed footprint checks.
function byStrip(parts, depthIndex) {
  const strips = new Map()
  const strip = z => Math.floor(z / 6)
  for (const part of parts) {
    const z = part[2], skew = Math.abs(part[depthIndex + 2] ?? 0)
    const reach = part[depthIndex]/2 + 1 + skew * (part[3]/2 + 1)
    for (let i=strip(z-reach); i<=strip(z+reach); i++) {
      if (!strips.has(i)) strips.set(i, [])
      strips.get(i).push(part)
    }
  }
  return z => strips.get(strip(z)) ?? []
}

export function buildCastleV4(terrain, dunes = false) {
  const { model, floors, walls } = architecture((x,z) => terrain(...world(x,z)).height)
  const [ox, oz] = world(0,0)
  model.position.set(ox,0,oz)
  model.rotation.y = rotation
  model.name = 'Castle IV'

  const floorsAt = byStrip(floors, 4)
  const wallsAt = byStrip(walls, 5)
  function floorAt(x,z,feet) {
    let best
    if (z >= 79 && Math.hypot(x,z-79) < 4.54) best = 6
    for (const [X,Y,Z,w,d,kx=0,kz=0] of floorsAt(z)) {
      if (Math.abs(X-x-kx*(Z-z)) > w/2+1e-6 || Math.abs(Z-z-kz*(X-x)) > d/2+1e-6) continue
      if (best === undefined || Math.abs(Y-feet) < Math.abs(best-feet)) best = Y
    }
    return best
  }

  /** @type {import('../../../../walker/groundWalk.js').WalkSupport} */
  function resolveWalk(from,to,radius) {
    const [x,z] = local(to.x,to.z)
    if (x > 110 || x < -85 || z < -95 || z > 185) return
    const [u,v] = local(from.x,from.z)
    const here = floorAt(u,v,from.y)
    const aboard = here !== undefined && Math.abs(here-from.y) < .02
    const entry = x >= 107.7 && (Math.abs(z-38) < 1.5 || Math.abs(z-4) < 1.4)
    const next = floorAt(x,z,from.y)
    // Один підкрок walker може охопити кілька вузьких проступів.
    const supported = next !== undefined && Math.abs(next-from.y) <= .72 && (aboard || entry)
    if (aboard && !supported && !(entry && x >= 108)) return null
    const y = supported ? next : from.y
    if (wallsAt(z).some(([X,Y,Z,w,h,d,kx=0,kz=0]) => Y < y+1.85 && Y+h > y+.31 &&
      Math.abs(X-x-kx*(Z-z)) < w/2+radius && Math.abs(Z-z-kz*(X-x)) < d/2+radius)) return null
    if (supported) return { x:to.x, y, z:to.z, normal:up }
  }

  const [x,z] = world(109,dunes ? 4 : 38)
  const [cx,cz] = world(92,184), [tx,tz] = world(0,-9)
  return {
    group:model, resolveWalk, ...dryInterior(model),
    spawn:{ x,z,yaw:rotation-Math.PI/2 },
    camera:{ x:cx,y:96,z:cz }, target:{ x:tx,y:39,z:tz },
    dispose() {
      model.removeFromParent()
      for (const mesh of model.children) {
        if ('geometry' in mesh && 'material' in mesh) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
      }
    },
  }
}
