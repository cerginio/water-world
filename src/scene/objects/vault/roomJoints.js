import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { vaultRoom } from './layout.js';

/** @param {import('three').Object3D} model */
export function sealVaultRoomJoints(model) {
  const room = model.getObjectByName('vault_room');
  if (!room) throw new Error('Vault GLB is missing the room mesh.');

  const bounds = [
    [vaultRoom.minX, vaultRoom.maxX],
    [vaultRoom.floorY, vaultRoom.ceilingY],
    [vaultRoom.minZ, vaultRoom.maxZ],
  ];
  const positions = [];
  const indices = [];
  const point = new Vector3();
  const bevel = 0.035;
  const overlap = 0.012;
  const roomFromModel = room.matrixWorld.clone().invert().multiply(model.matrixWorld);
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    for (const i of [0, 1]) {
      for (const j of [0, 1]) {
        const su = 1 - 2 * i, sv = 1 - 2 * j;
        const first = positions.length / 3;
        for (const end of [0, 1]) {
          point.setComponent(axis, bounds[axis][end] - (1 - 2 * end) * overlap);
          point.setComponent(u, bounds[u][i] - su * overlap);
          point.setComponent(v, bounds[v][j] + sv * bevel);
          positions.push(...point.clone().applyMatrix4(roomFromModel).toArray());
          point.setComponent(u, bounds[u][i] + su * bevel);
          point.setComponent(v, bounds[v][j] - sv * overlap);
          positions.push(...point.clone().applyMatrix4(roomFromModel).toArray());
        }
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The bevel overlaps both panels so their rasterized edges cannot leave a
  // line of bright samples at the join.
  const material = new MeshStandardMaterial({ color: 0x30363c, roughness: 0.88, metalness: 0.4, side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'vault_room_joints';
  room.add(mesh);
  return () => {
    mesh.removeFromParent();
    geometry.dispose();
    material.dispose();
  };
}
