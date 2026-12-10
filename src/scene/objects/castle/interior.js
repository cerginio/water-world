import { PointLight, Quaternion, Vector3 } from 'three';
import { PLAN, SITE, TOWERS, planPoint, toLocal, toWorld } from './layout.js';

export const INTERIOR_PALETTE = {
  oak: [0x78583f,.72], linen: [0xf3ddad,.94], teal: [0x4a7473,.84], brick: [0x9b5846,.88],
  soot: [0x392c2a,.9], clay: [0xb57451,.9], leaf: [0x56704c,.95], sage: [0x82915d,.95],
  brass: [0x9f753f,.56], amber: [0xffc777,.8], paper: [0xffebcc,.92],
};

/** Dimensions are in metres; only furniture anchors use the sketch grid. */
export const STUDIO = Object.freeze({ x: 21, z: 8.15, width: 3.6, depth: 1.15, height: .94, id: -1 });
export const HEARTH = Object.freeze({ x:12, z:1.75 }); // Shared NW/NE partition, under the north roof wing.

const floorY = (level) => (level-1)*PLAN.rise;
const studioY = floorY(2);

export function castleInterior() {
  /** @type {{kind:keyof typeof INTERIOR_PALETTE, poly:number[][], bounds:number[], y:number, top:number, at:()=>number, bottom:()=>number, solid:boolean}[]} */
  const pieces=[];
  /** @param {keyof typeof INTERIOR_PALETTE} kind */
  const box=(kind,x,y,z,w,h,d,solid=true)=>{
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,top=y+h;
    pieces.push({kind,poly:[[a,c],[b,c],[b,e],[a,e]],bounds:[a,b,c,e],y,top,at:()=>top,bottom:()=>y,solid});
  };
  const bench=(x,y,z,back=1)=>{
    const piece=(kind,dx,h,dz,w,rise,d)=>box(kind,x+dx,y+h,z+dz,w,rise,d);
    for(const dx of [-.85,.85]) piece('clay',dx,0,0,.22,.46,.54);
    piece('oak',0,.46,0,2.2,.11,.68);
    piece('oak',0,.57,back*.28,2.2,.42,.12);
    piece('brass',0,.93,back*.28,2.24,.07,.15);
  };
  const table=(x,y,z,w,d,h)=>{
    for(const dx of [-1,1]) for(const dz of [-1,1])
      box('oak',x+dx*(w/2-.15),y,z+dz*(d/2-.15),.13,h-.1,.13);
    box('oak',x,y+h-.1,z,w,.1,d);
  };
  const plant=(x,y,z,s)=>{
    box('clay',x,y,z,s*.76,s*.53,s*.76);
    box('brick',x,y+s*.49,z,s*.87,s*.11,s*.87);
    box('leaf',x,y+s*.59,z,s*.65,s*.74,s*.62);
    box('sage',x-s*.22,y+s*.64,z+s*.18,s*.47,s*.42,s*.48);
    box('sage',x+s*.21,y+s*.89,z-s*.08,s*.46,s*.48,s*.42);
  };
  const shelves=(x,y,z)=>{
    const piece=(kind,dx,h,dz,w,rise,d)=>box(kind,x+dx,y+h,z+dz,w,rise,d);
    for(const dx of [-.98,.98]) piece('oak',dx,0,0,.12,2.02,.54);
    for(const h of [.07,.65,1.3,1.99]) piece('oak',0,h,0,2.08,.09,.54);
    for(const row of [0,1,2]) for(let i=0;i<6-row;i++) {
      piece(i%3===0?'brick':i%3===1?'teal':'linen',-.76+i*.24+row*.12,[.16,.74,1.39][row],.02,.14,.29+i%3*.045,.32);
    }
  };
  const sconce=(x,y,z)=>{
    box('brass',x,y,z,.33,.32,.28);
    box('amber',x,y+.27,z,.2,.26,.23);
    box('brass',x,y+.53,z,.28,.065,.28);
  };
  const levelBox=(level,px,pz,fn)=>{const [x,z]=planPoint(px,pz);fn(x,floorY(level),z);};

  // Keep the courtyard open as circulation between all twelve arcade bays.
  levelBox(1,HEARTH.x,HEARTH.z,(x,y,z)=>{
    for (const side of [-1,1]) {
      const face=x+side*PLAN.partition/2;
      const part=(kind,across,h,out,w,rise,d)=>box(kind,face+side*out,y+h,z+across,d,rise,w);
      part('brick',0,0,.69,2.52,.14,1.38);
      for(const jamb of [-1,1]) part('brick',jamb*.91,.14,.43,.53,1.12,.86);
      part('soot',0,.14,.065,1.32,1.12,.13);
      part('brick',0,1.26,.46,2.36,.18,.92);
      part('clay',0,1.44,.49,2.5,.12,.98);
      part('brick',0,1.56,.36,1.88,.38,.72);
      part('brick',0,1.94,.30,1.36,PLAN.rise-PLAN.slab-1.94,.60);
      part('soot',0,.14,.37,.85,.08,.42);
      for(const ember of [-.25,0,.25]) part('amber',ember,.22,.36,.18,.07,.13);
      // Separate passages either side of the partition, in one masonry stack.
      part('brick',0,PLAN.rise,.30,1.36,PLAN.rise-PLAN.slab,.60);
    }
    const roof=floorY(3);
    box('brick',x,roof,z,1.38,1.18,1.36);
    // Two outlets with visible open throats above the common crown.
    box('clay',x,roof+1.18,z,1.50,.12,1.48);
    for (const side of [-1,1]) {
      const mouth=x+side*.35;
      box('soot',mouth,roof+1.30,z,.33,.02,.39);
      for (const edge of [-1,1]) {
        box('brick',mouth+edge*.23,roof+1.32,z,.13,.34,.65);
        box('brick',mouth,roof+1.32,z+edge*.26,.33,.34,.13);
      }
    }
  });
  levelBox(1,10.8,3.575,(x,y,z)=>{bench(x,y,z,1);plant(x-1.55,y,z-.32,.58);});
  levelBox(1,16.3,.73,(x,y,z)=>{
    box('oak',x,y,z,1.48,.46,2.38);
    box('linen',x,y+.46,z,1.38,.22,2.27);
    box('teal',x,y+.68,z+.34,1.4,.09,1.46);
    box('paper',x,y+.68,z-.78,.94,.13,.43);
    table(x+1.2,y,z-.63,.61,.6,.65);
  });
  levelBox(1,2.15,6.41,(x,y,z)=>table(x,y,z,2.55,1.35,.86));
  levelBox(1,21,6.185,shelves);
  levelBox(1,6.7,17.69,(x,y,z)=>{bench(x,y,z,1);plant(x+1.65,y,z,.73);});
  levelBox(1,17.15,17.69,(x,y,z)=>{bench(x,y,z,1);plant(x-1.65,y,z,.73);});
  levelBox(2,13.4,3.615,shelves);
  levelBox(2,2.8,6.225,(x,y,z)=>{bench(x,y,z,-1);plant(x+1.65,y,z,.73);});
  levelBox(0,8.7,.25,shelves);
  levelBox(0,21,6.225,(x,y,z)=>bench(x,y,z,-1));

  // P2: a place to lay down the existing story miniature, not a new editor.
  levelBox(2,STUDIO.x,STUDIO.z,(x,y,z)=>{
    table(x,y,z,STUDIO.width,STUDIO.depth,STUDIO.height);
    box('teal',x,y+STUDIO.height,z,2.28,.022,.94,false);
    box('paper',x+1.39,y+STUDIO.height,z-.27,.46,.028,.32,false);
    box('brass',x+1.48,y+STUDIO.height+.028,z-.25,.25,.024,.034,false);
    box('linen',x-1.41,y+STUDIO.height,z+.24,.46,.038,.29,false);
    sconce(x-1.47,y+STUDIO.height,z-.37);
  });
  for(const [px,pz] of [[9.7,5.91],[14.45,5.91],[9.55,12.09],[14.3,12.09]]) {
    levelBox(0,px,pz,(x,y,z)=>sconce(x,y+1.48,z));
  }
  // Paired inlaid teal markers lead from the dark ring toward the two stair doors.
  for(const [px,pz] of [[5.8,5.08],[6.26,5.08],[18.2,12.92],[17.74,12.92]])
    levelBox(0,px,pz,(x,y,z)=>box('teal',x,y+.004,z,.5,.014,.66,false));

  levelBox(3,8.9,17.35,(x,y,z)=>bench(x,y,z,1));
  levelBox(3,15.2,.68,(x,y,z)=>bench(x,y,z,-1));
  for(const t of TOWERS.filter(t=>t.stair)) {
    const [x,z]=planPoint(t.x,t.z);
    bench(x-t.stair*5.25,floorY(4),z+t.stair*1.05,-t.stair);
  }
  return pieces;
}

export function castleLights() {
  return [[9.7,0,5.05,29,6], [14.3,0,12.95,29,6], [HEARTH.x,1,HEARTH.z,17,5], [21,2,8.15,23,5]]
    .map(([px,level,pz,power,range],i)=>{
      const [x,z]=planPoint(px,pz), light=new PointLight(0xffbf80,power,range,2);
      light.name=`castle-warm-P${level}-${i}`;
      light.position.set(x,floorY(level)+2.12,z);
      return light;
    });
}

/** @param {{x:number,y:number,z:number,yaw:number,flight?:boolean,swim?:boolean}} holder */
export function studioTarget(holder) {
  if(holder.flight || holder.swim) return null;
  const p=toLocal(holder), [x,z]=planPoint(STUDIO.x,STUDIO.z);
  // From the south side of the table only, on P2 and facing the worktop.
  const yaw=holder.yaw-SITE.yaw, dz=p.z-z;
  if(Math.abs(p.y-studioY)>.12 || dz<STUDIO.depth/2 || dz>2.05 || Math.cos(yaw)>-.55) return null;
  if(Math.abs(p.x-dz*Math.tan(yaw)-x)>.98 || Math.abs(p.x-x)>STUDIO.width/2) return null;
  const pos=toWorld({x,y:studioY+STUDIO.height+.022,z});
  return {id:STUDIO.id, position:new Vector3(pos.x,pos.y,pos.z),
    rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),SITE.yaw), onShelf:true};
}
