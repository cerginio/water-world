import { PLAN, PLAN_SCALE, TOWERS, planPoint } from './layout.js';
import { wallFootprints } from './wallGeometry.js';

// Colors are sRGB; all pieces of a material go in a single static mesh.
export const CASTLE_PALETTE = {
  limestone: [0xd9c9ae,.88], ashlar: [0xb6a38a,.92], trim: [0xeedbc0,.88],
  foundation: [0x877b6b,.96], paving: [0xb9a890,.90], stairs: [0xc6b195,.89],
  terracotta: [0xb86b50,.85], ochre: [0xc79b46,.78], slate: [0x536674,.72],
  darkSlate: [0x384554,.74], copper: [0x9e754d,.73],
};

const at = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const length = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
const normal = (a,b) => {const l=length(a,b);return [-(b[1]-a[1])/l,(b[0]-a[0])/l];};
const offset = (a,n,d) => [a[0]+n[0]*d,a[1]+n[1]*d];
const shell = /^P[0-3]-(north|south|west|east)(?:-|$)/;
const tower = /^P[0-4]-T-[A-D]$/;

export function wallFinish({id,y,top}) {
  if(id.startsWith('P0-')&&top-y>PLAN.guard) return 'ashlar';
  if(/^P[123]-T-C(?:$|-lintel|-window-head)/.test(id)) return 'ochre';
  if(/^P[123]-T-D(?:$|-lintel|-window-head)/.test(id)) return 'terracotta';
  if(id==='P1-arcade-pier') return 'trim';
  return 'limestone';
}

/** @param {ReturnType<typeof import('./layout.js').castleLayout>} layout
 * @param {(material:keyof typeof CASTLE_PALETTE)=>number[]} buffer
 * @param {(part:{poly:number[][],at:()=>number,bottom:()=>number},kind:keyof typeof CASTLE_PALETTE)=>void} addPrism */
export function addArchitecture(layout,buffer,addPrism) {
  const quad=(out,a,b,c,d)=>out.push(...a,...b,...c,...a,...c,...d);
  // An extruded quadrilateral in the vertical plane of a wall or arcade.
  const panel=(kind,a,b,profile,depth,shift=0)=>{
    const n=normal(a,b), l=length(a,b);
    const face=d=>profile.map(([u,y])=>{
      const [x,z]=offset(at(a,b,u/l),n,d);return [x,y,z];
    });
    const f=face(shift+depth/2), g=face(shift-depth/2), out=buffer(kind);
    quad(out,f[0],f[1],f[2],f[3]);
    quad(out,g[3],g[2],g[1],g[0]);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(out,f[j],f[i],g[i],g[j]);}
  };
  const strip=(kind,a,b,y,top,depth,extend=0,shift=0)=>{
    panel(kind,a,b,[[-extend,y],[length(a,b)+extend,y],[length(a,b)+extend,top],[-extend,top]],depth,shift);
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
  for(const {a,b,y,top,thick} of layout.windows) {
    // Trim stops at the actual opening. No pane or decorative blocker inside.
    strip('trim',a,b,y-.11,y,thick+.12,.09);
    strip('trim',a,b,top,top+.13,thick+.09,.08);
    for(const [u,v] of [[-.08,0],[length(a,b),length(a,b)+.08]]) {
      panel('trim',a,b,[[u,y],[v,y],[v,top],[u,top]],thick+.08);
    }
  }
  const portal=layout.doors.find(d=>d.id==='P1-south');
  const [x,z]=portal.center, half=portal.width/2;
  const left=[x-half,z],right=[x+half,z];
  arch(left,right,0,portal.width,PLAN.portalHeight,.76,null,.23,.33);
  for(const [a,b] of [[[x-half-.32,z],left],[right,[x+half+.32,z]]]) {
    strip('trim',a,b,0,PLAN.portalHeight+.17,.25,0,.33);
  }
  /** @type {(import('./wallGeometry.js').WallRun & {kind:keyof typeof CASTLE_PALETTE})[]} */
  const bands=[];
  const band=(kind,a,b,y,top,thick)=>bands.push({kind,a,b,y,top,thick});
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
      band('trim',a,b,top-.12,top+.04,thick+.14);
    }
    if((shell.test(id)&&level===3||tower.test(id)&&level===4)&&Math.abs(top-y-PLAN.guard)<1e-6) {
      band('trim',a,b,top-.08,top+.06,thick+.07);
      // The continuous parapet remains the safety barrier under the merlons.
      const span=length(a,b);
      const count=Math.max(1,Math.round(span/1.65));
      for(let j=0;j<count;j++) {
        strip('limestone',at(a,b,(j+.18)/count),at(a,b,(j+.68)/count),top+.05,top+.55,thick-.025);
      }
    }
  }

  wallFootprints(bands).forEach((poly,i)=>{
    const {y,top,kind}=bands[i];
    addPrism({poly,at:()=>top,bottom:()=>y},kind);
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
