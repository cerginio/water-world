import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The map's decorations as meshes (ISLAND-MAPS-SPEC §3, §4.4; terra T3): procedural geometry,
// no model files and no requests. One InstancedMesh per palm silhouette, the hut with its piles,
// floor, roof and boardwalk as one mesh — four draw calls a pass. Leaves are solid geometry
// (no blending, no alpha test), colours are vertex colours, the materials go through
// terrain.patchProp (underwater light, caustics, fog) like every other prop.

// a palm silhouette: trunk height (m), lean (m at the top, along +x), radius at the foot,
// fronds, their length (m) and droop
const PALMS = [
  { height: 12.5, lean: 2.6, radius: 0.26, fronds: 9, frond: 4.6, droop: 1.15 },   // tall, slender
  { height: 8.5, lean: 3.6, radius: 0.24, fronds: 8, frond: 4.0, droop: 1.3 },     // leaning out
  { height: 4.2, lean: 0.8, radius: 0.22, fronds: 10, frond: 3.4, droop: 0.9 },    // short, bushy
];

const lerp3 = (out, a, b, t) => out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

/** A seeded generator of [0, 1) (decorations are the same every load). */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Paint every vertex of `g` one colour (vertex colours, so the parts merge into one mesh). */
function paint(g, rgb, vary = 0, rand = Math.random) {
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (rand() - 0.5) * vary;
    col.set([rgb[0] * k, rgb[1] * k, rgb[2] * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** The trunk: a tapered ring tube along a curve bending out to +x, ring marks in the colour. */
function trunk(p, rand) {
  const rings = 10, sides = 6, pos = [], col = [], idx = [];
  const dark = [0.30, 0.22, 0.15], light = [0.47, 0.37, 0.26], c = new THREE.Color();
  const at = (t) => new THREE.Vector3(p.lean * t * t, p.height * t, 0);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, o = at(t);
    const tan = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
    const side = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3().crossVectors(tan, side).normalize();
    const r = p.radius * (1.35 - 0.6 * t) * (i === 0 ? 1.4 : 1);
    lerp3(c, dark, light, 0.35 + 0.5 * rand());
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const d = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      pos.push(o.x + d.x * r, o.y + d.y * r - (i === 0 ? 0.4 : 0), o.z + d.z * r);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, d = a + sides, e = b + sides;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, top: at(1) };
}

/**
 * One frond: a spine arching out and drooping, the leaf a V across it (the rib raised, the
 * edges down) narrowing to the tip; solid, two-sided through the material.
 */
function frond(p, top, yaw, lift, rand) {
  const segs = 6, pos = [], col = [], idx = [];
  const len = p.frond * (0.8 + 0.4 * rand()), droop = p.droop * (0.8 + 0.4 * rand());
  const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), across = new THREE.Vector3(-dir.z, 0, dir.x);
  const base = lerp3(new THREE.Color(), [0.16, 0.33, 0.09], [0.22, 0.42, 0.12], rand());
  const tip = lerp3(new THREE.Color(), [0.40, 0.48, 0.16], [0.52, 0.50, 0.20], rand());
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // up first (lift), then over and down: a parabola in the frond's own plane
    const out = len * t, up = len * (lift * t - droop * t * t);
    const o = top.clone().addScaledVector(dir, out).add(new THREE.Vector3(0, up, 0));
    const w = 0.85 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (len / 4.5);
    const fold = 0.35 * w;
    for (const s of [-1, 0, 1]) {
      const q = o.clone().addScaledVector(across, s * w).add(new THREE.Vector3(0, s === 0 ? 0 : -fold, 0));
      pos.push(q.x, q.y, q.z);
      const c = base.clone().lerp(tip, t * t).multiplyScalar(s === 0 ? 0.9 : 1.05);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** One palm silhouette (variant `v`): foot at the origin, the lean out along +x. */
export function palmGeometry(v) {
  const p = PALMS[v], rand = rng(91 + v * 17);
  const { geometry, top } = trunk(p, rand);
  const parts = [geometry];
  for (let k = 0; k < p.fronds; k++) {
    const yaw = (k / p.fronds) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    parts.push(frond(p, top, yaw, 0.35 + 0.35 * rand(), rand));
  }
  // a few short young fronds standing up in the crown
  for (let k = 0; k < 2; k++) parts.push(frond({ ...p, frond: p.frond * 0.45, droop: 0.2 }, top, rand() * Math.PI * 2, 1.2, rand));
  // coconuts under the crown
  for (let k = 0; k < 2; k++) {
    const nut = paint(new THREE.IcosahedronGeometry(0.2, 0), [0.33, 0.25, 0.10], 0.2, rand);
    nut.deleteAttribute('uv');   // the trunk and fronds carry position, normal, colour only
    const a = k * Math.PI + 0.6;
    nut.translate(top.x + Math.cos(a) * 0.28, top.y - 0.3, top.z + Math.sin(a) * 0.28);
    parts.push(nut);
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** A box part of the hut (local frame: +z toward the shore, floor at y = 0). */
function box(w, h, d, x, y, z, rgb, rand, rotZ = 0, rotX = 0) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return paint(g, rgb, 0.12, rand);
}
// Local +Z points towards the beach. The last six metres land on the sand.
export function hutPlan(hut, heightAt) {
  const c = Math.cos(hut.yaw), s = Math.sin(hut.yaw), end = hut.walk.to;
  const length = Math.hypot(end.x - hut.x, end.z - hut.z);
  const slope = (hut.floor - heightAt(end.x, end.z) - .045) / 6;
  const level = z => hut.floor - slope * Math.max(0, z - length + 6);
  const seats = [-2, -1, 0, 1, 2].map(i => {
    const angle = i * .89;
    return { x: -1.88 * Math.sin(angle), z: -1.68 * Math.cos(angle) - .15, angle };
  });
  const columns = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) columns.push([x * (hut.width / 2 - .3), z * (hut.depth / 2 - .3)]);
  return { c, s, level, seats, columns, length, slope };
}

/** @returns {import('../walker/groundWalk.js').WalkSupport} */
export function hutWalk(hut, heightAt) {
  const { c, s, level, seats, columns, length, slope } = hutPlan(hut, heightAt);
  const up = new THREE.Vector3(0, 1, 0), ramp = new THREE.Vector3(s * slope, 1, c * slope).normalize();
  return (from, to, radius) => {
    const dx = to.x - hut.x, dz = to.z - hut.z;
    const x = c * dx - s * dz, z = s * dx + c * dz;
    // Outside the structure, or swimming underneath: defer to terrain.
    if (z > length || z < -hut.depth / 2 || Math.abs(x) > hut.width / 2 || Math.abs(from.y - level(z)) > .24) return;
    if (z > hut.depth / 2 && Math.abs(x) > hut.walk.width / 2) return;
    if (z <= hut.depth / 2) {
      if (Math.hypot(x, z + .15) < .44 + radius || columns.some(([u,v]) => Math.hypot(x-u,z-v) < .14 + radius)) return null;
      for (const seat of seats) {
        const a = Math.cos(seat.angle), b = Math.sin(seat.angle), u = x - seat.x, v = z - seat.z;
        if (Math.abs(u*a-v*b) < .45 + radius && Math.abs(u*b+v*a) < .41 + radius) return null;
      }
    }
    return { x: to.x, y: level(z), z: to.z, normal: z > length - 6 ? ramp : up };
  };
}

function post(r, from, to, x, z, rgb, rand) {
  const g = new THREE.CylinderGeometry(r * 0.9, r, to - from, 6, 1).toNonIndexed();
  g.translate(x, (from + to) / 2, z);
  return paint(g, rgb, 0.15, rand);
}

/**
 * The hut on piles with its boardwalk, in world coordinates (`heightAt` for the piles' feet):
 * an open floor on a 3 × 3 grid of piles, open trusses, a pitched roof
 * of thatch with an overhang, the boardwalk out to the sand on its own short piles.
 * @param {import('./lagoonDecor.js').Hut} hut
 */
export function hutGeometry(hut, heightAt) {
  const rand = rng(4242), parts = [];
  const W = hut.width, D = hut.depth, F = hut.floor;
  const { c, s, level, seats, columns, length, slope } = hutPlan(hut, heightAt);
  const wood = [.29,.135,.064], pile = [.17,.083,.045], plank = [.52,.304,.154];
  const rope = [.68,.45,.22], straw = [.46,.257,.097], dark = [.115,.054,.03];
  const signs = [-1,1], tint = (color,k) => color.map(v => v*k);
  const ground = (x,z) => heightAt(hut.x + x*c + z*s, hut.z - x*s + z*c);
  function block(color,x,y,z,w,h,d,rz=0,rx=0) {
    parts.push(box(w,h,d,x,y,z,color,rand,rz,rx));
  }
  function pole(color,x,z,lo,hi,r) { parts.push(post(r,lo,hi,x,z,color,rand)); }
  function bind(x,y,z,r) {
    for (let i=-2; i<=2; i++) pole(i%2 ? rope : tint(rope,.66),x,z,y+i*.032,y+i*.032+.031,r);
  }
  const X = W/2-.3, Z = D/2-.3;
  // Pairs of crossed braces below the deck, tenons and lashed corner posts above.
  for (const z of [-Z,0,Z]) {
    block(wood,0,F-.19,z,W,.22,.21);
    for (const x of [-X,0,X]) pole(pile,x,z,ground(x,z)-.45,F-.08,.155);
    for (const side of signs) for (const k of signs) {
      block(wood,side*X/2,F-.87,z+k*.07,Math.hypot(X,1.27),.118,.115,k*.413);
    }
  }
  for (const x of [-X,0,X]) block(pile,x,F-.24,0,.18,.2,D);
  for (let i=0;i<24;i++) {
    const z = -D/2+(i+.5)*D/24;
    const board = new THREE.BoxGeometry(W,.09,D/24-.009,16,1,1).toNonIndexed();
    const base = tint(plank,(.72+.21*rand())*(.55+.41*Math.abs(z)/Z));
    parts.push(paint(board.translate(0,F-.045,z),base,.06,rand));
    for (const x of [-X,X]) pole(dark,x,z,F,F+.003,.017);
  }
  const eave=F+2.52, ridge=eave+1.86, pitch=.61, angle=Math.atan(pitch);
  for (const [x,z] of columns) {
    pole(wood,x,z,F,eave+.16,.135);
    for (const y of [F+.2,eave-.18]) bind(x,y,z,.149);
    block(wood,x*.86,eave-.4,z,1.09,.12,.13,Math.sign(x)*-.75);
    block(wood,x,eave-.4,z*.83,.14,.12,1.09,0,Math.sign(z)*.75);
  }
  for (const side of signs) {
    block(wood,side*X,eave,0,.2,.17,D+1.15);
    const z=side*Z;
    block(wood,0,eave,z,W+.36,.22,.18);
    pole(wood,0,z,eave,ridge,.098);
    bind(0,eave+.19,z,.12);
    for (const k of signs) block(wood,k*.88,eave+.46,z,1.93,.115,.115,-k*.49);
  }
  block(wood,0,ridge,0,.22,.2,D+1.28);
  // Seven overlapping courses; split the fringe into uneven bundles along the grain.
  for (const side of signs) {
    for (let j=-5;j<=5;j++) block(wood,side*1.95,ridge-1.95*pitch,j*.605,4.58,.145,.12,-side*angle);
    for (let row=0;row<7;row++) {
      const x=.29+row*.55, y=ridge+.18-pitch*x;
      block(tint(straw,.64),side*x,y,0,.82,.16,D+1.22,-side*angle);
      for (let j=0;j<68;j++) {
        const z=(j-33.5)*.096, u=x+.04+rand()*.07;
        block(tint(straw,.62+rand()*.7),side*u,y+.105-(u-x)*pitch,z,.82+rand()*.14,.12+rand()*.052,.102,-side*angle);
      }
    }
    for (let j=0;j<245;j++) {
      const z=rand()*(D+1.32)-(D+1.32)/2;
      block(tint(rope,.58+rand()*.62),side*(3.92+rand()*.16),ridge-2.27-rand()*.13,z,.25+rand()*.34,.021,.027,-side*(.83+rand()*.54));
    }
  }
  for (let i=-16;i<=16;i++) block(tint(straw,.87+rand()*.4),0,ridge+.35,i*.2,.54,.24,.207);
  // Low teak lounge chairs, woven slats and sea-green and ochre cushions.
  for (const [i,seat] of seats.entries()) {
    const chair=(rgb,x,y,z,w,h,d,tilt=0)=>parts.push(box(w,h,d,x,y,z,rgb,rand,0,tilt)
      .rotateY(seat.angle).translate(seat.x,F,seat.z));
    for (const k of signs) {
      for (const l of signs) chair(wood,k*.37,.175,l*.29,.074,.35,.08);
      chair(wood,k*.37,.63,-.35,.067,.75,.067,-.18);
      chair(wood,k*.4,.58,0,.09,.07,.72);
      chair(wood,k*.4,.43,.29,.06,.27,.06);
    }
    chair(wood,0,.32,0,.9,.09,.75);
    for (let j=0;j<7;j++) chair(rope,0,.47+j*.08,-.32-j*.014,.78,.062,.032,-.18);
    chair([.85,.68,.4],0,.415,0,.77,.13,.69);
    chair(i%2 ? [.73,.22,.07] : [.046,.34,.32],0,.68,-.215,.64,.41,.154,-.23);
  }
  // Amber lanterns. Bake their local falloff into the timber, without scene-wide lights.
  pole(pile,0,-.15,F,F+.27,.31);
  pole(wood,0,-.15,F+.27,F+.36,.47);
  function lamp(x,y,z,r) {
    pole(dark,x,z,y,y+.045,r*1.2);
    pole([7,2.7,.45],x,z,y+.045,y+.35,r);
    pole(wood,x,z,y+.35,y+.395,r*1.15);
    for (const k of signs) for (const l of signs) pole(pile,x+k*r*.71,z+l*r*.71,y,y+.38,.012);
  }
  lamp(0,F+.36,-.15,.146);
  for (const k of signs) {
    pole(rope,k*2.35,0,eave-.46,ridge-2.35*pitch,.013);
    lamp(k*2.35,eave-.84,0,.14);
  }
  // No riser at the doorway. Divide the approach at the start of the ramp.
  const half=hut.walk.width/2;
  for (const [a,b,gradient] of [[D/2,length-6,0],[length-6,length,slope]]) {
    const n=Math.ceil((b-a)/.255), dz=(b-a)/n, rot=Math.atan(gradient), scale=Math.hypot(1,gradient);
    for (let i=0;i<n;i++) {
      const z=a+dz*(i+.5);
      block(tint(plank,.76+.35*rand()),0,level(z)-.04*scale,z,half*2,.08,dz*scale-.011,0,rot);
    }
    for (const k of signs) block(wood,k*(half-.13),level((a+b)/2)-.16,(a+b)/2,.145,.17,(b-a)*scale,0,rot);
  }
  for (let z=D/2+.24;z<length;z+=2.68) for (const side of signs) {
    const x=side*(half-.13), y=level(z);
    pole(pile,x,z,ground(x,z)-.37,y-.15,.098);
  }
  const merged = mergeGeometries(parts);
  const { position, color } = merged.attributes;
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i)-F, z=position.getZ(i);
    if (y<-.01 || Math.abs(z)>D/2) continue;
    const table = x*x + (y-.55)**2 + (z+.15)**2;
    const pendant = (Math.abs(x)-2.35)**2 + (y-1.88)**2 + z*z;
    const glow = 1.65*Math.exp(-1.75*table) + .92*Math.exp(-1.2*pendant);
    color.setXYZ(i,color.getX(i)+glow,color.getY(i)+.29*glow,color.getZ(i)+.044*glow);
  }
  for (const g of parts) g.dispose();
  // local → world: yaw round y, then the hut's spot (the floor stays at world y = F)
  merged.rotateY(hut.yaw);
  merged.translate(hut.x, 0, hut.z);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * The decorations of `map` (none on 'island'): palms by silhouette and the hut, added to the
 * returned group; `stats` — what a frame draws of them in one pass.
 * @param {{ map: import('./maps.js').MapProfile, patchProp: (m: THREE.Material) => void, reflectionLayer?: number }} options
 */
export function createDecor({ map, patchProp, reflectionLayer = 1 }) {
  const group = new THREE.Group();
  group.name = 'decor';
  const decor = map.decor?.();
  if (!decor) return { group, stats: { meshes: 0, triangles: 0, palms: 0 } };
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.8 });
  patchProp(leafMat);
  patchProp(woodMat);
  let triangles = 0;
  const meshes = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let v = 0; v < PALMS.length; v++) {
    const list = decor.palms.filter((x) => x.variant === v);
    if (!list.length) continue;
    const geometry = palmGeometry(v);
    const mesh = new THREE.InstancedMesh(geometry, leafMat, list.length);
    mesh.name = `palms-${v}`;
    list.forEach((palm, i) => {
      m.compose(p.set(palm.x, palm.y, palm.z), q.setFromAxisAngle(up, palm.yaw), sc.setScalar(palm.scale));
      mesh.setMatrixAt(i, m);
    });
    mesh.computeBoundingSphere();
    triangles += (geometry.attributes.position.count / 3) * list.length;
    meshes.push(mesh);
  }
  const hut = new THREE.Mesh(hutGeometry(decor.hut, map.heightAt), woodMat);
  hut.name = 'hut';
  triangles += hut.geometry.attributes.position.count / 3;
  meshes.push(hut);
  for (const o of meshes) {
    o.castShadow = o.receiveShadow = true;
    o.layers.enable(reflectionLayer);
    group.add(o);
  }
  return { group, stats: { meshes: meshes.length, triangles, palms: decor.palms.length } };
}
