import { wreck } from './wreck.js'
import { Quaternion, CylinderGeometry, DodecahedronGeometry, Vector3, TubeGeometry, CatmullRomCurve3 } from 'three'

// x, z, радіус полиці, відмітка верхньої грані, висота колонії.
export const shelves = [
  [32,161.8,3.8,-3.9,2.4], [29,177,4.2,-4.4,2.9], [18,163,4,-3.2,1.9],
  [16,177,3.7,-4.7,3.1], [34,184,5.3,-3.4,2.1], [40,185,2.9,-6.1,3.2],
  [55,184,4.5,-3.6,2.2], [57,192,5.1,-3.3,1.9], [39,198,4,-3.7,2.3],
  [55,201,4.8,-5.5,3.4], [25,191,4.7,-4.4,2.7],
]

// На сітці 6,25 м провал має охоплювати кілька вузлів поперек.
// Гребені обабіч русла залишають відкритим напрям погляду з вікна.
export function reefHeight(x,z,h) {
  if (x<8 || x>68 || z<148 || z>211 || h>-3) return h
  const lobe=(u,v,w,d)=>{
    const t=Math.max(0,1-((x-u)/w)**2-((z-v)/d)**2)
    return t*t*(3-2*t)
  }
  const cleft=13*lobe(28,169,10,7)+7*lobe(21,173,9,6)
    +15*lobe(47,189,8,11)+8*lobe(37,192,9,7)
  const ridge=4*lobe(26,158,13,9)+5*lobe(27,180,13,7)
    +5.5*lobe(36,184,8,8)+6*lobe(58,189,10,12)+6*lobe(45,202,15,9)
  return Math.min(-2.8,h+ridge-cleft)
}

export function reef(add,ground) {
  wreck(add)
  // Кам’яні ніші з відкритою полицею перед входом.
  for(const [x,y,z,side] of [[35.25,-7.35,166.75,1],[47,-16.75,187.3,-1]]){
    const base=ground(x,z)-.35
    add(new CylinderGeometry(1.12,1.53,y-base,10),0x89715c,x,(base+y)/2,z)
    for(const k of [-1,1]){
      add(new DodecahedronGeometry(1).scale(.48,.53,.6),0x735d53,x+k*1.23,y+.31,z-side*.59)
    }
    add(new DodecahedronGeometry(1).scale(1.55,.23,.59),0x936b52,x,y+1.12,z-side*.72)
  }
  // Асиметрична вапнякова перемичка між берегами західної ущелини.
  const spine=new CatmullRomCurve3([
    [25,-12,163],[24,-6,164],[25,-4,165],[24,-3,168],
    [22,-2.8,171],[22,-4.3,174],[21,-8,176],[20,-12,176],
  ].map(([x,y,z])=>new Vector3(x,y,z)))
  const arch=new TubeGeometry(spine,54,1,18,false)
  const p=arch.attributes.position
  for(let i=0;i<p.count;i++){
    const center=spine.getPointAt(Math.floor(i/19)/54)
    const offset=new Vector3().fromBufferAttribute(p,i).sub(center)
    const radius=1.28+Math.max(0,-center.y-3)*.25+.17*Math.sin(p.getZ(i)*3)
      +.16*Math.sin(p.getY(i)*6+p.getX(i))+.14*Math.cos(p.getX(i)*5)
    const point=center.add(offset.multiplyScalar(radius))
    p.setXYZ(i,point.x,point.y,point.z)
  }
  const faces=arch.toNonIndexed()
  faces.computeVertexNormals()
  add(faces,0x927c63,0,0,0)
  const up=new Vector3(0,1,0)
  const colors=[0xff634b,0xffb546,0xcd619d,0x42c7aa]
  function branch(start,delta,r,color) {
    const mid=start.clone().addScaledVector(delta,.5)
    const stem=new CylinderGeometry(r*.63,r,delta.length()+r*.65,5)
    stem.applyQuaternion(new Quaternion().setFromUnitVectors(up,delta.clone().normalize()))
    add(stem,color,mid.x,mid.y,mid.z)
    return start.clone().add(delta)
  }
  shelves.forEach(([x,z,r,top,size],i)=>{
    // Заглиблений цоколь та два нерівні уступи з пласким верхом.
    let foot=ground(x,z)-1.5
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6
      foot=Math.min(foot,ground(x+r*Math.cos(a),z+r*Math.sin(a))-.5)
    }
    // Полиці з рваними краями, підмивом та розломами між шарами.
    const layers=Math.max(2,Math.ceil((top-foot)/1.45))
    const step=(top-foot)/layers
    for(let layer=0;layer<layers;layer++){
      const y=top-step*layer
      const g=new CylinderGeometry(1,1,1,18,4)
      const pos=g.attributes.position
      for(let n=0;n<pos.count;n++){
        const u=pos.getX(n), v=pos.getZ(n), h=pos.getY(n)-.5
        const angle=Math.atan2(u,v)
        const band=Math.sin(3*angle+i)+.6*Math.cos(7*angle+layer*.6)
        const radius=r*(.83+.14*band+.08*Math.sin(layer*2+i)-.19*h-.21*h*h
          +.08*Math.sin(angle*5+layer)+.06*Math.sin(h*8+layer))
        const lip=layer===0 && h===0 ? 0 : .14*Math.sin(angle*3+layer)*Math.hypot(u,v)
        pos.setXYZ(n,u*radius,(step+.26)*h+lip,v*radius*.91)
      }
      const flat=g.toNonIndexed()
      flat.computeVertexNormals()
      add(flat,[0xd6c495,0x897d72,0x69716c,0x776b66][layer===0?0:1+layer%3],x,y,z,i)
    }
    for(let k=0;k<13;k++){
      const angle=k*2.4+i, layer=k%3
      const distance=r*(.61+layer*.27), u=x+distance*Math.cos(angle), v=z+distance*Math.sin(angle)
      // Не перекривати русло брилами з протилежних схилів.
      if((u<39 && Math.abs(v-169)<4.8) || (v>177 && Math.abs(u-47)<5.4)) continue
      const bottom=ground(u,v)-.45
      if(bottom>top-.5 || shelves.some(([cx,cz,width],n)=>
        n!==i && Math.hypot(u-cx,v-cz)<r*.58+width*.62)) continue
      const height=(top-bottom)*(.79-layer*.22+.085*Math.sin(7*k+i))
      const rock=new DodecahedronGeometry(1).rotateZ(angle).scale(r*(.34+.09*Math.cos(k)),height*.62,r*.36)
      add(rock,[0x716864,0x897562,0x555361,0x636b64][k%4],u,bottom+height*.48,v,angle)
    }
    for(let j=0;j<11;j++){
      const angle=j*2.4+i, u=x+r*.43*Math.cos(angle), v=z+r*.43*Math.sin(angle)
      const h=size*(.72-j*.038), color=colors[(i+Math.floor(j/7))%4]
      if((j+i)%3===0){
        for(let k=0;k<4;k++){
          const disc=new DodecahedronGeometry(1).scale(.29*h,.11*h,.24*h)
          add(disc,color,u+.065*h*Math.sin(k*3),top+h*(.07+k*.13),v,angle+k)
        }
        continue
      }
      function fork(origin,tilt,length,depth) {
        const spread=length*Math.sin(tilt)
        const delta=new Vector3(spread*Math.cos(angle),length*Math.cos(tilt),spread*Math.sin(angle))
        const end=branch(origin,delta,.145*length,depth?color:0xffd7a1)
        if(depth){
          fork(end,tilt*.55-.58,length*.68,depth-1)
          fork(end,tilt*.6+.48,length*.75,depth-1)
        }
      }
      fork(new Vector3(u,top-.025,v),.23*Math.sin(angle),h*.43,3)
    }
  })
}
