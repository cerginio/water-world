// CV11-0 evidence helpers for probe-c2.mjs. No production hooks or save writes.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const write = (out, name, data) => writeFile(join(out, `${name}.json`), JSON.stringify(data, null, 2) + '\n');

export async function preset(page) {
  return page.evaluate(() => {
    const { camera, controls, env, renderer } = window.app, gl = renderer.getContext();
    const walking = window.app.walker?.mode === 'eyes';
    const target = walking ? camera.position.clone().add(camera.getWorldDirection(camera.position.clone())) : controls.target;
    return { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), target: target.toArray(),
      fov: camera.fov, aspect: camera.aspect, sun: { ...env.params }, exposure: renderer.toneMappingExposure,
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  });
}

// C5 pass selection; the last pass of the frame is not the opaque scene.
export async function profile(page) {
  return page.evaluate(async () => {
    const a = window.app, { renderer, scene, camera } = a, gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const opaque = await new Promise((resolve, reject) => {
      const render = renderer.render;
      const timer = setTimeout(() => { renderer.render = render; reject(Error('No opaque pass')); }, 5000);
      renderer.render = function (s, c) {
        const result = render.call(this, s, c);
        if (s === scene && c === camera && renderer.getRenderTarget()) {
          renderer.render = render;
          clearTimeout(timer);
          resolve({ ...renderer.info.render });
        }
        return result;
      };
    });
    const warmUntil = performance.now() + 1500;
    while (await frame() < warmUntil) { /* allow scene to settle */ }
    let last = await frame();
    const intervalsMs = [];
    for (let i = 0; i < 120; i++) {
      const now = await frame();
      intervalsMs.push(now - last);
      last = now;
    }
    const sorted = [...intervalsMs].sort((a,b) => a-b);
    return { intervalsMs, p95Ms: sorted[Math.ceil(sorted.length * .95)-1], opaque,
      memory: { ...renderer.info.memory, programs: renderer.info.programs.length, jsHeapBytes: performance.memory?.usedJSHeapSize ?? null },
      gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), quality: { ...a.quality },
      userAgent: navigator.userAgent, hardwareConcurrency: navigator.hardwareConcurrency };
  });
}

export async function exterior(page, capture) {
  const shots = await page.evaluate(async () => {
    const { toWorld } = await import('/src/scene/objects/castle/layout.js');
    const target = toWorld({ x: 12, y: 4, z: 0 });
    return Array.from({ length: 12 }, (_, i) => {
      const high = i >= 8;
      const angle = (high ? 2 * (i - 8) + 1 : i) * Math.PI / 4;
      const position = toWorld({ x: 12 + 80 * Math.sin(angle), y: high ? 57 : 19, z: 80 * Math.cos(angle) });
      return { name: (high ? 'upper-' : 'ring-') + (i + 1), position, target };
    });
  });
  for (const { name, position, target } of shots) {
    await page.evaluate(({ position, target }) => {
      const { camera, rig } = window.app;
      rig.place(camera.position.clone().copy(position), camera.position.clone().copy(target));
    }, { position, target });
    await capture(name);
  }
}

export async function manifest(page, out) {
  const result = await page.evaluate(async () => {
    const { castleLayout, SITE, PLAN, PLAN_SCALE, TOWERS, toWorld, planPoint } = await import('/src/scene/objects/castle/layout.js');
    const { castleInterior, studioTarget, STUDIO, INTERIOR_PALETTE } = await import('/src/scene/objects/castle/interior.js');
    const { castleSolids } = await import('/src/scene/objects/castle/index.js');
    const a = window.app, root = a.scene.getObjectByName('safe-space-castle-graybox');
    root.updateWorldMatrix(true, true);
    const layout = castleLayout(a.ground), pieces = castleInterior(), solids = castleSolids(layout.surfaces);
    // These parts have planar top and bottom; evaluating each polygon vertex records both planes.
    const part = ({ at, bottom, ...p }) => ({ ...p, topVertices: p.poly.map(([x,z]) => [x,at(x,z),z]),
      bottomVertices: p.poly.map(([x,z]) => [x,bottom(x,z),z]) });
    const [x,z] = planPoint(STUDIO.x, STUDIO.z);
    const mount = studioTarget({ ...toWorld({ x,y:PLAN.rise,z:z+1.4 }), yaw:SITE.yaw+Math.PI });
    const batch = root.children.filter(node => node.isMesh).map(node => {
      const geom = node.geometry;
      geom.computeBoundingBox();
      return { name: node.name, matrixWorld: node.matrixWorld.toArray(), triangles: (geom.index?.count ?? geom.attributes.position.count)/3,
        bounds: [geom.boundingBox.min.toArray(), geom.boundingBox.max.toArray()] };
    });
    const lights = root.children.filter(node => node.isPointLight).map(l => ({ name:l.name, matrixWorld:l.matrixWorld.toArray(),
      color:l.color.getHex(), intensity:l.intensity, distance:l.distance, decay:l.decay, castShadow:l.castShadow }));
    return { schema: 1, frozenCore: { root: { name:root.name, matrixWorld:root.matrixWorld.toArray() },
      plan:PLAN, planScale:PLAN_SCALE, site:SITE, towers:TOWERS,
      levels: Array.from({ length:5 }, (_, i) => ({ id:`P${i}`, y:(i-1)*PLAN.rise })),
      surfaces:layout.surfaces.map(part), wallColliders:layout.walls, solidVolumes:solids.map(part),
      doors:layout.doors, windows:layout.windows, arcades:layout.arcades, layoutGraph:layout.graph,
      furnitureParts:pieces.map((p, index) => ({ index, parent:root.name, ...part(p),
        worldVertices:part(p).topVertices.concat(part(p).bottomVertices).map(([x,y,z]) => toWorld({x,y,z})) })),
      interiorPalette:INTERIOR_PALETTE, lights,
      studio: { id:mount.id, position:mount.position.toArray(), rotation:mount.rotation.toArray(), onShelf:mount.onShelf, empty:!a.minis?.items.some(item=>item.mount?.id===mount.id) },
      castlePersistenceKeys: [], proceduralSeed: null },
      referenceBatches:batch };
  });
  const m = result.frozenCore;
  assert.ok(m.doors.length && m.windows.length && m.wallColliders.length && m.solidVolumes.length && m.furnitureParts.length);
  assert.equal(m.studio.id, -1);
  await write(out, 'manifest', result);
  return { doors:m.doors.length, windows:m.windows.length, walls:m.wallColliders.length, solids:m.solidVolumes.length, furniture:m.furnitureParts.length, batches:result.referenceBatches.length };
}

export async function baselineReport(out, report) {
  await write(out, 'report', report);
}
