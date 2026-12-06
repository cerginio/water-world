import { expect, test } from 'vitest';
import { ISLAND_SIZE } from '../src/scene/islandHeight.js';
import { lagoonHeight } from '../src/scene/lagoonHeight.js';
import { lagoonVaultPlacement } from '../src/scene/objects/lagoon.js';
import { vaultMountOffset, vaultRoom, vaultScale, withVaultFoundation } from '../src/scene/objects/vault/layout.js';
import { TerrainContact } from '../src/scene/TerrainContact.js';
import { buildTerrain, TERRAIN_SEGMENTS } from '../src/scene/terrainGeometry.js';

test('lagoon sand stays below the vault floor between terrain vertices', () => {
  const placement = lagoonVaultPlacement(lagoonHeight);
  const { x, y, z, frontX, frontZ } = placement;
  const floor = y + vaultMountOffset + (vaultRoom.floorY - (-4.001)) * vaultScale;
  const heightAt = withVaultFoundation(lagoonHeight, placement, ISLAND_SIZE / TERRAIN_SEGMENTS);
  const { geometry, heightMap } = buildTerrain(heightAt);
  const contact = new TerrainContact(geometry, ISLAND_SIZE);
  try {
    expect(lagoonHeight(x - 3 * frontX, z - 3 * frontZ)).toBeGreaterThan(floor);
    for (let forward = -4; forward <= 4; forward += 0.5) {
      for (let side = -2.5; side <= 2.5; side += 0.5) {
        const px = x + forward * frontX - side * frontZ;
        const pz = z + forward * frontZ + side * frontX;
        expect(contact.at(px, pz).height).toBeLessThan(floor - 0.07);
      }
    }
    expect(heightAt(x - 30, z)).toBe(lagoonHeight(x - 30, z));
  } finally {
    contact.dispose();
    geometry.dispose();
    heightMap.dispose();
  }
});
