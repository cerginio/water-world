import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium }=createRequire(new URL('../../../../package.json',import.meta.url))('playwright');
const url=process.env.CV3_URL ?? 'http://localhost:5199/demo/castle/castle-air/castle-v3/index.html';
const browser=await chromium.launch({channel:'msedge',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const read=page=>page.evaluate(()=>window.__freeWalk());
const distance=(a,b)=>Math.hypot(a.feet[0]-b.feet[0],a.feet[2]-b.feet[2]);
async function localOnly(page){
  const origin=new URL(url).origin;
  await page.route(/https?:\/\//,route=>{
    const requestUrl=route.request().url();
    if(new URL(requestUrl).origin===origin) return route.continue();
    errors.push(`Unexpected external request: ${requestUrl}`);
    return route.abort();
  });
  page.on('response',response=>{ if(response.status()>=400) errors.push(`${response.status()} ${response.url()}`); });
}
try {
  const desktop=await browser.newPage({viewport:{width:900,height:600}});
  await localOnly(desktop);
  desktop.on('pageerror', e=>errors.push(e.message));
  await desktop.goto(url);
  await desktop.locator('#mFree').click();
  await desktop.waitForFunction(()=>window.__freeWalk?.()?.shadows);
  const first=await read(desktop);
  await desktop.keyboard.press('Space');
  await desktop.waitForFunction(y=>!window.__freeWalk().grounded && window.__freeWalk().feet[1]>y+.2,first.feet[1]);
  await desktop.waitForFunction(()=>window.__freeWalk().grounded);
  await desktop.keyboard.down('w');
  try { await desktop.waitForFunction(p=>Math.hypot(window.__freeWalk().feet[0]-p[0],window.__freeWalk().feet[2]-p[2])>.5,first.feet); }
  finally { await desktop.keyboard.up('w'); }
  const moved=await read(desktop);
  await desktop.mouse.move(450,300); await desktop.mouse.down(); await desktop.mouse.move(515,325); await desktop.mouse.up();
  await desktop.waitForFunction(y=>Math.abs(window.__freeWalk().yaw-y)>.1,first.yaw);
  const shot=join(tmpdir(),`castle-cv3-6-${Date.now()}.png`);
  await desktop.screenshot({path:shot});
  await desktop.keyboard.press('Escape');
  assert.equal(await read(desktop),null);
  console.log(`Desktop: Space jump + land, moved ${distance(first,moved).toFixed(2)} m, mouse look + Esc PASS; ${shot}`);
  await desktop.locator('.sp[data-id="court"]').evaluate(el=>el.click());
  await desktop.locator('#mFree').click();
  assert.deepEqual((await read(desktop)).feet,[24.5,41,31]);
  await desktop.keyboard.press('Escape');
  assert.equal(await desktop.evaluate(()=>window.__look('court',1)),true);
  await desktop.waitForFunction(()=>{
    const [x,y,z]=window.__mass().camera;
    return Math.abs(x-21.75)<.02 && Math.abs(z-31)<.02 && y>42 && y<43;
  });
  await desktop.locator('#mFree').click();
  assert.deepEqual((await read(desktop)).feet,[21.75,41,31]);
  console.log('Free walk starts at the selected figure and at the custom eye viewpoint: PASS');
  await desktop.close();
  const mobile=await browser.newPage({viewport:{width:390,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await localOnly(mobile);
  mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.goto(url+'?walk=free');
  const pad=mobile.locator('#walkPad'); await pad.waitFor();
  const bounds=await pad.boundingBox(), start=await read(mobile);
  await mobile.locator('#walkJump').tap();
  await mobile.waitForFunction(y=>!window.__freeWalk().grounded && window.__freeWalk().feet[1]>y+.2,start.feet[1]);
  await mobile.waitForFunction(()=>window.__freeWalk().grounded);
  const pipe=await mobile.context().newCDPSession(mobile);
  const p={x:Math.round(bounds.x+bounds.width/2),y:Math.round(bounds.y+20),id:1};
  await pipe.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
  await mobile.waitForFunction(f=>Math.hypot(window.__freeWalk().feet[0]-f[0],window.__freeWalk().feet[2]-f[2])>.5,start.feet);
  await pipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const stopped=await read(mobile);
  const point={x:250,y:310,id:2};
  await pipe.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await pipe.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,x:305,y:325}]});
  await pipe.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.waitForFunction(y=>Math.abs(window.__freeWalk().yaw-y)>.1,start.yaw);
  assert.ok(distance(stopped,await read(mobile))<.2,'stick did not release');
  await mobile.locator('#mOverview').tap();
  assert.equal(await read(mobile),null);
  console.log(`Touch emulation: jump button + land, moved ${distance(start,stopped).toFixed(2)} m, drag + release + tap exit PASS`);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
