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
