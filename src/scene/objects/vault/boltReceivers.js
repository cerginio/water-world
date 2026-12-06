import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, ShapeUtils, Vector2, Vector3 } from 'three';
import { vaultCollar } from './layout.js';

const segments = 20;
const boreDepth = 0.16;
const bevelDepth = 0.022;
const collarOuterRadius = 2.5;
const swingClearance = 0.005;

/** Separate the GLB's joined cylinders, welding the duplicate vertices at UV seams. */
function boltParts(geometry) {
  const positions = geometry.attributes.position;
  const vertices = new Map();
  const unique = [];
  const welded = Array.from({ length: positions.count }, (_, i) => {
    const point = new Vector3().fromBufferAttribute(positions, i);
    const key = point.toArray().map((n) => Math.round(n * 1e5)).join(',');
    if (!vertices.has(key)) {
      vertices.set(key, unique.length);
      unique.push(point);
    }
    return vertices.get(key);
  });
  const parents = unique.map((_, i) => i);
  const root = (i) => {
    while (parents[i] !== i) i = parents[i];
    return i;
  };
  const index = geometry.getIndex();
  for (let i = 0; i < index.count; i += 3) {
    const a = root(welded[index.getX(i)]);
    parents[root(welded[index.getX(i + 1)])] = a;
    parents[root(welded[index.getX(i + 2)])] = a;
  }
  const parts = new Map();
  unique.forEach((point, i) => {
    const id = root(i);
    if (!parts.has(id)) parts.set(id, []);
    parts.get(id).push(point);
  });
  return [...parts.values()];
}

function average(points) {
  return points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(points.length);
}

function intersection(a, b) {
  const det = a.axis.y * b.axis.z - b.axis.y * a.axis.z;
  return new Vector3(0, (a.plane * b.axis.z - b.plane * a.axis.z) / det,
    (a.axis.y * b.plane - b.axis.y * a.plane) / det);
}

/**
 * Build a fixed steel collar with a blind bore aligned to each actual bolt.
 * The room mesh stays intact behind the collar and its bores.
 * @param {import('three').Object3D} model
 * @param {import('three').Object3D} room
 * @param {import('three').Mesh} bolts
 * @param {import('three').Matrix4} extended Extended bolt mesh in model coordinates.
 * @param {import('three').Matrix4} retracted Retracted bolt mesh in model coordinates.
 */
export function addVaultBoltReceivers(model, room, bolts, extended, retracted) {
  const center = new Vector3().setFromMatrixPosition(extended);
  const faces = boltParts(bolts.geometry).map((part) => {
    const points = part.map((p) => p.clone().applyMatrix4(extended));
    const middle = average(points);
    const radial = middle.clone().sub(center).setX(0);
    const outer = points.filter((p) => radial.dot(p.clone().sub(middle)) > 0);
    const tip = average(outer);
    const axis = tip.clone().sub(middle).setX(0).normalize();
    const tangent = new Vector3(0, -axis.z, axis.y);
    const clear = Math.max(...part.map((p) => axis.dot(p.clone().applyMatrix4(retracted))));
    const engaged = Math.min(...outer.map((p) => axis.dot(p)));
    const plane = (clear + engaged) / 2 + swingClearance;
    const radius = Math.max(...points.map((p) => Math.hypot(p.x - tip.x, tangent.dot(p.clone().sub(tip))))) + 0.01;
    return { axis, tangent, tip, plane, radius };
  }).sort((a, b) => Math.atan2(a.axis.z, a.axis.y) - Math.atan2(b.axis.z, b.axis.y));

  const corners = faces.map((face, i) => intersection(face, faces[(i + 1) % faces.length]));
  const triangles = [[], [], []];
  const triangle = (slot, a, b, c) => triangles[slot].push(...a.toArray(), ...b.toArray(), ...c.toArray());
  const quad = (slot, a, b, c, d) => { triangle(slot, a, b, c); triangle(slot, a, c, d); };
  const { minX: back, maxX: front } = vaultCollar;
  const atX = (p, x) => p.clone().setX(x);
  const outerCorner = (p) => p.clone().sub(center).setX(0).setLength(collarOuterRadius).add(center);
  for (const [i, face] of faces.entries()) {
    const { axis, tangent, tip, plane, radius } = face;
    const left = corners[(i + faces.length - 1) % faces.length];
    const right = corners[i];
    const lo = tangent.dot(left);
    const hi = tangent.dot(right);
    const outline = [new Vector2(back, lo), new Vector2(front, lo), new Vector2(front, hi), new Vector2(back, hi)];
    const circle = (r) => Array.from({ length: segments }, (_, j) => {
      const angle = j * 2 * Math.PI / segments;
      return new Vector2(tip.x + r * Math.cos(angle), tangent.dot(tip) + r * Math.sin(angle));
    });
    const onFace = (p, depth = 0) => axis.clone().multiplyScalar(plane + depth).addScaledVector(tangent, p.y).setX(p.x);
    const mouth = circle(radius + 0.016);
    const faceTriangles = ShapeUtils.triangulateShape(outline, [mouth]);
    const surface = [...outline, ...mouth].map((p) => onFace(p));
    for (const [a, b, c] of faceTriangles) triangle(0, surface[a], surface[b], surface[c]);

    const rim = mouth.map((p) => onFace(p));
    const throat = circle(radius).map((p) => onFace(p, bevelDepth));
    const deep = circle(radius).map((p) => onFace(p, boreDepth));
    const bottom = onFace(new Vector2(tip.x, tangent.dot(tip)), boreDepth);
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      quad(0, rim[j], rim[k], throat[k], throat[j]);
      quad(1, throat[j], throat[k], deep[k], deep[j]);
      triangle(2, bottom, deep[j], deep[k]);
    }

    const outerLeft = outerCorner(left);
    const outerRight = outerCorner(right);
    quad(0, atX(right, front), atX(left, front), atX(outerLeft, front), atX(outerRight, front));
    quad(0, atX(left, back), atX(right, back), atX(outerRight, back), atX(outerLeft, back));
    quad(0, atX(outerRight, front), atX(outerLeft, front), atX(outerLeft, back), atX(outerRight, back));
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(triangles.flat(), 3));
  geometry.computeVertexNormals();
  geometry.applyMatrix4(room.matrixWorld.clone().invert().multiply(model.matrixWorld));
  let first = 0;
  triangles.forEach((positions, slot) => {
    geometry.addGroup(first, positions.length / 3, slot);
    first += positions.length / 3;
  });
  const materials = [
    new MeshStandardMaterial({ color: 0x65727c, metalness: 0.63, roughness: 0.43 }),
    new MeshStandardMaterial({ color: 0x29333b, metalness: 0.38, roughness: 0.71 }),
    new MeshStandardMaterial({ color: 0x10171c, roughness: 0.9 }),
  ];
  const collar = new Mesh(geometry, materials);
  collar.name = 'vault_bolt_receivers';
  room.add(collar);
  return () => {
    collar.removeFromParent();
    geometry.dispose();
    materials.forEach((material) => material.dispose());
  };
}
