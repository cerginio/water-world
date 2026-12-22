import { MAPS } from '../src/scene/maps.js'
import { lagoonLand } from '../src/scene/lagoonHeight.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
import { buildTerrain } from '../src/scene/terrainGeometry.js'
import { TerrainContact } from '../src/scene/TerrainContact.js'
import { describe, expect, it } from 'vitest'

const base = MAPS.lagoon
const { map, plan, occupies } = prepareSite(base)
const { world, local, slabs, routes, places } = plan

// Незалежна перевірка екстремумів на сітці Three. Усередині плити
// це вузли сітки, на її межі — кути та перетини з трьома сім’ями ребер.
function extrema(mesh, { x, z, w, d }) {
  const { step } = mesh
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]].map(([u, v]) => world(x + u*w/2, z + v*d/2))
  const heights = []
  const sample = (X, Z) => heights.push(mesh.at(X, Z).height)
  for (const [i, [X, Z]] of corners.entries()) {
    sample(X, Z)
    const [U, V] = corners[(i+1)%4]
    for (const [a, b] of [[X,U], [Z,V], [X+Z,U+V]]) {
      for (let k = Math.ceil(Math.min(a,b)/step); k*step < Math.max(a,b); k++) {
        const t = (k*step-a)/(b-a)
        sample(X + (U-X)*t, Z + (V-Z)*t)
      }
    }
  }
  const [X,Z] = world(x,z), r = Math.hypot(w,d)/2
  for (let i = Math.ceil((X-r)/step); i*step <= X+r; i++) {
    for (let j = Math.ceil((Z-r)/step); j*step <= Z+r; j++) {
      const [u,v] = local(i*step, j*step)
      if (Math.abs(u-x) <= w/2 && Math.abs(v-z) <= d/2) sample(i*step, j*step)
    }
  }
  return { min: Math.min(...heights), max: Math.max(...heights) }
}

describe('Castle IV · профіль Lagoon', () => {
  it('зберігає карту й окремі кеші декору та резервує підходи', () => {
    expect(() => prepareSite(MAPS.island)).toThrow()
    expect(map.id).toBe('lagoon')
    expect(map.storyBearing).toBe(base.storyBearing)
    expect(map.rocks).toBe(base.rocks)
    expect(map.decor()).not.toBe(base.decor())
    expect(map.decor()).toBe(map.decor())
    expect(map.decor().hut).toEqual(base.decor().hut)
    expect(map.decor().palms.some(p => occupies(p.x, p.z))).toBe(false)
    expect(map.decor().palms.length).toBeGreaterThan(0)
    for (const [,x,,z] of Object.values(places)) expect(map.blocked(...world(x,z))).toBe(true)
    for (const {u,v,sx,sz,length} of routes) expect(occupies(...world(u+sx*length/2,v+sz*length/2))).toBe(true)
    const { hut } = map.decor()
    expect(map.blocked(hut.x,hut.z)).toBe(true)
    expect(occupies(hut.x,hut.z)).toBe(false)
  })

  it('зберігає базові висоти поза ділянкою, на березі й на дні', () => {
    for (let x = -140; x <= 140; x += 5) for (let z = -130; z <= 200; z += 5) {
      const p = world(x,z)
      if (x < -112 || x > 115 || z < -113 || z > 115 || lagoonLand(...p) <= 4) {
        expect(map.heightAt(...p)).toBe(base.heightAt(...p))
      }
    }
    expect(map.heightAt(...world(-52,4))).not.toBe(base.heightAt(...world(-52,4)))
  })

  it('перевіряє всі плити, фундаменти та обидва стики на TerrainContact', () => {
    const { geometry, heightMap } = buildTerrain(map.heightAt)
    const mesh = new TerrainContact(geometry, geometry.parameters.width)
    try {
      let clearance = Infinity, rise = 0
      for (const slab of slabs) {
        const { min, max } = extrema(mesh, slab)
        const gap = slab.y - slab.thickness - max
        expect(gap, slab.id).toBeGreaterThan(.00999)
        clearance = Math.min(clearance, gap)
        if (slab.bottom !== undefined) expect(min, slab.id).toBeGreaterThan(slab.bottom)
      }
      for (const id of ['beach','dunes']) {
        const route = routes.find(r => r.b === id)
        const [,x,,z] = places[id]
        const steps = plan.slabsFor(route)
        const last = steps.at(-1)
        const {min,max} = extrema(mesh, {x: x+.05, z, w: .1, d: last.d})
        expect(min).toBeGreaterThan(0)
        rise = Math.max(rise, Math.abs(last.y-min), Math.abs(last.y-max))
        for (const [i, slab] of steps.entries()) {
          rise = Math.max(rise, Math.abs(slab.y - (steps[i-1]?.y ?? route.y)))
        }
      }
      expect(rise).toBeLessThan(.19)
      console.log({ slabs: slabs.length, clearance, rise })
    } finally {
      mesh.dispose()
      geometry.dispose()
      heightMap.dispose()
    }
  })
})
