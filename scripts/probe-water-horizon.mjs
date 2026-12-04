import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const start = performance.now();
const base = process.env.PROBE_BASE ?? 'http://localhost:5199/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });

try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(new URL('?still&desktop', base).href);
  await page.waitForFunction(() => window.app?.still, null, { timeout: 90000 });
  const { water, sky, horizon } = await page.evaluate(async () => {
    const { camera, rig, mood, env, post, spray, snow, surface, still } = window.app;
    const position = camera.position.clone().set(0, 0.65, 1200);
    rig.place(position, position.clone().set(0, -13.35, 1300));
    mood.set(-1, 1, 0.46); // storm
    env.set({ cloudSpeed: 0 });
    post.params.bloomStrength = 0;
    for (const mesh of [spray.mesh, spray.splash, spray.rockSplash, snow.mesh]) mesh.visible = false;
    const waterFrame = await still({ frames: 12 });
    const horizonNdc = position.clone().set(0, 0.65, 1e7).project(camera).y;
    surface.mesh.visible = false;
    const skyFrame = await still({ frames: 1, dt: 0 });
    return { water: waterFrame, sky: skyFrame, horizon: horizonNdc };
  });
  assert.deepEqual(errors, [], 'renders without WebGL or page errors');

  // Compare just above the projected eye level, where storm crests cover the sky.
  // With the signed thickness, this strip of water was painted with the sky behind it.
  const waterPixels = Buffer.from(water.rgba, 'base64');
  const skyPixels = Buffer.from(sky.rgba, 'base64');
  const horizonRow = Math.floor((1 + horizon) * water.height / 2);
  let delta = 0;
  let channels = 0;
  for (let y = horizonRow + 1; y <= horizonRow + 8; y++) {
    for (let x = 50; x < water.width - 50; x++) {
      const offset = (y * water.width + x) * 4;
      for (let c = 0; c < 3; c++) delta += Math.abs(waterPixels[offset + c] - skyPixels[offset + c]);
      channels += 3;
    }
  }
  const mean = delta / channels;
  assert.ok(mean > 5, `Crests above eye level obscure the sky (mean RGB difference ${mean.toFixed(2)})`);
  console.log(JSON.stringify({ meanRgbDifference: mean, seconds: (performance.now() - start) / 1000 }));
} finally {
  await browser.close();
}
