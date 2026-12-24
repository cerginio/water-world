import { Raycaster, Vector3 } from 'three'
import { shelves } from '../src/scene/objects/castle/v4/reef.js'
import { architecture } from '../src/scene/objects/castle/v4/architecture.js'
import { MAPS } from '../src/scene/maps.js'
import { lagoonLand } from '../src/scene/lagoonHeight.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
import { buildTerrain } from '../src/scene/terrainGeometry.js'
import { TerrainContact } from '../src/scene/TerrainContact.js'
import { describe, expect, it } from 'vitest'

const base = MAPS.lagoon
const { map, plan, occupies, waveBed } = prepareSite(base)
const { world, local, slabs, routes, places } = plan

it('хвилі над кораблем ідуть по шельфу без відбитка провалу й бічних гребенів', () => {
  const wreck = world(47,189)
  expect(waveBed(...wreck)-map.heightAt(...wreck)).toBeGreaterThan(14)
  for(let x=28;x<=65;x++) {
    const point=world(x,189)
    expect(waveBed(...point)).toBeCloseTo(base.heightAt(...point),6)
  }
  for(const point of [world(108,38),world(0,0),world(88,170)])
    expect(waveBed(...point)).toBe(map.heightAt(...point))
})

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
  it('CASTLE-3 · вода всередині бортика, без дубля поверхні над дном',()=>{
    const {model}=architecture(()=>0)
    model.updateMatrixWorld()
    const pools=model.children.filter(m=>m.isReflector)
    expect(pools).toHaveLength(5)
    for(const [x,y,z,r] of [[12,13,40,2.7],[4,13,40,2.4],[50,3,75,2.6],[9,34,-42,1.8],[42,30,-33,1.75]]){
      const water=pools.find(m=>m.position.x===x && m.position.z===z)
      expect(water.material.transparent).toBe(true)
      expect(water.material.depthWrite).toBe(false)
      const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.49)
      const hits=d=>{
        ray.ray.origin.set(x+d,y+.5,z+.013)
        return ray.intersectObjects(model.children)
      }
      for(const d of [.037,r-.19]){
        const inside=hits(d)
        expect(inside).toHaveLength(2)
        expect(inside[0].object).toBe(water)
        expect(inside[0].point.y).toBeCloseTo(y+.28,4)
        expect(inside[1].point.y).toBeCloseTo(y+.08,4)
      }
      const rim=hits(r-.08)
      expect(rim).toHaveLength(1)
      expect(rim[0].point.y).toBeCloseTo(y+.37,4)
    }
  })
  it('панорама спрощує огорожі й зелень без зміни кількості груп, зблизька повертає деталі', () => {
    const {model,updateDetail}=architecture(()=>0)
    const ranges=()=>model.children.map(({geometry:g})=>[
      g.drawRange.start,Math.min(g.attributes.position.count,g.drawRange.count)
    ])
    const near=ranges()
    updateDetail(170)
    const far=ranges()
    expect(far).toHaveLength(near.length)
    const reduced=model.children.filter((mesh,i)=>far[i][1]<near[i][1])
    expect(reduced.some(m=>m.material.vertexColors)).toBe(true)
    expect(reduced.some(m=>m.material.name==='paving')).toBe(true)
    updateDetail(128)
    expect(ranges()).toEqual(far)
    updateDetail(10)
    expect(ranges()).toEqual(near)
  })

  it('фактури · волокна вздовж поручня, масштаб у метрах і різний блиск', () => {
    const {model}=architecture(()=>0)
    const meshes=model.children.filter(m=>m.material.map)
    for(const {geometry,material} of meshes){
      expect(geometry.attributes.uv.array.every(Number.isFinite)).toBe(true)
      expect(material.map.repeat.equals(material.bumpMap.repeat)).toBe(true)
    }
    const finish=name=>meshes.find(m=>m.material.name===name).material
    expect(finish('brass').metalness).toBeGreaterThan(finish('timber').metalness)
    expect(finish('brass').roughness).toBeLessThan(finish('timber').roughness)
    expect(finish('timber').roughness).toBeLessThan(finish('plaster').roughness)
    expect(finish('ashlar').map.repeat.equals(finish('paving').map.repeat)).toBe(true)
    // На реальному віялі обидва зовнішні краї мають нульову відстань
    // до моху. На осі залишається місце для смуги ходьби.
    let edges=0, center=0, outlet=0, dry=0
    for(const {geometry,material} of meshes){
      const {position,uv,exposure,normal}=geometry.attributes
      if(!exposure)continue
      expect(exposure.array.every(Number.isFinite)).toBe(true)
      for(let i=0;i<position.count;i++){
        const x=position.getX(i), y=position.getY(i), z=position.getZ(i)
        if(x>105 && y<1.3 && exposure.getX(i)>0){
          if(Math.abs(Math.abs(uv.getY(i))-exposure.getX(i))<1e-5)edges++
          if(Math.abs(uv.getY(i))<.01)center++
        }
        if(material.name==='plaster' && Math.abs(x-17)<.01 && z<36 && y>12 && y<19){
          if(normal.getX(i)<-.9 && Math.abs(exposure.getZ(i))<2 && exposure.getY(i)<.1)outlet++
        }
        if(Math.abs(x-17.32)<.01 && z<36 && y>12 && y<19 && normal.getX(i)>.9 && exposure.getZ(i)>50 && exposure.getY(i)>50)dry++
      }
    }
    expect(Math.min(edges,center,outlet,dry)).toBeGreaterThan(0)
    const rail=meshes.find(m=>m.material.color.getHex()===0xb46a3e)
    const {position:p,uv}=rail.geometry.attributes
    // Лава й поручень мають спільний матеріал. Знаходимо верхні грані
    // за серединою початкового ребра кожної секції садового маршу.
    const garden=routes.find(r=>r.a==='reed'&&r.b==='wind').steps
    let length=0, section=0
    for(let i=0;i<p.count && section<garden.length;i+=3){
      // Середини ближнього й дальнього краю верхньої грані кожної секції.
      const mid=(a,b)=>new Vector3().fromBufferAttribute(p,i+a)
        .lerp(new Vector3().fromBufferAttribute(p,i+b),.5).setY(0)
      const {from}=garden[section]
      const [x,z]=from.point(1-.1/from.half)
      if(rail.geometry.attributes.normal.getY(i)<.5 || Math.abs(p.getY(i)-from.level-1.04)>.001 ||
        mid(0,4).distanceTo(new Vector3(x,0,z))>.001)continue
      section++
      length+=mid(0,4).distanceTo(mid(1,2))
      expect(uv.getX(i+2)).toBeCloseTo(length,3)
      expect(uv.getY(i+2)).toBeCloseTo(uv.getY(i),5)
    }
    expect(section).toBe(garden.length)
    expect(length).toBeGreaterThan(10)
  })

  it('тераса й портал · опора декору та просвіт на висоті очей',()=>{
    const {model,walls}=architecture(()=>0)
    for(const mesh of model.children){
      expect(mesh.geometry.attributes.position.array.every(Number.isFinite)).toBe(true)
    }
    const decor=walls.filter(([x,y,z,w])=>
      (y===4 && x>94 && x<97 && z<31 && z>29) ||
      (y===7 && x>80 && x<83 && w>.69 && w<.73 && z>35 && z<41))
    expect(decor).toHaveLength(4)
    for(const [x,y,z] of decor){
      const ray=new Raycaster(new Vector3(x,y+.01,z),new Vector3(0,-1,0),0,.02)
      expect(ray.intersectObjects(model.children)[0]?.point.y).toBeCloseTo(y,4)
    }
    const eye=new Vector3(96,5.62,31.1)
    for(const target of [new Vector3(94,4.6,43),new Vector3(83,8.62,38)]){
      const ray=new Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target))
      expect(ray.intersectObjects(model.children)[0]?.distance).toBeUndefined()
    }
  })

  it('CASTLE-3 · боковини маршу й огорожі не перекриваються в одній площині', () => {
    // У готовому Float32-меші шукаємо вертикальні грані за ребром у плані.
    // Перетин трикутника посередині ребра дає інтервал висот.
    const key = (x,z) => Math.fround(x) + ',' + Math.fround(z)
    const edge = (a,b) => a < b ? a+'|'+b : b+'|'+a
    const sides = new Map()
    for (const {from,to} of plan.bends) {
      for (const sign of [-1,1]) {
        sides.set(edge(key(...from.point(sign)), key(...to.point(sign))), [])
      }
    }
    expect(sides.size).toBeGreaterThan(100)
    const { model } = architecture(() => 0)
    for (const {geometry} of model.children) {
      const p = geometry.attributes.position
      for (let i=0; i<p.count; i+=3) {
        const [a,b,c] = [i,i+1,i+2].map(j => key(p.getX(j),p.getZ(j)))
        if (a!==b && a!==c && b!==c) continue
        const spans = sides.get(edge(a,a===b ? c : b))
        if (!spans) continue
        const single = a===b ? i+2 : a===c ? i+1 : i
        const heights = [i,i+1,i+2].filter(j => j!==single).map(j => (p.getY(j)+p.getY(single))/2)
        spans.push([Math.min(...heights),Math.max(...heights)])
      }
    }
    for (const [id,spans] of sides) {
      expect(spans.length,id).toBeGreaterThanOrEqual(2)
      spans.sort((a,b) => a[0]-b[0])
      for (let i=1; i<spans.length; i++) {
        expect(spans[i-1][1]-spans[i][0], id).toBeLessThanOrEqual(1e-5)
      }
    }
  })

  it('тераса мису · видно крізь балясини, мур і поручень неперервні', () => {
    const { model } = architecture(() => 0)
    // Поперечні промені з середини тераси до обох країв готової моделі.
    const ray=new Raycaster()
    ray.far=3.7
    let gaps=0
    for(let i=0;i<24;i++){
      const x=93.15+i*.2
      function hits(y,side){
        ray.set(new Vector3(x,y,32.4),new Vector3(0,0,side))
        return ray.intersectObjects(model.children).length>0
      }
      expect(hits(4.62,-1)).toBe(true)
      expect(hits(5,1)).toBe(true)
      if(!hits(4.62,1))gaps++
    }
    expect(gaps).toBeGreaterThan(6)
    expect(gaps).toBeLessThan(23)
  },15000)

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
    for (const {u,v,sx,sz,length,kx,kz,steps} of routes) {
      if (steps) {
        for (const {from} of steps) expect(occupies(...world(from.x,from.z))).toBe(true)
      } else expect(occupies(...world(u+(sx+sz*kx)*length/2,v+(sz+sx*kz)*length/2))).toBe(true)
    }
    const { hut } = map.decor()
    expect(map.blocked(hut.x,hut.z)).toBe(true)
    expect(occupies(hut.x,hut.z)).toBe(false)
  })

  it('зберігає берег і дно поза двома улоговинами рифу', () => {
    for (let x = -140; x <= 140; x += 5) for (let z = -130; z <= 225; z += 5) {
      const p = world(x,z)
      const west = x>8 && x<44 && z>148 && z<200
      const south = x>28 && x<68 && z>176 && z<211
      if (lagoonLand(...p) <= 4 && !west && !south) {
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
      const ground=(x,z)=>mesh.at(...world(x,z)).height
      const {model}=architecture(ground)
      // Промінь з-під землі зустрічає підошву нижче піску, а в
      // просвіті — нижню поверхню склепіння високо над головою.
      const ray=new Raycaster()
      expect(ground(27,180)-ground(28,169)).toBeGreaterThan(12)
      expect(ground(58,189)-ground(46,189)).toBeGreaterThan(15)
      const reef=model.getObjectByName('Lagoon reef')
      reef.geometry.computeBoundingBox()
      expect(reef.geometry.boundingBox.max.y).toBeLessThan(-.5)
      // На осі арки є перемичка, а під нею — наскрізний просвіт.
      ray.set(new Vector3(23,0,170),new Vector3(0,-1,0))
      expect(ray.intersectObject(reef)[0].point.y).toBeGreaterThan(-3)
      ray.set(new Vector3(37,-6,170),new Vector3(-1,0,0))
      expect(ray.intersectObject(reef).some(hit=>hit.distance<19)).toBe(false)
      for(const x of [44,50]){
        ray.set(new Vector3(x,-5.5,179),new Vector3(0,0,1))
        expect(ray.intersectObject(reef)[0].distance).toBeLessThan(13)
      }
      expect(shelves.length).toBeGreaterThan(0)
      for(const [x,z,r,top] of shelves){
        expect(ground(x,z)).toBeLessThan(top)
        ray.set(new Vector3(x,0,z),new Vector3(0,-1,0))
        expect(ray.intersectObjects(model.children).some(hit=>Math.abs(hit.point.y-top)<.001)).toBe(true)
        ray.set(new Vector3(x,-32,z),new Vector3(0,1,0))
        expect(ray.intersectObjects(model.children)[0].point.y).toBeLessThan(ground(x,z))
        expect(x+r<38 || z-r>177).toBe(true)
      }
      for(const [x,z] of [[28,169],[46,189]]){
        expect(ground(x,z)).toBeLessThan(base.heightAt(...world(x,z))-8)
      }
      for(const [x,z] of [[71,38.5],[56,39],[94,32],[85,37.5],[76,18],[77,27],[63.2,42.6]]){
        ray.set(new Vector3(x,-3,z),new Vector3(0,1,0))
        const base=ray.intersectObjects(model.children)[0].point.y
        if(x===63.2) expect(base-ground(x,z)).toBeGreaterThan(6)
        else expect(base,[x,z].join()).toBeLessThan(ground(x,z))
      }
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
        if (id==='beach') {
          for (const [,a,b] of last.cells) {
            for (let i=0;i<=10;i++) {
              const X=a[0]+(b[0]-a[0])*i/10, Z=a[1]+(b[1]-a[1])*i/10
              const sand=mesh.at(...world(X,Z)).height
              expect(sand).toBeGreaterThan(0)
              expect(Math.abs(last.y-sand)).toBeLessThanOrEqual(.17)
            }
          }
        }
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
