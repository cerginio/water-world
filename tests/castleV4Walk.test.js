import { describe, expect, test } from 'vitest';
import { pathToFileURL } from 'node:url';
import { resolveTilecraft } from '../build/tilecraft-config.js';
import { createWalker } from '../src/walker/walker.js';

const root = resolveTilecraft('development');
const { moveOnSheet } = await import(pathToFileURL(`${root}/viewer/engines/three/core/gamifier/sheet-motion.js`).href);

import { MAPS } from '../src/scene/maps.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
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

test('15 переходів в обидва боки по центру й біля обох огорож', () => {
  const castle=buildCastleV4(ground)
  function pose(x,z,y) {
    const [X,Z]=plan.world(x,z)
    return {x:X,z:Z,y}
  }
  for(const id of ['wind-beach','reed-wind','wind-dawn','reed-dunes','east-reed','east-dawn','rain-east','pearl-rain','sky-pearl',
    'home-court','court-east','court-pool','court-spring','spring-sky','grove-spring']){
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
  const loop = [[46,72,3],[46,170,-5],[81,170,4],[81,72,5],[46,72,3]]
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
