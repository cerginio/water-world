import { describe, expect, it } from 'vitest';
import { Color, Group, Raycaster, Vector3 } from 'three';
import { MAPS } from '../../../src/scene/maps.js';
import { buildTerrain } from '../../../src/scene/terrainGeometry.js';
import { TerrainContact } from '../../../src/scene/TerrainContact.js';
import { lagoonDecor } from '../../../src/scene/lagoonDecor.js';
import { castleLayout, PLAN, PLAN_SCALE, SITE, TOWERS, planPoint, toLocal, toWorld } from '../../../src/scene/objects/castle/layout.js';
import { buildCastle, castleSolids, castleSupport } from '../../../src/scene/objects/castle/index.js';
import { addArchitecture, CASTLE_PALETTE } from '../../../src/scene/objects/castle/architecture.js';
import { HEARTH, STUDIO, castleInterior, studioTarget } from '../../../src/scene/objects/castle/interior.js';
import { walkOnGround } from '../../../src/walker/groundWalk.js';

const ground=()=>({height:.2,normal:{x:0,y:1,z:0}});
const layout=castleLayout(ground);
const support=castleSupport(layout,castleSolids(layout.surfaces),ground);
const world={ground,resolveWalk:support,moveOnSheet:(p,d)=>({...p,x:p.x+d.x,z:p.z+d.z})};
const radius=.255;
const coord=(x,z)=>{const [u,v]=planPoint(x,z);return {x:u,z:z>PLAN.depth&&x===12?z:v};};
const at=(x,y,z)=>toWorld({...coord(x,z),y});
const check=(x,y,z)=>support(at(x,y,z),at(x,y,z),radius);

const walk=(pose,points,w=world)=>{
  const trace=[];
  for(const {x,z} of points) {
    const target=toWorld({x,y:0,z});
    pose=walkOnGround(pose,{x:target.x-pose.x,z:target.z-pose.z},w);
    const p=toLocal(pose);
    expect(Math.hypot(p.x-x,p.z-z),`target ${x},${z}; stopped at ${JSON.stringify(p)}`).toBeLessThan(.001);
    trace.push(p);
  }
  return {pose,trace};
};

describe('C2 castle',()=>{
  it('keeps canonical coordinates, distinct openings, and a connected layout graph',()=>{
    const p=toLocal(at(12,-3.6,18));
    expect(p.x).toBeCloseTo(12); expect(p.y).toBeCloseTo(-3.6); expect(p.z).toBeCloseTo(18);
    const ids=layout.doors.map(d=>d.id);
    expect(ids).toHaveLength(35); expect(new Set(ids).size).toBe(ids.length);
    expect(layout.doors.find(d=>d.id==='P1-south')).toMatchObject({center:[12,18],width:4.8});
    expect(layout.doors.filter(d=>d.id!=='P1-south').every(d=>d.width===2.6)).toBe(true);
    const ramp=layout.surfaces.find(s=>s.id==='approach');
    expect(ramp.bounds).toEqual([9,15,18,36]);
    const queue=['P1'],seen=new Set(queue);
    for (const id of queue) for (const next of layout.graph[id]) if(!seen.has(next)) {seen.add(next);queue.push(next);}
    expect(seen.size).toBe(Object.keys(layout.graph).length);
    expect(layout.graph['P4-T-A']).toEqual(['P3-T-A']);
    expect(layout.graph['P4-T-B']).toEqual(['P3-T-B']);
  });
  it('selects each stacked floor by pose and rejects the courtyard edge',()=>{
    for (const y of [-3.6,0,3.6,7.2]) expect(check(12,y,5)?.y).toBeCloseTo(y+SITE.y);
    expect(check(12,0,9)?.y).toBeCloseTo(SITE.y);
    for (const y of [3.6,7.2]) {
      expect(check(12,y,9)).toBeUndefined();
      expect(support(at(12,y,5.76),at(12,y,5.88),radius)).toBeNull();
    }
  });
  it('walks out and back through the same portal and rejects the adjacent wall',()=>{
    const {pose,trace}=walk(at(12,.2-SITE.y,37),[coord(12,9),coord(12,37)]);
    expect(trace[0].y).toBeCloseTo(0); expect(pose.y).toBeCloseTo(.2);
    expect(support(at(13.45,0,17.65),at(13.45,0,17.8),radius)).toBeNull();
  });
  it('crosses all internal door openings at avatar width and loops both ways on P0–P3',()=>{
    for (const door of layout.doors.filter(d=>d.id!=='P1-south')) {
      const {id,level,center:[x,z]}=door, y=(Number(level[1])-1)*PLAN.rise;
      const tower=TOWERS.find(t=>id===`${level}-${t.id}`);
      const [tx,tz]=tower?planPoint(tower.x,tower.z):[x,z];
      const dx=tower?x-tx:/(?:-W|-E)$/.test(id)?1:0;
      const dz=tower?z-tz:dx?0:1;
      const length=Math.hypot(dx,dz), u=dx/length,v=dz/length;
      for (const offset of [-.7,0,.7]) {
        const p={x:x-u*.48-v*offset,z:z-v*.48+u*offset};
        const q={x:x+u*.48-v*offset,z:z+v*.48+u*offset};
        walk(toWorld({...p,y}),[q,p]);
      }
    }
    const ring=[coord(17.1,5),coord(17.1,13),coord(6.9,13),coord(6.9,5)];
    for(const y of [-3.6,0,3.6,7.2]) {
      const start=at(6.9,y,5);
      walk(start,ring);walk(start,[...ring].reverse().slice(1).concat(ring.at(-1)));
    }
  });
  for(const t of TOWERS.filter(t=>t.stair)) it(`walks ${t.id} P0→P4→P0 at full capsule width and 2.2 m clearance`,()=>{
    const p=(u,v)=>coord(t.x+u,t.z+t.stair*v);
    const lane=(PLAN.divider+PLAN.flightWidth)/2;
    const points=[p(-lane,3.12),p(-lane,-2),p(lane,-2),p(lane,3.12)];
    expect(layout.surfaces.filter(s=>s.kind==='ramp').every(s=>Math.abs(s.bounds[1]-s.bounds[0]-2.6)<1e-8)).toBe(true);
    let pose=toWorld({...points[0],y:-3.6});
    for(let i=0;i<4;i++) {
      const next=walk(pose,points);
      expect(next.trace[1].y).toBeCloseTo((i-1)*PLAN.rise+PLAN.rise/2);
      expect(next.trace[3].y).toBeCloseTo(i*PLAN.rise);
      pose=next.pose;
    }
    for(let i=3;i>=0;i--) {
      pose=walk(pose,[...points].reverse()).pose;
      expect(toLocal(pose).y).toBeCloseTo((i-1)*PLAN.rise);
    }
  });
  it('mounts meshes and releases geometry/materials when disposed',()=>{
    const castle=buildCastle(ground);
    const meshes=castle.group.children.filter(child=>child.isMesh);
    const lights=castle.group.children.filter(child=>child.isPointLight);
    const count=meshes.length;
    expect(count).toBeGreaterThan(0);
    expect(new Set(meshes.map(mesh=>mesh.name)).size).toBe(count);
    let disposed=0;
    for(const mesh of meshes) {
      expect([...mesh.geometry.attributes.position.array].every(Number.isFinite)).toBe(true);
      mesh.geometry.addEventListener('dispose',()=>disposed++);
      mesh.material.addEventListener('dispose',()=>disposed++);
    }
    expect(lights.map(light=>light.name)).toEqual(['castle-warm-P0-0','castle-warm-P0-1','castle-warm-P1-2','castle-warm-P2-3']);
    expect(lights).toHaveLength(4);
    for(const light of lights) {
      expect(light.castShadow).toBe(false);
      light.addEventListener('dispose',()=>disposed++);
    }
    castle.dispose(); expect(disposed).toBe(2*count+lights.length); expect(castle.group.children).toHaveLength(0);
  });
  it('detaches the root and invalidates retained collision callbacks on every dispose',()=>{
    const scene=new Group(), unrelated=new Group();
    scene.add(unrelated);
    const p=at(12,0,9), blocked=at(13.45,0,17.8), from=at(13.45,0,17.65);
    for(let i=0;i<3;i++) {
      const castle=buildCastle(ground), resolve=castle.resolveWalk;
      scene.add(castle.group);
      expect(resolve(p,p,radius)?.y).toBeCloseTo(SITE.y);
      expect(resolve(from,blocked,radius)).toBeNull();
      castle.dispose();
      castle.dispose();
      expect(resolve(p,p,radius)).toBeUndefined();
      expect(resolve(from,blocked,radius)).toBeUndefined();
      expect(scene.children).toEqual([unrelated]);
    }
  });
  it('clears lagoon terrain at P0 and reaches the toe on the rendered terrain',()=>{
    const map=MAPS.lagoon,{geometry,heightMap}=buildTerrain(map.heightAt);
    const contact=new TerrainContact(geometry,geometry.parameters.width), real=(x,z)=>contact.at(x,z);
    try {
      const data=castleLayout(real),resolveWalk=castleSupport(data,castleSolids(data.surfaces),real);
      const actual={...world,ground:real,resolveWalk};
      const deck=data.surfaces.filter(p=>p.kind==='floor'&&p.id.startsWith('P0'));
      const clear=(q)=>{
        const p=at(q[0],0,q[1]);
        return real(p.x,p.z).height;
      };
      for(const part of deck) for (const q of part.poly) expect(clear(q)).toBeLessThan(SITE.y-PLAN.rise-PLAN.slab);
      const decor=lagoonDecor(map.heightAt);
      const overlaps=(x,z)=>deck.some(({bounds:[l,r,n,s]})=>x>l&&x<r&&z>n&&z<s);
      expect(decor.palms.map(toLocal).filter(({x,z})=>overlaps(x,z))).toEqual([]);
      const spawn=at(12,0,38);
      spawn.y=real(spawn.x,spawn.z).height;
      const {pose}=walk(spawn,[coord(12,9),coord(12,38)],actual);
      expect(pose.y).toBeCloseTo(spawn.y);
    } finally {contact.texture.dispose();geometry.dispose();heightMap.dispose();}
  });
});

describe('C4 interior',()=>{
  it('leaves room approaches and the garden cross open while blocking the actual furniture',()=>{
    const routes=[
      [-3.6,[[9,5],[9,2.1]]],
      [0,[[9,5],[9,2.4]]], [0,[[15,5],[15,2.55]]],
      [0,[[12,13],[12,5],[12,9],[6.9,9],[17.1,9]]],
      [3.6,[[17.1,9],[21,9],[21,8.65]]],
    ];
    for (const [y,[[x,z],...points]] of routes) walk(at(x,y,z),points.map(([u,v])=>coord(u,v)));
    const [x,z]=planPoint(STUDIO.x,STUDIO.z);
    for(const dx of [-1.12,0,1.12]) {
      const start=toWorld({x:x+dx,y:3.6,z:z+1.25});
      expect(support(start,toWorld({x:x+dx,y:3.6,z:z+.7}),radius)).toBeNull();
    }
    expect(check(9.55,0,7.3)?.y).toBeCloseTo(SITE.y);
    for (const side of [-1,1]) expect(check(HEARTH.x+side*.3,0,HEARTH.z+.455)).toBeNull();
  });

  it('keeps both doorways clear and gives both hearths a shared internal stack approachable from P3',()=>{
    const pieces=castleInterior(), [x,z]=planPoint(HEARTH.x,HEARTH.z), [,north]=planPoint(0,0), [,south]=planPoint(12,3.8);
    const hits=(part,[a,b,c,d])=>part.bounds[0]<b&&part.bounds[1]>a&&part.bounds[2]<d&&part.bounds[3]>c;
    const [cl,cn]=planPoint(8,6),[cr,cs]=planPoint(16,12);
    const atP1=pieces.filter(p=>p.solid&&p.y<PLAN.rise&&p.top>0);
    expect(atP1.filter(p=>hits(p,[cl,cr,cn,cs]))).toEqual([]);
    for (const id of ['P1-NW','P1-NE']) {
      const door=layout.doors.find(d=>d.id===id);
      expect(atP1.filter(p=>hits(p,[door.center[0]-door.width/2,door.center[0]+door.width/2,z,south+.4]))).toEqual([]);
    }
    for (const y of [0,PLAN.rise]) expect(layout.walls.some(w=>w.a[0]===x&&w.b[0]===x&&
      w.y===y&&w.a[1]<z-1.26&&w.b[1]>z+1.26)).toBe(true);
    const aprons=atP1.filter(p=>p.kind==='brick'&&p.y===0);
    expect(aprons).toHaveLength(2);
    expect(aprons[0].bounds[1]).toBeCloseTo(x-PLAN.partition/2);
    expect(aprons[1].bounds[0]).toBeCloseTo(x+PLAN.partition/2);
    for (const p of aprons) expect((p.bounds[2]+p.bounds[3])/2).toBeCloseTo(z);
    const roof=2*PLAN.rise;
    const stack=pieces.find(p=>p.kind==='brick'&&p.y===roof);
    expect(stack).toBeDefined();
    expect((stack.bounds[0]+stack.bounds[1])/2).toBeCloseTo(x);
    expect((stack.bounds[2]+stack.bounds[3])/2).toBeCloseTo((north+south)/2,0);
    expect(pieces.filter(p=>p.kind==='soot'&&p.y>roof)).toHaveLength(2);
    expect(check(HEARTH.x,roof,HEARTH.z)).toBeNull();
    walk(at(12,roof,5),[[12,2.55],[11.1,2.55],[11.1,1.1],[12,1.1]].map(([u,v])=>coord(u,v)));
  });

  it('offers the existing shelf contract only from the worktop side on P2',()=>{
    const holder={...at(STUDIO.x,3.6,8.85),yaw:SITE.yaw+Math.PI};
    const mount=studioTarget(holder);
    expect(mount?.id).toBeLessThan(0); // independent of vault slot IDs
    expect(mount?.onShelf).toBe(true);
    expect(mount?.position.y).toBeCloseTo(SITE.y+3.6+STUDIO.height+.022);
    for(const wrong of [{...holder,y:holder.y-3.6},{...holder,yaw:SITE.yaw},
      {...holder,flight:true},{...holder,swim:true},{...at(STUDIO.x,3.6,7.45),yaw:SITE.yaw},
      {...at(STUDIO.x+1.6,3.6,8.85),yaw:holder.yaw}]) expect(studioTarget(wrong)).toBeNull();
  });
});

describe('C3 architecture in the rendered geometry',()=>{
  const withRays=(fn,geometryOnly=false)=>{
    const castle=buildCastle(ground);
    castle.group.updateMatrixWorld(true);
    const vector=([x,y,z])=>{const p=toWorld({x,y,z});return new Vector3(p.x,p.y,p.z);};
    const hits=(start,end)=>{
      const origin=vector(start), direction=vector(end).sub(origin);
      const ray=new Raycaster(origin,direction.clone().normalize(),0,direction.length());
      if(!geometryOnly) return ray.intersectObjects(castle.group.children);
      // The clearance gate must see all actual triangles, including those
      // deliberately excluded from app raycasts for interaction.
      return castle.group.children.filter(m=>m.isMesh).flatMap(m=>{
        if(!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const localRay=ray.ray.clone().applyMatrix4(m.matrixWorld.clone().invert());
        // Bound this to the actual ray segment; a bay at P2 does not need
        // to traverse the foundation batch several floors below it.
        const boxHit=localRay.intersectBox(m.geometry.boundingBox,new Vector3());
        if(!boxHit||(!m.geometry.boundingBox.containsPoint(localRay.origin)&&
          boxHit.applyMatrix4(m.matrixWorld).distanceToSquared(origin)>ray.far**2)) return [];
        const intersections=[];
        Object.getPrototypeOf(m).raycast.call(m,ray,intersections);
        return intersections;
      });
    };
    try {fn(hits);} finally {castle.dispose();}
  };

  it('keeps the portal and all 12 arcade bays open, with solid piers',()=>withRays(hits=>{
    for (const x of [9.61,12,14.39]) for(const y of [.025,.15,1.7,3.09]) {
      expect(hits([x,y,18.75],[x,y,17.4])).toHaveLength(0);
    }
    expect(layout.arcades).toHaveLength(12);
    for (const {a,b} of layout.arcades) {
      const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
      const nx=-dz/length, nz=dx/length;
      const across=(u,y)=>{
        const x=a[0]+u*dx/length, z=a[1]+u*dz/length;
        return [[x-.48*nx,y,z-.48*nz],[x+.48*nx,y,z+.48*nz]];
      };
      for (const u of [.56,length/2,length-.56]) {
        expect(hits(...across(u,2.2))).toHaveLength(0);
        const [p,q]=across(u,0).map(([x,,z])=>({x,y:0,z}));
        walk(toWorld(p),[q]);
      }
      expect(hits(...across(length/2,3.18)).length).toBeGreaterThan(0);
      const [x,z]=a;
      expect(support(toWorld({x,y:0,z}),toWorld({x,y:0,z}),radius)).toBeNull();
    }
  },true));

  it('keeps actual window openings above solid sills',()=>withRays(hits=>{
    expect(layout.windows.some(w=>w.y>PLAN.rise*2)).toBe(true);
    for(const {a,b,y,top} of layout.windows) {
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const dx=(b[1]-a[1])*.64/length,dz=(a[0]-b[0])*.64/length;
      const across=(h,u=0)=>{
        const px=x+(b[0]-a[0])*u,pz=z+(b[1]-a[1])*u;
        return hits([px-dx,h,pz-dz],[px+dx,h,pz+dz]);
      };
      const label=`window at ${x.toFixed(2)}, ${z.toFixed(2)} (sill ${y.toFixed(2)})`;
      for(const u of [-.49,-.40,0,.40,.49]) for(const h of [y+.018,(y+top)/2,top-.018]) {
        expect(across(h,u),label).toHaveLength(0);
      }
      expect(across(y-.25).length).toBeGreaterThan(0);
    }
  },true));

  it('keeps terrace details outside the walking edge and below the original cap',()=>{
    const castle=buildCastle(ground);
    try {
      const mesh=castle.group.getObjectByName('castle-terraceStone');
      const pos=mesh.geometry.getAttribute('position');
      const hosts=layout.walls.filter(w=>/^P3-(north|south|west|east)$|^P4-T-[AB]$/.test(w.id));
      const seen=new Set();
      expect(pos.count).toBeGreaterThan(0);
      for(let i=0;i<pos.count;i+=3) {
        const host=hosts.find(w=>{
          const t=TOWERS.find(t=>w.id===`P4-${t.id}`);
          const [cx,cz]=t?planPoint(t.x,t.z):planPoint(PLAN.width/2,PLAN.depth/2);
          const dx=w.b[0]-w.a[0],dz=w.b[1]-w.a[1],span=Math.hypot(dx,dz);
          const normal=(x,z)=>(dx*(z-w.a[1])-dz*(x-w.a[0]))/span;
          const outward=-Math.sign(normal(cx,cz));
          return [i,i+1,i+2].every(j=>{
            const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
            const u=(dx*(x-w.a[0])+dz*(z-w.a[1]))/span;
            const d=outward*normal(x,z)-w.thick/2;
            return u>0&&u<span&&d>=-.026&&d<=.106&&y>w.y&&y<w.top-.10;
          });
        });
        if(!host) throw Error(`Relief triangle ${i/3} leaves the outside of its guard`);
        seen.add(host.id);
      }
      expect(seen).toEqual(new Set(hosts.map(w=>w.id)));
    } finally {castle.dispose();}
  });

  it('keeps the colored plinth triangles on the old vertical foundation faces',()=>{
    const castle=buildCastle(ground);
    try {
      const mesh=castle.group.getObjectByName('castle-plinthStone');
      const pos=mesh.geometry.getAttribute('position');
      const colors=mesh.geometry.getAttribute('color');
      const foundation=castleSolids(layout.surfaces).filter(p=>p.kind==='foundation');
      const lowerWalls=layout.walls.filter(w=>/^P0-(north|south|west|east|T-[A-D])$/.test(w.id)).map(w=>{
        const t=TOWERS.find(t=>w.id===`P0-${t.id}`);
        const [x,z]=t?planPoint(t.x,t.z):planPoint(PLAN.width/2,PLAN.depth/2);
        const i=(w.b[0]-w.a[0])*(z-w.a[1])>(w.b[1]-w.a[1])*(x-w.a[0])?2:0;
        return {poly:w.poly.slice(i,i+2),at:()=>w.top,bottom:()=>w.y,lowerWall:true};
      });
      const sides=[...foundation,...lowerWalls].flatMap(p=>p.poly.map((a,i)=>{
        const b=p.poly[(i+1)%p.poly.length];
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        return {a,dx,dz,len,top:p.at(...a),bottom:p.bottom(...a),lowerWall:p.lowerWall};
      })).filter(s=>s.len>1e-8);
      const vertices=[new Vector3(),new Vector3(),new Vector3()];
      const normal=new Vector3(), edge=new Vector3();
      let area=0;
      expect(mesh.material.vertexColors).toBe(true);
      expect(colors.count).toBe(pos.count);
      for(let i=0;i<pos.count;i+=3) {
        vertices.forEach((v,j)=>v.fromBufferAttribute(pos,i+j));
        const [a,b,c]=vertices;
        normal.subVectors(b,a).cross(edge.subVectors(c,a));
        if(Math.abs(normal.y)>1e-5||!sides.some(({a,dx,dz,len,top,bottom})=>vertices.every(v=>{
          const u=((v.x-a[0])*dx+(v.z-a[1])*dz)/len;
          const d=((v.z-a[1])*dx-(v.x-a[0])*dz)/len;
          return u>=-1e-5&&u<=len+1e-5&&Math.abs(d)<1e-5&&v.y<=top+1e-5&&v.y>=bottom-1e-5;
        }))) throw Error(`Plinth triangle ${i/3} leaves the existing foundation face`);
        area+=normal.length()/2;
      }
      expect(area).toBeGreaterThan(500);
      // Internal strip seams should not be tessellated: the warm material
      // covers just the outside of the existing swept footprint.
      expect(area).toBeLessThan(sides.reduce((sum,s)=>sum+s.len*(s.top-s.bottom)*(s.lowerWall?.5:.25),0));
      castle.group.updateMatrixWorld(true);
      for(const [x,z,u,v] of [[12,-28,12,-16],[12,26,12,17],[-17,0,-10,0],[41,0,34,0]]) {
        const v3=(x,z)=>{const p=toWorld({x,y:-4.41,z});return new Vector3(p.x,p.y,p.z);};
        const origin=v3(x,z), delta=v3(u,v).sub(origin);
        expect(new Raycaster(origin,delta.clone().normalize(),0,delta.length()).intersectObject(mesh).length).toBeGreaterThan(0);
      }
    } finally {castle.dispose();}
  });

  it('draws facade accents in one mesh without dropping triangles or tints',()=>{
    const castle=buildCastle(ground);
    try {
      const source=new Map();
      const buffer=kind=>{
        if(!source.has(kind)) source.set(kind,[]);
        return source.get(kind);
      };
      addArchitecture(layout,buffer,({poly,at,bottom},_kind,outside)=>{
        if(!outside?.kind.startsWith('facade')) return;
        const [x,z]=poly[outside.edge], [u,v]=poly[(outside.edge+1)%poly.length];
        const a=[x,at(x,z),z], b=[u,at(u,v),v], c=[u,bottom(u,v),v], d=[x,bottom(x,z),z];
        buffer(outside.kind).push(...a,...c,...b,...a,...d,...c);
      });
      const meshes=castle.group.children.filter(m=>m.isMesh&&m.name.startsWith('castle-facade'));
      expect(meshes).toHaveLength(1);
      const [mesh]=meshes;
      expect(mesh.material.vertexColors).toBe(true);
      const pos=mesh.geometry.getAttribute('position'), tint=mesh.geometry.getAttribute('color');
      expect(tint.count).toBe(pos.count);
      const packed=(positions,c)=>{
        const [r,g,b]=new Color(c).toArray().map(Math.fround);
        return positions.map(v=>`${v},${r},${g},${b}`);
      };
      const expected=[...source].filter(([kind])=>kind.startsWith('facade')).flatMap(([kind,positions])=>{
        const vertices=[];
        for(let i=0;i<positions.length;i+=9) vertices.push(positions.slice(i,i+9).map(Math.fround).join(','));
        return packed(vertices,CASTLE_PALETTE[kind][0]);
      });
      expect(expected.length).toBeGreaterThan(0);
      const actual=[];
      for(let i=0;i<pos.count;i+=3) {
        for(const j of [i+1,i+2]) expect([tint.getX(j),tint.getY(j),tint.getZ(j)]).toEqual([tint.getX(i),tint.getY(i),tint.getZ(i)]);
        const triangle=Array.from(pos.array.slice(i*3,i*3+9));
        actual.push(`${triangle},${tint.getX(i)},${tint.getY(i)},${tint.getZ(i)}`);
      }
      expect(actual.sort()).toEqual(expected.sort());
    } finally {castle.dispose();}
  });

  it('shows portal piers and a keystone without exposing them to interaction rays',()=>{
    const across=(x,y)=>[[x,y,18.75],[x,y,18.24]];
    const rays=[across(9.43,1.7),across(14.55,1.7),across(12,4.0)];
    withRays(hits=>{
      for(const ray of rays) expect(hits(...ray).some(h=>h.object.name.startsWith('castle-facade'))).toBe(true);
    },true);
    withRays(hits=>{
      for(const ray of rays) expect(hits(...ray)).toHaveLength(0);
    });
  });

  it('joins real courtyard wall corners and butts the north partition into a solid return',()=>withRays(hits=>{
    const [x,z]=planPoint(8,6), h=PLAN.partition/2, level=PLAN.rise*2;
    const corners=layout.walls.filter(w=>w.id==='P3-court'&&w.a[0]===x&&w.a[1]===z);
    expect(corners).toHaveLength(2);
    for(const w of corners) for(const [a,b] of [[x-h,z-h],[x+h,z+h]]) {
      expect(w.poly.some(([u,v])=>Math.hypot(u-a,v-b)<1e-8)).toBe(true);
    }
    // At the outer quadrant of the corner, the old square caps left a gap.
    expect(hits([x-h*.65,level+1.3,z-h*.65],[x-h*.65,level+.95,z-h*.65]).length).toBeGreaterThan(0);
    const [nx,nz]=planPoint(12,0);
    const branch=layout.walls.find(w=>w.id==='P1-partition'&&w.a[0]===nx&&w.a[1]===nz);
    expect(Math.min(...branch.poly.map(p=>p[1]))).toBeCloseTo(nz+PLAN.wall/2,8);
    expect(hits([nx,1.8,nz-.65],[nx,1.8,nz+.65]).length).toBeGreaterThan(0);
  }));

  it('roofs only T-C/T-D and leaves the courtyard, P3 and both P4s open',()=>withRays(hits=>{
    const down=(x,z,top,bottom)=>hits([x,top,z],[x,bottom,z]);
    for(const t of TOWERS) {
      const [x,z]=planPoint(t.x+2.3,t.z);
      const roof=down(x,z,17,t.stair?10.81:10.45);
      if(t.stair) expect(roof).toHaveLength(0);
      else expect(roof.some(hit=>hit.object.name===`castle-${t.id==='T-C'?'darkSlate':'slate'}`)).toBe(true);
    }
    expect(down(...planPoint(12,9),17,.01)).toHaveLength(0);
    expect(down(...planPoint(12,13),17,7.21)).toHaveLength(0);
  }));

  it('seats one roof per room tower and distinguishes their scaled silhouettes',()=>withRays(hits=>{
    const seat=3*PLAN.rise-PLAN.slab;
    const shoulders=[];
    for(const id of ['T-C','T-D']) {
      const t=TOWERS.find(t=>t.id===id);
      const [x,z]=planPoint(t.x,t.z), r=t.r*PLAN_SCALE;
      const height=2*r*(id==='T-C'?.96:.65);
      const slate=id==='T-C'?'castle-darkSlate':'castle-slate';
      for(const theta of [.13,1.68,3.26,4.87]) {
        const atRadius=(f,y)=>[x+f*r*Math.cos(theta),y,z+f*r*Math.sin(theta)];
        const column=hits(atRadius(.46,seat+2*r),atRadius(.46,seat-.01));
        expect(column.filter(h=>h.object.name===slate)).toHaveLength(1);
        const underside=column.filter(h=>h.object.name==='castle-trim');
        expect(underside).toHaveLength(1);
        expect(underside[0].point.y-SITE.y).toBeCloseTo(seat,4);
        const eave=hits(atRadius(1.12,seat+.16),atRadius(.95,seat+.16));
        expect(eave.filter(h=>h.object.name==='castle-trim')).toHaveLength(1);
        const y=seat+.29+.36*height;
        const shoulder=hits(atRadius(1.1,y),atRadius(0,y)).filter(h=>h.object.name===slate);
        expect(shoulder).toHaveLength(1);
        if(theta===.13) shoulders.push(1.1-shoulder[0].distance/r);
      }
      const crown=hits([x+.068,seat+2*r+1,z+.037],[x+.068,seat,z+.037])
        .find(h=>h.object.name==='castle-copper');
      expect(crown?.point.y-SITE.y-seat).toBeGreaterThan(height+.5);
      expect(crown?.point.y-SITE.y-seat).toBeLessThan(height+1.25);
    }
    expect(shoulders[1]-shoulders[0]).toBeGreaterThan(.09);
  }));
});
