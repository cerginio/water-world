import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { vaultOpening, vaultSill } from './layout.js';

/**
 * Lay the gravel over the same terrain triangles the walker follows.
 * @param {import('three').Object3D} model
 * @param {(x: number, z: number) => { height: number } | null} groundAt
 */
export function addVaultApproach(model, groundAt) {
  const positions = [], colors = [], indices = [];
  const rows = 60, strips = 12;
  const shade = new Color();
  const world = new Vector3();
  const inverse = model.matrixWorld.clone().invert();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const x = vaultSill.endX - 0.72 + 18.62 * t;
    const center = vaultOpening.z + Math.sin(t * Math.PI / 1.45) * 2.25;
    for (let j = 0; j <= strips; j++) {
      const side = 2 * j / strips - 1;
      const z = center + side * (0.84 + Math.sin(i * 1.54 + j) * 0.07 + 0.36 * t);
      world.set(x, 0, z).applyMatrix4(model.matrixWorld);
      world.y = (groundAt(world.x, world.z)?.height ?? world.y) + 0.018;
      positions.push(...world.applyMatrix4(inverse).toArray());
      const grain = 0.82 + 0.18 * Math.sin(i * 8.29 + j * 7.15) * Math.cos(i * 3.19 - j);
      shade.setHex(0x9a8b70).multiplyScalar(grain);
      colors.push(shade.r, shade.g, shade.b);
      if (i < rows && j < strips) {
        const a = i * (strips + 1) + j;
        indices.push(a, a + 1, a + strips + 1, a + 1, a + strips + 2, a + strips + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
  const path = new Mesh(geometry, material);
  path.name = 'vault_gravel_approach';
  model.add(path);
  return () => {
    path.removeFromParent();
    geometry.dispose();
    material.dispose();
  };
}
