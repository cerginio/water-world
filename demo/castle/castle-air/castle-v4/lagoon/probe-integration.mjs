import assert from 'node:assert/strict'
import { MAPS } from '../../../../../src/scene/maps.js'
import { prepareSite } from '../../../../../src/scene/objects/castle/v4/profile.js'
import { Raycaster, Vector3 } from 'three'
import { buildTerrain } from '../../../../../src/scene/terrainGeometry.js'
import { TerrainContact } from '../../../../../src/scene/TerrainContact.js'
import { ground, local, world, paths, places, route } from './plan.js'
import { build } from './palace.js'

// Діагностика прямого перенесення плану на сітку застосунку, до корекції фундаментів.
const site = process.argv.includes('--site') ? prepareSite(MAPS.lagoon) : null
if (site) {
  assert.deepEqual(site.plan.places, places)
  assert.deepEqual(site.plan.paths, paths)
  for (const edge of paths) assert.deepEqual(site.plan.route(edge), route(edge))
}
const { geometry, heightMap } = buildTerrain(site?.map.heightAt ?? ((x, z) => ground(...local(x, z))))
let crossings = 0
const mesh = new TerrainContact(geometry, geometry.parameters.width)
const { stand, model } = build()
const at = (x, z) => mesh.at(...world(x, z)).height
console.log('Крок сітки, м', mesh.step)
for (const id of ['beach', 'dunes', 'home', 'deep']) {
  const [, x, y, z] = places[id]
  console.log(id, 'план', y, 'сітка', at(x, z).toFixed(3))
}
for (const edge of paths) {
  const { a, b, u, v, sx, sz, length, y, Y, width } = route(edge)
  if (!length) continue
  let worst = -Infinity, point, blocked = 0
  for (const offset of [0, width / 2 - .55, .55 - width / 2]) {
    const n = Math.ceil(length / .1)
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n
      const x = u + sx * length * t + sz * offset
      const z = v + sz * length * t + sx * offset
      const h = stand(x, z, y + (Y - y) * t)
      if (h === undefined) { blocked++; continue }
      const diff = at(x, z) - h
      if (diff > worst) {
        worst = diff
        point = [x, z].map(c => c.toFixed(2))
      }
    }
  }
  if (blocked) console.log(a, b, 'пропущено точок без опори', blocked)
  if (worst > 0) crossings++
  if (worst > 0) console.log(a, b, 'земля вище на', worst.toFixed(3), 'локальні x,z', ...point)
}
console.log('Переходів із виступами ґрунту', crossings)
if (site) assert.equal(crossings, 0)
mesh.dispose()
geometry.dispose()
heightMap.dispose()

// Окремі зрізи прототипу. Швидкість і обмеження dt взято з main.js.
const stair = route(paths.find(([a, b]) => a === 'grove' && b === 'cedar'))
for (const speed of [3.4, 6]) {
  const { u, v, sx, sz, length, y } = stair
  let feet = y
  const step = speed * .045
  for (let d = step; d < length; d += step) {
    const next = stand(u + sx * d, v + sz * d, feet)
    if (next === undefined || Math.abs(next - feet) > .19) {
      console.log('grove → cedar', speed, 'м/с, зупинка на', d, 'м', feet, next)
      break
    }
    feet = next
  }
}

// Центральні промені з крісла в sky. Колір допомагає впізнати першу поверхню.
const eye = new Vector3(-4.8, 45.48, -55.1)
for (const target of [[-52, 24, 4], [80, 36, 200]]) {
  const delta = new Vector3(...target).sub(eye)
  const ray = new Raycaster(eye, delta.clone().normalize(), 0, delta.length())
  const hit = ray.intersectObjects(model.children).find(h => h.object.visible)
  console.log('sky →', target, hit ? [hit.distance.toFixed(2), hit.object.material.color.getHexString()] : 'вільно')
}
