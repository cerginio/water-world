import { Vector3 } from 'three';
import { stops } from './stations.js';
import { local, world, places, paths } from './plan.js';
import { halls, axis, passage } from './underground.js';
import { rim, pillars } from './karst.js';
import { lagoonLand } from '../../../lagoonHeight.js';


const labels = {
 uk:['Мапа','Острів','Замок','Підземелля','Ви тут','Обліт','Повернутися','Поза планом'],
 en:['Map','Island','Castle','Underground','You are here','Panorama','Return','Off map'],
 es:['Mapa','Isla','Castillo','Subsuelo','Estás aquí','Panorámica','Volver','Fuera del plano'],
};
export const layers = [
 ['light','beach','garden'], ['garden','home','sea'], ['royal','gallery','west','stories','east'],
].map(ids => ids.map(id => stops.find(s => s.id === id)));
const views = [[115,-45,1160],[0,0,208],[-40,6,84]];
export function project(layer,x,z) {
 const [cx,cz,size] = views[layer];
 return [160+(x-cx)*320/size,160+(z-cz)*320/size];
}
export function panorama(p,layer,t) {
 const indoor = layer === 2 || p.id === 'home';
 const r = indoor ? 1.15 : layer === 0 ? 105 : 17;
 const angle = p.yaw + (t-.5)*Math.PI*1.35;
 const target = new Vector3(p.x,p.y+1.4,p.z);
 const position = target.clone().add(new Vector3(-r*Math.sin(angle),indoor ? .42 : r*.86,-r*Math.cos(angle)));
 return {position,target};
}
function plan(layer) {
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = 640;
 const c = canvas.getContext('2d');
 c.scale(2,2);
 const point = (x,z) => project(layer,x,z);
 const scale = 320/views[layer][2];
 c.fillStyle='#387669';
 if (!layer) {
   for(let y=0;y<320;y+=2) for(let x=0;x<320;x+=2) {
     const [a,b]=world(115+(x-160)/scale,-45+(y-160)/scale);
     if(lagoonLand(a,b)>0) c.fillRect(x,y,2,2);
   }
 } else {
   c.strokeStyle='#699993'; c.lineCap='round';
   function line(a,b,width) {
     c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.lineWidth=width*scale; c.stroke();
   }
   function room(x,z,w,d) {
     const [a,b]=point(x-w/2,z-d/2);
     c.fillStyle='#39756f'; c.fillRect(a,b,w*scale,d*scale);
     c.lineWidth=1; c.strokeRect(a,b,w*scale,d*scale);
   }
   if(layer===1) {
     const pos = id => point(places[id][1],places[id][3]);
     for(const [a,b,w] of paths) line(pos(a),pos(b),w);
     for(const [,x,,z,w,d] of Object.values(places)) room(x,z,w,d);
   } else {
     for(let z=12;z<48;z++) line(point(axis(z).x,z),point(axis(z+1).x,z+1),z<24?passage:3.2);
     const h=halls[0]; room(h.x,h.z,h.w,h.d);
     c.beginPath();
     for(const ring of [rim,...pillars]) {
       const [a,b]=point(ring[0][0],ring[0][1]); c.moveTo(a,b);
       for(const [x,z] of ring.slice(1)) {
         const [u,v]=point(x,z); c.lineTo(u,v);
       }
       c.closePath();
     }
     c.fill('evenodd'); c.stroke();
   }
 }
 return canvas;
}
export function mountAtlas(rig,locale) {
 const dialog=document.createElement('dialog'); dialog.id='atlas';
 const open=document.createElement('button'); open.id='atlasOpen'; open.hidden=true;
 document.body.append(open,dialog);
 let player, layer=0, selected, running=false, words, lang;
 function button(parent,text,action,kind) {
   const b=document.createElement('button'); b.type='button'; b.textContent=text;
   b.className=kind; b.onclick=action; parent.append(b); return b;
 }
 function draw() {
   dialog.replaceChildren(); dialog.classList.remove('flying');
   const tabs=document.createElement('div'); dialog.append(tabs);
   layers.forEach((list,i)=>button(tabs,words[i+1],()=>{layer=i; selected=list[0]; draw();},i===layer?'chosen':''));
   const plot=document.createElement('section'); plot.append(plan(layer)); dialog.append(plot);
   const list=document.createElement('div');
   const coords = p => project(layer,...local(p.x,p.z));
   function pin(node,x,y) { node.style.left=`${x/3.2}%`; node.style.top=`${y/3.2}%`; }
   layers[layer].forEach((p,i)=>{
     const pick=()=>{selected=p;draw();};
     const kind=p===selected?'chosen':'';
     const b=button(plot,String(i+1),pick,kind); b.title=p[lang]; pin(b,...coords(p));
     button(list,`${i+1} · ${p[lang]}`,pick,kind);
   });
   const [x,y]=coords(player), here=document.createElement('p');
   const inside=x>=0&&x<=320&&y>=0&&y<=320;
   const current=layers[layer].findIndex(p=>{
     const [a,b]=coords(p); return Math.hypot(a-x,b-y)<12;
   });
   if(current>=0) plot.querySelectorAll('button')[current].classList.add('current');
   else if(inside) { const dot=document.createElement('i'); plot.append(dot); pin(dot,x,y); }
   here.textContent=`● ${words[inside?4:7]} · ${Math.round(player.y)} m`;
   dialog.append(here,list);
   button(dialog,`${words[5]} · ${selected[lang]}`,fly,'go');
   button(dialog,words[6],close,'return');
 }
 function close() {
   if(running) rig.stopTrace();
   dialog.close();
 }
 function fly() {
   let started=performance.now(); running=true;
   dialog.classList.add('flying');
   /** @type {HTMLButtonElement} */ (dialog.querySelector('.return')).focus();
   rig.startTrace(()=>{
     const t=Math.min(1,(performance.now()-started)/8000);
     if(t===1) queueMicrotask(()=>{if(running) close();});
     return panorama(selected,layer,t*t*(3-2*t));
   },()=>{running=false;dialog.close();},{clamp:false});
 }
 dialog.onkeydown=e=>e.stopPropagation();
 dialog.oncancel=e=>{e.preventDefault();close();};
 open.onclick=()=>{
   if(!player || !rig.eyes || rig.trace) return;
   selected=stops.reduce((a,b)=>distance(a)<distance(b)?a:b);
   function distance(p){return Math.hypot(p.x-player.x,p.y-player.y,p.z-player.z);}
   layer=layers[2].includes(selected)?2:layers[1].includes(selected)?1:0;
   draw(); dialog.showModal();
 };
 return {
   update(state){
     if(!state && dialog.open) close();
     player=state; lang=locale(); words=labels[lang]??labels.en;
     if(open.textContent!==`⌖ ${words[0]}`) open.textContent=`⌖ ${words[0]}`;
     open.hidden=!state||dialog.open;
     return dialog.open;
   },
   dispose(){close();dialog.remove();open.remove();},
 };
}
