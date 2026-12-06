import { Vector3 } from 'three';
import { vaultCollar, vaultDoor, vaultOpening, vaultPlinth, vaultRoom, vaultScale, vaultShell, vaultSill } from './layout.js';

// The circular opening narrows towards the sill. Use the chord at the
// walking threshold so a full body fits between the jambs.
const halfOpening = Math.sqrt(vaultCollar.radius ** 2 - (vaultSill.y - vaultOpening.y) ** 2);
const left = vaultOpening.z - halfOpening;
const right = vaultOpening.z + halfOpening;
const walls = [
  [vaultShell.minX, vaultRoom.minX, vaultShell.minZ, vaultShell.maxZ],
  [vaultRoom.minX, vaultRoom.maxX, vaultShell.minZ, vaultRoom.minZ],
  [vaultRoom.minX, vaultRoom.maxX, vaultRoom.maxZ, vaultShell.maxZ],
  [vaultCollar.minX, vaultShell.maxX, vaultShell.minZ, left],
  [vaultCollar.minX, vaultShell.maxX, right, vaultShell.maxZ],
];

/** @typedef {{x: number, z: number}} Point */

// Clip the swept centre against a wall expanded by the body's radius.
/** @param {Point} a @param {Point} b @param {number[]} box @param {number} radius */
function crossesBox(a, b, box, radius) {
  let [minX, maxX, minZ, maxZ] = box;
  minX -= radius; maxX += radius; minZ -= radius; maxZ += radius;
  const inside = (p) => p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ;
  // A swinging door can overlap a stationary body. Allow it to retreat.
  if (inside(a) && !inside(b)) return false;
  let enter = 0, exit = 1;
  for (const [start, end, lo, hi] of [[a.x, b.x, minX, maxX], [a.z, b.z, minZ, maxZ]]) {
    const delta = end - start;
    if (Math.abs(delta) < 1e-9) {
      if (start <= lo || start >= hi) return false;
      continue;
    }
    const t0 = (lo - start) / delta, t1 = (hi - start) / delta;
    enter = Math.max(enter, Math.min(t0, t1));
    exit = Math.min(exit, Math.max(t0, t1));
  }
  return enter < exit;
}

/**
 * @param {import('three').Object3D} model
 * @param {import('three').Object3D} hinge
 * @param {() => number[][]} [walkObstacles]
 */
export function createVaultSurfaces(model, hinge, walkObstacles = () => []) {
  model.updateWorldMatrix(true, true);
  const inverse = model.matrixWorld.clone().invert();
  const doorCenter = new Vector3(vaultDoor.x, vaultDoor.y, vaultDoor.z);
  const closedCenter = hinge.worldToLocal(model.localToWorld(doorCenter.clone()));
  const doorNormal = new Vector3();
  const hingeInverse = new Vector3(1, 0, 0).transformDirection(
    hinge.matrixWorld.clone().invert().multiply(model.matrixWorld),
  );
  const halfDoorDepth = 0.25;
  const doorBox = [-halfDoorDepth, halfDoorDepth, -vaultDoor.radius, vaultDoor.radius];
  const point = (x, z) => new Vector3(x, 0, z).applyMatrix4(inverse);
  const ground = (y) => ({
    height: model.localToWorld(new Vector3(0, y, 0)).y,
    normal: new Vector3(0, 1, 0),
  });
  const floor = ground(vaultRoom.floorY);
  const threshold = ground(vaultSill.y);
  const plinth = ground(vaultPlinth.topY);
  function grade(start, from, end, to) {
    const slope = (to - from) / (end - start);
    const normal = new Vector3(-slope, 1, 0).transformDirection(model.matrixWorld);
    return (x) => ({ height: ground(from + (x - start) * slope).height, normal });
  }
  const entryRamp = grade(vaultShell.maxX, vaultSill.outerY, vaultSill.endX, vaultPlinth.topY);
  const innerRamp = grade(vaultSill.startX, vaultRoom.floorY, vaultCollar.minX, vaultSill.innerY);
  const doorPoint = (p) => {
    const x = p.x - doorCenter.x, z = p.z - doorCenter.z;
    return { x: x * doorNormal.x + z * doorNormal.z, z: z * doorNormal.x - x * doorNormal.z };
  };
  const clear = (a, b, radius) => (
    !walls.some((wall) => crossesBox(a, b, wall, radius))
    && (radius === 0 || !walkObstacles().some((obstacle) => crossesBox(a, b, obstacle, radius)))
    && !crossesBox(doorPoint(a), doorPoint(b), doorBox, radius)
  );

  function update() {
    const hingeToModel = inverse.clone().multiply(hinge.matrixWorld);
    doorCenter.copy(closedCenter).applyMatrix4(hingeToModel);
    doorNormal.copy(hingeInverse).transformDirection(hingeToModel);
  }
  update();

  return {
    update,
    /** @param {number} x @param {number} z */
    floorAt(x, z) {
      const p = point(x, z);
      if (Math.abs(p.z - vaultOpening.z) < vaultSill.halfWidth) {
        if (p.x > vaultShell.maxX && p.x <= vaultSill.endX) return entryRamp(p.x);
        if (p.x >= vaultCollar.minX && p.x <= vaultShell.maxX && p.z > left && p.z < right) return threshold;
        if (p.x >= vaultSill.startX && p.x < vaultCollar.minX) return innerRamp(p.x);
      }
      if (p.x >= vaultRoom.minX && p.x <= vaultRoom.maxX &&
          p.z >= vaultRoom.minZ && p.z <= vaultRoom.maxZ) return floor;
      const ledge = vaultPlinth.margin - 0.12;
      if (p.x >= vaultShell.minX - ledge && p.x <= vaultShell.maxX + ledge &&
          p.z >= vaultShell.minZ - ledge && p.z <= vaultShell.maxZ + ledge) return plinth;
      return null;
    },
    /** @param {number} x @param {number} z */
    occupies(x, z) {
      const p = point(x, z);
      return p.x >= vaultShell.minX && p.x <= vaultShell.maxX &&
        p.z >= vaultShell.minZ && p.z <= vaultShell.maxZ;
    },
    /** @param {Point} from @param {Point} to @param {number} radius */
    pathClear(from, to, radius) {
      return clear(point(from.x, from.z), point(to.x, to.z), radius / vaultScale);
    },
    /** @param {Point} from @param {Point} to @param {number} radius */
    constrainWalk(from, to, radius) {
      const a = point(from.x, from.z);
      const b = point(to.x, to.z);
      const r = radius / vaultScale;
      if (clear(a, b, r)) return to;
      // Try the two components in the vault's axes so the body slides along a wall.
      const x = a.clone().setX(b.x);
      const z = a.clone().setZ(b.z);
      const [first, second] = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? [x, z] : [z, x];
      if (clear(a, first, r)) return model.localToWorld(first);
      if (clear(a, second, r)) return model.localToWorld(second);
      return from;
    },
  };
}
