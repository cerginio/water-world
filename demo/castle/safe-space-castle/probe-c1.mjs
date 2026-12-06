import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';

import { chromium } from 'playwright';
import { bayPoint } from '../../../src/scene/lagoonDecor.js';
import { MAPS } from '../../../src/scene/maps.js';
import { buildTerrain } from '../../../src/scene/terrainGeometry.js';
import { TerrainContact } from '../../../src/scene/TerrainContact.js';

const started = performance.now();
const base = process.env.TILES_URL ?? 'http://localhost:5199/';
assert.ok(process.env.TMPDIR, 'Set TMPDIR to the configured QA scratch directory');
const out = await mkdtemp(join(process.env.TMPDIR, 'castle-c1-'));
const m = MAPS.lagoon;
const center = bayPoint(220, 205 * Math.PI / 180);
const bay = bayPoint(0, 0);
const length = Math.hypot(bay.x - center.x, bay.z - center.z);
const s = [(bay.x - center.x) / length, (bay.z - center.z) / length];
const point = (x, z) => [center.x + s[1] * x + s[0] * z, center.z - s[0] * x + s[1] * z];
const { geometry, heightMap } = buildTerrain(m.heightAt);
const terrain = new TerrainContact(geometry, geometry.parameters.width);
const footprint = [], approach = [];
let blocked = 0;
for (let x = -15; x <= 15; x++) for (let z = -12; z <= 12; z++) {
  const p = point(x, z);
  footprint.push(terrain.at(...p).height);
  blocked += Number(m.blocked(...p));
}
for (let x = -1; x <= 1; x++) for (let z = 12; z <= 25; z++) approach.push(terrain.at(...point(x, z)).height);
const range = (xs) => [Math.min(...xs), Math.max(...xs)];
const stair = { radialMargin: 2.95 - Math.hypot(3.1 / 2, 5 / 2), maxRiseUnderSlab: 3.6 - 0.28 - 2.2 };
console.log(JSON.stringify({ out, center, south: s, footprint: range(footprint), blocked, approach: range(approach), stair }));
terrain.texture.dispose(); geometry.dispose(); heightMap.dispose();

const browser = await chromium.launch({ channel: process.env.CASTLE_CHROME_CHANNEL || undefined, args: ['--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  const missing = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) missing.push({ status: r.status(), url: r.url() }); });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const url = m.location().url;
    // Chromium requests the site's favicon separately; it is not a scene asset.
    if (url === new URL('/favicon.ico', base).href && m.text().includes('404')) return;
    errors.push({ text: m.text(), url });
  });
  const canvas = page.locator('body > canvas').first();
  const open = async (q) => {
    await page.goto(new URL(q, base).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.app?.map === 'lagoon' && Number.isFinite(window.app.fps()), null, { timeout: 45000 });
  };
  const screenshot = (name) => page.screenshot({ path: join(out, `${name}.png`), timeout: 15000 });
  await open('?map=lagoon');
  const [px, pz] = point(0, 30);
  const [tx, tz] = point(0, 0);
  await page.evaluate(([px, pz, tx, tz]) => {
    const { camera, rig } = window.app;
    rig.place(camera.position.clone().set(px, 7, pz), camera.position.clone().set(tx, 3, tz));
  }, [px, pz, tx, tz]);
  const samples = [];
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(1000);
    samples.push(await page.evaluate(() => {
      const a = window.app, gl = a.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const { calls, triangles } = a.renderer.info.render;
      return { fps: a.fps(), calls, triangles, size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) };
    }));
  }
  await screenshot('lagoon-approach');
  console.log(JSON.stringify({ baseline: samples }));

  await open('?map=lagoon&vault-preview');
  await page.waitForFunction(() => window.app.scene.getObjectByName('lagoon-vault')?.getObjectByName('door_hinge'), null, { timeout: 30000 });
  await screenshot('vault-exterior');
  const initial = await page.evaluate(() => {
    const a = window.app, group = a.scene.getObjectByName('lagoon-vault');
    const handle = group.getObjectByName('exterior_handle');
    handle.geometry.computeBoundingBox();
    const target = handle.localToWorld(handle.geometry.boundingBox.getCenter(group.position.clone()));
    const front = group.position.clone().set(Math.cos(group.rotation.y), 0, -Math.sin(group.rotation.y));
    a.rig.place(target.clone().addScaledVector(front, 5), target);
    return group.getObjectByName('door_hinge').quaternion.toArray();
  });
  await page.locator('.vault-handle-hint').click({ timeout: 12000 });
  await page.waitForFunction((initial) => {
    const now = window.app.scene.getObjectByName('door_hinge').quaternion.toArray();
    return Math.abs(now.reduce((sum, value, i) => sum + value * initial[i], 0)) < 0.71;
  }, initial, { timeout: 15000 });
  await screenshot('vault-open');
  const fixture = await page.evaluate(async () => {
    const a = window.app, group = a.scene.getObjectByName('lagoon-vault');
    const front = group.position.clone().set(Math.cos(group.rotation.y), 0, -Math.sin(group.rotation.y));
    const p = group.position.clone().addScaledVector(front, 5);
    const host = await a.startWalk({ overview: false });
    host.leaveEyes();
    host.place(p.x, p.z, Math.atan2(-front.x, -front.z));
    host.enterEyes({ approach: false });
    return { position: group.position.toArray(), front: front.toArray() };
  });
  await page.waitForFunction(() => window.app.walker.mode === 'eyes');
  const position = () => page.evaluate(() => {
    const { x, y, z, swim } = window.app.walker.state;
    return { x, y, z, swim: !!swim };
  });
  const offset = (p) => (p.x - fixture.position[0]) * fixture.front[0] + (p.z - fixture.position[2]) * fixture.front[2];
  const moveUntil = async (key, limit, inside) => {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({ fixture, limit, inside }) => {
        const { x, z } = window.app.walker.state;
        const d = (x - fixture.position[0]) * fixture.front[0] + (z - fixture.position[2]) * fixture.front[2];
        return inside ? d < limit : d > limit;
      }, { fixture, limit, inside }, { timeout: 12000 });
    } finally { await page.keyboard.up(key); }
  };
  // Focus the scene without clicking a second time on the door.
  await canvas.focus();
  const before = await position();
  await moveUntil('KeyW', 0, true);
  const inside = await position();
  await screenshot('vault-interior');
  await moveUntil('KeyS', 4, false);
  const returned = await position();
  assert.ok(!inside.swim && !returned.swim && offset(before) > 4 && offset(inside) < 0 && offset(returned) > 4);
  console.log(JSON.stringify({ vault: { before, inside, returned, signedDistances: [before, inside, returned].map(offset) }, errors, missing, seconds: (performance.now() - started) / 1000 }));
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(error, await browser.contexts()[0]?.pages()[0]?.evaluate(() => ({ mode: window.app?.walker?.mode, state: window.app?.walker?.state && { x: app.walker.state.x, y: app.walker.state.y, z: app.walker.state.z }, marker: document.querySelector('.vault-handle-hint')?.textContent })).catch(() => null));
  process.exitCode = 1;
} finally { await browser.close(); }
