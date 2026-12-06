import { blocksWindow, wallFootprints } from './wallGeometry.js';

// Original C2 sketch grid. The walkable plan expands this grid horizontally,
// keeping floor heights, wall thicknesses and the avatar at their original scale.
export const PLAN_SCALE = 2;
export const PLAN = Object.freeze({ width: 24, depth: 18, rise: 3.6, slab: .28,
  wall: .45, partition: .18, guard: 1.15, court: [8, 16, 6, 12],
  door: 1.3, doorHeight: 2.2, portal: 2.4, portalHeight: 3.1, segments: 40,
  run: 2.7, landing: 1.3, flightWidth: 1.3, divider: .32, steps: 10,
  approachEnd: 36, approachWidth: 3 });
export const TOWERS = Object.freeze([
  { id: 'T-A', x: 1.5, z: 1.5, r: 4.65, door: [3.5, 4.1], stair: 1 },
  { id: 'T-B', x: 22.5, z: 16.5, r: 4.65, door: [20.5, 13.9], stair: -1 },
  { id: 'T-C', x: 22.5, z: 1.5, r: 3.3, door: [20.5, 4.1], stair: 0 },
  { id: 'T-D', x: 1.5, z: 16.5, r: 3.3, door: [3.5, 13.9], stair: 0 },
]);
const yaw = Math.atan2(-.932, .3624);
const portal = { x: 32.777, z: -165.725 };
export const SITE = Object.freeze({ x: portal.x-Math.cos(yaw)*PLAN.width/2-Math.sin(yaw)*PLAN.depth,
  y: 7.2, z: portal.z+Math.sin(yaw)*PLAN.width/2-Math.cos(yaw)*PLAN.depth, yaw });

/** Convert a sketch waypoint to real castle-local metres. */
export const planPoint = (x,z) => [PLAN.width/2+(x-PLAN.width/2)*PLAN_SCALE,
  PLAN.depth+(z-PLAN.depth)*PLAN_SCALE];
const rampPoint = (x,z) => [planPoint(x,z)[0],z];
export const toLocal = ({ x, y, z }) => {
  const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw);
  return { x: c * (x - SITE.x) - s * (z - SITE.z), y: y - SITE.y, z: s * (x - SITE.x) + c * (z - SITE.z) };
};
export const toWorld = ({ x, y, z }) => {
  const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw);
  return { x: SITE.x + c * x + s * z, y: SITE.y + y, z: SITE.z - s * x + c * z };
};

const P = PLAN;
const towerWall = .35;
const rear = P.run / 2 + P.landing;
const half = P.flightWidth + P.divider / 2;
const body = [0, P.width, 0, P.depth];
/** @param {number[]} bounds */
const rect = ([a, b, c, d]) => [[a,c], [b,c], [b,d], [a,d]];
const mix = (a,b,t) => a + (b-a)*t;
const holeOf = (t) => [t.x-half,t.x+half,t.z-rear,t.z+rear];
const angleOf = (t) => Math.atan2(t.door[1]-t.z, t.door[0]-t.x);
const polar = (t,r,a) => [t.x+r*Math.cos(a),t.z+r*Math.sin(a)];
const ring = (t,r) => Array.from({ length:P.segments }, (_,i) => polar(t,r,angleOf(t)+2*Math.PI*i/P.segments));
const towerOutline=(t,closed)=>{
  const a=angleOf(t),r=t.r-towerWall/2, step=2*Math.PI/P.segments;
  if(closed) return [...ring(t,r),polar(t,r,a+2*Math.PI)];
  const gap=Math.asin(P.door/2/r);
  return [a+gap,...Array.from({length:P.segments-1},(_,i)=>a+(i+1)*step)
    .filter(v=>v>a+gap&&v<a+2*Math.PI-gap),a+2*Math.PI-gap].map(v=>polar(t,r,v));
};
const extent = (poly) => [Math.min(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[1]))];

// A horizontal polygon may have a hole or overlap another footprint. Sweep Z strips,
// merging convex polygon slices and subtracting rectangular voids once, before rendering.
function floorCells(polys, holes) {
  const zs = new Set([...polys.flatMap(p=>p.map(q=>q[1])), ...holes.flatMap(h=>h.slice(2))]);
  const xs = [...holes.flatMap(h=>h.slice(0,2)),0,P.width];
  for (const poly of polys) for (let i=0;i<poly.length;i++) {
    const [a,c]=poly[i], [b,d]=poly[(i+1)%poly.length];
    for (const x of xs) if ((x-a)*(x-b)<0) zs.add(mix(c,d,(x-a)/(b-a)));
  }
  const edges = polys.map(poly => poly.map(([a,c],i) => {
    const [b,d]=poly[(i+1)%poly.length];
    return { c,d, at:(z)=>mix(a,b,(z-c)/(d-c)) };
  }));
  const cuts=[...zs].sort((a,b)=>a-b), cells=[];
  for (let i=1;i<cuts.length;i++) {
    const z0=cuts[i-1],z1=cuts[i],z=(z0+z1)/2;
    if (z1-z0<1e-8) continue;
    const slices=edges.flatMap(poly => {
      const ends=poly.filter(e=>(z-e.c)*(z-e.d)<0).map(e=>e.at).sort((a,b)=>a(z)-b(z));
      return ends.length===2 ? [ends] : [];
    }).sort((a,b)=>a[0](z)-b[0](z));
    const merged=[];
    for (const [left,right] of slices) {
      const last=merged.at(-1);
      if (!last || left(z)>last[1](z)+1e-8) merged.push([left,right]);
      else if (right(z)>last[1](z)) last[1]=right;
    }
    let spans=merged;
    for (const [a,b,c,d] of holes) if (z>c && z<d) {
      spans=spans.flatMap(([l,r]) => {
        if (b<=l(z) || a>=r(z)) return [[l,r]];
        return [...(l(z)<a?[[l,()=>a]]:[]),...(r(z)>b?[[()=>b,r]]:[])];
      });
    }
    for (const [a,b] of spans) cells.push([[a(z0),z0],[b(z0),z0],[b(z1),z1],[a(z1),z1]]);
  }
  return cells;
}

/** @param {(x:number,z:number)=>{height:number}|null} ground */
export function castleLayout(ground) {
  /** @type {{id:string,poly:number[][],bounds:number[], at:(x:number,z:number)=>number, bottom:(x:number,z:number)=>number, kind:string}[]} */
  const surfaces=[];
  /** @type {{id:string,a:number[],b:number[],thick:number,y:number,top:number}[]} */
  const walls=[];
  /** @type {{id:string, level:string, center:number[], width:number}[]} */
  const doors=[];
  /** @type {{a:number[],b:number[],y:number,top:number,thick:number}[]} */
  const windows=[];
  const windowHosts=new Map();
  /** @type {{a:number[],b:number[]}[]} */
  const arcades=[];
  const surface=(id, poly, at, bottom, kind='floor')=>surfaces.push({id,poly,bounds:extent(poly),at,bottom,kind});
  const slab=(id,poly,y,thick=Number(P.slab),kind='floor')=>surface(id,poly,()=>y,()=>y-thick,kind);
  const wall=(id,a,b,y,h,thick=Number(P.wall))=>walls.push({id,a,b,y,top:y+h,thick});
  const line=(id,a,b,y,h,thick,opening=null)=>{
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if (!opening) { wall(id,a,b,y,h,thick); return; }
    const { center, width, height, level }=opening;
    const t=((center[0]-a[0])*(b[0]-a[0])+(center[1]-a[1])*(b[1]-a[1]))/(len*len);
    const point=(v)=>[mix(a[0],b[0],v),mix(a[1],b[1],v)];
    const l=point(t-width/len/2),r=point(t+width/len/2);
    wall(id,a,l,y,h,thick); wall(id,r,b,y,h,thick);
    if(h>height) wall(`${id}-lintel`,l,r,y+height,h-height,thick);
    doors.push({id,level,center,width});
  };

  const shell=(a,b,id,y,h,opening=null)=>{
    const axis=a[0]===b[0]?1:0, fixed=1-axis;
    const cuts=[a[axis],b[axis]];
    const excluded=TOWERS.flatMap(t=>{
      const outline=towerOutline(t,false), crossings=[];
      for(let j=0;j<outline.length;j++) {
        const p=outline[j],q=outline[(j+1)%outline.length], d=q[fixed]-p[fixed];
        if(Math.abs(d)<1e-8) continue;
        const u=(a[fixed]-p[fixed])/d;
        if(u>=0&&u<=1) crossings.push(mix(p[axis],q[axis],u));
      }
      if(crossings.length<2) return [];
      const l=Math.min(...crossings),r=Math.max(...crossings);
      for(const q of [l,r]) if(q>a[axis]&&q<b[axis]) cuts.push(q);
      return [[l,r]];
    });
    cuts.sort((p,q)=>p-q);
    for(let i=1;i<cuts.length;i++) {
      const l=cuts[i-1],r=cuts[i],m=(l+r)/2;
      if(excluded.some(([p,q])=>m>p&&m<q)) continue;
      const point=(v)=>axis?[a[0],v]:[v,a[1]];
      const door=opening&&opening.center[axis]>l&&opening.center[axis]<r?opening:null;
      line(id,point(l),point(r),y,h,P.wall,door);
      if(!door&&y>=0&&h!==P.guard&&r-l>=2.8) windowHosts.set(walls.at(-1),false);
    }
  };
  const envelope=(id,polys,holes,y,thick,kind)=>floorCells(polys,holes).forEach(poly=>slab(id,poly,y,thick,kind));
  const rings=TOWERS.map(t=>ring(t,t.r));
  const stairs=TOWERS.filter(t=>t.stair);
  const graph={};
  const connect=(a,b)=>{ (graph[a]??=[]).push(b); (graph[b]??=[]).push(a); };
  connect('island','P1'); connect('P1','P1-court');
  envelope('plinth',[rect(body),...rings],[], -P.rise-P.slab,4,'foundation');
  for(let n=0;n<5;n++) {
    const y=(n-1)*P.rise, level=`P${n}`, h=n===3?P.guard:P.rise-P.slab;
    if(n<4) {
      const holes=stairs.map(holeOf);
      if(n!==1) holes.push(P.court);
      envelope(level,[rect(body),...rings],holes,y,P.slab,'floor');
      const [x0,x1,z0,z1]=P.court;
      const edges=[[[x0,z0],[x1,z0]],[[x0,z1],[x1,z1]],[[x0,z0],[x0,z1]],[[x1,z0],[x1,z1]]];
      if(n!==1) for(const [a,b] of edges) wall(`${level}-court`,a,b,y,n===0?h:P.guard,P.partition);
      // P0 core carries the courtyard above; no walkable surface in the core.
      if(n===0) slab('P0-core',rect(P.court),-P.slab,P.rise-P.slab,'core');
      if(n===1) {
        // Three open bays per side; the centre bays align with the existing
        // south approach and north aisle. Shared corner piers are placed once.
        const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
        const pier=.56;
        for(let i=0;i<corners.length;i++) {
          const a=corners[i], b=corners[(i+1)%corners.length];
          const bay=(j)=>[mix(a[0],b[0],j/3),mix(a[1],b[1],j/3)];
          for(let j=0;j<3;j++) {
            const p=bay(j);
            wall('P1-arcade-pier',[p[0]-pier/4,p[1]],[p[0]+pier/4,p[1]],y,h,pier);
            arcades.push({a:p,b:bay(j+1)});
          }
        }
        connect('P1-south','P1-court');
        connect('P1','P1-south');
      }
      shell([0,0],[24,0],`${level}-north`,y,h);
      shell([0,18],[24,18],`${level}-south`,y,h,n===1?{center:[12,18],width:P.portal,height:P.portalHeight,level}:null);
      shell([0,0],[0,18],`${level}-west`,y,h);
      shell([24,0],[24,18],`${level}-east`,y,h);
      if(n<3) {
        const rooms=[
          ['NW',[5.8,3.8],[12,3.8],[9,3.8]], ['NE',[12,3.8],[18.2,3.8],[15,3.8]],
          ['W',[5.8,6],[5.8,12],[5.8,9]], ['E',[18.2,6],[18.2,12],[18.2,9]],
          ['SW',[5.8,14.2],[10.5,14.2],[8.15,14.2]], ['SE',[13.5,14.2],[18.2,14.2],[15.85,14.2]],
        ];
        for(const [name,a,b,center] of rooms) {
          const id=`${level}-${name}`;
          line(id,a,b,y,h,P.partition,{level,center,width:P.door,height:P.doorHeight}); connect(level,id);
        }
        for(const [a,b] of [[[12,0],[12,3.8]],[[5.8,0],[5.8,3.8]],[[18.2,0],[18.2,3.8]],
          [[0,6],[5.8,6]],[[0,12],[5.8,12]],[[18.2,6],[24,6]],[[18.2,12],[24,12]],
          [[10.5,14.2],[10.5,18]],[[13.5,14.2],[13.5,18]],[[5.8,14.2],[5.8,18]],[[18.2,14.2],[18.2,18]]]) {
          wall(`${level}-partition`,a,b,y,h,P.partition);
        }
      }
    }
    for(const t of TOWERS) {
      if(n===4 && !t.stair) continue;
      const id=`${level}-${t.id}`;
      if(n===4) envelope(id,[ring(t,t.r)],[holeOf(t)],y,P.slab,'floor');
      else connect(level,id);
      const a=angleOf(t),outline=towerOutline(t,n===4);
      const towerH=n===4?P.guard:P.rise-P.slab;
      for(let i=1;i<outline.length;i++) {
        const left=outline[i-1],right=outline[i];
        const angle=Math.atan2((left[1]+right[1])/2-t.z,(left[0]+right[0])/2-t.x);
        wall(id,left,right,y,towerH,towerWall);
        if(n>0&&n<4&&(!t.stair||n<3)&&Math.cos(angle-a)<-.55&&i%4===0) windowHosts.set(walls.at(-1),true);
      }
      if(n<4) {
        const l=outline.at(-1),b=outline[0];
        doors.push({id,level,center:[(l[0]+b[0])/2,(l[1]+b[1])/2],width:P.door});
        if(towerH>P.doorHeight) wall(`${id}-lintel`,l,b,y+P.doorHeight,towerH-P.doorHeight,towerWall);
      }
      if(!t.stair) continue;
      const point=(u,v)=>[t.x+u,t.z+t.stair*v];
      const area=(u0,u1,v0,v1)=>[point(u0,v0),point(u1,v0),point(u1,v1),point(u0,v1)];
      const k=P.run/2, gap=P.divider/2;
      if(n>0) slab(`${id}-upper`,area(gap,half,k,rear),y);
      if(n<4) {
        slab(`${id}-lower`,area(-half,-gap,k,rear),y);
        slab(`${id}-turn`,area(-half,half,-rear,-k),y+P.rise/2);
        const ramp=(left,right,dir,base)=>{
          const height=(_x,z)=>base+(k+(z-t.z)*t.stair*dir)/P.run*P.rise/2;
          surface(`${id}-ramp-${dir}`,area(left,right,-k,k),height,(x,z)=>height(x,z)-P.slab,'ramp');
        };
        ramp(-half,-gap,-1,y); ramp(gap,half,1,y+P.rise/2);
        for(let i=0;i<P.steps;i++) {
          const v=-k+P.run*i/P.steps, q=v+P.run/P.steps;
          wall(`${id}-stair-rail`,point(-gap,v),point(-gap,q),y+(k-q)/P.run*P.rise/2,P.guard+.18,.08);
          wall(`${id}-stair-rail`,point(gap,v),point(gap,q),y+P.rise/2+(k+v)/P.run*P.rise/2,P.guard+.18,.08);
        }
        connect(id,`P${n+1}-${t.id}`);
      }
      // Protect the slab opening; only the assigned landing(s) open on its front.
      for(const [u,v,w,q] of [[-half,-rear,-half,rear],[half,-rear,half,rear],[-half,-rear,half,-rear]]) wall(`${id}-well`,point(u,v),point(w,q),y,P.guard,P.partition);
      if(n===0||n===4) wall(`${id}-well-front`,point(n===0?-gap:-half,rear),point(n===0?half:gap,rear),y,P.guard,P.partition);
      else wall(`${id}-well-front`,point(-gap,rear),point(gap,rear),y,P.guard,.08);
    }
  }
  const approach = [12-P.approachWidth/2,12+P.approachWidth/2,P.depth,P.approachEnd];
  const foot=toWorld({x:12,y:0,z:P.approachEnd});
  const end=(ground(foot.x,foot.z)?.height ?? 0)-SITE.y;
  const slope=(_x,z)=>mix(0,end,(z-P.depth)/(P.approachEnd-P.depth));
  surface('approach',rect(approach),slope,(x,z)=>slope(x,z)-P.slab,'approach');
  for(const x of approach.slice(0,2)) for(let z=P.depth;z<P.approachEnd-1;z++) {
    wall('approach-rail',[x,z],[x,z+1],slope(x,z+1),P.guard,.16);
  }
  const unscaleX=x=>P.width/2+(x-P.width/2)/PLAN_SCALE;
  const scaledSurfaces=surfaces.map(part=>{
    const map=part.kind==='approach'?rampPoint:planPoint;
    const poly=part.poly.map(([x,z])=>map(x,z));
    const unscaleZ=z=>part.kind==='approach'?z:P.depth+(z-P.depth)/PLAN_SCALE;
    return {...part,poly,bounds:extent(poly),at:(x,z)=>part.at(unscaleX(x),unscaleZ(z)),
      bottom:(x,z)=>part.bottom(unscaleX(x),unscaleZ(z))};
  });
  const runs=walls.map(w=>{
    const map=w.id==='approach-rail'?rampPoint:planPoint;
    return {...w,a:map(w.a[0],w.a[1]),b:map(w.b[0],w.b[1])};
  });
  const scaledWalls=runs.flatMap((w,i)=>{
    if(!windowHosts.has(walls[i])) return [w];
    const round=windowHosts.get(walls[i]),d=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);
    const point=u=>[mix(w.a[0],w.b[0],u/d),mix(w.a[1],w.b[1],u/d)];
    const count=round?1:Math.floor(d/5.6), width=round?d-.54:1.8;
    if(width<.35) return [w];
    const sill=w.y+1.15,head=w.y+2.55;
    const relevant=runs.filter(other=>other!==w&&other.top>sill&&other.y<head);
    const cuts=[];
    for(let j=0;j<count;j++) for(const shift of round?[0]:[0,-.8,.8,-1.45,1.45]) {
      const left=d/count*(j+.5)+shift-width/2,right=left+width;
      if(left<.27-1e-7||right>d-.27+1e-7||left<(cuts.at(-1)?.[1]??-.48)+.48) continue;
      if(relevant.some(other=>blocksWindow(point(left),point(right),other))) continue;
      cuts.push([left,right]);break;
    }
    const parts=[];
    let start=0;
    for(const [left,right] of cuts) {
      const a=point(left),b=point(right);
      parts.push({...w,a:point(start),b:a},{...w,a,b,top:sill},{...w,id:`${w.id}-window-head`,a,b,y:head});
      windows.push({a,b,y:sill,top:head,thick:w.thick});
      start=right;
    }
    parts.push({...w,a:point(start)});
    return parts;
  });
  const outline=wallFootprints(scaledWalls);
  const scaleEdge=(a,b)=>({a:planPoint(a[0],a[1]),b:planPoint(b[0],b[1])});
  return {surfaces:scaledSurfaces,walls:scaledWalls.map((w,i)=>({...w,poly:outline[i],bounds:extent(outline[i])})),
    windows,arcades:arcades.map(({a,b})=>scaleEdge(a,b)),
    doors:doors.map(d=>({...d,center:planPoint(d.center[0],d.center[1]),width:d.width*PLAN_SCALE})),graph};
}
