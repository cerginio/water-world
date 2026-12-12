import assert from 'node:assert/strict';
import * as plan from './plan.js';
import { buildMassModel, routePoints, sampleRoute } from './mass.js';
import { createWalkWorld, createWalkTerrain, moveWalker } from './free-walk.js';
const terrain=createWalkTerrain(plan.groundH);
const model = buildMassModel(plan), world = createWalkWorld(model, terrain.height);
const stand=feet=>({feet,vy:0,grounded:true});
const routes = [
  ['@island','gate','court','hall','table','porch','hearth','cellar','vault'],
  ['garden','falls','grotto','terrace'],
  ['gate','court','cloister','court','mill','niche','well','secret'],
];
let failures = 0;
for (const ids of routes) for (const route of [ids,ids.slice().reverse()]){
  let p;
  for (let i=1;i<route.length;i++){
    const a=route[i-1], b=route[i];
    const link=plan.LINKS.find(l=>l.a===a && l.b===b || l.a===b && l.b===a);
    assert.ok(link,`${a} → ${b}: missing link`);
    const points=routePoints(link,model.byId); if (link.a!==a) points.reverse();
    const samples=sampleRoute(points,.06);
    p ??= stand(samples[0]);
    let fail;
    for (const [x,y,z] of samples){
      p=world.tick(p,x-p.feet[0],z-p.feet[2],.06/3.2,false);
      const vertical=link.turnLandings ? 1.15 : .45; // flat landing deviates from the guided slope
      if (Math.hypot(x-p.feet[0],z-p.feet[2])>.25 || Math.abs(y-p.feet[1])>vertical || (link.turnLandings && !p.grounded)){ fail={expected:[x,y,z],actual:p, terrain:terrain.height(x,z), support:world.inspect(x,y,z)}; break; }
    }
    console.log(`${a} → ${b}:`,fail ? JSON.stringify(fail) : 'OK');
    if (fail){ failures++; p=null; } // continue collecting independent failures
  }
}
assert.equal(failures,0);

const slab=(P,y1)=>({P,y0:y1-.3,y1,holes:[]});
const square=[[0,0],[4,0],[4,4],[0,4]], empty={steps:[],strips:[],ways:[],posts:[],roofs:[]};
const wall={a:[2,0],b:[2,4],t:.4,y0:10,y1:13};
const fixture=createWalkWorld({...empty,walls:[wall],slabs:[slab(square,10),slab(square,15)]},()=>0);
const stopped=moveWalker(fixture,[1,10,2],2,0);
assert.ok(stopped[0]>1.5 && stopped[0]<1.62,'wall did not stop movement at body radius');
const edge=moveWalker(fixture,[1,10,2],0,4);
assert.ok(edge[2]>3.8 && edge[2]<=4 && edge[1]===10,'left the supported floor or changed storey');
const gap=createWalkWorld({...empty,walls:[],slabs:[slab(square,10),slab(square,15)]},()=>0);
const through=moveWalker(gap,[1,10,2],2,0);
assert.ok(Math.hypot(through[0]-3,through[1]-10,through[2]-2)<1e-8,'opening must remain traversable');
console.log('Wall, unsupported edge and stacked-floor fixture: OK');

const drive=(world,p,dx,dz,frames,jump=false)=>{
  for(let i=0;i<frames;i++) p=world.tick(p,dx/60,dz/60,1/60,jump && i===0);
  return p;
};
const [a,b]=model.ways.find(w=>w.link==='gate→court').deck;
const vx=b[0]-a[0], vz=b[2]-a[2], len=Math.hypot(vx,vz);
for(const [fraction,side] of [[.1,1],[.35,1],[.55,-1],[.75,-1],[.98,-1]]){
  const start=[a[0]+vx*fraction,a[1]+(b[1]-a[1])*fraction,a[2]+vz*fraction];
  const out=drive(world,stand(start),-3.2*vz/len*side,3.2*vx/len*side,56);
  const landed=drive(world,out,0,0,75);
  const [x,y,z]=landed.feet;
  assert.ok(Math.hypot(x-start[0],z-start[2])>2.6 && landed.grounded && y>=terrain.height(x,z)-.12,`ramp side ${fraction}/${side}: ${JSON.stringify(landed)}`);
}
const end=[a[0]+vx*.9,a[1]+(b[1]-a[1])*.9,a[2]+vz*.9];
const across=(side,jump)=>drive(world,drive(world,stand(end),-3.2*vz/len*side,3.2*vx/len*side,56,jump),0,0,75);
const fromEnd=({feet})=>Math.hypot(feet[0]-end[0],feet[2]-end[2]);
assert.ok(fromEnd(across(-1,false))<.6,'the low wall must not disappear');
const overWall=across(-1,true), ontoHill=across(1,true), atHill=across(1,false);
assert.ok(fromEnd(overWall)>2.6 && overWall.grounded && overWall.feet[1]<end[1],'jump over the low wall onto the court');
assert.ok(fromEnd(ontoHill)>2.6 && ontoHill.grounded && ontoHill.feet[1]>end[1],'jump up onto the hill');
assert.ok(fromEnd(atHill)<1.2 && atHill.grounded,'walking into the high embankment must not fall through it');
const low=10, high=10.95;
const treadWorld=createWalkWorld({...empty,walls:[],slabs:[],steps:[{
  top:[[2,high,0],[4,high,0],[4,high,4],[2,high,4]],
}]},()=>low);
const before=drive(treadWorld,stand([1.45,low,2]),3.2,0,42);
assert.ok(before.feet[0]<2 && before.grounded,'a half-height tread should require a jump');
const jumped=drive(treadWorld,stand([1.45,low,2]),3.2,0,36,true);
const onTread=drive(treadWorld,jumped,0,0,45);
assert.ok(onTread.feet[0]>2.5 && onTread.feet[1]===high && onTread.grounded,JSON.stringify(onTread));
const dropped=drive(treadWorld,stand([2.35,high,2]),-3.2,0,30);
assert.ok(dropped.feet[0]<1 && !dropped.grounded,JSON.stringify(dropped));
assert.equal(drive(treadWorld,dropped,0,0,30).feet[1],low);
const jumpedDown=drive(treadWorld,stand([2.35,high,2]),-3.2,0,30,true);
assert.ok(jumpedDown.feet[0]<1 && !jumpedDown.grounded);
assert.equal(drive(treadWorld,jumpedDown,0,0,70).feet[1],low);
const headroom=createWalkWorld({...empty,walls:[],slabs:[{...slab(square,12.35),y0:12}]},()=>low);
const headHit=drive(headroom,stand([1,low,2]),0,0,15,true);
assert.ok(headHit.feet[1]<10.151,'jump crossed a low ceiling');
assert.equal(drive(headroom,headHit,0,0,50).feet[1],low);
console.log('Ramp-side transitions ×5, ramp-to-court wall and hill jumps, 0.95 m tread jump, drop and low ceiling: OK');
