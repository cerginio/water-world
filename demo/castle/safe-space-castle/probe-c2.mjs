import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { TOWERS, PLAN, SITE, planPoint } from '../../../src/scene/objects/castle/layout.js';

const started=performance.now();
const base=process.env.TILES_URL ?? 'http://localhost:5199/';
assert.ok(process.env.TMPDIR, 'Set TMPDIR to the QA scratch directory');
const out=await mkdtemp(join(process.env.TMPDIR,'castle-c2-'));
console.log(JSON.stringify({out}));
const browser=await chromium.launch({channel:process.env.CASTLE_CHROME_CHANNEL||undefined,args:['--use-angle=d3d11']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  const url=new URL('?map=lagoon&castle-preview',base);
  const capture=(name)=>page.screenshot({path:join(out,`${name}.png`),timeout:12000});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app?.scene.getObjectByName('safe-space-castle-graybox')&&Number.isFinite(window.app.fps()));
  await capture('south');
  await page.evaluate(async()=>{
    const {toWorld}=await import('/src/scene/objects/castle/layout.js');
    const {rig,camera}=window.app;
    const vector=(p)=>{const {x,y,z}=toWorld(p);return camera.position.clone().set(x,y,z);};
    rig.place(vector({x:43,y:16,z:-75}),vector({x:12,y:6,z:0}));
  });
  await capture('sea');
  url.searchParams.set('walk','');
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app?.walker?.mode==='eyes');
  const trace=[];
  // Drive the real walker's public input step, never assign its pose. The entry
  // and exit additionally go through real key events and the frame loop.
  const way=async (name,points)=>{
    const result=await page.evaluate(async ({name,points})=>{
      const {toLocal,toWorld}=await import('/src/scene/objects/castle/layout.js');
      const w=window.app.walker.walker,state=w.state;
      const samples=[];
      for(const [x,z,height] of points) {
        let stop=0;
        for(let i=0;i<1000;i++) {
          const p=toLocal(state), d=Math.hypot(x-p.x,z-p.z);
          if(d<.003) { samples.push(p); if(height!=null&&Math.abs(height-p.y)>.03) throw Error(`${name}: unexpected height ${JSON.stringify(p)} expected ${height}`);break; }
          const target=toWorld({x,y:0,z});
          const yaw=Math.atan2(target.x-state.x,target.z-state.z);
          const look={yaw:yaw-state.yaw,pitch:0};
          const old=state.y;
          const moved=w.step(Math.min(.035,d/2.2),{forward:1,look});
          if(state.swim||state.flight||state.jump.y>.001||Math.abs(old-state.y)>.2) throw Error(`${name}: unexpected movement ${JSON.stringify(toLocal(state))}`);
          stop=moved<1e-5?stop+1:0;
          if(stop>=4||i===999) throw Error(`${name}: stalled at ${JSON.stringify(toLocal(state))} toward ${x},${z}`);
        }
      }
      return samples;
    },{name,points:points.map(([x,z,y])=>[...planPoint(x,z),y])});
    trace.push({name,points:result});
    console.log(JSON.stringify({name,last:result.at(-1),waypoints:result.length}));
  };
  const byKey=async (key,z,less)=>{
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({z,less,site})=>{
        const state=window.app.walker.state;
        const p=Math.sin(site.yaw)*(state.x-site.x)+Math.cos(site.yaw)*(state.z-site.z);
        return less?p<z:p>z;
      },{z,less,site:SITE},{timeout:19000});
    } catch (error) {
      const state=await page.evaluate(async()=>{
        const {toLocal}=await import('/src/scene/objects/castle/layout.js');
        const {state,mode}=window.app.walker;
        return {...toLocal(state),yaw:state.yaw,mode};
      });
      throw new Error(`${key} did not reach z=${z}: ${JSON.stringify(state)}`,{cause:error});
    } finally {await page.keyboard.up(key);}
  };
  await page.locator('body > canvas').first().focus();
  await byKey('KeyW',planPoint(12,9.5)[1],true);
  await way('P1-court',[[12,9,0]]);
  await capture('P1-court');
  const a=TOWERS[0], b=TOWERS[1];
  const towerDoor=(t,dir)=>{
    const dx=t.door[0]-t.x,dz=t.door[1]-t.z, l=Math.hypot(dx,dz);
    const d=t.r-.175+dir*.62;
    return [t.x+dx/l*d,t.z+dz/l*d];
  };
  const stair=(t)=>{
    const lane=(PLAN.divider+PLAN.flightWidth)/2;
    const p=(u,v)=>[t.x+u,t.z+t.stair*v];
    return [p(-lane,3.12),p(-lane,-2),p(lane,-2),p(lane,3.12)];
  };
  const linkA=(y)=>[[8,5,y],[5.3,5.25,y],towerDoor(a,1),towerDoor(a,-1),[2.70,4.62,y]];
  const linkB=(y)=>[[16,13,y],[18.7,12.75,y],towerDoor(b,1),towerDoor(b,-1),[21.30,13.38,y]];
  const spanA=stair(a), spanB=stair(b);
  const loop=async (level,y)=>{
    const corners=[[6.9,5,y],[17.1,5,y],[17.1,13,y],[6.9,13,y]];
    await way(`${level}: обидва напрями`,[...corners,corners[0],...corners.slice(1).reverse(),corners[0]]);
  };
  await way('P1 north aisle',[[12,5,0]]);
  await loop('P1',0);
  await way('P1→T-A',[[12,5,0],...linkA(0),spanA[3]]);
  await way('T-A: P1→P0',[...spanA].reverse());
  await capture('P0');
  await way('P0 north aisle',[...linkA(-3.6).reverse()]);
  await loop('P0',-3.6);
  await way('P0→T-A',linkA(-3.6));
  for(const n of [0,1,2,3]) await way(`T-A: P${n}→P${n+1}`,spanA);
  for(const n of [4,3,2,1]) await way(`T-A: P${n}→P${n-1}`,[...spanA].reverse());
  await way('T-A: P0→P1',spanA);
  await way('T-A: P1→P2',spanA);
  await capture('T-A-upper');
  await way('P2 north aisle',[...linkA(3.6).reverse()]);
  await loop('P2',3.6);
  await way('P2→T-B',[[17.1,5,3.6],[17.1,13,3.6],...linkB(3.6),spanB[0]]);
  await capture('P2-gallery');
  await way('T-B: P2→P3',spanB);
  await way('P3-terrace',[...linkB(7.2).reverse(),[12,13,7.2]]);
  await capture('P3-terrace');
  await way('P3 west aisle',[[6.9,13,7.2],[6.9,5,7.2]]);
  await loop('P3',7.2);
  await way('P3→T-A',[...linkA(7.2),spanA[0]]);
  await way('T-A: P3→P4',spanA);
  await capture('P4-T-A');
  await way('T-A: P4→P3',[...spanA].reverse());
  await way('P3→T-B',[...linkA(7.2).reverse(),[12,5,7.2],[17.1,5,7.2],[17.1,13,7.2],...linkB(7.2),spanB[0]]);
  await way('T-B: P3→P4',spanB);
  await capture('P4-T-B');
  for(const n of [4,3,2,1]) await way(`T-B: P${n}→P${n-1}`,[...spanB].reverse());
  for(const n of [0,1,2,3]) await way(`T-B: P${n}→P${n+1}`,spanB);
  for(const n of [4,3,2]) await way(`T-B: P${n}→P${n-1}`,[...spanB].reverse());
  await way('T-B P1 landing',[spanB[3]]);
  await way('T-B→P1-portal',[...linkB(0).reverse(),[12,13,0],[12,17,0]]);
  await page.evaluate(yaw=>{
    const w=window.app.walker.walker;
    w.step(0,{look:{yaw:yaw-w.state.yaw,pitch:0}});
  },SITE.yaw);
  await byKey('KeyW',36.3,false);
  const returned=await page.evaluate(async()=>{
    const {toLocal}=await import('/src/scene/objects/castle/layout.js');
    const state=window.app.walker.state;
    return {...toLocal(state),swim:!!state.swim,ground:window.app.ground(state.x,state.z).height};
  });
  assert.ok(!returned.swim && Math.abs(returned.y+SITE.y-returned.ground)<.01, JSON.stringify(returned));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({segments:trace.length,waypoints:trace.flatMap(t=>t.points).length,returned,errors,seconds:(performance.now()-started)/1000}));
} finally { await browser.close(); }
