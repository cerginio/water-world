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

describe('Castle IV · Lagoon', () => {
  test.each([false,true])('обидва напрямки, dunes=%s', dunes => {
    const castle = buildCastleV4(ground,dunes)
    const w = createWalker({moveOnSheet,ground,resolveWalk:castle.resolveWalk})
    const {x,z,yaw} = castle.spawn
    w.place(x,z,yaw)
    const X = () => plan.local(w.state.x,w.state.z)[0]
    for (let i=0; i<300 && X()>78; i++) w.step(1/30,{forward:1,run:true})
    expect(X()).toBeCloseTo(78,0)
    expect(w.state.y).toBe(dunes ? 14 : 7)
    for (let i=0; i<400 && X()<109; i++) w.step(1/30,{forward:-1,run:true})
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
  walkTo(78,38,7)
  walkTo(46,38,13)
  const loop = [[46,72,3],[46,170,-5],[81,170,4],[81,72,5],[46,72,3]]
  for (const point of loop) walkTo(...point)
  for (const point of loop.reverse()) walkTo(...point)
  for (const [u,v] of [[46,170],[46,145],[59,170]]) {
    const [x,z] = plan.world(u,v)
    expect(castle.dryAt({x,y:1,z})).toBe(false)
  }
  castle.dispose()
}, 30000)
