import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, ShapeUtils, Vector2, Vector3,
} from 'three';
import { vaultCollar, vaultOpening, vaultPlinth, vaultPortalRadius, vaultRoom, vaultShell, vaultSill } from './layout.js';
import { addVaultStorage } from './storage.js';

const steel = 0x4f565a;
const boreRadius = 2.465;
const recessX = vaultShell.maxX - 0.26;
const rimX = vaultShell.maxX - 0.118;
const portalSegments = 60;

/** Polygon in the YZ plane, counterclockwise viewed from outside. */
function rectangle(bottom, top, left, right, bevel) {
  return [
    [bottom + bevel, left], [bottom, left + bevel], [bottom, right - bevel], [bottom + bevel, right],
    [top - bevel, right], [top, right - bevel], [top, left + bevel], [top - bevel, left],
  ].reverse().map(([y, z]) => new Vector2(y, z));
}

function circle(radius) {
  return Array.from({ length: portalSegments }, (_, i) => {
    const angle = i * 2 * Math.PI / portalSegments;
    return new Vector2(vaultOpening.y + radius * Math.cos(angle), vaultOpening.z + radius * Math.sin(angle));
  });
}

class Faces {
  positions = [];
  triangle(a, b, c) { this.positions.push(...a, ...b, ...c); }

  /** Connect rings with consistent normals. */
  connect(start, a, end, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const p = [start, a[i].x, a[i].y], q = [start, a[j].x, a[j].y];
      const r = [end, b[j].x, b[j].y], s = [end, b[i].x, b[i].y];
      this.triangle(p, q, r);
      this.triangle(p, r, s);
    }
  }

  face(x, outline, hole = null, front = true) {
    const points = hole ? [...outline, ...hole] : outline;
    for (const [a, b, c] of ShapeUtils.triangulateShape(outline, hole ? [hole] : [])) {
      const p = points[a], q = points[front ? b : c], r = points[front ? c : b];
      this.triangle([x, p.x, p.y], [x, q.x, q.y], [x, r.x, r.y]);
    }
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

function monolith(bounds, bevel, portal = false) {
  const { minX, maxX, minZ, maxZ, bottomY, topY } = bounds;
  const body = rectangle(bottomY, topY, minZ, maxZ, bevel);
  const end = rectangle(bottomY + bevel, topY - bevel, minZ + bevel, maxZ - bevel, bevel * 0.36);
  const faces = new Faces();
  faces.face(minX, end, null, false);
  faces.connect(minX, end, minX + bevel, body);
  faces.connect(minX + bevel, body, maxX - bevel, body);
  faces.connect(maxX - bevel, body, maxX, end);
  faces.face(maxX, end, portal ? circle(vaultPortalRadius) : null);
  if (portal) faces.connect(recessX, circle(2.94).reverse(), maxX, circle(vaultPortalRadius).reverse());
  return faces.geometry();
}

function concrete(color, seams) {
  const material = new MeshStandardMaterial({ color, roughness: 0.94 });
  material.customProgramCacheKey = () => 'vault-concrete-' + seams;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVaultConcrete;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVaultConcrete = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vVaultConcrete;
float vaultHash(vec3 p) {
  return fract(sin(dot(mod(p, 289.0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float vaultGrain(vec3 p) {
  vec3 base = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(vaultHash(base), vaultHash(base + vec3(1,0,0)), f.x),
        mix(vaultHash(base + vec3(0,1,0)), vaultHash(base + vec3(1,1,0)), f.x), f.y),
    mix(mix(vaultHash(base + vec3(0,0,1)), vaultHash(base + vec3(1,0,1)), f.x),
        mix(vaultHash(base + vec3(0,1,1)), vaultHash(base + vec3(1,1,1)), f.x), f.y), f.z);
}`).replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
vec3 concretePoint = vVaultConcrete;
float aggregate = vaultGrain(concretePoint * 38.0);
float weather = vaultGrain(concretePoint * vec3(1.7, 0.43, 1.7));
float damp = 1.0 - smoothstep(-3.9, -1.6 + weather * 0.6, concretePoint.y);
float corners = max(smoothstep(7.7, 9.7, abs(concretePoint.z + 1.877)),
                    smoothstep(7.1, 8.5, abs(concretePoint.x + 9.538)));
diffuseColor.rgb *= (0.76 + 0.28 * aggregate + 0.25 * weather)
                  * (1.0 - (damp * 0.25 + corners * 0.11) * (0.6 + weather * 0.4));
${seams ? `if (concretePoint.x < -1.65 && concretePoint.y > -3.8) {
  float across = abs(concretePoint.z + 1.877) > 9.4 ? concretePoint.x : concretePoint.z;
  vec2 panel = vec2((across + 1.3) / 5.2, (concretePoint.y + 3.65) / 3.15);
  vec2 line = abs(fract(panel + 0.5) - 0.5);
  vec2 footprint = fwidth(panel);
  vec2 edge = 1.0 - smoothstep(vec2(0.002), vec2(0.006) + footprint, line);
  edge *= min(vec2(1.0), vec2(0.009) / max(footprint, vec2(0.001)));
  diffuseColor.rgb *= 1.0 - 0.42 * max(edge.x, edge.y);
}` : ''}`);
  };
  return material;
}

function joints() {
  const { minX, maxX, floorY, ceilingY, minZ, maxZ } = vaultRoom;
  const limits = [[minX, maxX], [floorY, ceilingY], [minZ, maxZ]];
  const faces = new Faces();
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const i of [0, 1]) for (const j of [0, 1]) {
      const points = [];
      for (const end of [0, 1]) {
        const p = [];
        p[a] = limits[a][end] + (2 * end - 1) * 0.02;
        p[b] = limits[b][i] + (2 * i - 1) * 0.018;
        p[c] = limits[c][j] + (1 - 2 * j) * 0.048;
        const q = [...p];
        q[b] = limits[b][i] + (1 - 2 * i) * 0.048;
        q[c] = limits[c][j] + (2 * j - 1) * 0.018;
        points.push(p, q);
      }
      const [p, q, r, s] = points;
      faces.triangle(p, q, r);
      faces.triangle(q, s, r);
    }
  }
  return faces.geometry();
}

/** @param {import('three').Object3D} model */
export function buildVaultArchitecture(model) {
  const room = new Group();
  room.name = 'vault_room';
  model.add(room);

  const shellMaterial = concrete(0xa6a198, true);
  const baseMaterial = concrete(0x797970, false);
  const lining = concrete(0x6a7074, false);
  const floor = concrete(0x6d7172, false);
  const rim = new MeshStandardMaterial({ color: steel, metalness: 0.66, roughness: 0.44 });
  const fastener = new MeshStandardMaterial({ color: 0x525557, metalness: 0.62, roughness: 0.52 });
  const diffuser = new MeshStandardMaterial({ color: 0xffd692, emissive: 0xffb153, emissiveIntensity: 0.7, roughness: 0.56 });

  const meshes = [];
  function add(name, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    room.add(mesh);
    meshes.push(mesh);
    return mesh;
  }
  function box(name, material, x, end, y, top, z, right) {
    return add(name, new BoxGeometry(end - x, top - y, right - z), material,
      (x + end) / 2, (y + top) / 2, (z + right) / 2);
  }

  add('vault_concrete_shell', monolith(vaultShell, 0.39, true), shellMaterial);
  const { margin, bottomY, topY } = vaultPlinth;
  const { minX, maxX, minZ, maxZ } = vaultShell;
  add('vault_foundation', monolith({
    minX: minX - margin, maxX: maxX + margin, minZ: minZ - margin, maxZ: maxZ + margin, bottomY, topY,
  }, 0.12), baseMaterial);

  const { minX: back, maxX: front, minZ: left, maxZ: right, floorY, ceilingY } = vaultRoom;
  // The slabs meet at the exact same model-space planes. Each box overlaps the slabs behind the joint.
  box('vault_floor', floor, back - 0.08, front + 0.06, floorY - 0.2, floorY, left - 0.08, right + 0.08);
  box('vault_ceiling', lining, back - 0.08, front + 0.06, ceilingY, ceilingY + 0.18, left - 0.08, right + 0.08);
  box('vault_back_wall', lining, back - 0.2, back, floorY, ceilingY, left - 0.08, right + 0.08);
  box('vault_left_wall', lining, back, front + 0.06, floorY, ceilingY, left - 0.2, left);
  box('vault_right_wall', lining, back, front + 0.06, floorY, ceilingY, right, right + 0.2);
  const innerFront = new Faces();
  innerFront.face(front, rectangle(floorY - 0.08, ceilingY + 0.08, left - 0.08, right + 0.08, 0),
    circle(boreRadius), false);
  add('vault_interior_front', innerFront.geometry(), lining);
  add('vault_room_joints', joints(), new MeshStandardMaterial({
    color: 0x4c5153, roughness: 0.92, side: DoubleSide,
  }));

  const portal = new Faces();
  portal.face(rimX, circle(3.045), circle(2.74));
  portal.connect(recessX, circle(boreRadius + 0.045).reverse(), rimX, circle(2.74).reverse());
  portal.connect(recessX - 0.07, circle(boreRadius).reverse(), recessX, circle(boreRadius + 0.045).reverse());
  portal.connect(front, circle(boreRadius).reverse(), recessX - 0.07, circle(boreRadius).reverse());
  add('vault_steel_portal', portal.geometry(), rim);

  const boltShape = new CylinderGeometry(0.064, 0.078, 0.057, 6).rotateZ(Math.PI / 2);
  for (let i = 0; i < 20; i++) {
    const angle = (i + 0.5) * 2 * Math.PI / 20;
    add('vault_portal_fastener', boltShape, fastener, rimX + 0.025,
      vaultOpening.y + 2.89 * Math.cos(angle), vaultOpening.z + 2.89 * Math.sin(angle));
  }

  function ramp(name, x, y, end, top) {
    const geometry = new BoxGeometry(1, 1, 1);
    const positions = geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const start = positions.getX(i) < 0;
      const high = start ? y : top;
      positions.setXYZ(i, start ? x : end, positions.getY(i) > 0 ? high : Math.min(y, top) - 0.03,
        vaultOpening.z + positions.getZ(i) * 2 * vaultSill.halfWidth);
    }
    geometry.computeVertexNormals();
    add(name, geometry, rim);
  }
  ramp('vault_ribbed_threshold', maxX, vaultSill.outerY, vaultSill.endX, topY);
  ramp('vault_internal_ramp', vaultSill.startX, floorY, vaultCollar.minX, vaultSill.innerY);
  const rib = new BoxGeometry(0.045, 0.024, 1.55);
  for (let i = 1; i < 17; i++) {
    const t = i / 17;
    add('vault_threshold_rib', rib, fastener, maxX + t * (vaultSill.endX - maxX),
      vaultSill.outerY + t * (topY - vaultSill.outerY) + 0.009, vaultOpening.z);
  }

  box('vault_light_housing', rim, maxX, maxX + 0.18, 3.63, 3.85, vaultOpening.z - 1.38, vaultOpening.z + 1.38);
  box('vault_light_diffuser', diffuser, maxX + 0.07, maxX + 0.185, 3.64, 3.73, vaultOpening.z - 1.27, vaultOpening.z + 1.27);
  const storage = addVaultStorage(room);
  return {
    room, storage,
    dispose() {
      storage.dispose();
      new Set(meshes.map((mesh) => mesh.geometry)).forEach((geometry) => geometry.dispose());
      new Set(meshes.map((mesh) => mesh.material)).forEach((material) => material.dispose());
      room.removeFromParent();
    },
  };
}
