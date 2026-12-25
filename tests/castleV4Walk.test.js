import { describe, expect, test } from 'vitest';
import { pathToFileURL } from 'node:url';
import { resolveTilecraft } from '../build/tilecraft-config.js';
import { createWalker } from '../src/walker/walker.js';

const root = resolveTilecraft('development');
const { moveOnSheet } = await import(pathToFileURL(`${root}/viewer/engines/three/core/gamifier/sheet-motion.js`).href);

import { MAPS } from '../src/scene/maps.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
import { section, slideBank, karstAt } from '../src/scene/objects/castle/v4/karst.js'
import { buildCastleV4 } from '../src/scene/objects/castle/v4/index.js'
import { buildTerrain } from '../src/scene/terrainGeometry.js'
import { TerrainContact } from '../src/scene/TerrainContact.js'

const { map, plan } = prepareSite(MAPS.lagoon)
const { geometry } = buildTerrain(map.heightAt)
const mesh = new TerrainContact(geometry,geometry.parameters.width)
const ground = (x,z) => mesh.at(x,z)

// Орієнтири в координатах палацу незалежні від генератора проступів.
const climb=[[104,38],[102,36],[99,32.6],[95,32.4],[93,32.4],[90,33.6],[86,36.8],[83,38],[78,38]]
const sea=[[73,38],[70,39.5],[66,42.4],[62,42.6],[59,42.4],[55,39],[52.5,38],[46,38]]

const garden=[[78,31],[77,26],[75.9,23],[75.9,17],[76.7,14],[78,9],[78,4]]
const workshop=[[70.8,4],[60.5,8.65],[57.5,9.4],[50.5,9],[46.5,10],[39,10],[39,16],[43.4,23],[44.7,26],[46,32.45],[46,38]]
const drive=[[31.5,10],[27,10.9],[25,10.4],[17,4.75],[14,4],[7,4],[-6,4]]
const pool=[[37.9,38],[34,38],[17,38],[9,38]]
const rainWalk=[[39,4],[38.75,-3],[39.25,-5],[47.5,-12],[48.5,-16],[46,-24],[46,-30],
  [46,-36],[45.72,-37.2],[48.31,-41.6],[47.89,-43.4],[43,-49],[43,-59],
  [34,-59],[28,-59.93],[25,-61.09],[20,-63.36],[12,-69],[0,-69]]
const dunePath=[[85.2,4],[92.2,6.4],[94.2,6.4],[100.2,3.3],[102.2,3.3],[109,4]]
const bath=[[46,43.55],[46,65],[46,72]]
const reverse=(path,start)=>[...path].reverse().concat([start])

function follow(w,points) {
  for (const [u,v] of points) {
    const [X,Z]=plan.world(u,v)
    for (let i=0;i<200 && Math.hypot(X-w.state.x,Z-w.state.z)>.13;i++) {
      w.state.yaw=Math.atan2(X-w.state.x,Z-w.state.z)
      w.step(1/60,{forward:1,run:true})
    }
    expect(Math.hypot(X-w.state.x,Z-w.state.z), 'target '+[u,v]+' at '+plan.local(w.state.x,w.state.z)+' y '+w.state.y).toBeLessThan(.14)
  }
}

test('26 переходів в обидва боки по центру й біля обох огорож', () => {
  const castle=buildCastleV4(ground)
  function pose(x,z,y) {
    const [X,Z]=plan.world(x,z)
    return {x:X,z:Z,y}
  }
  for(const id of ['wind-beach','reed-wind','wind-dawn','reed-dunes','east-reed','east-dawn','rain-east','pearl-rain','sky-pearl',
    'home-court','court-east','court-pool','court-spring','spring-sky','grove-spring','home-grove','grove-cedar','cedar-sky',
    'west-home','orchard-west','sea-orchard','pool-sea','tide-sea','dawn-tide','light-quay','quay-tide']){
    const steps=plan.bends.filter(step=>step.id===id)
    expect(steps.length).toBeGreaterThan(0)
    for(const reverse of [false,true]) for(const side of [-.61,0,.61]){
      const order=reverse ? steps.slice().reverse() : steps
      const start=reverse ? order[0].to : order[0].from
      const end=reverse ? order.at(-1).from : order.at(-1).to
      let p=pose(...start.point(side),start.level)
      for(const {from,to,cells,y} of order){
        const [x,z]=from.point(side), [u,v]=to.point(side)
        const q=pose((x+u)/2,(z+v)/2,p.y)
        const next=castle.resolveWalk(p,q,.255)
        expect(next?.y,id+' '+[side,x,z]).toBeCloseTo(y,6)
        expect(Math.abs(next.y-p.y)).toBeLessThanOrEqual(.170001)
        p=next
        if(reverse || side!==0) continue
        for(const edge of [-1,1]){
          const rim=pose(...from.point(edge),y)
          expect(castle.resolveWalk(p,rim,.255)).toBeNull()
        }
        for(const cell of cells) {
          for(let i=0;i<4;i++){
            const [a,b]=cell[i], [c,d]=cell[(i+1)%4], [e,f]=cell[(i+2)%4]
            expect((c-a)*(f-d)-(d-b)*(e-c)).toBeGreaterThan(0)
          }
        }
      }
      expect(Math.abs(p.y-end.level)).toBeLessThanOrEqual(.170001)
    }
  }
  // На старих прямих осях над схилом немає підлоги.
  for(const p of [pose(95,38,4),pose(62,38,10)]) {
    expect(castle.resolveWalk(p,p,.255)).toBeUndefined()
  }
  castle.dispose()
})

test('Сади · від Дому до обох виходів із балкона й назад',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  const home=[-52,4], balcony=[0,72]
  const lane=[[-52,11],[-53.45,15],[-59.9,20],[-61.26,22],[-63,27],[-63,33],[-63,39],
    [-59.37,45],[-58.23,47],[-54.8,53],[-50.71,57],[-47.29,63],[-47,67],[-47,76],
    [-39,76],[-35,75.4],[-29,75.52],[-23,74.63],[-17,72.74],[-12,72],balcony]
  const poolPath=[[0,65],[4.9,60],[5.67,58],[9.33,51],[8,44],[8,38]]
  const shelf=[[12,72],[26,72],[31,72],[38,72],[41,72]]
  follow(w,[...climb,...garden,...workshop.slice(0,4),[39,10],...drive,[-19,4],[-45,4],home,...lane])
  for(const [path,height] of [[poolPath,13],[shelf,3]]){
    follow(w,path)
    expect(w.state.y).toBeCloseTo(height)
    follow(w,reverse(path,balcony))
  }
  for(const id of ['west-home','orchard-west','sea-orchard','pool-sea','tide-sea']){
    const steps=plan.bends.filter(step=>step.id===id)
    let clearance=Infinity
    for(const {from,to,y} of steps)for(const p of [from,to])for(const side of [-1,-.5,0,.5,1]){
      clearance=Math.min(clearance,y-ground(...plan.world(...p.point(side))).height)
    }
    expect(clearance).toBeGreaterThan(.38)
  }
  // Поперечний прохід під замком арки не перетинає її п’ят.
  for(let x=-1;x<=17;x+=.25){
    const [X,Z]=plan.world(x,54)
    const p={x:X,z:Z,y:ground(X,Z).height}
    expect(castle.resolveWalk(p,p,.255),'arch '+x).toBeUndefined()
  }
  follow(w,reverse(lane,home))
  expect(w.state.y).toBeCloseTo(24)
  // Повторюємо прохід Walker біля кожної огорожі з фактичних перерізів.
  for(const side of [-.61,.61]){
    function traverse(id,back=false){
      const steps=plan.bends.filter(step=>step.id===id)
      const points=[steps[0].from,...steps.map(s=>s.to)].map(p=>p.point(side))
      follow(w,back?points.reverse():points)
    }
    traverse('west-home',true)
    follow(w,[[-63,33]])
    traverse('orchard-west',true)
    follow(w,[[-47,76]])
    traverse('sea-orchard',true)
    follow(w,[balcony])
    for(const id of ['pool-sea','tide-sea']){
      traverse(id,true)
      traverse(id)
      follow(w,[balcony])
    }
    traverse('sea-orchard')
    follow(w,[[-47,76]])
    traverse('orchard-west')
    follow(w,[[-63,33]])
    traverse('west-home')
    follow(w,[home])
    expect(w.state.y).toBeCloseTo(24)
  }
  castle.dispose()
},30000)

test('Серце замку · шість підходів із Майстерні й назад',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  const yard=[-6,4], source=[5,-40]
  const portico=[[-19,4],[-32,4],[-45,4],[-49,4]]
  const mirror=[[-6,13],[-4.1,21],[-1.9,24],[6.5,30],[8,32],[8,35]]
  const brook=[[-6,-5],[-7.7,-14],[-6.6,-17],[.43,-28],[1.17,-30],[5,-35],source]
  const bay=[[-3,-40],[-13.5,-37],[-27.5,-37],[-38.5,-40],[-44,-40]]
  const hall=[[5,-45],[7,-51.5],[6,-54.5],[0,-61],[0,-69]]
  follow(w,[...climb,...garden,...workshop.slice(0,4),[39,10],...drive,
    ...portico,...reverse(portico,yard),...mirror,...reverse(mirror,yard),...brook,
    ...bay,...reverse(bay,source),...hall,...reverse(hall,source),...reverse(brook,yard),...reverse(drive,[39,10])])
  expect(w.state.y).toBe(18)
  castle.dispose()
},30000)

test('Кедрова · від кімнати до восьмого поверху, міст і нижня галерея',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  const home=[-52,4],room=[-64,4],landing=[-68,-80]
  const ascent=[[-52,-3],[-55.2,-11],[-54.55,-14],[-49,-19],[-43.83,-24],[-43.17,-27],[-45.78,-31],[-45,-34.5],[-45,-40],
    [-45,-45.5],[-44.22,-53.5],[-46.18,-56.5],[-52,-60],[-57.76,-63.5],[-59.06,-65.5],[-61,-70],[-61,-80],landing]
  follow(w,[...climb,...garden,...workshop.slice(0,4),[39,10],...drive,[-19,4],[-45,4],home,room,home,...ascent])
  // З нижнього порога до вікна за каміном, обходячи крісло й столик.
  const fireside=[[-61,-80],[-54,-80],[-54,-76],[-54.52,-74],[-54.52,-71.24],[-57,-71.24]]
  follow(w,[...fireside,...reverse(fireside,landing)])
  for(const [u,v] of [[-52.92,-72.28],[-58.06,-73.35],[-56.17,-73.27]]){
    const [X,Z]=plan.world(u,v),p={x:X,y:46,z:Z}
    expect(castle.resolveWalk(p,p,.255),'камін, диван і столик мають об’єм').toBeNull()
  }
  const stairs=[landing,[-68,-85.5],[-54,-85.5],[-54,-88.5],[-68,-88.5],landing]
  const crossing=[landing,[-52,-80],[-30.5,-74.75],[-9,-69.5],[12.5,-64.25],[34,-59],[36,-59]]
  for(let n=1;n<=7;n++){
    follow(w,stairs)
    expect(w.state.y).toBeCloseTo(46+6*n)
    if(n%2===1)follow(w,[[-61,-80],[-61,-68.6],[-61,-80],landing])
    if(n===3){
      follow(w,crossing)
      expect(w.state.y).toBe(64)
      follow(w,crossing.slice().reverse())
    }
  }
  for(let n=6;n>=0;n--){
    follow(w,stairs.slice().reverse())
    expect(w.state.y).toBeCloseTo(46+6*n)
  }
  const hall=[landing,[-52,-80],[-32,-74.5],[-12,-69],[0,-69]]
  follow(w,[...hall,...hall.slice().reverse(),...reverse(ascent,home),room])
  expect(w.state.y).toBe(24)
  castle.dispose()
})

test('Перлинна · від саду до обсерваторії, на міст і назад',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  follow(w,[...climb,...garden,...workshop.slice(0,4),[39,10],...rainWalk.slice(0,13)])
  const flight=[[36,-59],[36,-64.5],[50,-64.5],[50,-67.5],[36,-67.5],[36,-59]]
  for(let n=1;n<=4;n++){
    follow(w,flight)
    expect(w.state.y).toBeCloseTo(40+n*6)
  }
  follow(w,[[31,-59.73],[36,-59]])
  for(let n=3;n>=0;n--){
    follow(w,flight.slice().reverse())
    expect(w.state.y).toBeCloseTo(40+n*6)
  }
  castle.dispose()
})

test('повернуті портали · дюни, Майстерня, галерея й Купальня в обидва боки',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  follow(w,[...climb,...garden,...dunePath,...reverse(dunePath,[78,4]),...workshop,
    ...pool,...reverse(pool,[46,38]),...bath,...reverse(bath,[46,38]),
    ...reverse(workshop.slice(3),[39,10]),
    ...rainWalk,...reverse(rainWalk,[39,10]),
    ...drive,...reverse(drive,[39,10]),
    ...reverse(workshop.slice(0,4),[78,4]),...reverse(garden,[78,38]),...sea,...reverse(sea,[78,38])])
  expect(w.state.y).toBe(7)
  castle.dispose()
},30000)

test('нижні проходи під морською дугою та з Кедрової до Зали',()=>{
  const castle=buildCastleV4(ground)
  function pose(u,v,y=undefined){
    const [x,z]=plan.world(u,v)
    return {x,z,y:y??ground(x,z).height}
  }
  // Обидва одвірки й торці ферм: незмінний рівень навіть збоку від осі.
  for(const [a,b,z,dz,y,offset] of [[-60,-58,4,0,24,.61],[-53,35,-80-21/86,21/86,64,1.08]]){
    for(const dir of [-1,1])for(const side of [-1,0,1]){
      const p=x=>pose(x,z+dz*(x-a)+side*offset,y)
      for(let i=0;i<(b-a)*10;i++){
        const x=(dir===1?a:b)+dir*i/10
        expect(castle.resolveWalk(p(x),p(x+dir*.1),.255)?.y,'поріг '+x).toBe(y)
      }
    }
  }
  for(const direction of [-1,1])for(let i=-65;i<65;i++){
    const x=-50+direction*i*.1, z=-58.5
    expect(castle.resolveWalk(pose(x,z),pose(x+direction*.1,z),.255),'хід '+x).toBeUndefined()
  }
  for(const x of [61,63,65]){
    for(let i=0;i<100;i++){
      const z=37+i*.1
      expect(castle.resolveWalk(pose(x,z),pose(x,z+.1),.255)).toBeUndefined()
    }
  }
  for(const [x,z] of [[71,39],[56,39],[95,32],[76,18]]){
    const p=pose(x,z)
    expect(castle.resolveWalk(p,p,.255)).toBeNull()
  }
  for(const reverse of [false,true]){
    let p=reverse ? pose(-12,-69,44) : pose(-52,-80,46)
    for(let i=1;i<=400;i++){
      const t=reverse ? 1-i/400 : i/400
      p=castle.resolveWalk(p,pose(-52+40*t,-80+11*t,p.y),.255)
      expect(p,'Кедрова → Зала '+t).toBeTruthy()
    }
    const inside=reverse ? pose(-52.3,-80) : pose(-11.7,-69)
    expect(castle.resolveWalk(p,inside,.255)?.y).toBe(reverse ? 46 : 44)
  }
  castle.dispose()
})

describe('Castle IV · Lagoon', () => {
  test.each([false,true])('обидва напрямки, dunes=%s', dunes => {
    const castle = buildCastleV4(ground,dunes)
    const w = createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
    const {x,z,yaw} = castle.spawn
    w.place(x,z,yaw)
    const X = () => plan.local(w.state.x,w.state.z)[0]
    if (!dunes) follow(w,climb)
    else follow(w,reverse(dunePath,[78,4]))
    expect(X()).toBeCloseTo(78,0)
    expect(w.state.y).toBe(dunes ? 14 : 7)
    if (!dunes) follow(w,[...climb.slice().reverse(),[109.1,38]])
    else follow(w,[...dunePath,[109.15,4]])
    expect(X()).toBeGreaterThanOrEqual(109)
    expect(w.state.y).toBeCloseTo(ground(w.state.x,w.state.z).height)
    castle.dispose()
  })
})

test('Морське кільце · пороги, краї, сухі об’єми та чотири рівні Маяка',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw}=castle.spawn
  w.place(x,z,yaw)
  follow(w,[...climb,...sea])
  for(const side of [0,-.61,.61]){
    const path=[]
    let walked=0
    for(const id of ['dawn-tide','tide-deep','deep-light','light-quay','quay-tide']){
      const link=plan.routes.find(r=>r.a+'-'+r.b===id)
      const {sx,sz,width}=link
      if(link.steps){
        path.push(link.steps[0].from.point(side),...link.steps.map(p=>p.to.point(side)))
      }else{
        const slabs=plan.slabsFor(link)
        for(const order of [slabs,[...slabs].reverse()]){
          let prev
          for(const slab of order){
            const [X,Z]=plan.world(slab.x-sz*side*width/2,slab.z+sx*side*width/2)
            const q={x:X,z:Z,y:slab.y}
            const pose=castle.resolveWalk(prev??q,q,.255)
            expect(pose?.y,id).toBeCloseTo(slab.y)
            expect(castle.dryAt({...pose,y:pose.y+1.62})).toBe(true)
            if(prev)expect(Math.abs(prev.y-pose.y)).toBeLessThanOrEqual(.170001)
            prev=pose
          }
        }
        path.push(...slabs.map(p=>[p.x-sz*side*width/2,p.z+sx*side*width/2]))
      }
      if(id==='deep-light'){
        path.push([81,170])
        follow(w,path)
        walked=path.length
        const up=[]
        for(let i=0;i<3;i++){
          const flight=[[81,164.5],[95,164.5],[95,161.5],[81,161.5]]
          follow(w,flight)
          up.push(...flight)
          expect(w.state.y).toBeCloseTo(10+6*i)
        }
        follow(w,[...up.reverse(),[81,170]])
        expect(w.state.y).toBeCloseTo(4)
      }else path.push(id==='tide-deep'?[46,170]:id==='light-quay'?[81,72]:[46,72])
    }
    follow(w,path.slice(walked))
    follow(w,reverse(path,[46,38]))
    expect(w.state.y).toBeCloseTo(13)
  }
  castle.dispose()
},30000)

test('морське кільце в обох напрямках із сухими сходами', () => {
  const castle = buildCastleV4(ground)
  const walker = createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const {x,z,yaw} = castle.spawn
  walker.place(x,z,yaw)
  const state = walker.state
  function walkTo(u,v,height) {
    const [X,Z] = plan.world(u,v)
    for (let i=0; i<900 && Math.hypot(X-state.x,Z-state.z)>.13; i++) {
      state.yaw = Math.atan2(X-state.x,Z-state.z)
      if (!walker.step(1/30,{forward:1,run:true})) break
      if (state.y < 0 && !castle.dryAt(walker.eyes().position)) throw Error('wet at '+plan.local(state.x,state.z))
    }
    expect(plan.local(state.x,state.z), 'target '+[u,v]).toEqual([expect.closeTo(u,0),expect.closeTo(v,0)])
    expect(state.y).toBeCloseTo(height,0)
    expect(state.swim).toBeNull()
  }
  follow(walker,climb)
  walkTo(78,38,7)
  follow(walker,sea)
  walkTo(46,38,13)
  const deck=plan.bends.filter(p=>p.id==='light-quay').map(({to:p})=>[p.x,p.z,p.level])
  const loop = [[46,72,3],[46,170,-5],[81,170,4],[81,160,4],...deck,[81,72,5],[46,72,3]]
  for (const point of loop) walkTo(...point)
  for (const point of loop.reverse()) walkTo(...point)
  for (const [u,v] of [[46,170],[46,145],[59,170]]) {
    const [x,z] = plan.world(u,v)
    expect(castle.dryAt({x,y:1,z})).toBe(false)
  }
  // Без перестановок між краями даху читальні.
  const [sx,sz]=plan.world(35,170), [ex,ez]=plan.world(56,170)
  walker.swimAt(sx,sz)
  state.yaw=Math.atan2(ex-sx,ez-sz)
  for(let i=0;i<600 && Math.hypot(ex-state.x,ez-state.z)>.15;i++){
    walker.step(1/30,{forward:1,run:true})
    expect(state.swim).not.toBeNull()
    expect(castle.dryAt(walker.eyes().position)).toBe(false)
  }
  expect(Math.hypot(ex-state.x,ez-state.z)).toBeLessThan(.16)
  castle.dispose()
}, 30000)

import { traversal } from '../src/scene/objects/castle/v4/traverse.js'
import { towers,places } from '../src/scene/objects/castle/v4/plan.js'

test('L24a: swim and Space respect lighthouse, dry library and passage; camera drop',()=>{
  const castle=buildCastleV4(ground),motion=castle.traversal()
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  w.setTraversal(motion)
  const pos=(u,y,v)=>{const [x,z]=plan.world(u,v);return {x,y,z}}
  function swim(u,v,depth,du,dv){
    const p=pos(u,0,v),q=pos(u+du,0,v+dv)
    w.swimAt(p.x,p.z,depth)
    w.state.yaw=Math.atan2(q.x-p.x,q.z-p.z)
    for(let i=0;i<80;i++){w.ride(1/60);w.step(1/60,{forward:1,run:true})}
    return plan.local(w.state.x,w.state.z)
  }
  expect(swim(100,170,0,-1,0)[0]).toBeGreaterThan(97)
  expect(swim(46,180,3,0,-1)[1]).toBeGreaterThan(177)
  expect(swim(60,175,2,0,-1)[1]).toBeGreaterThan(172)
  const p=pos(46,0,170)
  w.swimAt(p.x,p.z)
  w.dive()
  for(let i=0;i<150;i++){w.ride(1/60);w.step(1/60)}
  expect(w.state.y).toBeGreaterThanOrEqual(-1.301)
  const under=pos(70,-6,170)
  w.swimAt(under.x,under.z,4)
  w.rise()
  for(let i=0;i<180;i++){w.ride(1/60);w.step(1/60)}
  expect(w.state.y+1.7).toBeLessThan(0)
  const dir={x:1,y:0,z:0}
  expect(w.dropAt(pos(46,1,170),dir,-.4)).toBe(true)
  expect(w.state.y).toBeCloseTo(-1.3)
  expect(w.dropAt(pos(46,-3,170),dir,0)).toBe(true)
  expect(w.state.swim).toBeNull()
  expect(w.state.y).toBeCloseTo(-5)
  expect(w.dropAt(pos(88,24,170),dir,0)).toBe(true)
  expect(w.state.y).toBeCloseTo(22)
  expect(w.dropAt(pos(88,0,170),dir,0)).toBe(false)
  expect(w.state.y).toBeCloseTo(22)
  expect(w.dropAt(pos(120,-2,170),dir,0)).toBe(true)
  expect(w.state.swim).toBeTruthy()
  expect(w.eyes().position.y).toBeCloseTo(-2)
})

test('L24a: full height, not eye height; no second impulse or ceiling bypass',()=>{
  function jump(top,roof=10,width=2){
    const motion=traversal((x,z,r)=>Math.abs(z-1)<.12+r ? [[0,top],[0,width<2*r?4:0],[roof,12]]:[[roof,12]],()=>false)
    const s={x:0,y:0,z:0}
    motion.jump()
    for(let n=0;n<100;n++){
      motion.advance(s,1/60,{x:0,z:1,speed:4.2},1.7,.255,()=>({height:0}),()=>-2,()=>{})
      if(!motion.airborne)break
      if(n===1)expect(motion.jump()).toBe(false)
    }
    expect(s.y).toBe(0)
    return s.z
  }
  for(const h of [.4,1.65,1.699])expect(jump(h)).toBeGreaterThan(2)
  for(const h of [1.7,1.8])expect(jump(h)).toBeLessThan(1)
  expect(jump(.95,2.4)).toBeLessThan(1)
  expect(jump(.4,4,.45)).toBeLessThan(1)
})

test('L24a: real tower walks, window, closed pane and dry library',()=>{
  const castle=buildCastleV4(ground),motion=castle.traversal()
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  w.setTraversal(motion)
  function start(x,y,z,dx=1,dz=0){
    const [X,Z]=plan.world(x,z),[U,V]=plan.world(x+dx,z+dz)
    w.place(X,Z,Math.atan2(U-X,V-Z))
    w.state.y=y
  }
  function leap(){
    expect(w.leap()).toBe(true)
    for(let n=0;n<360;n++){
      w.step(1/60,n?{}:{forward:1,run:true})
      if(!motion.airborne)break
    }
    expect(motion.airborne).toBe(false)
    return plan.local(w.state.x,w.state.z)
  }
  start(46,-5,170,0,1)
  leap()
  expect(w.state.swim).toBeNull()
  expect(w.state.y).toBeCloseTo(-5)
  start(50,40,-55)
  expect(leap()[0]).toBeLessThan(52)
  start(95,22,170)
  for(let n=0;n<30;n++)w.step(1/60,{forward:1})
  expect(plan.local(w.state.x,w.state.z)[0]).toBeLessThan(97)
  expect(leap()[0]).toBeGreaterThan(97)
  expect(w.state.swim).toBeTruthy()
  for(const sign of [-1,1]){
    start(82.9,4,133.5,sign,0)
    expect((leap()[0]-82.9)*sign).toBeGreaterThan(2)
    expect(w.state.swim).toBeTruthy()
  }
  for(const ids of towers){
    const [,x,y,z]=places[ids[0]]
    for(const assist of [false,true]){
      motion.assist=assist
      const path=[[-7,-5.5],[7,-5.5],[7,-8.5],[-7,-8.5]].map(([u,v])=>[x+u,z+v])
      start(x-7,y,z-5.5)
      follow(w,path)
      expect(w.state.y).toBeCloseTo(y+6)
      follow(w,path.reverse())
      expect(w.state.y).toBeCloseTo(y)
      start(x+6,y+3,z-5.5)
      const hint={forward:1,look:{yaw:.02}}
      expect(!!motion.guide(w.state,1/60,hint)).toBe(assist)
      expect(motion.guide(w.state,1/60,{...hint,strafe:1})).toBeUndefined()
      expect(motion.guide(w.state,1/60,{forward:1})).toBeUndefined()
    }
  }
})

test('L25: walk from orchard to treasury and back, drop under the mountain',()=>{
  const castle=buildCastleV4(ground)
  const motion=castle.traversal()
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  w.setTraversal(motion)
  const pos=(z,y)=>{const [X,Z]=plan.world(-42,z);return {x:X,y,z:Z}}
  const a=pos(70,11.5),b=pos(32,3.5)
  try {
    expect(w.dropAt(a,{x:b.x-a.x,z:b.z-a.z,y:0},0)).toBe(true)
    for(const sign of [1,-1]){
      for(let i=0;i<850;i++){
        w.ride(1/60);w.step(1/60,{forward:sign,run:true})
        const z=plan.local(w.state.x,w.state.z)[1]
        if(sign===1?z<=32:z>=69)break
      }
      const z=plan.local(w.state.x,w.state.z)[1]
      expect(sign===1?z:-z).toBeLessThanOrEqual(sign===1?32:-69)
      expect(w.state.y).toBeCloseTo(sign===1?2:10)
    }
    expect(w.dropAt(b,{x:1,y:0,z:0},4)).toBe(true)
    expect(w.state.y).toBeCloseTo(2)
    expect(castle.dryAt(b)).toBe(true)
  } finally {castle.dispose()}
})

test('L25b: walk the dogleg, both rock chambers and back without a second drop',()=>{
  const castle=buildCastleV4(ground)
  const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
  const motion=castle.traversal()
  w.setTraversal(motion)
  const [x,z]=plan.world(-42,70)
  try {
    expect(w.dropAt({x,y:11.5,z},{x:1,y:0,z:0},0)).toBe(true)
    for(const [u,v] of [[-42,22],[-34,15],[-34,2],[-34,-20],[-52,-20],[-25,-20],[-34,-20],[-34,15],[-42,22],[-42,69]]){
      const [X,Z]=plan.world(u,v)
      for(let i=0;i<1300;i++){
        const dx=X-w.state.x,dz=Z-w.state.z
        if(Math.hypot(dx,dz)<.1)break
        w.ride(1/60)
        w.step(1/60,{forward:1,run:true,look:{yaw:Math.atan2(dx,dz)-w.state.yaw,pitch:0}})
      }
      expect(Math.hypot(X-w.state.x,Z-w.state.z),`target ${u},${v} at ${plan.local(w.state.x,w.state.z)}`).toBeLessThan(.1)
      if(v>12 && v<24){
        const [a,b]=plan.local(w.state.x,w.state.z)
        expect(w.state.y).toBeCloseTo(section(a,b)[0],5)
      }else expect(w.state.y).toBeCloseTo(v===69?10:2)
      if(v<24)expect(castle.dryAt({x:X,y:4.13,z:Z})).toBe(true)
    }
    for(const [u,v] of [[-46,-15],[-30,-25],[-40,-30.8],[-32.5,18.5],[-43,18.5]]){
      const [X,Z]=plan.world(u,v)
      expect(motion.clear(X,2,Z,1.7,.255)).toBe(false)
    }
  } finally {castle.dispose()}
})

test('L33: both gallery banks allow tangential movement through the bend',()=>{
  for(const side of [-1,1]){
    let x=-42+side*2.9,z=23.8,contacts=0
    for(let i=0;i<320 && z>12;i++){
      const dx=(z>22||z<15?0:.09)+side*.065
      const next=slideBank(x+dx,z-.1,.255)
      expect(next).toBeTruthy()
      if(Math.abs(next[0]-x-dx)>.0001)contacts++
      ;[x,z]=next
      expect(karstAt(x,z,.2549)?.edge).toBe(false)
    }
    expect(contacts).toBeGreaterThan(5)
    expect(z).toBeLessThanOrEqual(12)
  }
})

test('L32: both banks slide under continuous diagonal input without leaving the cave',()=>{
  const castle=buildCastleV4(ground)
  try {
    for(const side of [-1,1]){
      const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
      const motion=castle.traversal()
      w.setTraversal(motion)
      const [x,z]=plan.world(-34,1),[X,Z]=plan.world(-34+side*.8,0)
      expect(w.dropAt({x,y:3.6,z},{x:X-x,y:0,z:Z-z},0)).toBe(true)
      for(let i=0;i<110;i++){
        w.ride(1/60);w.step(1/60,{forward:1,run:true})
        const [u,v]=plan.local(w.state.x,w.state.z)
        const p=karstAt(u,v,.2549)
        expect(p?.edge,`${side} at ${u},${v}`).toBe(false)
        expect(w.state.y).toBeCloseTo(p.floor,5)
        expect(castle.dryAt(w.eyes().position)).toBe(true)
      }
      expect(plan.local(w.state.x,w.state.z)[1]).toBeLessThan(-11)
      for(let z=1;z>=-20;z-=.25){
        const p=karstAt(-34+side*2.7,z,.255)
        expect(p?.edge,`lane ${side},${z}`).toBe(false)
      }
      for(let z=15;z<=22;z+=.25){
        const x=-34-(z-15)*8/7+side*2
        const [u,v]=plan.world(x,z), [floor]=section(x,z)
        expect(Math.abs(floor-2)).toBeLessThan(.07)
        expect(motion.clear(u,floor,v,1.7,.255)).toBe(true)
        expect(castle.dryAt({x:u,y:floor+1.62,z:v})).toBe(true)
      }
    }
  } finally {castle.dispose()}
})

test('L25c: vault ramps hand feet back to the hall, not the mountain',async()=>{
  const {Group}=await import('three')
  const {bays}=await import('../src/scene/objects/castle/v4/underground.js')
  const {placement,sector}=await import('../src/scene/objects/castle/v4/vaults.js')
  const {createVaultSurfaces}=await import('../src/scene/objects/vault/surfaces.js')
  const {vaultScale,vaultOpening,vaultMountOffset,vaultShell,vaultOriginX}=await import('../src/scene/objects/vault/layout.js')
  const castle=buildCastleV4(ground)
  try {
    for(const bay of bays){
      const p=placement(bay),root=new Group(),model=new Group(),hinge=new Group()
      root.position.set(p.x,p.y+vaultMountOffset,p.z)
      root.rotation.y=Math.atan2(-p.frontZ,p.frontX)
      model.position.set(-vaultOriginX*vaultScale,-vaultShell.bottomY*vaultScale,-vaultOpening.z*vaultScale)
      model.scale.setScalar(vaultScale)
      root.add(model);model.add(hinge);root.updateMatrixWorld(true)
      const vault=createVaultSurfaces(model,hinge)
      castle.vaults.push({bay,vault})
      const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
      w.setTraversal(castle.traversal())
      const [x,z]=plan.world(bay.x+bay.front*4.2,bay.z),[X,Z]=plan.world(bay.x,bay.z)
      expect(w.dropAt({x,y:3.55,z},{x:X-x,y:0,z:Z-z},0)).toBe(true)
      expect(sector(bay,w.state)).toEqual({near:true,unsafe:false})
      expect(sector(bay,{x:X,y:2,z:Z}).unsafe).toBe(true)
      expect(vault.pathClear(w.state,{x:p.x,z:p.z},.255)).toBe(false)
      // Isolate walking surfaces from the animated leaf (exercised in Chrome).
      hinge.position.z+=12;root.updateMatrixWorld(true);vault.update()
      for(const sign of [1,-1]){
        for(let i=0;i<60;i++){
          w.ride(1/60);w.step(1/60,{forward:sign,run:true})
          expect(w.state.y).toBeLessThan(3)
          expect(castle.dryAt(w.eyes().position)).toBe(true)
        }
        if(sign===1)expect(vault.occupies(w.state.x,w.state.z)).toBe(true)
      }
      expect(Math.hypot(w.state.x-x,w.state.z-z)).toBeLessThan(.01)
      expect(w.state.y).toBeCloseTo(2)
    }
  } finally {castle.dispose()}
})
