import { Group, Raycaster, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { buildVaultArchitecture } from '../src/scene/objects/vault/architecture.js';
import { vaultOpening, vaultRoom, vaultScale, vaultSill } from '../src/scene/objects/vault/layout.js';
import { createVaultSurfaces } from '../src/scene/objects/vault/surfaces.js';
import { addVaultStorage } from '../src/scene/objects/vault/storage.js';
import { walkOnGround } from '../src/walker/groundWalk.js';

test('the concrete shell encloses the enlarged room and leaves the door opening clear', () => {
  const model = new Group();
  const { room, dispose } = buildVaultArchitecture(model);
  room.updateWorldMatrix(true, true);
  const surfaces = room.children.filter((object) => object.isMesh);
  const origin = new Vector3(-8, 2.3, vaultOpening.z);
  const ray = new Raycaster();
  const range = (direction) => {
    ray.set(origin, new Vector3(...direction));
    return ray.intersectObjects(surfaces, false)[0]?.distance;
  };
  try {
    expect(range([0, 0, 1]) + range([0, 0, -1])).toBeCloseTo(2 * 9.080110);
    expect(range([0, 1, 0]) + range([0, -1, 0])).toBeCloseTo(1.5 * 8.099637);
    expect(range([1, 0, 0])).toBeUndefined();
  } finally {
    dispose();
  }
});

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
  const outside = point(3, -1.877);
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
  const ramp = point(-3.2, vaultOpening.z);
  expect(surfaces.floorAt(ramp.x, ramp.z).height).toBeGreaterThan(3 + vaultRoom.floorY * vaultScale);
  expect(surfaces.floorAt(ramp.x, ramp.z).height).toBeLessThan(3 + vaultSill.y * vaultScale);
  expect(surfaces.pathClear(outside, inside, radius)).toBe(false);
  expect(surfaces.pathClear(inside, outside, 0)).toBe(false);
  const atDoor = walk(outside, inside);
  expect(model.worldToLocal(new Vector3(atDoor.x, atDoor.y, atDoor.z)).x).toBeGreaterThan(-1.48);

  hinge.rotation.y = -Math.PI / 2;
  hinge.updateWorldMatrix(true, false);
  surfaces.update();
  expect(surfaces.pathClear(outside, inside, radius)).toBe(true);
  expect(walk(outside, inside).y).toBeCloseTo(3 + vaultRoom.floorY * vaultScale);
  expect(walk(inside, outside).x).toBeCloseTo(outside.x);

  for (const [a, b] of [
    [point(-8, vaultRoom.minZ - 2), point(-8, -3)],
    [point(-8, vaultRoom.maxZ + 2), point(-8, 0)],
    [point(-21, -2), point(-12, -2)],
    [point(2, 1), point(-5, 1)],
  ]) {
    expect(surfaces.pathClear(a, b, radius)).toBe(false);
    const stopped = walk(a, b);
    expect(surfaces.floorAt(stopped.x, stopped.z)).toBeNull();
  }
  const slide = walk(point(-7, vaultRoom.maxZ - 2), point(-11, vaultRoom.maxZ + 2));
  const local = model.worldToLocal(new Vector3(slide.x, slide.y, slide.z));
  expect(local.x).toBeCloseTo(-11);
  expect(local.z).toBeGreaterThan(vaultRoom.maxZ - 1.1);
  expect(local.z).toBeLessThan(vaultRoom.maxZ - radius / vaultScale);
});

test('vault storage selects a reachable slot only from inside and facing its wall', () => {
  const room = new Group();
  room.rotation.y = Math.PI / 2;
  room.scale.setScalar(vaultScale);
  const storage = addVaultStorage(room);
  const surface = room.localToWorld(new Vector3(-4.55, 0, vaultRoom.minZ + 4));
  const holder = { x: surface.x, z: surface.z, yaw: -Math.PI / 2, pitch: 0 };
  const eyeY = vaultRoom.floorY * vaultScale + 1.6;
  const hinge = new Group();
  room.add(hinge);
  const surfaces = createVaultSurfaces(room, hinge, storage.walkObstacles);
  try {
    for (const mode of ['niches', 'hanging']) {
      storage.setMode(mode);
      const mount = storage.target(holder, eyeY);
      expect(mount?.id).toBe(0);
      expect(storage.target({ ...holder, yaw: Math.PI / 2 }, eyeY)).toBeNull();
      expect(storage.target({ ...holder, x: surface.x - 3 }, eyeY)).toBeNull();
      const up = new Vector3(0, 1, 0).applyQuaternion(mount.rotation);
      expect(up[mode === 'niches' ? 'y' : 'x']).toBeCloseTo(1);
      expect(surfaces.pathClear(holder, mount.position, 0)).toBe(true);
      const stepIntoStorage = room.localToWorld(new Vector3(-4.55, 0, vaultRoom.minZ + 2));
      expect(surfaces.pathClear(holder, stepIntoStorage, 0.255)).toBe(mode === 'hanging');
      expect(room.getObjectByName('vault_niches').visible).toBe(mode === 'niches');
      if (mode === 'niches') {
        const shelf = room.getObjectByName('vault_niche_shelf');
        const bounds = shelf.geometry.parameters;
        const local = room.worldToLocal(mount.position.clone());
        expect(local.y).toBeCloseTo(shelf.position.y + bounds.height / 2);
        const back = room.getObjectByName('vault_niche_back');
        const backFace = back.position.z + back.geometry.parameters.depth / 2;
        const front = shelf.position.z + bounds.depth / 2;
        expect((local.z - backFace) * vaultScale).toBeGreaterThan(0.75);
        expect((front - local.z) * vaultScale).toBeGreaterThan(0.75);
      }
    }
  } finally {
    storage.dispose();
  }
});

test('both fitted cabinets have two independently aimed rows and shelf mounts square to the partitions', () => {
  const room = new Group();
  room.rotation.y = Math.PI / 3;
  room.scale.setScalar(vaultScale);
  const storage = addVaultStorage(room);
  const cabinet = room.getObjectByName('vault_niches');
  const eyeY = vaultRoom.floorY * vaultScale + 1.6;
  const ids = new Set();
  try {
    for (const inward of [1, -1]) {
      const wall = inward > 0 ? vaultRoom.minZ : vaultRoom.maxZ;
      const onSide = (mesh) => Math.sign(mesh.position.z - vaultOpening.z) === -inward;
      const shelves = cabinet.children.filter((mesh) => mesh.name === 'vault_niche_shelf' && onSide(mesh));
      expect(shelves).toHaveLength(2);
      for (const shelf of shelves) {
        const { width, height, depth } = shelf.geometry.parameters;
        const y = shelf.position.y + height / 2;
        expect(shelf.position.x - width / 2).toBeLessThan(vaultRoom.minX);
        expect(shelf.position.x + width / 2).toBeGreaterThan(vaultRoom.maxX);
        const dividers = cabinet.children.filter((mesh) => mesh.name === 'vault_niche_divider' &&
          onSide(mesh) && Math.abs(mesh.position.y - y - 1.11) < 0.01);
        expect(dividers).toHaveLength(4);
        const partition = dividers[0];
        const front = Math.abs(partition.position.z - wall) + partition.geometry.parameters.depth / 2;
        expect(front).toBeLessThan(depth);
        for (let column = 0; column < 3; column++) {
          const x = (dividers[column].position.x + dividers[column + 1].position.x) / 2;
          const eye = room.localToWorld(new Vector3(x + 0.45, eyeY / vaultScale, wall + inward * 5));
          const aim = room.localToWorld(new Vector3(x, y + 0.65, wall + inward * front)).sub(eye);
          const holder = { x: eye.x, z: eye.z, yaw: Math.atan2(aim.x, aim.z),
            pitch: Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) };
          const mount = storage.target(holder, eye.y);
          expect(mount?.onShelf).toBe(true);
          ids.add(mount.id);
          const local = room.worldToLocal(mount.position.clone());
          expect(local.x).toBeCloseTo(x);
          expect(local.y).toBeCloseTo(y);
          const aligned = new Vector3(0, 0, 1).applyQuaternion(mount.rotation)
            .transformDirection(room.matrixWorld.clone().invert());
          expect(aligned.z).toBeCloseTo(inward);
          expect(aligned.x).toBeCloseTo(0);
        }
      }
    }
    expect(ids.size).toBe(12);
  } finally {
    storage.dispose();
  }
});

test('full-width hanging rails offer twelve distinct upright mounts selected by look direction', () => {
  const room = new Group();
  room.rotation.y = Math.PI / 3;
  room.scale.setScalar(vaultScale);
  const storage = addVaultStorage(room);
  storage.setMode('hanging');
  const fixtures = room.getObjectByName('vault_hanging_rail').children;
  const ids = new Set();
  try {
    for (const inward of [1, -1]) {
      const wall = inward > 0 ? vaultRoom.minZ : vaultRoom.maxZ;
      const sameWall = (mesh) => Math.sign(mesh.position.z - vaultOpening.z) === -inward;
      const rails = fixtures.filter((mesh) => mesh.name === 'vault_picture_rail' && sameWall(mesh));
      expect(rails).toHaveLength(2);
      for (const rail of rails) {
        expect(rail.position.x - rail.geometry.parameters.width / 2).toBeCloseTo(vaultRoom.minX);
        expect(rail.position.x + rail.geometry.parameters.width / 2).toBeCloseTo(vaultRoom.maxX);
      }
      const backs = fixtures.filter((mesh) => mesh.name === 'vault_picture_back' && sameWall(mesh));
      expect(backs).toHaveLength(6);
      for (const back of backs) {
        const { x, y } = back.position;
        const eye = room.localToWorld(new Vector3(x, vaultRoom.floorY + 1.6 / vaultScale, wall + inward * 3.5));
        const line = room.localToWorld(new Vector3(x, y, wall + inward * 0.175)).sub(eye);
        const holder = { x: eye.x, z: eye.z, yaw: Math.atan2(line.x, line.z),
          pitch: Math.atan2(line.y, Math.hypot(line.x, line.z)) };
        const mount = storage.target(holder, eye.y);
        expect(mount?.onShelf).toBe(false);
        ids.add(mount.id);
        const local = room.worldToLocal(mount.position.clone());
        expect(local.x).toBeCloseTo(x);
        expect(local.y).toBeCloseTo(y);
        const normal = new Vector3(0, 1, 0).applyQuaternion(mount.rotation)
          .transformDirection(room.matrixWorld.clone().invert());
        expect(normal.z).toBeCloseTo(inward);
      }
    }
    expect(ids.size).toBe(12);
  } finally {
    storage.dispose();
  }
});

test('mixed vault: only the shelf wall blocks walking, both visible walls accept mounts', () => {
  const room = new Group();
  room.scale.setScalar(vaultScale);
  const storage = addVaultStorage(room);
  try {
    storage.setMode('mixed');
    const visible = [];
    room.traverseVisible(o => visible.push(o.name));
    expect(visible.filter(n => n === 'vault_picture_back')).toHaveLength(6);
    expect(visible.filter(n => n === 'vault_niche_back')).toHaveLength(1);
    expect(storage.walkObstacles()).toHaveLength(1);
    expect(storage.walkObstacles()[0][2]).toBeCloseTo(vaultRoom.minZ);
    const ids = new Set();
    for (const sign of [1,-1]) {
      const wall = sign > 0 ? vaultRoom.minZ : vaultRoom.maxZ;
      const eye = room.localToWorld(new Vector3((vaultRoom.minX + vaultRoom.maxX)/2,
        vaultRoom.floorY + 2.45, wall + sign * 3.8));
      const target = storage.target({ x:eye.x, z:eye.z, yaw:sign > 0 ? Math.PI : 0, pitch:0 }, eye.y);
      expect(target?.onShelf).toBe(sign > 0);
      ids.add(target.id);
    }
    expect(ids.size).toBe(2);
    storage.setMode('hanging');
    expect(storage.walkObstacles()).toHaveLength(0);
    expect(room.getObjectByName('vault_hanging_rail').children.every(o => o.visible)).toBe(true);
  } finally { storage.dispose(); }
});
