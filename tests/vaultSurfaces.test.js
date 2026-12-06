import { Group, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { vaultRoom, vaultScale } from '../src/scene/objects/vault/layout.js';
import { createVaultSurfaces } from '../src/scene/objects/vault/surfaces.js';
import { walkOnGround } from '../src/walker/groundWalk.js';

test('the walker enters through the opening, follows the floor and slides along solid walls', () => {
  const model = new Group();
  model.position.set(45, 3, -120);
  model.rotation.y = Math.PI / 3;
  model.scale.setScalar(vaultScale);
  const hinge = new Group();
  hinge.position.set(-1.48, 0, -4.55);
  model.add(hinge);
  const surfaces = createVaultSurfaces(model, hinge);
  const point = (x, z) => model.localToWorld(new Vector3(x, 0, z));
  const outside = point(2, -1.877);
  const inside = point(-5, -1.877);
  const radius = 0.255;
  const ground = (x, z) => surfaces.floorAt(x, z) ?? { height: 1, normal: { x: 0, y: 1, z: 0 } };
  const walk = (a, b) => walkOnGround({ x: a.x, y: ground(a.x, a.z).height, z: a.z },
    { x: b.x - a.x, z: b.z - a.z }, {
      ground, constrainWalk: surfaces.constrainWalk,
      moveOnSheet: (p, d) => ({ x: p.x + d.x, z: p.z + d.z }),
    });

  expect(surfaces.floorAt(outside.x, outside.z)).toBeNull();
  expect(surfaces.floorAt(inside.x, inside.z).height).toBeCloseTo(3 + vaultRoom.floorY * vaultScale);
  expect(surfaces.pathClear(outside, inside, radius)).toBe(false);
  expect(surfaces.pathClear(inside, outside, 0)).toBe(false);
  const atDoor = walk(outside, inside);
  expect(surfaces.floorAt(atDoor.x, atDoor.z)).toBeNull();

  hinge.rotation.y = -Math.PI / 2;
  hinge.updateWorldMatrix(true, false);
  surfaces.update();
  expect(surfaces.pathClear(outside, inside, radius)).toBe(true);
  expect(walk(outside, inside).y).toBeCloseTo(3 + vaultRoom.floorY * vaultScale);
  expect(walk(inside, outside).x).toBeCloseTo(outside.x);

  for (const [a, b] of [
    [point(-8, -9), point(-8, -3)],
    [point(-8, 5), point(-8, 0)],
    [point(-21, -2), point(-12, -2)],
    [point(2, 1), point(-5, 1)],
  ]) {
    expect(surfaces.pathClear(a, b, radius)).toBe(false);
    const stopped = walk(a, b);
    expect(surfaces.floorAt(stopped.x, stopped.z)).toBeNull();
  }
  const slide = walk(point(-7, 1), point(-11, 5));
  const local = model.worldToLocal(new Vector3(slide.x, slide.y, slide.z));
  expect(local.x).toBeCloseTo(-11);
  expect(local.z).toBeGreaterThan(1.7);
  expect(local.z).toBeLessThan(vaultRoom.maxZ - radius / vaultScale);
});
