import * as T from 'three'
import {urn,vine} from './planting.js'
import {places,angles,routes} from './plan.js'

const ivory=0xfff6df, sand=0xc49274, gold=0xe6a24e, jade=0x397d82,
  deep=0x26606a, wood=0x94543c, cedar=0x623936

// Кожен пояс вальми йде від карниза до коника. Нижня поверхня
// повторює підйом кутів, тому звис має товщину і знизу.
function canopy(put,w,d,ridge,rise,lift,shift=0){
  const n=12
  function ring(t){
    const a=w+(ridge-w)*t,b=d*(1-t)
    const points=[]
    for(let edge=0;edge<4;edge++)for(let i=0;i<n;i++){
      const u=i*2/n-1
      const x=[u,1,-u,-1][edge], z=[-1,u,1,-u][edge]
      const h=rise*t*(.46+.54*t)+lift*u**4*(1-t)**3
      points.push([a*x+shift*t,h,b*z])
    }
    return points
  }
  const top=[],bottom=[],rim=[]
  function quad(out,a,b,c,d){
    out.push(...a,...b,...c,...a,...c,...d)
  }
  const low=([x,y,z])=>[x,y-.19,z]
  let outer=ring(0)
  for(let j=1;j<=8;j++){
    const inner=ring(j/8)
    for(let i=0;i<outer.length;i++){
      const k=(i+1)%outer.length
      const a=outer[i],b=outer[k],c=inner[k],d=inner[i]
      quad(top,a,d,c,b)
      quad(bottom,low(a),low(b),low(c),low(d))
      if(j===1)quad(rim,a,b,low(b),low(a))
    }
    outer=inner
  }
  for(const [vertices,color] of [[top,jade],[rim,gold],[bottom,cedar]]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.computeVertexNormals()
    put(g,color,0,0,0)
  }
  put(new T.CylinderGeometry(.16,.16,2*ridge+.52,12).rotateZ(Math.PI/2),deep,shift,rise,0)
  for(const side of [-1,1]){
    put(new T.SphereGeometry(.19,10,6),gold,shift+side*(ridge+.26),rise,0)
  }
}

export function pavilion(id,add,floors,walls,ground){
  const [,x,y,z,w,d]=places[id], angle=angles[id]
  const c=Math.cos(angle), s=Math.sin(angle)
  const tea=id==='reed', sea=id==='dawn'
  const h=tea?3.65:sea?5.7:4.85
  const back=-d/2+.34, front=tea?d/2-.34:sea?2.85:3.35
  const half=w/2-.34
  // Злив із карниза тераси. Відстань до нього у локальній системі фасаду.
  const outlet=tea?3.7:sea?-5.7:2.6
  const site={base:(x,z)=>ground(x,z),drain:(X,Y,Z,n,i)=>
    s*n.getX(i)+c*n.getZ(i)>.99 ? c*(X-x)-s*(Z-z)-outlet : 99}
  function put(g,color,u,v,t,weather){
    add(g.translate(u,v,t),color,x,y,z,angle,undefined,false,weather)
  }
  // Той самий обернений поворот у перевірці підлоги й колізій.
  function bounds(u,t,width,depth){
    return [x+c*u+s*t,z-s*u+c*t,width/c,depth/c,s/c,-s/c]
  }
  const [X,Z,W,D,kx,kz]=bounds(0,0,w,d)
  floors.push([X,y,Z,W,D,kx,kz])
  function block(color,u,v,t,width,height,depth,solid=false){
    put(new T.BoxGeometry(width,height,depth),color,u,v+height/2,t,v<0?site:undefined)
    if(solid){
      const [a,b,l,r]=bounds(u,t,width,depth)
      walls.push([a,y+v,b,l,height,r,kx,kz])
    }
  }
  block(tea?0xe5b680:ivory,0,-.38,0,w,.38,d)
  block(sand,0,-.82,0,w+.18,.44,d+.18)
  if(id==='wind'){
    block(0xa77b60,0,-y-2,0,w-.24,3.46,d-.24,true)
    block(sand,0,1.46-y,0,w-.12,.26,d-.12,true)
    block(0xc79f7b,0,1.72-y,0,w-.55,y-2.54,d-.55,true)
  }else block(0xffe6bc,0,-y-2,0,w-.55,y+1.18,d-.55,true)
  put(new T.CylinderGeometry(.13,.13,.54,12).rotateX(Math.PI/2),gold,outlet,-.56,d/2+.18)
  put(new T.CircleGeometry(.098,12),cedar,outlet,-.56,d/2+.452)
  const doors=routes.flatMap(r=>r.a===id?[r.start]:r.b===id?[r.end]:[])
  for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const door=doors.find(p=>p.sx===sx && p.sz===sz)
    const span=(sx?d:w)/2, gap=door?door.width/2:0
    const off=door?(sx||-sz)*door.offset:0
    for(const dir of [-1,1]){
      const end=span-(sz?.24:0)
      const length=end-gap-dir*off, mid=dir*(end-length/2)
      const u=sx?sx*(w/2-.12):mid, t=sz?sz*(d/2-.12):mid
      block(tea?wood:ivory,u,0,t,sx?.24:length,.74,sz?.24:length,true)
      block(tea?cedar:sand,u,.74,t,sx?.26:length,.11,sz?.26:length)
    }
  }
  if(id==='wind'){
    const entry=doors.find(p=>p.sx===1)
    for(const side of [-1,1]){
      const u=w/2-1.25,t=entry.offset+side*(entry.width/2+.1)
      urn((g,color,x,v,z)=>put(g.scale(1,1.3,1),color,x,1.3*v,z),u,t)
      const [a,b,l,r]=bounds(u,t,.7,.7)
      walls.push([a,y,b,l,1.3,r,kx,kz])
    }
  }
  if(tea)vine(put,-3.3,front,h)
  function post(u,t){
    const r=tea?.14:.23
    block(sand,u,0,t,.57,.32,.57)
    if(tea)put(new T.CylinderGeometry(.167,.18,.13,8),gold,u,.385,t)
    const [a,b,l,rim]=bounds(u,t,.57,.57)
    walls.push([a,y,b,l,h,rim,kx,kz])
    put(new T.CylinderGeometry(r*.83,r,h-.72,tea?8:16),tea?cedar:ivory,u,h/2-.04,t)
    block(tea?wood:sand,u,h-.4,t,.54,.2,.54)
    block(tea?cedar:ivory,u,h-.2,t,.68,.2,.68)
  }
  function arcade(a,b,t){
    const r=(b-a)/2, rise=Math.min(1.65,r-.2)
    const curve=new T.Shape()
    curve.moveTo(-r,0)
    curve.lineTo(r,0)
    curve.lineTo(r,-rise-.22)
    curve.absellipse(0,-rise-.22,r,rise,0,Math.PI,false,0)
    curve.closePath()
    put(new T.ExtrudeGeometry(curve,{depth:.38,bevelEnabled:false,curveSegments:12})
      .translate(0,0,-.19),0xffe6bc,(a+b)/2,h,t)
  }
  const bays=tea?[-half,-3.3,3.1,half]:sea?[-half,-4.8,-3.1,3.05,5.15,half]:[-half,-1.55,half]
  for(const t of [back,front]){
    for(const [i,u] of bays.entries()){
      post(u,t)
      if(!tea && i)arcade(bays[i-1],u,t)
    }
    block(tea?cedar:sand,0,h,t,w,.26,.48)
  }
  for(const u of [-half,half])block(tea?wood:ivory,u,h+.01,(front+back)/2,.4,.24,front-back-.48)
  const center=(front+back)/2
  if(sea){
    block(ivory,0,h+.26,center,w+.48,.32,front-back+1)
    block(gold,0,h+.58,center,w+.58,.1,front-back+1.1)
    block(deep,0,h+.68,center,w+.72,.19,front-back+1.22)
    for(const u of [-5.65,0,5.65]){
      const r=u?1.95:2.55, base=h+.87, neck=base+r*.92
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        put(new T.CylinderGeometry(.105,.145,neck-base,8),ivory,
          u+r*.77*Math.sin(a),(base+neck)/2,center+r*.77*Math.cos(a))
      }
      put(new T.CylinderGeometry(r,r,.21,16),gold,u,neck+.105,center)
      put(new T.SphereGeometry(r,24,12,0,Math.PI*2,0,Math.PI/2).scale(1,1.08,1),
        jade,u,neck+.21,center)
      put(new T.CylinderGeometry(.035,.22,.85,10),gold,u,neck+.55+r*1.08,center)
    }
    block(wood,-4.6,0,4,3.8,.46,.88,true)
    block(sand,-4.6,.46,4,3.9,.12,.94)
    for(const u of [-5.8,-3.4])block(deep,u,.58,4,.63,.18,.61)
  }else{
    const depth=(front-back)/2+(tea?2:.99)
    const eave=h+.39
    // Підшивка спирається на балки, а прогін під коником підпирає схили.
    block(cedar,0,h+.26,center,w-.16,.18,front-back+.28)
    block(wood,tea?0:-1.35,h+.44,center,tea?9:4,tea?2.36:3.55,.22)
    if(tea){
      block(wood,-4.55,0,2.38,2.8,.43,.9,true)
      block(cedar,-2.36,0,2.38,1.08,.45,.72,true)
      block(gold,-2.36,.45,2.38,1.1,.04,.74)
      for(const u of [-2.64,-2.08])put(new T.CylinderGeometry(.1,.067,.14,12),ivory,u,.56,2.38)
      block(0xe7a673,-4.55,.43,2.38,2.88,.14,.96)
      for(let i=-13;i<=13;i++){
        block(wood,i*.59,h+.19,center,.135,.2,depth*2-.18)
      }
      for(const u of bays)for(const t of [back,front]){
        for(const dir of [-1,1])put(new T.BoxGeometry(.83,.16,.18).rotateZ(dir*.62),wood,u+dir*.36,h-.49,t)
      }
    }
    canopy((g,color,u,v,t)=>put(g,color,u,eave+v,center+t),
      w/2+(tea?1.78:1.3),depth,tea?4.65:2.32,tea?2.45:3.65,tea?.16:1.15,tea?0:-1.35)
  }
}

// Крайні прольоти повернуті схилами до входів. Коник середнього вищий.
// Опуклі ряди черепиці спускаються від коника до видимого зрізу.
export function galleryRoof(add,x,y,z,bay,count){
  const middle=Math.floor(count/2)
  for(const [first,last,lift] of [[0,middle,0],[middle,middle+1,.92],[middle+1,count,0]]){
    const center=x+(first+last)*bay/2, span=(last-first)*bay/2
    const base=y+lift, half=lift?span:4.19, run=lift?4.78:span+.72, rise=lift?1.62:1.24
    const put=(g,color,u,v,t)=>add(g.translate(u,v,t),color,center,base,z,lift?0:Math.PI/2)
    if(!lift){
      const dir=first?1:-1
      const arch=new T.Shape()
      arch.moveTo(-1.66,0)
      arch.lineTo(1.66,0)
      arch.lineTo(1.66,-1.92)
      arch.absellipse(0,-1.92,1.66,1.46,0,Math.PI,false,0)
      arch.closePath()
      put(new T.ExtrudeGeometry(arch,{depth:.28,bevelEnabled:false}),ivory,0,-.28,dir*(span-.16)-.14)
      for(let j=-6;j<=6;j++){
        put(new T.BoxGeometry(.17,.34,.68),wood,j*.64,.075,dir*(span+.09))
      }
    }
    if(lift)put(new T.BoxGeometry(half*2,lift,8.06),ivory,0,-lift/2,0)
    put(new T.BoxGeometry(half*2+.56,.22,run*2-.96),sand,0,.11,0)
    put(new T.BoxGeometry(half*2+.74,.15,run*2-.5),cedar,0,.295,0)
    // Замкнений фронтон під черепицею, з глибокою тінню карниза.
    const shape=new T.Shape()
    shape.moveTo(.4-run,0)
    shape.lineTo(0,rise*(run-.4)/run)
    shape.lineTo(run-.4,0)
    shape.closePath()
    put(new T.ExtrudeGeometry(shape,{depth:2*half,bevelEnabled:false})
      .translate(0,0,-half).rotateY(Math.PI/2),ivory,0,.37,0)
    const length=Math.hypot(run,rise), angle=Math.atan2(rise,run)
    for(const dir of [-1,1]){
      const slope=g=>g.rotateX(dir*angle)
      put(slope(new T.BoxGeometry(2*half+.92,.19,length)),deep,0,.32+rise/2,dir*run/2)
      const n=Math.ceil((2*half+.92)/.3)
      for(let j=0;j<n;j++){
        const u=(2*half+.92)*((j+.5)/n-.5)
        const roll=new T.CylinderGeometry(.114,.129,length+.12,8).rotateX(Math.PI/2)
        put(slope(roll),j%4?jade:0x43898a,u,.433+rise/2,dir*run/2)
      }
      put(new T.CylinderGeometry(.44,.44,.12,16).rotateZ(Math.PI/2),sand,dir*(half+.06),.94,0)
      put(new T.CylinderGeometry(.32,.32,.08,8).rotateZ(Math.PI/2),deep,dir*(half+.16),.94,0)
      for(let j=-5;j<=5;j++){
        put(new T.BoxGeometry(.37,.34,.16),wood,dir*(half+.12),.12,j*.64)
      }
    }
    put(new T.CylinderGeometry(.21,.21,2*half+1.12,12).rotateZ(Math.PI/2),deep,0,rise+.48,0)
  }
}
