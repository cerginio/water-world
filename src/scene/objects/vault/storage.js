import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { vaultRoom, vaultScale } from './layout.js';

const slotsPerWall = 3;
const nicheBack = 0.145;
const nicheFront = 3.2;
const partitionFront = nicheFront - 0.18;
const partitionWidth = 0.22;
const shelfThickness = 0.20;
const rowHeight = 2.22;
const shelfLevels = [0.82, 0.82 + rowHeight + shelfThickness].map((y) => vaultRoom.floorY + y);
const nicheWidth = (vaultRoom.maxX - vaultRoom.minX - (slotsPerWall + 1) * partitionWidth) / slotsPerWall;
const wallSpan = vaultRoom.maxX - vaultRoom.minX;
const wallMiddle = (vaultRoom.minX + vaultRoom.maxX) / 2;
const pictureSpacing = wallSpan / slotsPerWall;
const pictureWidth = pictureSpacing - 0.24;
const pictureHeight = 3.04;
const pictureLevels = [2.45, 6.1].map((y) => vaultRoom.floorY + y);
const shelfCenter = (nicheBack + partitionFront) / 2;
const yawAxis = new Vector3(0, 1, 0);

/** @param {import('three').Object3D} room */
export function addVaultStorage(room) {
  const niches = new Group();
  const hanging = new Group();
  niches.name = 'vault_niches';
  hanging.name = 'vault_hanging_rail';
  room.add(niches, hanging);
  const concrete = new MeshStandardMaterial({ color: 0x92918a, roughness: 0.9 });
  const backing = new MeshStandardMaterial({ color: 0x46494a, roughness: 0.88 });
  const metal = new MeshStandardMaterial({ color: 0x667477, metalness: 0.65, roughness: 0.5 });
  const wire = new MeshStandardMaterial({ color: 0xa2a7a5, metalness: 0.55, roughness: 0.44 });
  const geometries = new Set();
  const nicheSlots = [];
  const hangingSlots = [];
  const nicheObstacles = [];
  function piece(group, name, material, x, y, z, w, h, d) {
    const geometry = new BoxGeometry(w, h, d);
    geometries.add(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const inward of [1, -1]) {
    const wall = inward > 0 ? vaultRoom.minZ : vaultRoom.maxZ;
    const near = (distance) => wall + inward * distance;
    const bottom = shelfLevels[0];
    const top = shelfLevels.at(-1) + rowHeight;
    nicheObstacles.push([vaultRoom.minX, vaultRoom.maxX,
      Math.min(wall, near(nicheFront)), Math.max(wall, near(nicheFront))]);
    piece(niches, 'vault_niche_back', backing, wallMiddle, (top + bottom) / 2,
      near(nicheBack / 2), wallSpan + 0.04, top - bottom + 0.04, nicheBack);
    piece(niches, 'vault_niche_top', concrete, wallMiddle, top + shelfThickness / 2,
      near(nicheFront / 2), wallSpan + 0.04, shelfThickness, nicheFront);
    for (const y of shelfLevels) {
      piece(niches, 'vault_niche_shelf', concrete, wallMiddle, y - shelfThickness / 2,
        near(nicheFront / 2), wallSpan + 0.04, shelfThickness, nicheFront);
      for (let i = 0; i <= slotsPerWall; i++) {
        const x = vaultRoom.maxX - partitionWidth / 2 - i * (nicheWidth + partitionWidth);
        piece(niches, 'vault_niche_divider', concrete, x, y + rowHeight / 2,
          near(partitionFront / 2), partitionWidth, rowHeight + 0.02, partitionFront);
        if (i < slotsPerWall) {
          nicheSlots.push({ id: nicheSlots.length, x: x - (partitionWidth + nicheWidth) / 2, y, wall, inward });
        }
      }
    }
    for (const y of pictureLevels) {
      piece(hanging, 'vault_picture_rail', metal, wallMiddle, y + pictureHeight * 0.65, near(0.1), wallSpan, 0.115, 0.2);
      for (let i = 0; i < slotsPerWall; i++) {
        const x = vaultRoom.maxX - (i + 0.5) * pictureSpacing;
        piece(hanging, 'vault_picture_back', backing, x, y, near(0.09), pictureWidth, pictureHeight, 0.1);
        for (const edge of [-1, 1]) {
          piece(hanging, 'vault_picture_frame', metal, x + pictureWidth / 2 * edge, y,
            near(0.15), 0.045, pictureHeight, 0.1);
          piece(hanging, 'vault_picture_frame', metal, x, y + pictureHeight / 2 * edge,
            near(0.15), pictureWidth, 0.045, 0.1);
          piece(hanging, 'vault_picture_wire', wire, x + edge * pictureWidth * 0.26,
            y + pictureHeight * 0.575, near(0.15), 0.025, pictureHeight * 0.15, 0.025);
        }
        hangingSlots.push({ id: hangingSlots.length, x, y, wall, inward });
      }
    }
  }

  let mode = 'niches';
  const middleZ = (vaultRoom.minZ + vaultRoom.maxZ) / 2;
  const mixedObstacles = nicheObstacles.slice(0, 1); // minZ wall only
  function setMode(value) {
    mode = value === 'hanging' || value === 'mixed' ? value : 'niches';
    niches.visible = mode !== 'hanging';
    hanging.visible = mode !== 'niches';
    for (const mesh of niches.children) mesh.visible = mode !== 'mixed' || mesh.position.z < middleZ;
    for (const mesh of hanging.children) mesh.visible = mode !== 'mixed' || mesh.position.z > middleZ;
  }
  setMode(mode);

  return {
    setMode,
    walkObstacles: () => mode === 'mixed' ? mixedObstacles : mode === 'niches' ? nicheObstacles : [],
    /** @param {{x: number, z: number, yaw: number, pitch: number, flight?: boolean}} holder @param {number} eyeY */
    target(holder, eyeY) {
      if (holder.flight) return null;
      const origin = room.worldToLocal(new Vector3(holder.x, eyeY, holder.z));
      if (origin.x < vaultRoom.minX || origin.x > vaultRoom.maxX ||
          origin.z < vaultRoom.minZ || origin.z > vaultRoom.maxZ) return null;
      const forward = new Vector3(Math.sin(holder.yaw), 0, Math.cos(holder.yaw))
        .transformDirection(room.matrixWorld.clone().invert());
      const onShelf = mode === 'niches' || (mode === 'mixed' && forward.z < 0);
      const reach = 2.25 / vaultScale;
      const slope = Math.tan(holder.pitch);
      const halfWidth = (onShelf ? nicheWidth : pictureWidth) / 2;
      const halfHeight = (onShelf ? rowHeight : pictureHeight) / 2;
      for (const slot of onShelf ? nicheSlots : hangingSlots) {
        if (forward.z * slot.inward >= -0.25) continue;
        const front = slot.wall + (onShelf ? partitionFront : 0.175) * slot.inward;
        const z = onShelf ? slot.wall + shelfCenter * slot.inward : front;
        const distance = (front - origin.z) / forward.z;
        if (distance < 0 || distance > reach || Math.abs(origin.x + forward.x * distance - slot.x) > halfWidth) continue;
        const centerY = onShelf ? slot.y + halfHeight : slot.y;
        if (Math.abs(origin.y + slope * distance - centerY) >= halfHeight ||
            Math.hypot(slot.x - origin.x, z - origin.z) > reach) continue;
        const position = room.localToWorld(new Vector3(slot.x, slot.y, z));
        const rotation = new Quaternion();
        if (!onShelf) rotation.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
        if (slot.inward < 0) rotation.premultiply(new Quaternion().setFromAxisAngle(yawAxis, Math.PI));
        rotation.premultiply(room.getWorldQuaternion(new Quaternion()));
        return { id: slot.id, position, rotation, onShelf };
      }
      return null;
    },
    dispose() {
      niches.removeFromParent();
      hanging.removeFromParent();
      geometries.forEach((geometry) => geometry.dispose());
      for (const material of [concrete, backing, metal, wire]) material.dispose();
    },
  };
}
