import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { TOWERS, PLAN, SITE, planPoint } from '../../../src/scene/objects/castle/layout.js';
import { baselineReport, exterior, manifest, preset, profile } from './baseline-cv11.mjs';

const started=performance.now();
const baseline=process.argv.includes('--baseline');
const interior=baseline || process.argv.includes('--interior');
const base=process.env.TILES_URL ?? 'http://localhost:5199/';
assert.ok(process.env.TMPDIR, 'Set TMPDIR to the QA scratch directory');
const out=await mkdtemp(join(process.env.TMPDIR,baseline?'castle-cv11-':interior?'castle-c4-':'castle-c2-'));
console.log(JSON.stringify({out}));
const browser=await chromium.launch({channel:process.env.CASTLE_CHROME_CHANNEL||undefined,args:['--use-angle=d3d11']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  const url=new URL('?map=lagoon&castle-preview',base);
  const presets={}, profiles={};
  const capture=async (name)=>{
    if(baseline) presets[name]=await preset(page);
    await page.screenshot({path:join(out,`${name}.png`),timeout:12000});
  };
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
  let structure;
  if(baseline) {
    structure=await manifest(page,out);
    console.log(JSON.stringify({structure}));
    profiles.exterior=await profile(page);
    await exterior(page,capture);
    await page.evaluate(async()=>{
      const {toWorld}=await import('/src/scene/objects/castle/layout.js');
      const {rig,camera}=window.app;
      const vector=(p)=>{const {x,y,z}=toWorld(p);return camera.position.clone().set(x,y,z);};
      rig.place(vector({x:18,y:15,z:-24}),vector({x:12,y:8,z:-14.5}));
    });
    await capture('P1-chimney-exterior');
  }
  url.searchParams.set('walk','');
  if(interior) {
    url.searchParams.set('tiles','story-8-frames-hibrid');
    url.searchParams.set('minis','');
  }
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app?.walker?.mode==='eyes');
  const trace=[];
  const look=async (yaw,pitch=0)=>page.evaluate(({yaw,pitch,site})=>{
    const w=window.app.walker.walker;
    w.step(0,{look:{yaw:site+yaw-w.state.yaw,pitch:pitch-w.state.pitch}});
  },{yaw,pitch,site:SITE.yaw});
  const view=async(name,yaw,pitch)=>{await look(yaw,pitch); await capture(name);};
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
  if(interior) await look(-2.51,-.08);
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
  const outlook=async(t)=>{
    const side=-t.stair, y=3*PLAN.rise;
    const landing=t.stair===1?spanA[3]:spanB[3];
    const front=t.z+t.stair*3.53, outer=t.x+side*1.72;
    const path=[[landing[0],front,y],[outer,front,y],[outer,t.z,y]];
    await way(`P4 ${t.id} outlook`,path);
    await view(`P4-${t.id}-panorama`,side*Math.PI/2,-.035);
    await way(`P4 ${t.id} to landing`,[...path.slice(0,-1).reverse(),landing]);
  };
  const loop=async (level,y)=>{
    const corners=[[6.9,5,y],[17.1,5,y],[17.1,13,y],[6.9,13,y]];
    await way(`${level}: обидва напрями`,[...corners,corners[0],...corners.slice(1).reverse(),corners[0]]);
  };
  const towerRooms=async (level,y)=>{
    const [c,d]=TOWERS.filter(t=>!t.stair);
    for (const [t,x,z] of [[c,17.1,5],[d,6.9,13]]) {
      const outer=towerDoor(t,1), inner=towerDoor(t,-1);
      await way(`${level}-${t.id} room`,[[x,z,y],outer,inner,[t.x,t.z,y]]);
      await view(`${level}-${t.id}-room`,Math.atan2(t.x-x,t.z-z),-.07);
      await way(`${level}-${t.id} return`,[inner,outer,[x,z,y]]);
      if(t===c) await way(`${level} south aisle`,[[17.1,13,y]]);
    }
    await way(`${level} west aisle`,[[6.9,5,y]]);
  };
  // Enter each body room through the actual doorway, then return to the aisle.
  const rooms=async (level,y,done=[])=>{
    const doors=[['NW',9,5,9,2.7,Math.PI],['NE',15,5,15,2.7,Math.PI],
      ['W',6.9,9,4.7,9,-Math.PI/2],['E',17.1,9,19.5,9,Math.PI/2],
      ['SW',8.15,13,8.15,15.4,0],['SE',15.85,13,15.85,15.4,0]];
    const rim=[[6.9,5],[17.1,5],[17.1,13],[6.9,13]];
    for (const [i,names] of [['NW','NE'],['E'],['SW','SE'],['W']].entries()) {
      for (const [id,x,z,rx,rz,yaw] of doors.filter(([id])=>names.includes(id)&&!done.includes(id))) {
        await way(`${level}-${id} room`,[[x,z,y],[rx,rz,y]]);
        await view(`${level}-${id}-room`,yaw,-.07);
        await way(`${level}-${id} return`,[[x,z,y]]);
      }
      await way(`${level} inventory corner ${i+1}`,[[...rim[(i+1)%4],y]]);
    }
    await towerRooms(level,y);
  };
  await way('P1 north aisle',[[12,5,0]]);
  if(interior) {
    await way('P1 furnished rooms',[[9,5,0],[9,2.4,0]]);
    await view('P1-hearth',Math.PI,-.08);
    if(baseline) profiles.interior=await profile(page);
    await view('P1-hearth-NW',Math.atan2(6,-1.3),-.12);
    await way('P1 bedroom',[[9,5,0],[15,5,0],[15,2.55,0]]);
    await view('P1-bedroom',Math.PI,-.12);
    await view('P1-hearth-NE',Math.atan2(-6,-1.6),-.12);
    await way('P1 return to ring',[[15,5,0]]);
  }
  await loop('P1',0);
  if(baseline) await rooms('P1',0,['NW','NE']);
  await way('P1→T-A',[[12,5,0],...linkA(0),spanA[3]]);
  await way('T-A: P1→P0',[...spanA].reverse());
  await capture('P0');
  await way('P0 north aisle',[...linkA(-3.6).reverse()]);
  if(interior) {
    await view('P0-wayfinding',1.45,-.04);
    await way('P0 archive',[[9,5,-3.6],[9,2.15,-3.6]]);
    await view('P0-archive',Math.PI,-.1);
    await way('P0 return to ring',[[9,5,-3.6]]);
  }
  await loop('P0',-3.6);
  if(baseline) await rooms('P0',-3.6,['NW']);
  await way('P0→T-A',linkA(-3.6));
  for(const n of [0,1,2,3]) await way(`T-A: P${n}→P${n+1}`,spanA);
  for(const n of [4,3,2,1]) await way(`T-A: P${n}→P${n-1}`,[...spanA].reverse());
  await way('T-A: P0→P1',spanA);
  await way('T-A: P1→P2',spanA);
  await capture('T-A-upper');
  await way('P2 north aisle',[...linkA(3.6).reverse()]);
  await loop('P2',3.6);
  if(baseline) await rooms('P2',3.6,['E']);
  let artwork;
  if(interior) {
    // Fixture setup only: the action under test is the real G binding at the table.
    await page.waitForFunction(()=>window.app?.minis?.active);
    await page.evaluate(()=>{
      const {minis,walker}=window.app;
      if(!minis.take(minis.items[0].frameId,walker.state)) throw Error('Cannot prepare the story miniature');
    });
    await way('P2-studio',[[17.1,5,3.6],[17.1,9,3.6],[21,9,3.6],[21,8.85,3.6]]);
    await look(Math.PI,-.25);
    assert.equal(await page.evaluate(()=>window.app.miniHint()),'put');
    await page.keyboard.press('KeyG');
    await page.waitForFunction(()=>window.app.minis.items[0]?.mount?.id===-1);
    artwork=await page.evaluate(()=>{
      const {mount,root,frameId}=window.app.minis.items[0];
      return {id:mount.id,frameId,visible:root.visible,anchor:mount.position.toArray()};
    });
    assert.equal(artwork.visible,true);
    await capture('P2-studio');
    assert.equal(await page.evaluate(()=>window.app.miniHint()),'take');
    await page.keyboard.press('KeyG');
    await page.waitForFunction(()=>window.app.minis.carried===window.app.minis.items[0]);
    await page.keyboard.press('KeyB');
    await page.waitForFunction(()=>window.app.minis.packed.includes(window.app.minis.items[0]));
    await look(Math.PI);
    await way('P2 return to ring',[[21,9,3.6],[17.1,9,3.6]]);
  }
  await way('P2→T-B',[[17.1,5,3.6],[17.1,13,3.6],...linkB(3.6),spanB[0]]);
  await capture('P2-gallery');
  await way('T-B: P2→P3',spanB);
  await way('P3-terrace',[...linkB(7.2).reverse(),[12,13,7.2]]);
  await capture('P3-terrace');
  if(interior) {
    await way('P3 panoramic edge',[[12,16.9,7.2]]);
    await view('P3-panorama-island',0,-.045);
    await way('P3 chimney access',[[12,13,7.2],[17.1,13,7.2],[17.1,5,7.2],[12,5,7.2],[12,2.55,7.2]]);
    await view('P3-chimney-access',Math.PI,.05);
    await way('P3 north edge',[[11.1,2.55,7.2],[11.1,1.1,7.2],[12,1.1,7.2]]);
    await view('P3-panorama-sea',Math.PI,-.045);
    await way('P3 return to ring',[[11.1,1.1,7.2],[11.1,2.55,7.2],[12,5,7.2],[17.1,5,7.2],[17.1,13,7.2],[12,13,7.2]]);
  }
  await way('P3 west aisle',[[6.9,13,7.2],[6.9,5,7.2]]);
  await loop('P3',7.2);
  if(baseline) await towerRooms('P3',7.2);
  await way('P3→T-A',[...linkA(7.2),spanA[0]]);
  await way('T-A: P3→P4',spanA);
  await capture('P4-T-A');
  if(interior) await outlook(a);
  await way('T-A: P4→P3',[...spanA].reverse());
  await way('P3→T-B',[...linkA(7.2).reverse(),[12,5,7.2],[17.1,5,7.2],[17.1,13,7.2],...linkB(7.2),spanB[0]]);
  await way('T-B: P3→P4',spanB);
  await capture('P4-T-B');
  if(interior) await outlook(b);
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
  const summary={segments:trace.length,waypoints:trace.flatMap(t=>t.points).length,returned,artwork,errors,seconds:(performance.now()-started)/1000};
  if(baseline) await baselineReport(out,{...summary,structure,trace,presets,profiles});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(summary));
} finally { await browser.close(); }
