import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../../../../package.json',import.meta.url))('playwright');
const url = new URL(process.env.CV3_URL ?? 'http://127.0.0.1:5299/index.html');
url.searchParams.set('study','1');
url.searchParams.set('walk','all'); // Діагностика не має пріоритету над режимом тесту.
const real = process.argv.includes('--real-time');
const browser = await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:390,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status()>=400) errors.push(`${r.status()} ${r.url()}`); });
  const read = () => page.evaluate(() => window.__freeWalk());
  await page.goto(url.href);
  await page.locator('#studyStart').tap();
  await page.waitForFunction(() => window.__freeWalk?.()?.shadows);
  assert.equal(await page.locator('header').isVisible(),false);
  assert.equal(await page.locator('aside').first().isVisible(),false);
  assert.equal(await page.locator('.lbl:visible, .tick:visible, #walkLog').count(),0);
  const start = await read();
  await page.locator('#walkJump').tap();
  await page.waitForFunction(y => !window.__freeWalk().grounded && window.__freeWalk().feet[1]>y+.2,start.feet[1]);
  await page.waitForFunction(() => window.__freeWalk().grounded);
  const pipe = await page.context().newCDPSession(page);
  const pad = await page.locator('#walkPad').boundingBox();
  const point = {x:Math.round(pad.x+pad.width/2),y:Math.round(pad.y+20),id:1};
  await pipe.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await page.waitForFunction(f => Math.hypot(window.__freeWalk().feet[0]-f[0],window.__freeWalk().feet[2]-f[2])>.65,start.feet);
  await pipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const look = {x:240,y:310,id:2};
  await pipe.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[look]});
  await pipe.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...look,x:300,y:330}]});
  await pipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(yaw => Math.abs(window.__freeWalk().yaw-yaw)>.1,start.yaw);
  console.log('Touch emulation: scene without labels, jump, move and look PASS');
  // Прискорюємо лише годинник запису після справжніх жестів і кадрів.
  if (!real) await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now()+595_000;
  });
  await page.locator('#studyDownload').waitFor({timeout:610_000});
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#studyDownload').tap()]);
  const report = JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(download.suggestedFilename(),'castle-v3-walk.json');
  assert.equal(report.schemaVersion,1);
  assert.equal(report.durationMs,600_000);
  assert.deepEqual(report.events[0],{type:'visit',atMs:0,space:'gate'});
  assert.ok(report.events.some(e => e.type==='stop' && e.durationMs>5000));
  assert.ok(report.events.every((e,i,all) => Number.isInteger(e.atMs) && e.atMs >= (all[i-1]?.atMs ?? 0) && e.atMs+(e.durationMs ?? 0)<=report.durationMs));
  assert.deepEqual(errors,[]);
  console.log(`${real ? 'Wall clock' : 'Accelerated clock'}: ${report.durationMs} ms, ${report.events.length} events, browser JSON download PASS`);
} finally { await browser.close(); }
