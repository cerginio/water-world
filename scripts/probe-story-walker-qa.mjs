import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const start = performance.now();
const base = process.env.TILES_URL ?? 'http://localhost:5199/';
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const open = async (card) => {
    const url = new URL('products/quest-demo-qa/', base);
    url.search = new URLSearchParams({ story: 'test-2025/my-day-3-moments', card });
    await page.goto(url.href);
    const iframe = await page.locator('iframe').elementHandle();
    const scene = await iframe.contentFrame();
    await scene.waitForFunction(() => window.app?.walker?.mode === 'eyes', null, { timeout: 90000 });
    await scene.locator('body > canvas').click();
    return scene;
  };
  const hold = async (keys, ms) => {
    for (const key of keys) await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    for (const key of keys.toReversed()) await page.keyboard.up(key);
  };

  const sea = await open('raft-kite-open-sea');
  await sea.waitForFunction(() => app.raft?.boarded && app.raft.kite.up && app.fateTarget()?.own);
  // Point toward the island so the open-sea bounds cannot mask unintended motion.
  await sea.evaluate(() => {
    const { state } = app.walker;
    state.yaw = Math.atan2(-state.x, -state.z);
  });
  const seaPosition = () => sea.evaluate(() => {
    const { x, z, flight } = app.walker.state;
    return { x, z, phase: flight?.phase, speed: flight && Math.hypot(flight.vx, flight.vz),
      kite: app.raft.kiteGroup.visible };
  });
  await page.keyboard.press('KeyC');
  await sea.waitForFunction(() => app.walker.state.flight && app.raft.kiteGroup.visible);
  const released = await seaPosition();
  await page.waitForTimeout(1500);
  const idle = await seaPosition();
  const idleDistance = Math.hypot(idle.x - released.x, idle.z - released.z);
  assert.equal(idle.phase, 'sit', 'C leaves the board sitting on the water');
  assert.equal(idle.speed, 0, 'C does not give the board speed');
  assert.ok(idle.kite && idleDistance < 0.01, 'the kite stays raised and the board waits in place');
  await hold(['KeyW'], 1000);
  const driven = await seaPosition();
  assert.ok(driven.speed > 0 && Math.hypot(driven.x - idle.x, driven.z - idle.z) > 0.1, 'W moves the board');

  const land = await open('island-eyes');
  await land.evaluate(() => app.setLocale('uk'));
  assert.match(await land.locator('.walker-key-basics').innerText(), /Shift\s*Крок/);
  const distance = () => land.evaluate(() => app.walker.state.walked);
  const pace = await land.evaluate(() => app.walker.walker.pace);
  const measure = async (keys) => {
    const before = await distance();
    await hold(keys, 800);
    return (await distance()) - before;
  };
  const run = await measure(['KeyW']);
  const walk = await measure(['ShiftLeft', 'KeyW']);
  assert.ok(walk > 0 && run / walk > 2, `W runs and Shift+W walks (${run.toFixed(2)} m / ${walk.toFixed(2)} m, paces ${pace.run} / ${pace.walk} m/s)`);

  await hold(['KeyQ'], 350);
  await page.keyboard.press('KeyV');
  await land.waitForFunction(() => app.walker.mode === 'standing' && app.walker.avatar.group.visible);
  const alignment = await land.evaluate(() => {
    const { avatar, walker } = app.walker;
    const { position, target } = walker.eyes();
    const body = avatar.group.children.find((child) => child.visible);
    const yaw = body.rotation.y;
    const dx = target.x - position.x, dz = target.z - position.z;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / Math.hypot(dx, dz);
  });
  assert.ok(alignment > 0.999, `the figure faces the direction of the eyes (dot product ${alignment})`);
  const camera = () => land.evaluate(() => app.rig.camera.position.toArray());
  const before = await camera();
  await hold(['KeyS'], 600);
  const after = await camera();
  assert.ok(Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.1, 'S moves the free camera back');
  console.log(JSON.stringify({ idleDistance, speedAfterW: driven.speed, run, walk, alignment,
    seconds: (performance.now() - start) / 1000 }));
} finally {
  await browser.close();
}
