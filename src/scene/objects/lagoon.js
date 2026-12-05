import { bayPoint } from '../lagoonDecor.js';

/** The clearing on the inner beach, with the vault's door facing the bay. */
export function lagoonVaultPlacement(heightAt) {
  const { x, z } = bayPoint(219, 150 * Math.PI / 180);
  const bay = bayPoint(0, 0);
  const dx = bay.x - x, dz = bay.z - z;
  const length = Math.hypot(dx, dz);
  const y = heightAt(x, z);
  return { x, y, z, frontX: dx / length, frontZ: dz / length };
}
