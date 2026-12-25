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

import { expect, test } from 'vitest'
import { survey, treasury } from '../src/scene/objects/castle/v4/underground.js'
import { vaultScale, vaultShell } from '../src/scene/objects/vault/layout.js'
import { karstAt, pillars } from '../src/scene/objects/castle/v4/karst.js'
import { bays } from '../src/scene/objects/castle/v4/underground.js'
import { local } from '../src/scene/objects/castle/v4/plan.js'
import { stops } from '../src/scene/objects/castle/v4/stations.js'

test('L33: wet hollows retain dry foot support without swimming',async()=>{
  const {map,plan}=prepareSite(MAPS.lagoon)
  const {geometry}=buildTerrain(map.heightAt)
  const mesh=new TerrainContact(geometry,geometry.parameters.width)
  const ground=(x,z)=>mesh.at(x,z), castle=buildCastleV4(ground)
  try {
    expect(castle.group.children.filter(o=>o.material?.name==='karst')).toHaveLength(1)
    for(const u of [-41,-31]){
      const w=createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
      w.setTraversal(castle.traversal())
      const [x,z]=plan.world(u,-21.5),[X,Z]=plan.world(u,-21)
      expect(w.dropAt({x,y:3.45,z},{x:X-x,y:0,z:Z-z},0)).toBe(true)
      for(let i=0;i<10;i++){
        w.ride(1/60); w.step(1/60,{forward:1})
        const [a,b]=plan.local(w.state.x,w.state.z)
        expect(w.state.y).toBeCloseTo(karstAt(a,b,.255).floor,5)
        expect(w.state.swim).toBeFalsy()
        expect(castle.dryAt(w.eyes().position)).toBe(true)
      }
      expect(plan.local(w.state.x,w.state.z)[1]).toBeGreaterThan(-21.3)
    }
  } finally {castle.dispose();geometry.dispose()}
})

test('L32: atlas columns exclude feet, all stops and door sweeps retain support',()=>{
  for(const ring of pillars){
    const [x,z]=ring[0]
    expect(karstAt(x,z,.255)?.edge).toBe(true)
  }
  for(const s of stops.filter(s=>['gallery','stories','west','east'].includes(s.id))){
    const [x,z]=local(s.x,s.z)
    expect(karstAt(x,z,.255)?.floor).toBeCloseTo(s.y)
  }
  for(const bay of bays.slice(1))for(let depth=.1;depth<=3.35;depth+=.25){
    for(let side=-2.2;side<=2.2;side+=.2){
      const p=karstAt(bay.x+depth*bay.front,bay.z+side,.255)
      expect(p?.edge).toBe(false)
      expect(p.floor).toBeCloseTo(2)
      expect(p.roof).toBeGreaterThan(7.6)
    }
  }
  const path=Array.from({length:128},(_,i)=>karstAt(-34,2-i*.2,.255))
  expect(path.every(p=>p&&!p.edge&&p.roof-p.floor>2.2)).toBe(true)
  expect(Math.min(...path.map(p=>p.roof))).toBeLessThan(6)
  expect(Math.max(...path.map(p=>p.floor))).toBeGreaterThan(2.3)
})

test('L25: reserve the return aisle, vault envelopes and roof below the actual terrain',()=>{
  const {map}=prepareSite(MAPS.lagoon)
  const {geometry}=buildTerrain(map.heightAt)
  const mesh=new TerrainContact(geometry,geometry.parameters.width)
  const ground=(x,z)=>mesh.at(x,z)
  const castle=buildCastleV4(ground,false,false)
  try {
    const {section,rooms}=survey(castle,ground)
    expect(section.filter(p=>p.z<=66 && (p.blocked || p.dry))).toEqual([])
    expect(section.filter(p=>p.z<=46).every(p=>p.surface>p.y+3.5)).toBe(true)
    for(const room of rooms){
      expect(room.hits+room.dry,room.id).toBe(0)
      expect(room.cover,room.id).toBeGreaterThan(1)
      expect(room.d).toBeGreaterThan((vaultShell.maxZ-vaultShell.minZ)*vaultScale)
      expect(room.w).toBeGreaterThan((vaultShell.maxX-vaultShell.minX)*vaultScale)
    }
  } finally {castle.dispose();geometry.dispose()}
})

test('L34: mounted burners clear arches and pendants leave the walk open',()=>{
  const sources=[],arches=[],ledges=[]
  treasury({floor(){},gem(){},arch:(x,y,z)=>arches.push(z),glass:1,sources,
    box(c,x,y,z,w,h,d){if(h===.12)ledges.push([x,y+h,z,w/2,d/2])},
    cone(c,x,y,z,r,R,h){if(R===.65||R===.19)ledges.push([x,y+h,z,R,R])}})
  expect(sources.filter(s=>s[5]==='torch')).toHaveLength(11)
  expect(sources.filter(s=>s[5]==='gas')).toHaveLength(26)
  for(const [x,y,z,,,kind] of sources){
    const base=y-(kind==='gas'?.164:.53)
    expect(arches.every(Z=>Math.abs(z-Z)>.265+.16)).toBe(true)
    if(z<24||z===59.5){
      expect(base).toBeGreaterThan(z===59.5?9.8:4.3)
    }else expect(ledges.some(([X,Y,Z,w,d])=>Math.abs(base-Y)<1e-6 &&
      Math.abs(x-X)+.16<w && Math.abs(z-Z)+.16<d)).toBe(true)
  }
})
