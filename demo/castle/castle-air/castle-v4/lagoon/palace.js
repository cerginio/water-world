import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import {places,towers,paths,ground,local,route} from './plan.js'
import {lagoonHeight} from '../../../../../src/scene/lagoonHeight.js'
import {lagoonDecor} from '../../../../../src/scene/lagoonDecor.js'
import {terrain} from './terrain.js'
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
  for(const edge of paths){
    const {a,b,width,sx,sz,u,v,length,y,Y}=route(edge)
    openings[a+':'+sx+','+sz]=openings[b+':'+(-sx)+','+(-sz)]=width
    if(length===0)continue // Суміжні кімнати мають спільний поріг.
    if(y===Y&&y<64)continue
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
    if(a==='deep'||b==='deep'){
      for(const sign of [-1,1]){
        span(tile,sign*(width/2-.1),.88,.18,2.4)
        span(gold,sign*(width/2-.21),2.95,.08,.08,.03)
      }
      span(roof,0,3.28,width+.18,.29)
      for(let j=1;j<length/4;j++){
        const t=j*4/length
        for(const sign of [-1,1]){
          const X=u+sx*t*length+sign*sz*(width/2-.27)
          const Z=v+sz*t*length+sign*sx*(width/2-.27)
          box(wood,X,y+rise*t+.9,Z,.19,2.4,.19)
          gem(0xffcd74,X-sign*sz*.12,y+rise*t+2.6,Z-sign*sx*.12,.13,.21,.13)
        }
      }
    }
    if(n>1){
      span(cream,0,-.82,width-.5,.58,.04)
      for(const t of [.21,.5,.79]){
        const py=y+rise*t-.74
        cone(cream,u+sx*t*length,-14,v+sz*t*length,.75,.48,py+14)
      }
    }
  }
  // Житлові крила вздовж трьох горизонтальних галерей.
  for(const edge of paths){
    const {sx,u,v,length,y,Y}=route(edge)
    if(!length||y!==Y||y===64)continue
    const center=u+sx*length/2, count=Math.round(length/5),bay=length/count
    const depth=y===24?11:8
    floor(center,y,v,length,depth)
    const gap=edge[2]+.32
    for(const dir of [-1,1])for(const side of [-1,1]){
      box(cream,center+dir*(length/2-.16),y-.06,v+side*(depth+gap)/4,.32,5.66,(depth-gap)/2,true)
    }
    for(let i=1;i<count;i+=2){
      const X=u+sx*bay*i
      box(wood,X,y,v+depth/2-1.3,2.7,.45,.84,true)
      box(0xe5a46f,X,y+.45,v+depth/2-1.3,2.72,.14,.86)
    }
    for(const sign of [-1,1]){
      const zz=v+sign*(depth/2-.22)
      for(let i=0;i<count;i++){
        const X=u+sx*bay*(i+.5)
        arch(X,y,zz,bay,5.6,false)
        arch(X,y-7,zz,bay,6.6,false)
        if((i+sign)%3===0)box(cream,X,y,zz,bay-.18,5.47,.34,true)
        else box(stone,X,y-.05,zz,bay-.12,.99,.24,true)
      }
    }
    box(ivory,center,y+5.6,v,length,.28,depth+.35)
    box(cream,center,-2,v,length-.25,y-5,depth-1)
    for(const sign of [-1,1]){
      const g=new T.BoxGeometry(length+.34,.38,depth*.53)
      const p=g.attributes.position
      for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-sign*p.getZ(i)*.72)
      g.computeVertexNormals()
      add(g,roof,center,y+5.91+depth*.18,v+sign*depth*.265)
    }
  }
  function room(x,y,z,kind){
    box(wood,x,y-.02,z,6,.055,4)
    box(kind%2?0xb36344:0x39787a,x,y+.035,z,5.75,.025,3.75)
    // Меблювання стоїть осторонь проходу між вікнами і сходами.
    const desk=(X,Z,w,d,h)=>{
      box(wood,X,y,Z,w,.12,d,true)
      box(stone,X,y+.12,Z,w-.24,h-.12,d-.24,true)
      box(wood,X,y+h,Z,w+.12,.09,d+.12)
    }
    const seat=(X,Z,w=2)=>{
      desk(X,Z,w,1,.36)
      box(0xe4aa74,X,y+.45,Z,w-.08,.17,1)
      box(wood,X,y+.6,Z-.46,w,.55,.13)
    }
    if(kind===0){
      box(stone,x+4,y,z,4.2,3.8,1,true)
      box(wood,x+4,y+1.9,z,4.6,.24,1.4)
      box(0x432d29,x+4,y+.1,z+.54,2.1,1.7,.1)
      for(let j=0;j<5;j++)gem(gold,x+3.3+.35*j,y+.38,z+.64,.18,.35+rand()*.45,.09)
      seat(x-4.7,z-.25,2.6)
    }else if(kind===3){
      desk(x+3,z,3.9,2,1.14)
      box(roof,x+3,y+1.23,z,3.96,.14,2.1)
      for(let i=0;i<27;i++){
        box(ivory,x+1.44+.12*i,y+.88,z+1.22,.11,.08,.42)
        if(![2,6].includes(i%7))box(0x292739,x+1.5+.12*i,y+.96,z+1.12,.06,.065,.24)
      }
      seat(x+3,z+2,1.6)
    }else if(kind===2){
      desk(x+3,z,3.2,3.9,.45)
      box(ivory,x+3,y+.54,z,3.1,.24,3.8)
      for(const a of [-.7,.7])box(cream,x+3+a,y+.78,z-1.25,1.2,.22,.72)
      box(roof,x+3,y+.78,z+.87,3.11,.1,2.1)
    }else if(kind===4){
      tree(x+4,y,z,1.03);tree(x-4,y,z+1,.78)
    }else if(kind===5){
      desk(x,z,5,1.7,.77)
      for(const a of [-1,1])for(const b of [-1,1])seat(x+a*1.6,z+b*1.65,1.15)
    }else if(kind===6){
      cone(gold,x+3,y+.06,z,.35,.2,1.34)
      for(const a of [0,1.57,.7])add(new T.TorusGeometry(1.05,.05,6,36).rotateY(a),gold,x+3,y+1.9,z)
    }else{
      desk(x+3,z,3,1.4,.74)
      box(ivory,x+3,y+.83,z,.85,.025,.6)
      const h=2.2
      box(wood,x-4,y,z-1,4,h,.55,true)
      for(let j=0;j<Math.floor(h/.46);j++)for(let i=0;i<18;i++)
        box([roof,stone,gold,tile][(i+j)%4],x-5.8+i*.21,y+.09+j*.46,z-.7,.18,.23+rand()*.16,.18)
    }
    if(kind!==5)seat(x-2,z+1.3,2.5)
  }
  for(const ids of towers){
    const [,x,base,z]=places[ids[0]], top=base+6*(ids.length-1)
    const beacon=ids[0]==='light'
    box(cream,x,-14,z,17.6,base+13.4,19.6)
    for(const [level,id] of ids.entries()){
      const y=base+6*level, last=y===top
      floor(x,y,z+3,18,14,0xe5bd8a)
      floor(x-7,y,z-7,4,6,0xe5bd8a)
      box(stone,x,y-.66,z+9.95,18.55,.24,.68)
      for(const sign of [-1,1]){
        box(stone,x+sign*8.94,y-.66,z,.62,.24,20.55)
        for(let i=-2;i<=2;i++){
          if(i!==0&&(Math.abs(i)===2||(!last&&i===-1))){
            box(cream,x+sign*8.84,y,z+i*4,.48,5.62,4,true)
          }else arch(x+sign*8.84,y,z+i*4,4,5.62,true)
          if(i!==0||!openings[id+':'+sign+',0'])box(cream,x+sign*8.84,y,z+i*4,.26,.92,3.98,true)
          if(id==='light'&&sign<0&&i===-2){
            arch(x+i*3.6,y,z+sign*9.84,3.6,5.62,false)
            continue
          }
          if((Math.abs(i)===2&&!(beacon&&last&&i===-2&&sign<0))||(!last&&sign<0&&i!==0)){
            box(cream,x+i*3.6,y,z+sign*9.84,3.6,5.62,.48,true)
          }else arch(x+i*3.6,y,z+sign*9.84,3.6,5.62,false)
          if(ids[0]==='cedar'&&i===0&&sign===1&&level>0){
            box(gold,x,y+1.16,z+9.84,3.54,.026,.03)
            for(const a of [-1.4,1.4])box(gold,x+a,y,z+9.84,.05,1.16,.05)
            walls.push([x,y,z+9.84,3.58,1,.14])
          }else if(i!==0||id==='light'||!openings[id+':0,'+sign])box(cream,x+i*3.6,y,z+sign*9.84,3.58,.92,.26,true)
        }
      }
      // Отвір сходової клітки за салоном. Уздовж вікон можна обійти меблі.
      box(cream,x+2.06,y,z-4,13.88,1.1,.22,true)
      box(wood,x+2.06,y+1.1,z-4,13.88,.1,.26)
      if(last)box(stone,x-5.12,y,z-5.55,.18,.98,2.88,true)
      if(last){
        box(stone,x,y-.06,z-7,10,.98,.18,true)
        box(stone,x+5,y-.06,z-8.5,.18,1.08,3,true)
      }
      if(!(beacon&&last))room(x,y,z+5.25,(ids[0]==='pearl'?[4,5,1,2,6]:[0,1,2,3,4,1,2,6])[level])
      if(beacon){
        for(const sign of [-1,1])box(0xb54d37,x,y-.36,z+sign*10,18.3,.32,.49)
      }
      if(last)continue
      floor(x+7,y+3,z-7,4,6)
      box(stone,x,y,z-7,.18+10,4.14,.18,true)
      for(const run of [0,1]){
        const direction=run?-1:1, Z=z-5.5-3*run
        for(let i=0;i<18;i++){
          const t=(i+.5)/18
          floor(x+direction*(10*t-5),y+3*(run+t),Z,10/18,3,i%2?cream:0xe9c291)
        }
      }
    }
    const cedar=ids[0]==='cedar'
    box(ivory,x,top+5.62,z,19.4,.5,21.4)
    box(gold,x,top+6.12,z,19.65,.21,21.65)
    if(beacon){
      cone(roof,x,top+6.33,z,14,5,3.2,8)
      cone(gold,x,top+9.53,z,5,5,.36)
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        cone(roof,x+4.4*Math.cos(a),top+9.89,z+4.4*Math.sin(a),.16,.16,6)
      }
      spire(x,top+15.89,z,5.4,6)
    }else spire(x,top+6.33,z,cedar?13.6:13,cedar?23:14)
    for(const sign of [-1,1]){
      if(!beacon)spire(x+sign*8.6,top+6.33,z+9,2.4,cedar?8:5.8)
      for(let i=0;i<ids.length;i++){
        const yy=base+i*6
        box(stone,x+sign*7.2,yy+1.6,z+10.1,1.3,2.9,.25)
        box(roof,x+sign*7.2,yy+1.75,z+10.25,.84,2.58,.1)
      }
    }
  }

  for(const [key,[,x,y,z,w,d]] of Object.entries(places)){
    if(!w||towers.flat().includes(key))continue
    floor(x,y,z,w,d,key==='home'||key==='nest'?0xd39970:0xffe5bc)
    box(stone,x,y-.82,z,w+.24,.44,d+.24)
    const bottom=key==='deep'||key==='quay'||key==='tide'?-12:-2
    box(cream,x,bottom,z,w-.55,y-.82-bottom,d-.55)
    const h=({deep:3.85,home:5.4,nest:3.9,west:5,dawn:6.4,sky:8,east:5,reed:5.2,grove:0})[key]
    for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const span=sx?d:w, gap=key==='sea'&&sz===1?10:openings[key+':'+sx+','+sz]||0
      const section=(offset,base,width,height,c,solid=true)=>{
        if(width<=0)return
        box(c,x+sx*(w/2-.14)+sz*offset,y+base,z+sz*(d/2-.14)+sx*offset,sx?.28:width,height,sx?width:.28,solid)
      }
      const quiet=key==='nest'||key==='home'
      const closed=(quiet && (gap || (key==='nest' && sz!==1)))|| (key==='deep'&&sz!==1)
      for(const sign of [-1,1]) {
        const opening=closed&&gap?gap+.44:gap
        if(key==='sky'&&sz===1){
          const width=(span-opening)/2
          section(sign*(span+opening)/4,.98,width-.66,.045,wood,false)
          for(let i=0;i<12;i++)section(sign*(opening/2+width*(i+.5)/12),0,.035,.98,gold,false)
          walls.push([x+sign*(span+opening)/4,y,z+d/2-.14,width,1,.24])
          continue
        }
        section(sign*(span+opening)/4,0,(span-opening)/2,closed?h:.85,quiet||key==='deep'?cream:ivory)
        if(!closed){
          const inset=key==='nest'||key==='deep'?.28:0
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
      const count=span>=16?5:3
      for(let i=0;i<count;i++){
        const off=(i-(count-1)/2)*span/count
        arch(x+sx*(w/2-.14)+sz*off,y,z+sz*(d/2-.14)+sx*off,span/count,h,!!sx)
      }
    }
    if(h){
      box(ivory,x,y+h,z,w+.62,.32,d+.62)
      box(gold,x,y+h+.32,z,w+.8,.14,d+.8)
      if(key==='deep')continue
      const rise=key==='sky'?5:key==='nest'?2.4:4.6
      add(new T.CylinderGeometry(.13,.707,1,4).rotateY(Math.PI/4).scale(w+1.4,rise,d+1.4),key==='nest'?wood:roof,x,y+h+.46+rise/2,z)
      spire(x,y+h+.46+rise,z,1.6,key==='sky'?3.5:3)
    }
  }
  // Півколо має спільну хорду з балконом.
  add(new T.CylinderGeometry(5,5,.62,40,1,false,-Math.PI/2,Math.PI),ivory,0,5.69,79)
  cone(stone,0,-2,80,1.3,1.5,6)
  cone(cream,0,4,80,1.5,3.8,1.37)
  for(let i=0;i<=24;i++){
    const a=(i/24-.5)*Math.PI
    const x=4.88*Math.sin(a),z=79+4.88*Math.cos(a)
    box(cream,x,6,z,.17,.89,.17,true)
    if(i===24)break
    const mid=a+Math.PI/48
    add(new T.BoxGeometry(.67,.14,.21),stone,4.87*Math.sin(mid),6.89,79+4.87*Math.cos(mid),mid)
  }
  for(const [x,y,z,s] of [[-5,24,9,1.8],[7,24,0,1.5],[50,30,-32,1.2],[-57,10,76,1.45],[-49,10,68,1.4],[-49,10,76,1.15],[-56,10,68,1.1],[80,7,42,.86]])tree(x,y,z,s)
  for(const [x,y,z,r] of [[4,13,40,2.7],[-4,13,40,2.4],[50,3,75,2.6],[4,34,-32,1.8],[42,30,-33,1.75]]){
    cone(stone,x,y,z,r,r,.26)
    cone(0x54b8bf,x,y+.26,z,r-.14,r-.14,.035)
  }
  for(const [x,y,z,w] of [[-55,24,8,4],[4,6,76,4],[-5,24,11,3],[75,14,7,3],[42,18,8,3],[-56,16,41,4],[42,3,75,3],[48,13,42,3]]){
    box(wood,x,y,z,w,.43,1,true)
    box(0xe7a673,x,y+.43,z,w,.14,1)
  }
  for(const x of [-55,-49]){
    box(wood,x,24,0,3.8,3,.6,true)
    for(let i=0;i<18;i++)for(let j=0;j<6;j++)
      box([tile,stone,gold,roof][(i+j)%4],x-1.72+i*.2,24.16+.46*j,.32,.17,.33,.14)
  }
  box(wood,-64,24,1,4,.48,2.8,true)
  box(ivory,-64,24.48,1,4,.3,2.8)
  box(tile,-63,24.78,1,2,.08,2.8)
  tree(-55,34,-28,1.68)
  for(let i=0;i<18;i++)gem(0xe4a044,-55+Math.sin(i*2.4)*1.76,39+i*.14,-28+Math.cos(i*2.4)*1.76,.94,.87,.94)
  for(const [x,z,s] of [[-21,-34,2],[-25,-32,1.4],[-28,-36,1.7],[-18,-35,1.4],[-26,-24,1.6]]){
    tree(x,ground(x,z)-.35,z,s)
  }
  // Вікно з двома стулками, полиця для сидіння і вогнище.
  box(wood,-64,24.01,8.14,9.5,.51,1.14,true)
  box(0xe4aa74,-64,24.51,8.14,9.36,.16,1.11)
  box(stone,-68,24.01,4,1.45,3.8,3,true)
  box(wood,-68,25.69,4,1.74,.22,3.4)
  box(0x482933,-67.25,24.15,4,.09,1.44,2.1)
  for(let i=0;i<7;i++)gem(gold,-67.16,24.5,3.32+i*.22,.15,.25+.28*rand(),.23)
  for(const sign of [-1,1]){
    box(wood,-64+sign*3.18,24.9,8.54,3.1,2.98,.2)
    for(let i=0;i<7;i++)box(tile,-64+sign*(1.9+i*.42),25,8.37,.37,2.84,.23)
  }
  // Два напрямки погляду, вільна вісь проходу крізь залу.
  cone(gold,-4.8,44,-55.1,.58,.25,.43)
  cone(tile,-4.8,44.43,-55.1,.72,.72,.22)
  walls.push([-4.8,44,-55.1,1.3,.65,1.3])
  for(let j=0;j<3;j++)add(new T.TorusGeometry(1.45+j*.24,.045,6,56).rotateX(Math.PI/2),gold,-4.8,44.035,-55.1)
  // Теплі полиці внизу, зарості та косяк риб за склом.
  for(const x of [38.7,53.3]){
    for(const z of [165.9,174.1]){
      const facing=x<46?1:-1
      box(wood,x,-5,z,.74,3.52,3.65,true)
      for(let j=0;j<6;j++)for(let i=0;i<16;i++)
        box([stone,tile,gold,cream][(i+j)%4],x+.39*facing,-4.88+.55*j,z-1.6+i*.21,.19,.28+.19*rand(),.16)
    }
  }
  box(wood,43,-5,174.45,3.6,.47,1,true)
  box(0xcc7b52,43,-4.53,174.45,3.68,.17,1.08)
  box(roof,46,-4.99,172,6,.035,3)
  for(let i=0;i<105;i++){
    const x=31+rand()*30,z=178+rand()*16,h=ground(x,z)
    gem(i%2?0x237674:0x419981,x,h+.5,z,.34,1+rand()*2.6,.34)
  }
  for(let i=0;i<24;i++){
    const x=40+rand()*12,y=-3.9+rand()*1.7,z=180+rand()*8
    gem(i%3?0xffba57:ivory,x,y,z,.38,.16,.09)
    gem(stone,x+.37,y,z,.12,.17,.07)
  }
  // Аркада під верхньою галереєю спирається на бічні пілони обабіч зали.
  for(const [a,b] of [[-43,-16],[-16,16],[16,37]]){
    for(const sign of [-1,1])arch((a+b)/2,45,-62+sign*1.46,b-a,18.6,false)
  }
  for(const X of [-16,16])box(stone,X,32,-62,1.4,13,4)
  for(let i=0;i<460;i++){
    const x=rand()*217-109,z=rand()*202-100
    if(placesNear(x,z)||ground(x,z)<3)continue
    if(z>8&&z<70&&Math.abs(x+64)<8)continue
    if(z>-55&&z<5&&x>-62&&x<14)continue
    const h=ground(x,z),s=.7+rand()*1.5
    cone(0x315e4e,x,h-1,z,1.5*s,.1,6*s)
  }
  function placesNear(x,z){
    return floors.some(([X,,Z,w,d])=>Math.abs(X-x)<w/2+3&&Math.abs(Z-z)<d/2+3)
  }
  for(const palm of lagoonDecor(lagoonHeight).palms){
    const [x,z]=local(palm.x,palm.z)
    if(placesNear(x,z))continue
    const y=ground(x,z),h=palm.scale*6
    cone(wood,x,y-.5,z,.29,.15,h+.5)
    for(let j=0;j<7;j++){
      const a=j*6.28/7
      add(new T.DodecahedronGeometry(1).scale(.7,.3,2.3).rotateX(.26).translate(0,0,1.55),0x579254,x,y+h,z,a)
    }
  }
  // Знизу видно світлу поверхню води крізь вікно читальні.
  const sea=new T.Shape()
  sea.moveTo(-1700,-1700);sea.lineTo(-1700,1700);sea.lineTo(1700,1700);sea.lineTo(1700,-1700)
  // Вирізи в рівні моря тільки в межах стін сухих сходів.
  for(const edge of paths){
    const [a,b]=edge
    if(a!=='deep'&&b!=='deep')continue
    const {sx,sz,u,v,length,y,Y,width}=route(edge)
    const cut=new T.Path()
    for(const [height,side] of [[-.19,-1],[-.19,1],[3.43,1],[3.43,-1]]){
      const t=(-height-y)*length/(Y-y),offset=side*(width/2-.1)
      const x=u+sx*t+sz*offset,z=v+sz*t+sx*offset
      if(side===-1&&height<0)cut.moveTo(x,-z)
      else cut.lineTo(x,-z)
    }
    sea.holes.push(cut)
  }
  add(new T.ShapeGeometry(sea).rotateX(-Math.PI/2),0x3c9ead,0,0,0)
  for(let i=0;i<900;i++){
    const x=rand()*650-230,z=rand()*490
    if((x<40||x>85||z<90||z>178)&&ground(x,z)<-.6)box(0x73c6c7,x,.03,z,rand()*5+.6,.025,.2)
  }
  for(const [color,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color,roughness:.88}))
    mesh.castShadow=mesh.receiveShadow=true
    model.add(mesh)
  }
  const door=new T.Mesh(new T.BoxGeometry(.14,2.65,2),new T.MeshStandardMaterial({color:wood}))
  door.position.set(-59,25.325,4)
  door.castShadow=true
  door.visible=false
  model.add(door)
  const shade=new T.Mesh(new T.BoxGeometry(3.28,2.97,.14),new T.MeshStandardMaterial({color:tile}))
  shade.position.set(-64,26.4,8.56)
  shade.visible=false
  shade.castShadow=true
  const lamp=new T.Mesh(new T.SphereGeometry(2.42,24,16),new T.MeshStandardMaterial({color:0xffbd56}))
  lamp.position.set(88,34.9,170)
  model.add(shade,lamp)
  const land=terrain()
  model.add(land)
  function stand(x,z,feet){
    if(door.visible&&Math.abs(x+59)<.32&&Math.abs(z-4)<1.24)return
    let y
    if(x>=108){
      const h=ground(x,z)
      if(h>=.08&&h<5)return h
      return
    }
    if(z>=79&&Math.hypot(x,z-79)<4.54)y=6
    for(const [X,H,Z,w,d] of floors){
      if(Math.abs(X-x)>w/2+1e-6||Math.abs(Z-z)>d/2+1e-6)continue
      if(y===undefined||Math.abs(H-feet)<Math.abs(y-feet))y=H
    }
    if(y===undefined||walls.some(([X,Y,Z,w,h,d])=>Y<y+1.85&&Y+h>y+.31&&Math.abs(X-x)<w/2+.24&&Math.abs(Z-z)<d/2+.24))return
    return y
  }
  return {model,stand,door,land,shade,lamp}
}
