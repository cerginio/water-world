import { PLAN, PLAN_SCALE, TOWERS, planPoint } from './layout.js';
import { wallFootprints } from './wallGeometry.js';

// Colors are sRGB; all pieces of a material go in a single static mesh.
export const CASTLE_PALETTE = {
  limestone: [0xd9c9ae,.88], ashlar: [0xb6a38a,.92], trim: [0xeedbc0,.88],
  foundation: [0x877b6b,.96], paving: [0xb9a890,.90], stairs: [0xc6b195,.89],
  terracotta: [0xb86b50,.85], ochre: [0xc79b46,.78], slate: [0x536674,.72],
  darkSlate: [0x384554,.74], copper: [0x9e754d,.73],
  facadeIvory: [0xf3e7d0,.86], facadeSand: [0xd8c8ad,.91],
  facadeGold: [0xddaa43,.85], facadeClay: [0xb75d46,.88],
  terraceStone: [0xe3cfb1,.88],
};

const at = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const length = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
const normal = (a,b) => {const l=length(a,b);return [-(b[1]-a[1])/l,(b[0]-a[0])/l];};
const offset = (a,n,d) => [a[0]+n[0]*d,a[1]+n[1]*d];
const shell = /^P[0-3]-(north|south|west|east)(?:-|$)/;
const tower = /^P[0-4]-T-[A-D]$/;
const facade = /^P[12]-(north|south|west|east)$/;
const sideOf = (a,b,point) => {
  const [nx,nz]=normal(a,b);
  return nx*(point[0]-a[0])+nz*(point[1]-a[1])<0?-1:1;
};
const bodyCenter = planPoint(PLAN.width/2,PLAN.depth/2);

export function wallFinish({id,y,top}) {
  if(id.startsWith('P0-')&&top-y>PLAN.guard) return 'ashlar';
  if(/^P[123]-T-C(?:$|-lintel|-window-head)/.test(id)) return 'ochre';
  if(/^P[123]-T-D(?:$|-lintel|-window-head)/.test(id)) return 'terracotta';
  if(id==='P1-arcade-pier') return 'trim';
  return 'limestone';
}

/** @param {ReturnType<typeof import('./layout.js').castleLayout>} layout
 * @param {(material:keyof typeof CASTLE_PALETTE)=>number[]} buffer
 * @param {(part:{poly:number[][],at:(x:number,z:number)=>number,bottom:()=>number},kind:keyof typeof CASTLE_PALETTE,outside?:{edge:number,kind:keyof typeof CASTLE_PALETTE})=>void} addPrism */
export function addArchitecture(layout,buffer,addPrism) {
  const quad=(out,a,b,c,d)=>out.push(...a,...b,...c,...a,...c,...d);
  // An extruded convex profile in the vertical plane of a wall or arcade.
  const panel=(kind,a,b,profile,depth,shift=0)=>{
    const n=normal(a,b), l=length(a,b);
    const face=d=>profile.map(([u,y])=>{
      const [x,z]=offset(at(a,b,u/l),n,d);return [x,y,z];
    });
    const f=face(shift+depth/2), g=face(shift-depth/2), out=buffer(kind);
    for(let i=1;i<f.length-1;i++) out.push(...f[0],...f[i],...f[i+1],...g[0],...g[i+1],...g[i]);
    for(let i=0;i<f.length;i++){const j=(i+1)%f.length;quad(out,f[j],f[i],g[i],g[j]);}
  };
  const strip=(kind,a,b,y,top,depth,extend=0,shift=0)=>{
    panel(kind,a,b,[[-extend,y],[length(a,b)+extend,y],[length(a,b)+extend,top],[-extend,top]],depth,shift);
  };
  const block=(kind,a,b,u,v,y,top,depth,shift)=>
    panel(kind,a,b,[[u,y],[v,y],[v,top],[u,top]],depth,shift);
  const pediment=(a,b,u,v,y,rise,shift)=>{
    const m=(u+v)/2;
    // Two raking stone courses plus a closed, solid-backed tympanum.
    panel('facadeSand',a,b,[[u,y],[v,y],[m,y+rise]],.14,shift);
    for(const [l,r,h,k] of [[u,m,y,y+rise],[m,v,y+rise,y]]) {
      panel('facadeIvory',a,b,[[l,h],[r,k],[r,k+.115],[l,h+.115]],.24,shift);
    }
  };
  // The head profile rests on the rectangular lintel. Its inner edge never
  // dips into the clear opening, even at the springing or at an angled tower.
  const exteriorArch=(a,b,u,v,y,rise,course,depth,shift,accent,steps)=>{
    const point=j=>[u+(v-u)*j/steps,y+rise*Math.sin(Math.PI*j/steps)];
    for(let i=0;i<steps;i++) {
      const p=point(i),q=point(i+1), key=i===Math.floor(steps/2);
      const h=course*(key?1.48:1);
      panel(key?accent:'facadeIvory',a,b,[p,q,[q[0],q[1]+h],[p[0],p[1]+h]],depth+(key?.092:0),shift);
    }
  };
  const arch=(a,b,inset,width,spring,rise,crown,depth,shift=0)=>{
    const steps=16;
    for(let i=0;i<steps;i++) {
      const point=j=>{const t=j/steps;return [inset+width*t,spring+rise*Math.sin(Math.PI*t)];};
      const p=point(i),q=point(i+1);
      panel('trim',a,b,[p,q,[q[0],q[1]+.17],[p[0],p[1]+.17]],depth,shift);
      if(crown!=null) panel('limestone',a,b,[[p[0],p[1]+.17],[q[0],q[1]+.17],[q[0],crown],[p[0],crown]],depth*.82,shift);
    }
  };
  for(const {a,b} of layout.arcades) {
    // The stone curve starts above the 2.2 m capsule even at its springing.
    const span=length(a,b);
    arch(a,b,.28,span-.56,2.24,.82,PLAN.rise-PLAN.slab,.56);
  }
  // Give each elevation a focal opening and keep the other surrounds quiet.
  // On the entrance elevation, pick a pair above the two sides of the portal.
  const heads=layout.walls.filter(w=>w.id.endsWith('-window-head'));
  const featured=new Set();
  for(const id of new Set(heads.map(w=>w.id))) {
    const group=heads.filter(w=>w.id===id);
    const name=id.replace(/-window-head$/,'');
    if(facade.test(name)) {
      const axis=/(north|south)$/.test(name)?0:1;
      const center=bodyCenter[axis], mid=w=>at(w.a,w.b,.5)[axis];
      const sections=name==='P2-south'?[group.filter(w=>mid(w)<center),group.filter(w=>mid(w)>=center)]:[group];
      for(const section of sections) {
        const best=section.sort((a,b)=>Math.abs(mid(a)-center)-Math.abs(mid(b)-center))[0];
        if(best) featured.add(best);
      }
    } else if(/-T-[CD]$/.test(name)) {
      const distance=w=>length(at(w.a,w.b,.5),bodyCenter);
      featured.add(group.sort((a,b)=>distance(b)-distance(a))[0]);
    }
  }
  for(const {a,b,y,top,thick} of layout.windows) {
    // Trim stops at the actual opening. No pane or decorative blocker inside.
    strip('trim',a,b,y-.11,y,thick+.12,.09);
    strip('trim',a,b,top,top+.13,thick+.09,.08);
    for(const [u,v] of [[-.08,0],[length(a,b),length(a,b)+.08]]) {
      panel('trim',a,b,[[u,y],[v,y],[v,top],[u,top]],thick+.08);
    }
    const head=heads.find(w=>w.a===a&&w.b===b);
    if(!featured.has(head)) continue;
    const t=TOWERS.find(t=>head?.id.endsWith(`${t.id}-window-head`));
    const inside=t?planPoint(t.x,t.z):bodyCenter;
    const sign=-sideOf(a,b,inside), span=length(a,b), face=thick/2;
    const accent=t?.id==='T-C'?'facadeGold':t?.id==='T-D'?'facadeClay':'facadeSand';
    const shift=sign*(face+.085), jamb=t?.125:.185;
    strip('facadeSand',a,b,y-.18,y-.027,.28,jamb+.03,sign*(face+.12));
    for(const [u,v] of [[-jamb,0],[span,span+jamb]]) {
      block('facadeIvory',a,b,u,v,y-.025,top+.125,.205,shift);
    }
    // The main northern and southern upper windows have solid lintel backing
    // below P3. A shallow pointed accent stays on that backing, not on P3.
    if(/^P2-(north|south)-window-head$/.test(head?.id??'')) {
      block('facadeIvory',a,b,-jamb-.045,span+jamb+.045,top+.125,top+.23,.235,shift);
      pediment(a,b,-jamb,span+jamb,top+.23,.40,sign*(face+.058));
    } else {
      exteriorArch(a,b,-jamb,span+jamb,top+.132,t?.24:.38,t?.12:.16,.205,shift,accent,9);
    }
  }
  const portal=layout.doors.find(d=>d.id==='P1-south');
  const [x,z]=portal.center, half=portal.width/2;
  const left=[x-half,z],right=[x+half,z];
  const portalFace=PLAN.wall/2, spring=PLAN.portalHeight+.04;
  exteriorArch(left,right,-.225,portal.width+.225,spring,.86,.27,.39,portalFace+.172,'facadeGold',13);
  for(const side of [-1,1]) {
    const edge=side<0?0:portal.width;
    const post=(offset,width,y,top,kind,depth,shift)=>{
      const u=edge+side*offset,v=u+side*width;
      block(kind,left,right,Math.min(u,v),Math.max(u,v),y,top,depth,shift);
    };
    post(.018,.37,.19,spring,'facadeIvory',.36,portalFace+.16);
    post(.004,.46,.015,.208,'facadeSand',.415,portalFace+.18);
    post(.004,.46,spring-.17,spring+.06,'facadeSand',.415,portalFace+.18);
    // Wall-mounted ornamental lanterns; no new light affecting the rooms.
    post(.61,.20,2.14,2.51,'facadeClay',.26,portalFace+.12);
    post(.635,.15,2.21,2.44,'facadeGold',.075,portalFace+.258);
  }
  // A pair of accents per side on the upper storey; leave the entrance wall
  // to the portal and its window pair. Candidates are full-height solid piers.
  const piers=new Set();
  for(const side of ['north','east','west']) {
    const axis=side==='north'?0:1, center=bodyCenter[axis];
    const mid=w=>at(w.a,w.b,.5)[axis];
    const candidates=layout.walls.filter(w=>w.id===`P2-${side}`&&length(w.a,w.b)>=1.25&&
      Math.abs(w.top-w.y-(PLAN.rise-PLAN.slab))<1e-6);
    for(const dir of [-1,1]) {
      const target=center+dir*6.4;
      const best=candidates.filter(w=>(mid(w)-center)*dir>0)
        .sort((a,b)=>Math.abs(mid(a)-target)-Math.abs(mid(b)-target))[0];
      if(best) piers.add(best);
    }
  }
  for(const {a,b,y,top,thick} of piers) {
    const span=length(a,b);
    const m=span/2, shift=-sideOf(a,b,bodyCenter)*(thick/2+.06);
    block('facadeSand',a,b,m-.17,m+.17,y+.22,top-.24,.19,shift);
    for(const [l,h] of [[y+.16,y+.28],[top-.29,top-.17]]) {
      block('facadeIvory',a,b,m-.23,m+.23,l,h,.25,shift);
    }
  }
  /** @type {(import('./wallGeometry.js').WallRun & {kind:keyof typeof CASTLE_PALETTE, outside?:{edge:number,kind:keyof typeof CASTLE_PALETTE}})[]} */
  const bands=[];
  const band=(kind,a,b,y,top,thick,outside=undefined)=>bands.push({kind,a,b,y,top,thick,outside});
  for(const w of layout.walls) {
    const {id,a,b,y,top,thick}=w;
    const exterior=shell.test(id)||tower.test(id.replace(/-window-head$/,''));
    if(exterior&&id.startsWith('P0-')&&top-y>PLAN.guard) {
      // A raised, stepped plinth; runs follow the footprint, not a blocking box.
      band('foundation',a,b,y-.71,y-.51,thick+.32);
      band('trim',a,b,y-.44,y-.24,thick+.22);
    }
    const level=Number(id[1]);
    if(exterior&&(level===1||level===2)&&Math.abs(top-level*PLAN.rise+PLAN.slab)<1e-6) {
      // Reassign only the outer edge of the existing band. Keep its exact
      // footprint and its interior-facing stone; do not overlay another strip.
      const outside=shell.test(id)?{edge:sideOf(a,b,bodyCenter)>0?2:0,kind:'facadeSand'}:undefined;
      band('trim',a,b,top-.12,top+.04,thick+.14,outside);
    }
    if((shell.test(id)&&level===3||tower.test(id)&&level===4)&&Math.abs(top-y-PLAN.guard)<1e-6) {
      band('trim',a,b,top-.08,top+.06,thick+.07);
      const t=TOWERS.find(t=>id===`P4-${t.id}`);
      const sign=-sideOf(a,b,t?planPoint(t.x,t.z):bodyCenter);
      // Relieve the outside face below the original cap. Join successive
      // polygon chords without crossing onto the walking side of the guard.
      const span=length(a,b), inset=Math.min(.09,span*.1), face=thick/2;
      const profile=(u,v,low,high,relief)=>{
        const n=normal(a,b);
        const point=(s,d)=>offset(at(a,b,s/span),n,sign*(face+d));
        const poly=[point(u,-.025),point(v,-.025),point(v,relief),point(u,relief)];
        if(sign>0) poly.reverse();
        // Slope outward: neither the molding nor its supports read as steps.
        addPrism({poly,bottom:()=>low,at:(x,z)=>high-.6*Math.max(0,sign*(n[0]*(x-a[0])+n[1]*(z-a[1]))-face)},'terraceStone');
      };
      profile(inset,span-inset,top-.25,top-.115,.105);
      const bays=Math.max(1,Math.round(span/2.5));
      for(let j=0;j<bays;j++) {
        const mid=span*(j+.5)/bays, half=Math.min(.15,span*.15);
        profile(mid-half,mid+half,top-.64,top-.25,.075);
      }
      // The continuous parapet remains the safety barrier under the merlons.
      const count=Math.max(1,Math.round(span/1.65));
      for(let j=0;j<count;j++) {
        strip('limestone',at(a,b,(j+.18)/count),at(a,b,(j+.68)/count),top+.05,top+.55,thick-.025);
      }
    }
  }

  wallFootprints(bands).forEach((poly,i)=>{
    const {y,top,kind,outside}=bands[i];
    addPrism({poly,at:()=>top,bottom:()=>y},kind,outside);
  });
  // Replace only the decorative room-tower roofs in their existing slots.
  // Retain the seat and eave footprint; P3 and both lookout towers stay open.
  for(const t of TOWERS) {
    if(t.id!=='T-C'&&t.id!=='T-D') continue;
    const [x,z]=planPoint(t.x,t.z), r=t.r*PLAN_SCALE, diameter=2*r;
    const y=3*PLAN.rise-PLAN.slab;
    const tall=t.id==='T-C';
    const height=diameter*(tall?.96:.65);
    const material=tall?'darkSlate':'slate';
    /** @type {[number,number,keyof typeof CASTLE_PALETTE][]} */
    const profile=[[0,0,'trim'],[r,0,'trim'],[r+.27,.06,'trim'],[r+.29,.20,'trim'],[r+.14,.29,material]];
    // T-C flares at the eave and tapers into a needle. T-D holds a broad
    // lower shoulder before the steeper upper cone, ending in a copper knob.
    const courses=10;
    for(let i=1;i<courses;i++) {
      const u=i/courses;
      const shape=tall?(1-u)**1.46:u<=.30?1-.62*u:.814*(1-u)/.70;
      const radius=.13+(r+.14-.13)*shape;
      profile.push([radius,.29+u*height,material],[radius+.055,.325+u*height,material]);
    }
    const crown=.29+height;
    profile.push([.13,crown,material]);
    if(tall) profile.push([.20,crown+.09,'copper'],[0,crown+.95,'copper']);
    else profile.push([.16,crown+.12,'copper'],[.27,crown+.27,'copper'],[.23,crown+.45,'copper'],[0,crown+.56,'copper']);
    const point=(radius,h,i)=>{const a=i*2*Math.PI/PLAN.segments;return [x+radius*Math.cos(a),y+h,z+radius*Math.sin(a)];};
    for(let j=1;j<profile.length;j++) {
      const [a,u]=profile[j-1], [b,v,kind]=profile[j], out=buffer(kind);
      for(let i=0;i<PLAN.segments;i++) {
        const p=point(a,u,i),q=point(a,u,i+1),s=point(b,v,i+1),t=point(b,v,i);
        if(a===0) out.push(...p,...s,...t);
        else if(b===0) out.push(...p,...q,...s);
        else quad(out,p,q,s,t);
      }
    }
  }
}
