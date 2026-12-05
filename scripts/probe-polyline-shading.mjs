import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const start = performance.now();
const base = process.env.PROBE_BASE ?? 'http://localhost:5199/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(new URL('?still&desktop&minis&story=public-test/squirrel-ginger-8fr', base).href);
  await page.waitForFunction(() => window.app?.minis?.items.length, null, { timeout: 90000 });

  const result = await page.evaluate(async () => {
    const { tiles, minis, camera, rig, still } = window.app;
    const item = minis.items.find((candidate) => candidate.body.children.some((mesh) => !mesh.isInstancedMesh));
    const landRoads = item.body.children.filter((mesh) => !mesh.isInstancedMesh);
    const center = item.root.position.clone();
    rig.place(center.clone().add(camera.position.clone().set(0, 0.6, 1.4)), center);
    await still({ frames: 1 });
    const land = { shown: item.state === 'ground' && item.root.visible, normals: landRoads.map((mesh) => mesh.material.flatShading) };

    minis.unfold(item, 0, 1250, { x: 0, z: 1 });
    minis.update(1.2, null);
    const frame = tiles.frameRegistry.get(item.frameId);
    const seaRoads = tiles.boundsEntries.filter((entry) => entry.frameIndex === frame.index && !entry.mesh.isInstancedMesh);
    const deck = center.set((frame.bounds.min.x + frame.bounds.max.x) / 2 + frame.offset.x, 0,
      (frame.bounds.min.y + frame.bounds.max.y) / 2 + frame.offset.z).applyMatrix4(tiles.group.matrixWorld);
    rig.place(deck.clone().add(camera.position.clone().set(0, 2.5, 6)), deck);
    await still({ frames: 10 });
    const water = { shown: item.state === 'water' && seaRoads.every(({ mesh }) => mesh.visible),
      normals: seaRoads.map(({ mesh }) => mesh.material.flatShading) };
    return { frame: item.frameId, land, water };
  });

  assert.deepEqual(errors, [], 'renders without WebGL or page errors');
  for (const [place, { shown, normals }] of Object.entries({ land: result.land, water: result.water })) {
    assert.ok(shown && normals.length > 0, `polyline frame is visible on ${place}`);
    assert.ok(normals.every(Boolean), `polyline caps and walls use face normals on ${place}`);
  }
  console.log(JSON.stringify({ frame: result.frame, landMeshes: result.land.normals.length,
    waterMeshes: result.water.normals.length, seconds: (performance.now() - start) / 1000 }));
} finally {
  await browser.close();
}
