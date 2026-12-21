import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Центр, відмітка підлоги, ширина й глибина у метрах.
export const places = {
  nest: ['Моя кімната',-25,1,0,8,7],
  home: ['Вітальня',-16,1,0,10,10],
  west: ['Липова лоджія',-16,1,17,9,8],
  sea: ['Морський балкон',0,0,17,12,8],
  tide: ['Купальня',18,-4,17,11,10],
  east: ['Сад дощу',18,-2,0,10,10],
  dawn: ['Майстерня світанку',18,2,-19,8,9],
  sky: ['Зала неба',0,6,-19,13,10],
  high: ['Бельведер',-16,6,-19,9,9],
  court: ['Грушевий двір',0,0,0,12,12]
}
export const paths = [
  ['nest','home',2],['home','west',3],['west','sea',3.6],['sea','tide',4],
  ['tide','east',3],['east','dawn',3.2],['dawn','sky',3],['sky','high',3.8],
  ['high','home',3.4],['home','court',5],['court','east',3],
  ['court','sky',5],['court','sea',6]
]
export function build(){
  const model=new T.Group(), batches=new Map(), floors=[], walls=[]
  const cream=0xffe6bc, ivory=0xfff6df, stone=0xc49274, gold=0xe6a24e,
    roof=0x26606a, tile=0x397d82, wood=0x94543c, rock=0x69647a
  function add(g,c,x,y,z,angle=0){
    g.rotateY(angle).translate(x,y,z)
    if(!batches.has(c)) batches.set(c,[])
    const flat=g.index?g.toNonIndexed():g
    flat.deleteAttribute('uv')
    batches.get(c).push(flat)
  }
  function box(c,x,y,z,w,h,d,solid=false){
    add(new T.BoxGeometry(w,h,d),c,x,y+h/2,z)
    if(solid) walls.push([x,y,z,w,h,d])
  }
  function cone(c,x,y,z,r,R,h,n=12){
    add(new T.CylinderGeometry(R,r,h,n),c,x,y+h/2,z,Math.PI/n)
  }
  function gem(c,x,y,z,w,h,d,detail=0){
    add(new T.DodecahedronGeometry(1,detail).scale(w,h,d),c,x,y,z,x+z)
  }
  let seed=71
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function tree(x,y,z,s){
    cone(wood,x,y-.08,z,.22*s,.1*s,2.7*s+.08)
    walls.push([x,y,z,.42*s,2.5*s,.42*s])
    for(let i=0;i<8;i++){
      const a=i*2.4
      gem([0x427b60,0x679457,0x93af5c,0xadc56c][i>>1],x+Math.cos(a)*s,y+(2.5+i*.23)*s,z+Math.sin(a)*s,1.35*s,1.45*s,1.24*s)
    }
  }
  function spire(x,y,z,r,h){
    cone(gold,x,y,z,r,.98*r,.17)
    cone(roof,x,y+.17,z,r,.67*r,h*.22)
    cone(tile,x,y+.17+h*.22,z,.67*r,.12,h*.78)
    cone(gold,x,y+h,z,.15,0,1.7)
    gem(gold,x,y+h+.35,z,.25,.25,.25)
  }
  function turret(x,y,z,r,h){
    walls.push([x,y,z,1.9*r,h,1.9*r])
    cone(cream,x,y,z,r,r*.94,h)
    for(const t of [.6,.86,.98]) cone(ivory,x,y+h*t,z,r,r*1.04,.24)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      add(new T.BoxGeometry(r*.45,h*.17,.12),roof,x+Math.sin(a)*r*.9,y+h*.74,z+Math.cos(a)*r*.9,a)
    }
    spire(x,y+h,z,1.26*r,4*r)
  }
  // Локальна вісь уздовж фасаду. Проріз має справжню глибину.
  function arch(x,y,z,w,h,side){
    const r=w/2-.24, spring=h-r-.24
    const shape=new T.Shape()
    shape.moveTo(-w/2,h); shape.lineTo(w/2,h); shape.lineTo(w/2,spring)
    shape.lineTo(r,spring); shape.absarc(0,spring,r,0,Math.PI,false)
    shape.lineTo(-w/2,spring); shape.closePath()
    add(new T.ExtrudeGeometry(shape,{depth:.44,bevelEnabled:false,curveSegments:10}).translate(0,0,-.22),cream,x,y,z,side?Math.PI/2:0)
    for(const sign of [-1,1]){
      const X=x+(side?0:sign*(w/2-.12)), Z=z+(side?sign*(w/2-.12):0)
      box(ivory,X,y+.22,Z,.36,spring-.44,.36,true)
      box(stone,X,y-.04,Z,.53,.26,.53,true)
      box(stone,X,y+spring-.22,Z,.53,.22,.53,true)
    }
  }
  function floor(x,y,z,w,d,c=cream){
    floors.push([x,y,z,w,d])
    box(c,x,y-.38,z,w,.38,d)
  }
  const openings={}
  for(const [a,b,width] of paths){
    const [,x,y,z,w,d]=places[a], [,X,Y,Z,W,D]=places[b]
    const sx=Math.sign(X-x), sz=Math.sign(Z-z)
    openings[a+':'+sx+','+sz]=openings[b+':'+(-sx)+','+(-sz)]=width
    const u=x+sx*w/2,v=z+sz*d/2
    const length=Math.abs(X-sx*W/2-u)+Math.abs(Z-sz*D/2-v)
    if(length===0)continue // Суміжні кімнати мають спільний поріг.
    const n=Math.max(1,Math.ceil(Math.abs(Y-y)/.17)), stride=length/n
    for(let i=0;i<n;i++){
      const t=(i+.5)/n, px=u+sx*t*length,pz=v+sz*t*length,py=y+(Y-y)*t
      // Настил закінчується на внутрішній грані парапету.
      const clear=width-.4
      floor(px,py,pz,sx?stride:clear,sx?clear:stride,i%2?0xf6d8af:cream)
      for(const sign of [-1,1]){
        const xx=px+sign*sz*(width/2-.1),zz=pz+sign*sx*(width/2-.1)
        walls.push([xx,py-.4,zz,sx?stride:.2,1.18,sx?.2:stride])
      }
    }
    // Усі похилі деталі маршу мають спільний ухил і вертикальні торці.
    const rise=Y-y
    function span(color,offset,base,breadth,height,inset=0){
      const run=length-2*inset
      const g=new T.BoxGeometry(sx?run:breadth,height,sx?breadth:run)
      const p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const along=sx*p.getX(i)+sz*p.getZ(i)
        p.setY(i,p.getY(i)+rise*along/length)
      }
      g.computeVertexNormals()
      add(g,color,u+sx*length/2+sz*offset,(y+Y)/2+base+height/2,v+sz*length/2+sx*offset)
    }
    // Одна боковина та один поручень на всю довжину кожного боку.
    for(const sign of [-1,1]){
      const offset=sign*(width/2-.1)
      const base=rise?-.48:-.4
      span(stone,offset,base,.2,.78-base)
      span(ivory,offset,.78,.26,.1)
    }
    if(n>1){
      span(cream,0,-.82,width-.5,.58,.04)
      for(const t of [.21,.5,.79]){
        const py=y+rise*t-.74
        cone(cream,u+sx*t*length,-9,v+sz*t*length,.75,.48,py+9)
      }
    }
    if(n===1 && length>2){
      for(const sign of [-1,1]) arch(u+sx*length/2+sz*sign*(width/2-.3),y-6,v+sz*length/2+sx*sign*(width/2-.3),length,5.6,!!sz)
    }
    if(a==='home' && b==='west'){
      for(const side of [-1,1]) for(let i=0;i<3;i++)
        arch(x+side*1.46,y,v+(i+.5)*length/3,length/3,3.3,true)
      box(tile,x,y+3.3,v+length/2,3.6,.24,length)
    }
    if(a==='sky') {
      for(const side of [-1,1]) for(let i=0;i<2;i++) arch(u-(i+.5)*length/2,y,z+side*1.75,length/2,3.8,false)
      box(roof,u-length/2,y+3.8,z,length,.34,4.4)
    }
  }
  for(const [key,[,x,y,z,w,d]] of Object.entries(places)){
    floor(x,y,z,w,d,key==='home'||key==='nest'?0xd39970:0xffe5bc)
    box(stone,x,y-.82,z,w+.24,.44,d+.24)
    box(cream,x,-10,z,w-.55,y+9.18,d-.55)
    for(let i=0;i<18;i++){
      const a=i*2.4
      gem(i%3?rock:0x847785,x+Math.cos(a)*w*.55,-9,z+Math.sin(a)*d*.55,2+rand()*3,(y+8)*(.55+.4*rand()),2+rand()*3)
    }
    const h=({home:4.7,nest:3.4,west:4,dawn:5.6,sky:8.5,high:5})[key]
    for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const span=sx?d:w, gap=key==='sea'&&sz===1?10:openings[key+':'+sx+','+sz]||0
      const section=(offset,base,width,height,c,solid=true)=>{
        if(width<=0)return
        box(c,x+sx*(w/2-.14)+sz*offset,y+base,z+sz*(d/2-.14)+sx*offset,sx?.28:width,height,sx?width:.28,solid)
      }
      const quiet=key==='nest'||key==='home'
      const closed=quiet && (gap || (key==='nest' && sz===-1))
      for(const sign of [-1,1]) {
        const opening=closed&&gap?gap+.44:gap
        section(sign*(span+opening)/4,0,(span-opening)/2,closed?h:.85,quiet?cream:ivory)
        if(!closed){
          const inset=key==='nest'?.28:0
          section(sign*((span+gap)/4-inset/2),.85,(span-gap)/2-inset,.1,stone,false)
        }
      }
      if(closed && gap){
        // Дерево заповнює окремий отвір у кладці, чистий прохід зберігається.
        section(0,2.83,gap+.44,h-2.83,cream,false)
        for(const sign of [-1,1]){
          const off=sign*(gap/2+.11)
          box(wood,x+sx*(w/2-.14)+sz*off,y,z+sz*(d/2-.14)+sx*off,sx?.45:.22,2.65,sx?.22:.45,true)
        }
        box(wood,x+sx*(w/2-.14),y+2.65,z+sz*(d/2-.14),sx?.46:gap+.6,.18,sx?gap+.6:.46)
      }
      if(!h||closed)continue
      const count=3
      for(let i=0;i<count;i++){
        const off=(i-(count-1)/2)*span/count
        arch(x+sx*(w/2-.14)+sz*off,y,z+sz*(d/2-.14)+sx*off,span/count,h,!!sx)
      }
    }
    if(h){
      box(ivory,x,y+h,z,w+.62,.32,d+.62)
      box(gold,x,y+h+.32,z,w+.8,.14,d+.8)
      const rise=key==='sky'?8:key==='nest'?2.4:4.6
      add(new T.CylinderGeometry(.13,.707,1,4).rotateY(Math.PI/4).scale(w+1.4,rise,d+1.4),key==='nest'?wood:roof,x,y+h+.46+rise/2,z)
      spire(x,y+h+.46+rise,z,1.6,key==='sky'?7:3)
    }
  }
  // Півколо має спільну хорду з балконом.
  add(new T.CylinderGeometry(5,5,.62,40,1,false,-Math.PI/2,Math.PI),ivory,0,-.31,21)
  cone(stone,0,-8,22,1.3,1.5,6)
  cone(cream,0,-2,22,1.5,3.8,1.37)
  for(let i=0;i<=24;i++){
    const a=(i/24-.5)*Math.PI
    const x=4.88*Math.sin(a),z=21+4.88*Math.cos(a)
    box(cream,x,0,z,.17,.89,.17,true)
    if(i===24)break
    const mid=a+Math.PI/48
    add(new T.BoxGeometry(.67,.14,.21),stone,4.87*Math.sin(mid),.89,21+4.87*Math.cos(mid),mid)
  }
  // Два килими, письмовий стіл і книжковий куток.
  for(const x of [-16,-25]){
    box(gold,x,.99,0,4,.03,3.8)
    box(0xa04d40,x,1.02,0,3.8,.01,3.6)
  }
  box(wood,-25,1,2.6,2.7,.78,.9,true)
  box(cream,-25,1.78,2.6,.64,.035,.43)
  for(const x of [-12.44,-19.56]){
    box(wood,x,1,-4.42,2.2,2.36,.5,true)
    for(let i=0;i<5;i++) for(let k=0;k<11;k++)
      box([tile,stone,gold,roof][(k*7+i)%4],x-.93+.184*k,1.12+.45*i,-4.14,.16,.24+rand()*.16,.12)
  }
  turret(-20.9,-8,-22.9,2.5,26)
  turret(-6,-8,-23.9,1.55,26)
  turret(6,-8,-23.9,1.55,24)
  turret(-20.8,-8,4.9,1.35,16)
  turret(21.8,-8,-23.3,1.6,20)
  tree(-3,0,2.9,1.45);tree(3.9,0,-3.8,.85)
  tree(20,-2,2.4,1.05);tree(15,-2,-2,.7);tree(-18,1,19,.68)
  for(const [x,y,z,w,d] of [[-27,1,-2,3,1.7],[-18,1,3,3,1],[3,0,19,3,.8],[-19,6,-21,1,3],[3,6,-22,4,1],[20,2,-21,2,1],[15,-4,19,2,.8],[-3,0,5,3,.7],[21.9,-2,-2,1,3],[-13,1,19,2,.7]]){
    box(wood,x,y,z,w,.38,d,true);box(0xe69d63,x,y+.38,z,w,.12,d)
  }
  for(const [x,y,z,r] of [[20,-4,19,2],[20,-2,-2,1.2],[-3,0,2.9,1.6]]){
    cone(stone,x,y,z,r,r,.26);cone(z===2.9?0x759947:0x4ab7ba,x,y+.26,z,r-.16,r-.16,.04)
  }
  // Сад спускається до затоки. Висоту під мостами обмежує нижня грань настилу.
  function hill(x,z){
    const edge=Math.hypot((x+9)/24,(z+3)/28)
    return Math.min(-1.3, -1.5-z*.19)-Math.max(0,edge-.73)*17-.32*Math.max(0,x-6)+.38*Math.sin(x*.65+z*.37)
  }
  const slope=new T.PlaneGeometry(60,66,34,38).rotateX(-Math.PI/2)
  const pos=slope.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,hill(pos.getX(i)-9,pos.getZ(i)-3))
  const land=slope.toNonIndexed()
  land.computeVertexNormals()
  add(land,0x84a963,-9,0,-3)
  for(let i=0;i<110;i++){
    const x=rand()*50-34,z=rand()*55-30,y=hill(x,z),s=.5+rand()*.84
    if(y< -5.7 || floors.some(([X,,Z,w,d])=>Math.abs(X-x)<w/2+2*s&&Math.abs(Z-z)<d/2+2*s))continue
    if(i%4) tree(x,y-.27,z,s)
    else cone(0x356b58,x,y-.3,z,1.25*s,.07,6*s)
  }
  for(let i=0;i<84;i++){
    const a=rand()*6.28, r=55+rand()*90, h=3+rand()*21
    if(Math.cos(a)>.28)continue
    gem(0x68868c,r*Math.sin(a),-9,r*Math.cos(a),8,h,10)
    gem(0x739980,r*Math.sin(a),-9+h*.48,r*Math.cos(a),6,h*.58,8)
  }
  for(let i=0;i<500;i++){
    const x=rand()*140-70,z=rand()*110-40
    box(i%2?0x73c5c6:0x5bb9bd,x,-6.01+(i%2)*.012,z,.3+rand()*2,.022,.09)
  }
  box(0x45a7b3,0,-6.2,0,1200,.2,1200)
  for(const [color,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color,roughness:.88}))
    mesh.castShadow=mesh.receiveShadow=true
    model.add(mesh)
  }
  const door=new T.Mesh(new T.BoxGeometry(.14,2.65,2),new T.MeshStandardMaterial({color:wood}))
  door.position.set(-21,2.325,0)
  door.castShadow=true
  door.visible=false
  model.add(door)
  function ground(x,z){
    if(z>=21&&Math.hypot(x,z-21)<4.54)return 0
    return floors.find(([X,,Z,w,d])=>Math.abs(X-x)<=w/2+1e-6&&Math.abs(Z-z)<=d/2+1e-6)?.[1]
  }
  function stand(x,z){
    if(door.visible&&Math.abs(x+21)<.32&&Math.abs(z)<1.24)return
    const y=ground(x,z)
    if(y===undefined||walls.some(([X,Y,Z,w,h,d])=>Y<y+1.85&&Y+h>y+.31&&Math.abs(X-x)<w/2+.24&&Math.abs(Z-z)<d/2+.24))return
    return y
  }
  return {model,stand,door}
}
