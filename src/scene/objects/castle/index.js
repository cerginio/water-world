import * as THREE from 'three';
import { castleLayout, PLAN, SITE, TOWERS, planPoint, toLocal, toWorld } from './layout.js';
import { addArchitecture, CASTLE_PALETTE, wallFinish } from './architecture.js';
import { castleInterior, castleLights, INTERIOR_PALETTE, studioTarget } from './interior.js';

const EPS = 1e-6;
const UP = Object.freeze({ x:0,y:1,z:0 });
const HEADROOM = 2.2;

export function previewSpawn() {
  const {x,z}=toWorld({x:PLAN.width/2,y:0,z:PLAN.approachEnd+2});
  return {x,z,yaw:SITE.yaw-Math.PI};
}

export function previewShot() {
  const [x,z]=planPoint(20,7);
  return { camera:toWorld({x:20,y:12,z:65}), target:toWorld({x,y:5,z}) };
}

function covers(part,x,z) {
  const [a,b,c,d]=part.bounds;
  if(x<a-EPS||x>b+EPS||z<c-EPS||z>d+EPS) return false;
  let positive=false,negative=false;
  for(let i=0;i<part.poly.length;i++) {
    const [u,v]=part.poly[i], [s,t]=part.poly[(i+1)%part.poly.length];
    const cross=(s-u)*(z-v)-(t-v)*(x-u);
    positive ||= cross>EPS;
    negative ||= cross< -EPS;
    if(positive&&negative) return false;
  }
  return true;
}

// Stair top is stepped for rendering. The corresponding foot support is the ramp
// through the nosings; the small tread overhang never increases the step height.
export function castleSolids(surfaces) {
  return surfaces.flatMap(part=>{
    if(part.kind!=='ramp') return [part];
    const [a,b,c,d]=part.bounds;
    return Array.from({length:PLAN.steps},(_,i)=>{
      const z=c+(d-c)*i/PLAN.steps, q=c+(d-c)*(i+1)/PLAN.steps;
      const top=Math.max(part.at(a,z),part.at(a,q));
      return { ...part,poly:[[a,z],[b,z],[b,q],[a,q]],bounds:[a,b,z,q],at:()=>top,bottom:()=>top-PLAN.slab };
    });
  });
}

const distanceToWall = (wall,x,z) => {
  if(covers(wall,x,z)) return 0;
  const {poly}=wall;
  let best=Infinity;
  for(let i=0;i<poly.length;i++) {
    const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length], dx=c-a,dz=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-a-dx*t,z-b-dz*t));
  }
  return best;
};

/** @param {ReturnType<typeof castleLayout>} layout
 * @param {ReturnType<typeof castleLayout>['surfaces']} solids
 * @param {(x:number,z:number)=>{height:number}|null} ground
 * @returns {import('../../../walker/groundWalk.js').WalkSupport} */
export function castleSupport(layout,solids,ground,interior=castleInterior()) {
  const floor=layout.surfaces.filter(p=>p.kind!=='foundation'&&p.kind!=='core');
  const foundation=solids.filter(p=>p.kind==='foundation');
  const columns = new Map();
  // Index once; a walking substep never scans unrelated floors or wing geometry.
  const cell=2;
  const key=(x,z)=>`${Math.floor(x/cell)},${Math.floor(z/cell)}`;
  /** @type {Map<string,{support:typeof floor, solids:typeof solids, walls:{bounds:number[],poly:number[][],y:number,top:number}[]}>} */
  const grid=columns;
  const put=(bounds,putPart)=>{
    for(let i=Math.floor((bounds[0]-.5)/cell);i<=Math.floor((bounds[1]+.5)/cell);i++) {
      for(let j=Math.floor((bounds[2]-.5)/cell);j<=Math.floor((bounds[3]+.5)/cell);j++) {
        const k=`${i},${j}`;
        if(!grid.has(k)) grid.set(k,{support:[],solids:[],walls:[]});
        putPart(grid.get(k));
      }
    }
  };
  for(const p of floor) put(p.bounds,c=>c.support.push(p));
  for(const p of solids) put(p.bounds,c=>c.solids.push(p));
  for(const w of layout.walls) put(w.bounds,c=>c.walls.push(w));
  for(const p of interior) if(p.solid) put(p.bounds,c=>c.walls.push(p));
  const foot=(p,tolerance)=>{
    /** @type {(typeof floor)[number] | undefined} */
    let best;
    for (const s of grid.get(key(p.x,p.z))?.support ?? []) {
      if (!covers(s,p.x,p.z)) continue;
      const delta=Math.abs(s.at(p.x,p.z)-p.y);
      if (delta<=tolerance) { best=s; tolerance=delta; }
    }
    return best;
  };
  const blocked=(p,r)=>{
    const bucket=grid.get(key(p.x,p.z));
    if(!bucket) return false;
    if(bucket.walls.some(w=>w.top>p.y+EPS && w.y<p.y+HEADROOM-EPS && distanceToWall(w,p.x,p.z)<r-EPS)) return true;
    for(const s of bucket.solids) {
      if(s.kind==='foundation') continue;
      // Radius samples at the body perimeter, plus centre. Check low ceilings from
      // the actual slab/stair solids, not a second hand-authored collision shape.
      for(let i=-1;i<8;i++) {
        const x=p.x+(i<0?0:r*Math.cos(i*Math.PI/4)), z=p.z+(i<0?0:r*Math.sin(i*Math.PI/4));
        if(!covers(s,x,z)) continue;
        const low=s.bottom(x,z);
        if(low>p.y+.181 && low<p.y+HEADROOM-EPS) return true;
      }
    }
    return false;
  };
  return (from,to,radius)=>{
    const a=toLocal(from), b=toLocal(to);
    if(!grid.has(key(b.x,b.z))&&!grid.has(key(a.x,a.z))) return undefined;
    const current=foot(a,.015);
    const delta=Math.hypot(b.x-a.x,b.z-a.z);
    const candidate=foot({...b,y:a.y}, .015+delta*(PLAN.rise/2/PLAN.run));
    if(!current) {
      // The ground can only join the structure at the dry, grade-matched ramp toe.
      if(candidate?.kind!=='approach'||b.z<PLAN.approachEnd-.35) {
        const col=grid.get(key(b.x,b.z));
        if (col?.solids.some(p=>p.kind==='foundation'&&covers(p,b.x,b.z)) &&
            !foundation.some(p=>covers(p,a.x,a.z))) return null;
        return undefined;
      }
    } else if(!candidate) {
      if(current.kind==='approach'&&a.z>=PLAN.approachEnd-.3&&b.z>=PLAN.approachEnd-.3) {
        const g=ground(to.x,to.z);
        if(g&&g.height>=0&&Math.abs(g.height-from.y)<.2) return undefined;
      }
      return null;
    }
    if(!candidate) return undefined;
    const p={...b,y:candidate.at(b.x,b.z)};
    if(blocked(p,radius)) return null;
    return {...toWorld(p),normal:UP};
  };
}

function quadSide(out,a,b,bottomA,bottomB=bottomA) {
  const c=[b[0],bottomB,b[2]],d=[a[0],bottomA,a[2]];
  out.push(...a,...c,...b,...a,...d,...c);
}

function prism(part, positions, edgeMaterial=undefined, side=undefined) {
  const poly=part.poly;
  for(let i=1;i<poly.length-1;i++) {
    for(const k of [0,i,i+1]) {const [x,z]=poly[k]; positions.push(x,part.at(x,z),z);}
    for(const k of [0,i+1,i]) {const [x,z]=poly[k]; positions.push(x,part.bottom(x,z),z);}
  }
  for(let i=0;i<poly.length;i++) {
    const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length];
    const a=[x,part.at(x,z),z],b=[u,part.at(u,v),v],bottom=part.bottom(x,z);
    if(side) {side(a,b,bottom); continue;}
    quadSide(edgeMaterial?.edge===i?edgeMaterial.positions:positions,a,b,bottom,part.bottom(u,v));
  }
}

// Color the existing vertical face in place: the masonry is coplanar,
// non-overlapping tessellation, not a second skin or a wider foundation.
const plinthStones=[0xa99a85,0xb4a38c,0xa59580,0xaf9e87,0xb9a68e].map(hex=>new THREE.Color(hex));
const plinthMortar=new THREE.Color(0x958672);
function masonryFace(positions,colors,a,b,base) {
  const axis=Math.abs(b[0]-a[0])>=Math.abs(b[2]-a[2])?0:2;
  const lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
  const length=hi-lo;
  if(length<1e-8) return;
  const ascending=b[axis]>a[axis];
  const point=(u,y)=>{
    const t=(u-a[axis])/(b[axis]-a[axis]);
    return [a[0]+(b[0]-a[0])*t,y,a[2]+(b[2]-a[2])*t];
  };
  const quad=(l,r,bottom,top,color)=>{
    if(r-l<1e-8||top-bottom<1e-8) return;
    const s=ascending?l:r,t=ascending?r:l;
    const p=point(s,top), q=point(t,top), m=point(t,bottom), n=point(s,bottom);
    positions.push(...p,...m,...q,...p,...n,...m);
    for(let i=0;i<6;i++) colors.push(color.r,color.g,color.b);
  };
  const course=.80, width=2.15;
  for(let row=0,top=a[1];top>base+1e-8;row++,top-=course) {
    const bottom=Math.max(base,top-course), bed=Math.min(top,bottom+.035);
    quad(lo,hi,bottom,bed,plinthMortar);
    const shift=(row%2)*width/2;
    for(let col=Math.floor((lo-shift)/width);col*width+shift<hi;col++) {
      const start=col*width+shift,l=Math.max(lo,start),r=Math.min(hi,start+width);
      const joint=Math.min(r,Math.max(l,start+width-.045));
      const n=plinthStones.length, i=((col*7+row*3)%n+n)%n;
      quad(l,joint,bed,top,plinthStones[i]);
      quad(joint,r,bed,top,plinthMortar);
    }
  }
}

/** @param {(x:number,z:number)=>{height:number}|null} ground */
export function buildCastle(ground) {
  const layout=castleLayout(ground), solids=castleSolids(layout.surfaces);
  const group=new THREE.Group();
  group.name='safe-space-castle-graybox';
  group.position.set(SITE.x,SITE.y,SITE.z);
  group.rotation.y=SITE.yaw;
  const buffers=new Map();
  const buffer=(kind)=>{ if(!buffers.has(kind)) buffers.set(kind,[]); return buffers.get(kind); };
  const stoneColors=[], foundation=solids.filter(p=>p.kind==='foundation');
  for(const p of solids) {
    if(p.kind==='foundation') prism(p,buffer('foundation'),undefined,(a,b,base)=>{
      const masonry=(l,r)=>masonryFace(buffer('plinthStone'),stoneColors,l,r,base);
      if(Math.abs(a[2]-b[2])>1e-8) {masonry(a,b); return;}
      // Across a sweep seam, only tile the exposed portions. Retain the
      // original coplanar faces on covered portions without tessellating them.
      const z=a[2], lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]),forward=b[0]>a[0];
      const covered=foundation.filter(q=>q!==p).flatMap(q=>{
        const edge=q.poly.filter(v=>Math.abs(v[1]-z)<1e-8);
        if(edge.length!==2) return [];
        const l=Math.max(lo,Math.min(edge[0][0],edge[1][0]));
        const r=Math.min(hi,Math.max(edge[0][0],edge[1][0]));
        return r-l>1e-8?[[l,r]]:[];
      }).sort((u,v)=>u[0]-v[0]);
      const part=(l,r,visible)=>{
        if(r-l<=1e-8) return;
        const s=[forward?l:r,a[1],z],t=[forward?r:l,a[1],z];
        if(visible) masonry(s,t);
        else quadSide(buffer('foundation'),s,t,base);
      };
      let x=lo;
      for(const [l,h] of covered) {part(x,l,true); part(Math.max(x,l),h,false); x=Math.max(x,h);}
      part(x,hi,true);
    });
    else prism(p,buffer(p.kind==='ramp'?'stairs':'paving'));
  }
  const addPrism=(part,kind,outside=undefined)=>prism(part,buffer(kind),
    outside&&{edge:outside.edge,positions:buffer(outside.kind)});
  for(const w of layout.walls) {
    const {id,a,b,poly,y,top}=w;
    const stone=buffer(wallFinish(w));
    const outer= /^P0-(north|south|west|east|T-[A-D])$/.test(id);
    if(!outer) {prism({poly,at:()=>top,bottom:()=>y},stone);continue;}
    const tower=TOWERS.find(t=>id===`P0-${t.id}`);
    const [x,z]=tower?planPoint(tower.x,tower.z):planPoint(PLAN.width/2,PLAN.depth/2);
    const inside=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);
    let edge=0;
    prism({poly,at:()=>top,bottom:()=>y},stone,undefined,(p,q,base)=>{
      if(edge++===(inside>0?2:0)) masonryFace(buffer('plinthStone'),stoneColors,p,q,base);
      else quadSide(stone,p,q,base);
    });
  }
  addArchitecture(layout,buffer,addPrism);
  const interior=castleInterior(), palette={...CASTLE_PALETTE,...INTERIOR_PALETTE,plinthStone:[0xffffff,.91]};
  for(const part of interior) addPrism(part,part.kind);
  // Non-interactive exterior accents share one opaque draw. Retain the exact
  // linear-sRGB tint per vertex and use a common matte stone roughness.
  const tintBatch=(target,kinds)=>{
    const colors=[];
    for(const [kind,positions] of buffers) {
      if(!kinds.includes(kind)) continue;
      const {r,g,b}=new THREE.Color(palette[kind][0]), merged=buffer(target);
      for(let i=0;i<positions.length;i+=3) {
        merged.push(positions[i],positions[i+1],positions[i+2]);
        colors.push(r,g,b);
      }
      buffers.delete(kind);
    }
    return colors;
  };
  const facadeColors=tintBatch('facadeAccents',['facadeIvory','facadeSand','facadeGold','facadeClay']);
  // The new chimney extends the bounds of the brick batch; draw the matte
  // brick, clay and firebox as one batch without touching furniture collisions.
  const ceramicColors=tintBatch('interiorCeramic',['brick','clay','soot']);
  for(const [kind,positions] of buffers) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals();
    const [color,roughness]=kind==='facadeAccents'?[0xffffff,.88]:kind==='interiorCeramic'?[0xffffff,.89]:palette[kind];
    const colors=kind==='plinthStone'?stoneColors:kind==='facadeAccents'?facadeColors:kind==='interiorCeramic'?ceramicColors:undefined;
    if(colors) geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mat=new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide,vertexColors:!!colors});
    if(kind==='amber') { mat.emissive.setHex(0xff9f40); mat.emissiveIntensity=.58; }
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name=`castle-${kind}`;
    // Exterior accents are visual only, even when a caller raycasts the scene.
    if(kind.startsWith('facade')||kind==='terraceStone') mesh.raycast=()=>{};
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  group.add(...castleLights());
  /** @type {import('../../../walker/groundWalk.js').WalkSupport | undefined} */
  let support=castleSupport(layout,solids,ground,interior);
  return {group,
    studioTarget: (holder)=>support ? studioTarget(holder) : undefined,
    /** @type {import('../../../walker/groundWalk.js').WalkSupport} */
    resolveWalk: (from,to,radius)=>support?.(from,to,radius),
    dispose(){
      if(!support) return;
      support=undefined;
      group.removeFromParent();
      for(const child of [...group.children]) {
        if(child instanceof THREE.Mesh) { child.geometry.dispose();child.material.dispose(); }
        if(child instanceof THREE.PointLight) child.dispose();
        group.remove(child);
      }
    },
  };
}
