import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { previewShot } from '../../../src/scene/objects/castle/index.js';
import { bayPoint } from '../../../src/scene/lagoonDecor.js';

const started = performance.now();
const base = process.env.TILES_URL ?? 'http://localhost:5199/';
assert.ok(process.env.TMPDIR, 'Set TMPDIR to the configured QA scratch directory');
const out = await mkdtemp(join(process.env.TMPDIR, 'castle-c5-'));
console.log(JSON.stringify({ out }));
const browser = await chromium.launch({ channel: process.env.CASTLE_CHROME_CHANNEL || undefined, args: ['--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text());
  });
  const c1Target = bayPoint(220, 205 * Math.PI / 180), bay = bayPoint(0, 0);
  const dx = bay.x - c1Target.x, dz = bay.z - c1Target.z, distance = Math.hypot(dx, dz);
  const shots = {
    c1: { camera: { x: c1Target.x + 30 * dx / distance, y: 7, z: c1Target.z + 30 * dz / distance }, target: { ...c1Target, y: 3 } },
    overview: previewShot(),
  };
  const profile = {};
  for (const mounted of [false, true]) {
    const mode = mounted ? 'castle' : 'island';
    await page.goto(new URL(`?map=lagoon${mounted ? '&castle-preview' : ''}`, base).href);
    await page.waitForFunction(mounted => {
      const a = window.app;
      return a?.map === 'lagoon' && Number.isFinite(a.fps()) &&
        Boolean(a.scene.getObjectByName('safe-space-castle-graybox')) === mounted;
    }, mounted, { timeout: 30000 });
    profile[mode] = {};
    for (const [name, shot] of Object.entries(shots)) {
      await page.evaluate(({ camera, target }) => {
        const a = window.app;
        a.rig.place(a.camera.position.clone().copy(camera), a.camera.position.clone().copy(target));
      }, shot);
      await page.waitForTimeout(1500);
      const samples = [];
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(1000);
        samples.push(await page.evaluate(() => {
          const a = window.app, gl = a.renderer.getContext();
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const { calls, triangles } = a.renderer.info.render;
          return { fps: a.fps(), calls, triangles, size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
            gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), quality: { ...a.quality } };
        }));
      }
      // The end-of-frame info isn't the opaque scene pass (water/post run later).
      // Capture the real opaque pass separately, without instrumenting FPS samples.
      const opaque = await page.evaluate(async () => {
        const { renderer, scene, camera } = window.app, render = renderer.render;
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => { renderer.render = render; reject(new Error('opaque pass not observed')); }, 5000);
          renderer.render = function (s, c) {
            const result = render.call(this, s, c);
            if (s === scene && c === camera && renderer.getRenderTarget()) {
              clearTimeout(timer);
              renderer.render = render;
              const { calls, triangles } = renderer.info.render;
              resolve({ calls, triangles });
            }
            return result;
          };
        });
      });
      profile[mode][name] = { samples, opaque };
      await page.screenshot({ path: join(out, `${mode}-${name}.png`) });
    }
  }
  const geometry = await page.evaluate(() => {
    const root = window.app.scene.getObjectByName('safe-space-castle-graybox');
    const meshes = root.children.filter(node => node.isMesh);
    return { batches: meshes.length, triangles: meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0) };
  });
  // Check that the real preview integration also detaches its root on scene shutdown.
  const shutdown = await page.evaluate(() => {
    const a = window.app, root = a.scene.getObjectByName('safe-space-castle-graybox');
    const state = a.lifecycle.dispose();
    return { disposed: state.disposed, detached: !root.parent, children: root.children.length };
  });
  await page.goto(new URL('?map=lagoon', base).href);
  await page.waitForFunction(() => Number.isFinite(window.app?.fps()), null, { timeout: 30000 });
  const lifecycle = await page.evaluate(async () => {
    const { buildCastle, previewShot } = await import('/src/scene/objects/castle/index.js');
    const { planPoint, toWorld } = await import('/src/scene/objects/castle/layout.js');
    const a = window.app;
    const [x,z] = planPoint(12,9), p = toWorld({ x, z, y: 0 });
    const frame = async () => {
      const before = a.lifecycle.read().frames;
      while (a.lifecycle.read().frames < before + 2) await new Promise(resolve => requestAnimationFrame(resolve));
    };
    const snapshot = () => ({ ...a.renderer.info.memory, programs: a.renderer.info.programs.length, children: a.scene.children.length });
    let adds = 0;
    const proto = EventTarget.prototype, original = proto.addEventListener;
    const trace = fn => {
      proto.addEventListener = function (...args) { adds++; return original.apply(this, args); };
      try { return fn(); } finally { proto.addEventListener = original; }
    };
    const { camera, target } = previewShot();
    a.rig.place(a.camera.position.clone().copy(camera), a.camera.position.clone().copy(target));
    await frame();
    const baseline = snapshot();
    const cycles = [];
    for (let i = 0; i < 3; i++) {
      const castle = trace(() => {
        const value = buildCastle(a.ground);
        a.scene.add(value.group);
        return value;
      });
      const supported = Boolean(castle.resolveWalk(p,p,.255));
      await frame();
      const mounted = snapshot();
      trace(() => castle.dispose());
      const released = castle.resolveWalk(p,p,.255) === undefined;
      await frame();
      cycles.push({ mounted, after: snapshot(), supported, released });
    }
    return { baseline, cycles, listenerAdds: adds };
  });
  // Re-enter through the production preview, not by calling the builder again.
  // This is a clean scene re-entry, not a persisted save restore.
  await page.goto(new URL('?map=lagoon&castle-preview&walk', base).href);
  await page.waitForFunction(() => {
    const a = window.app;
    return a?.map === 'lagoon' && a.walker?.mode === 'eyes' &&
      a.lifecycle.read().frames >= 2 && a.scene.getObjectByName('safe-space-castle-graybox');
  }, null, { timeout: 30000 });
  const reentry = await page.evaluate(() => {
    const { scene, walker, lifecycle } = window.app;
    return {
      castleRoots: scene.children.filter(node => node.name === 'safe-space-castle-graybox').length,
      walkerMode: walker.mode,
      disposed: lifecycle.read().disposed,
    };
  });
  const report = { profile, geometry, shutdown, lifecycle, reentry, errors, seconds: (performance.now() - started) / 1000 };
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ out, geometry, shutdown, lifecycle, reentry, errors, seconds: report.seconds }));
  assert.deepEqual(errors, []);
  assert.deepEqual(reentry, { castleRoots: 1, walkerMode: 'eyes', disposed: false });
  assert.deepEqual(shutdown, { disposed: true, detached: true, children: 0 });
  assert.ok(profile.castle.overview.opaque.triangles > profile.island.overview.opaque.triangles,
    'overview must measure a pass that sees the castle');
  assert.equal(lifecycle.listenerAdds, 0);
  for (const { mounted, after, supported, released } of lifecycle.cycles) {
    assert.ok(supported && released);
    assert.equal(mounted.children, lifecycle.baseline.children + 1);
    assert.ok(mounted.geometries > lifecycle.baseline.geometries);
    for (const key of ['geometries', 'textures', 'children']) assert.equal(after[key], lifecycle.baseline[key], key);
  }
  // Three caches alternate light-count programs on shared island materials. They
  // may survive the first cycle, but must not accumulate on subsequent cycles.
  assert.ok(lifecycle.cycles.every(c => c.after.programs === lifecycle.cycles[0].after.programs));
} finally { await browser.close(); }
