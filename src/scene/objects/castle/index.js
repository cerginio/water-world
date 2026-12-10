import * as THREE from 'three';
import { castleLayout, PLAN, SITE, planPoint, toLocal, toWorld } from './layout.js';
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

function prism(part, positions, edgeMaterial=undefined) {
  const poly=part.poly;
  for(let i=1;i<poly.length-1;i++) {
    for(const k of [0,i,i+1]) {const [x,z]=poly[k]; positions.push(x,part.at(x,z),z);}
    for(const k of [0,i+1,i]) {const [x,z]=poly[k]; positions.push(x,part.bottom(x,z),z);}
  }
  for(let i=0;i<poly.length;i++) {
    const [x,z]=poly[i],[u,v]=poly[(i+1)%poly.length];
    const a=[x,part.at(x,z),z],b=[u,part.at(u,v),v],c=[u,part.bottom(u,v),v],d=[x,part.bottom(x,z),z];
    const out=edgeMaterial?.edge===i?edgeMaterial.positions:positions;
    out.push(...a,...c,...b,...a,...d,...c);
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
  for(const p of solids) prism(p,buffer(p.kind==='foundation'?'foundation':p.kind==='ramp'?'stairs':'paving'));
  const addPrism=(part,kind,outside=undefined)=>prism(part,buffer(kind),
    outside&&{edge:outside.edge,positions:buffer(outside.kind)});
  for(const w of layout.walls) {
    const {poly,y,top}=w;
    prism({poly,at:()=>top,bottom:()=>y},buffer(wallFinish(w)));
  }
  addArchitecture(layout,buffer,addPrism);
  const interior=castleInterior(), palette={...CASTLE_PALETTE,...INTERIOR_PALETTE};
  for(const part of interior) addPrism(part,part.kind);
  for(const [kind,positions] of buffers) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals();
    const [color,roughness]=palette[kind];
    const mat=new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
    if(kind==='amber') { mat.emissive.setHex(0xff9f40); mat.emissiveIntensity=.58; }
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name=`castle-${kind}`;
    // Exterior accents are visual only, even when a caller raycasts the scene.
    if(kind.startsWith('facade')) mesh.raycast=()=>{};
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
