// Model-space dimensions. Keep the GLB's floor, depth and door position.
export const vaultScale = 0.55;
export const vaultMountOffset = -0.35;
export const vaultOpening = { y: 0.107, z: -1.877 };
export const vaultPortalRadius = 3.12;
const originalWidth = 2.662933 - (-6.417177);
const originalHeight = 4.671135 - (-3.428502);
export const vaultRoom = {
  minX: -16.333415,
  maxX: -1.574965,
  minZ: vaultOpening.z - originalWidth,
  maxZ: vaultOpening.z + originalWidth,
  floorY: -3.428502,
  ceilingY: -3.428502 + 1.5 * originalHeight,
};
export const vaultShell = {
  minX: -18.054089, maxX: -1.021890,
  minZ: vaultRoom.minZ - 0.7, maxZ: vaultRoom.maxZ + 0.7,
  bottomY: -4.001, topY: vaultRoom.ceilingY + 0.675,
};
export const vaultOriginX = (vaultShell.minX + vaultShell.maxX) / 2;
export const vaultPlinth = { margin: 0.6, bottomY: -5.3, topY: -3.53 };
export const vaultSill = { y: -2.05, innerY: -2.14, outerY: -2.67, startX: -4.15, endX: 2.2, halfWidth: 0.84 };
// Clear opening of the steel receiver ring, inside the original jamb.
export const vaultCollar = { minX: -1.777, maxX: -1.437, radius: 2.26 };
export const vaultDoor = { x: -1.48, y: 0.107, z: -1.896, radius: 2.65 };
const floorClearance = 0.08;

/**
 * Grade the sand under the room while keeping the surrounding beach slope.
 * The flat portion includes the vertices of every terrain triangle under the shell.
 * @param {(x: number, z: number) => number} heightAt
 * @param {ReturnType<typeof import('../lagoon.js').lagoonVaultPlacement>} placement
 * @param {number} cellSize
 */
export function withVaultFoundation(heightAt, placement, cellSize) {
  const floor = placement.y + vaultMountOffset + (vaultRoom.floorY - vaultShell.bottomY) * vaultScale;
  const { x: centerX, z: centerZ, frontX, frontZ } = placement;
  const halfDepth = (vaultShell.maxX - vaultOriginX + vaultPlinth.margin) * vaultScale;
  const halfWidth = (vaultShell.maxZ - vaultOpening.z + vaultPlinth.margin) * vaultScale;
  const coreMargin = Math.SQRT2 * cellSize;
  return (x, z) => {
    const height = heightAt(x, z);
    const dx = x - centerX, dz = z - centerZ;
    const forward = Math.abs(dx * frontX + dz * frontZ);
    const side = Math.abs(-dx * frontZ + dz * frontX);
    const distance = Math.hypot(Math.max(0, forward - halfDepth), Math.max(0, side - halfWidth));
    const t = Math.min(1, Math.max(0, (distance - coreMargin) / cellSize));
    return height - Math.max(0, height - floor + floorClearance) * (1 - t * t * (3 - 2 * t));
  };
}
