// Dimensions from vault_room in the GLB coordinate system.
export const vaultScale = 0.55;
export const vaultMountOffset = -0.35;
export const vaultRoom = {
  minX: -16.333415,
  maxX: -1.574965,
  minZ: -6.417177,
  maxZ: 2.662933,
  floorY: -3.428502,
  ceilingY: 4.671135,
};
export const vaultShell = { minX: -18.054089, maxX: -1.021890, minZ: -7.116637, maxZ: 3.362393 };
export const vaultOpening = { y: 0.107, z: -1.877, radius: 2.43 };
// Clear opening of the steel receiver ring, inside the original jamb.
export const vaultCollar = { minX: -1.777, maxX: -1.437, radius: 2.26 };
export const vaultDoor = { x: -1.48, y: 0.107, z: -1.896, radius: 2.65 };
const shellBottom = -4.001;
const shellRadius = 5.6;
const floorClearance = 0.08;

/**
 * Grade the sand under the room while keeping the surrounding beach slope.
 * The flat portion includes the vertices of every terrain triangle under the shell.
 * @param {(x: number, z: number) => number} heightAt
 * @param {ReturnType<typeof import('../lagoon.js').lagoonVaultPlacement>} placement
 * @param {number} cellSize
 */
export function withVaultFoundation(heightAt, placement, cellSize) {
  const floor = placement.y + vaultMountOffset + (vaultRoom.floorY - shellBottom) * vaultScale;
  const core = shellRadius + Math.SQRT2 * cellSize;
  return (x, z) => {
    const height = heightAt(x, z);
    const t = Math.min(1, Math.max(0, (Math.hypot(x - placement.x, z - placement.z) - core) / cellSize));
    return height - Math.max(0, height - floor + floorClearance) * (1 - t * t * (3 - 2 * t));
  };
}
