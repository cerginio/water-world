import { MAPS } from '../src/scene/maps.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
import { buildCastleV4 } from '../src/scene/objects/castle/v4/index.js'
import { buildTerrain } from '../src/scene/terrainGeometry.js'
import { TerrainContact } from '../src/scene/TerrainContact.js'

import { expect, test } from 'vitest'
import { survey, treasury } from '../src/scene/objects/castle/v4/underground.js'
import { vaultScale, vaultShell } from '../src/scene/objects/vault/layout.js'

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

test('L25: candle bases clear the masonry and sit on their brackets',()=>{
  const lights=[],arches=[],ledges=[]
  treasury({floor(){},gem(){},arch:(x,y,z)=>arches.push(z),
    box(c,x,y,z,w,h,d){if(h!==.12)return;ledges.push([x,y+h,z,w/2,d/2])},
    cone(c,x,y,z,r,R,h){ledges.push([x,y+h,z,R,R])},
    candle:(x,y,z)=>lights.push([x,y,z])})
  expect(lights).toHaveLength(26)
  for(const [x,y,z] of lights){
    expect(arches.every(Z=>Math.abs(z-Z)>.265+.135)).toBe(true)
    expect(ledges.some(([X,Y,Z,w,d])=>Math.abs(y-Y)<1e-6 &&
      Math.abs(x-X)+.135<w && Math.abs(z-Z)+.135<d)).toBe(true)
  }
})
