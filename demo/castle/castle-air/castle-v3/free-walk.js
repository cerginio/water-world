import { miters } from './mass.js';
import { inPoly } from './plan.js';
import { solidsOf } from './views.js';

const CELL = 4, RADIUS = .19, STEP = .32, DROP = .40, HEIGHT = 1.85;
const GRAVITY = 11.5, JUMP = 5.3, EPS = .00001;
const cell = x => Math.floor(x / CELL);
const key = (x, z) => `${x},${z}`;
function grid(){
  const map = new Map();
  return {
    add(points, value, pad = 0){
      const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
      for (let x = cell(Math.min(...xs) - pad); x <= cell(Math.max(...xs) + pad); x++)
        for (let z = cell(Math.min(...zs) - pad); z <= cell(Math.max(...zs) + pad); z++){
          const k = key(x,z);
          if (!map.has(k)) map.set(k, []);
          map.get(k).push(value);
        }
    },
    get: (x,z) => map.get(key(cell(x), cell(z))) ?? [],
  };
}
function triangle(a, b, c){
  const u = b[0]-a[0], v = c[0]-a[0], w = b[2]-a[2], q = c[2]-a[2], det = u*q-v*w;
  return (x,z) => {
    if (Math.abs(det) < 1e-8) return;
    const s = ((x-a[0])*q-(z-a[2])*v)/det, t = ((z-a[2])*u-(x-a[0])*w)/det;
    if (Math.min(s,t,1-s-t) >= -1e-6) return a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]);
  };
}

// Render the same triangles that supply support at a green/gray seam.
export function createWalkTerrain(height){
  const surfaces=grid(), quads=[], step=2.5;
  for (let x=-115;x<115;x+=step) for (let z=-55;z<180;z+=step){
    const corners=[[x,z],[x,z+step],[x+step,z+step],[x+step,z]];
    const top=corners.map(([a,b])=>[a,height(a,b)-.06,b]);
    if (top.reduce((sum,p)=>sum+p[1],0)<-.04) continue;
    quads.push(top);
    for (const pts of [[top[0],top[1],top[2]],[top[0],top[2],top[3]]])
      surfaces.add(pts.map(p=>[p[0],p[2]]),triangle(...pts));
  }
  return {quads,height(x,z){
    for(const f of surfaces.get(x,z)){ const y=f(x,z); if(y!==undefined) return y; }
  }};
}

// Same mitred deck tops, treads, and slab holes as the rendered mass model.
// Neighbouring storeys must never be treated as the current floor.
export function createWalkWorld(model, terrainHeight){
  const floors = grid(), walls = grid(), ceilings = grid();
  function quad(a,b,c,d){
    for (const pts of [[a,b,c],[a,c,d]]){
      const P=pts.map(p=>[p[0],p[2]]), top=triangle(...pts);
      floors.add(P,top); ceilings.add(P,{top,thickness:.25});
    }
  }
  for (const {top} of model.steps) quad(...top);
  for (const {top} of model.turns ?? []) quad(...top);
  for (const {a,b,w} of model.strips){
    const dx = b[0]-a[0], dz = b[2]-a[2], len = Math.hypot(dx,dz);
    if (len < 1e-6) continue;
    const ox = -dz*w/(2*len), oz = dx*w/(2*len);
    quad([a[0]+ox,a[1],a[2]+oz],[b[0]+ox,b[1],b[2]+oz],[b[0]-ox,b[1],b[2]-oz],[a[0]-ox,a[1],a[2]-oz]);
  }
  for (const {deck,w} of model.ways){
    const m = miters(deck);
    const p = (i,s) => [deck[i][0]+m[i][0]*w*s/2,deck[i][1],deck[i][2]+m[i][1]*w*s/2];
    for (let i=0;i+1<deck.length;i++) quad(p(i,1),p(i+1,1),p(i+1,-1),p(i,-1));
  }
  const solids = solidsOf(model);
  for (const s of solids.slabs){
    const {P,y0,y1,holes} = s;
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    const cut = holes.map(([a,b,c,d]) => [Math.max(a,Math.min(...xs)+.05),Math.max(b,Math.min(...zs)+.05),Math.min(c,Math.max(...xs)-.05),Math.min(d,Math.max(...zs)-.05)]);
    const inside = (x,z) => inPoly(x,z,P) && !cut.some(([a,b,c,d]) => c-a>.1 && d-b>.1 && x>a && x<c && z>b && z<d);
    floors.add(P, (x,z) => inside(x,z) ? y1 : undefined);
    ceilings.add(P, {space:s.space,kind:s.kind,y0,y1,inside});
  }
  for (const {space,t} of solids.tris){
    const y = triangle(...t);
    ceilings.add(t.map(p=>[p[0],p[2]]), { space,kind:'pitched-roof',height:y });
  }
  for (const w of solids.boxes){
    const [x,z] = w.a;
    walls.add([w.a,[x+w.ux*w.len,z+w.uz*w.len]], w, w.t/2+RADIUS);
  }
  function wallSpan(w,x,z){
    const dx=x-w.a[0], dz=z-w.a[1], u=dx*w.ux+dz*w.uz, v=Math.abs(dz*w.ux-dx*w.uz);
    if (Math.hypot(Math.max(-u,0,u-w.len),Math.max(v-w.t/2,0))>=RADIUS) return;
    if (!w.grade) return [w.y0,w.y1];
    const [start,end,bottom,top]=w.grade;
    const base=start+(end-start)*Math.max(0,Math.min(1,u/w.len));
    return [base+bottom,base+top];
  }
  function blocked(x,y,z,feetClearance=STEP){
    for (const w of walls.get(x,z)){
      const span=wallSpan(w,x,z);
      if (span && y+HEIGHT>span[0]+EPS && y+feetClearance<span[1]-EPS) return w;
    }
    return ceilings.get(x,z).find(s => {
      if (s.top){
        const h=s.top(x,z);
        // Walking can step onto low treads, but not through a ledge at waist height.
        return h>y+feetClearance+EPS && h-s.thickness<y+(feetClearance ? 1.35 : HEIGHT)-EPS;
      }
      if (s.height){ const h=s.height(x,z); return h > y+feetClearance+EPS && h < y+HEIGHT-EPS; }
      return y+HEIGHT>s.y0+EPS && y+feetClearance<s.y1-EPS && s.inside(x,z);
    });
  }
  function supports(x,z,includeTerrain,includeCaps=false){
    const levels=floors.get(x,z).map(f=>f(x,z)).filter(Number.isFinite);
    const g=includeTerrain ? terrainHeight(x,z) : undefined;
    if (g>.1) levels.push(g);
    if (includeCaps){
      for (const w of walls.get(x,z)){ const span=wallSpan(w,x,z); if(span) levels.push(span[1]); }
      for (const s of ceilings.get(x,z)){ const h=s.height?.(x,z); if(Number.isFinite(h)) levels.push(h); }
    }
    return levels.sort((a,b)=>b-a);
  }
  // Don't pull a walker out of a buried room. On the surface, fairly
  // consider both terrain and masonry instead of hiding one at the seam.
  const aboveTerrain=(x,y,z)=>!(terrainHeight(x,z)>y+.06);
  function stepAt(y,a,b){
    const g=terrainHeight(a,b);
    const valid=h=>h>=y-DROP && h<=y+STEP && !blocked(a,h,b);
    // Keep an accessible tread/deck as the walking surface where the
    // terrain intersects it. An inaccessible or lower deck isn't a veto.
    const h=supports(a,b,false,true).find(valid) ?? (g>.1 && valid(g) ? g : undefined);
    return h===undefined ? null : [a,h,b];
  }
  function advance(p,dx,dz){
    const [x,y,z]=p;
    if (!(dx || dz)) return p;
    const next = (a,b) => stepAt(y,a,b);
    return next(x+dx,z+dz) ?? (dx ? next(x+dx,z) : null) ?? (dz ? next(x,z+dz) : null) ?? p;
  }
  function tick(state,dx,dz,dt,jump){
    if (dt<=0) return state;
    const n=Math.max(1,Math.ceil(dt*120),Math.ceil(Math.hypot(dx,dz)/.055));
    const t=dt/n, a=dx/n, b=dz/n;
    let {feet:[x,y,z],vy,grounded}=state;
    if (jump && grounded){ vy=JUMP; grounded=false; }
    for (let i=0;i<n;i++){
      if (grounded){
        if (!(a || b)) continue;
        const step=stepAt(y,x+a,z+b);
        if (step){ [x,y,z]=step; continue; }
      }
      const above=aboveTerrain(x,y,z);
      const clear=(u,v)=>{
        if (blocked(u,y,v,0)) return false;
        if (!(terrainHeight(u,v)>y+.06)) return true;
        // A buried floor can continue beneath the hill, but leaving its
        // footprint into higher dirt mustn't start a fall through the island.
        return !above && supports(u,v,false).some(h=>h<=y+EPS && h>=y-1.3);
      };
      // An open edge isn't a wall: follow the requested movement and fall.
      for (const [u,v] of [[x+a,z+b],[x+a,z],[x,z+b]]){
        if (u===x && v===z) continue;
        const step=grounded && stepAt(y,u,v);
        if (step){ [x,y,z]=step; break; }
        if (!clear(u,v)) continue;
        x=u; z=v; grounded=false;
        break;
      }
      if (grounded) continue;
      const nextY=y+vy*t-.5*GRAVITY*t*t;
      vy-=GRAVITY*t;
      if(nextY<=y){
        const landing=supports(x,z,above,true).find(h=>h<=y+(above && h===terrainHeight(x,z) ? .06 : EPS) && h>=nextY-EPS && !blocked(x,h,z,0));
        if(landing!==undefined){ y=landing; vy=0; grounded=true; continue; }
      }
      if(blocked(x,nextY,z,0)){
        if(nextY>y) vy=0; // hit the underside of an overhang
      } else y=nextY;
    }
    return {feet:[x,y,z],vy,grounded};
  }
  return {advance,tick, inspect(x,y,z){
    return floors.get(x,z).map(f=>f(x,z)).filter(Number.isFinite).map(h=>[h,Math.abs(y-h)<.8?blocked(x,h,z):undefined]);
  }};
}

export function moveWalker(world, p, dx, dz){
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075));
  for (let i=0;i<steps;i++) p=world.advance(p,dx/steps,dz/steps);
  return p;
}
