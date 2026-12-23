import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Локальна вісь +X від хвоста до носа. Один набір геометрії на вид.
function shape(kind){
  const parts=[]
  function add(g,hex){
    const c=new T.Color(hex), colors=[]
    for(let i=0;i<g.attributes.position.count;i++) colors.push(c.r,c.g,c.b)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    parts.push(g)
  }
  function oval(c,x,y,z,w,h,d){
    add(new T.SphereGeometry(1,16,10).scale(w,h,d).translate(x,y,z),c)
  }
  function fin(c,a,b,d){
    const g=new T.BufferGeometry().setFromPoints([a,b,d].map(([x,y,z])=>new T.Vector3(x,y,z)))
    g.setIndex([0,1,2]);g.computeVertexNormals();add(g,c)
  }
  const ink=0x102039, gold=0xffbe28, pearl=0xfff4cf
  function eyes(x,y,z,r){
    for(const s of [-1,1]){
      oval(gold,x,y,z*s,r,r,r)
      oval(ink,x+r*.25,y,z*s+s*r*.46,r*.72,r*.76,r*.65)
    }
  }
  if(kind==='octopus'){
    oval(0xc34136,-.09,.32,0,.24,.31,.23)
    oval(0xff7941,.13,.21,0,.2,.17,.21)
    eyes(.26,.26,.14,.066)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, path=[]
      for(let j=0;j<=8;j++){
        const u=.1+j*.077, b=a+.21*Math.sin(j*.72+i)
        path.push(new T.Vector3(u*Math.cos(b),.085+.1*Math.exp(-j)+.03*Math.sin(j+i),u*Math.sin(b)))
      }
      const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path),16,1,7)
      const p=tube.attributes.position
      for(let j=0;j<p.count;j++){
        const k=Math.floor(j/8)/16, center=tube.parameters.path.getPointAt(k)
        const pt=new T.Vector3().fromBufferAttribute(p,j).sub(center).multiplyScalar(.082-.069*k).add(center)
        p.setXYZ(j,pt.x,pt.y,pt.z)
      }
      add(tube,i%2?0xf16437:0xd84530)
    }
  }else if(kind==='ray'){
    oval(0x235471,0,0,0,.61,.145,.38)
    oval(pearl,.04,-.048,0,.55,.11,.34)
    for(const s of [-1,1]){
      const wing=new T.PlaneGeometry(1,1,10,16),p=wing.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i),v=p.getY(i)+.5
        p.setXYZ(i,u*(1.07-v)-.32*v,.08*Math.cos(u*3)*(1-v),s*(.13+1.1*v))
      }
      wing.computeVertexNormals();add(wing,0x296281)
      for(let j=1;j<12;j++)oval(0x87e6ea,.17*Math.sin(j*8)-.01*j,.077-.004*j,s*(.25+.045*j),.025,.012,.025)
    }
    add(new T.CylinderGeometry(.055,.007,1.42,8).rotateZ(-Math.PI/2).translate(-1.75/2,0,0),ink)
    eyes(.35,.082,.19,.05)
  }else{
    const shark=kind==='shark', tall=kind==='banner', wrasse=kind==='wrasse'
    const h=shark?.17:tall?.37:wrasse?.21:.145, w=shark?.87:.5
    const back=shark?0x496881:tall?gold:wrasse?0x04c9bc:0x4695dc
    const tail=shark?back:tall?pearl:wrasse?0xf5534c:gold
    oval(back,0,0,0,w,h,.13)
    oval(shark?0xcadbd6:pearl,.035,-h*.35,0,w*.95,h*.69,.126)
    if(shark)oval(back,-.62,0,0,.49,.088,.072)
    const base=shark?-1:-.43
    for(const s of [-1,1]){
      fin(tail,[base+.09,0,0],[base-.29,s*(shark&&s>0?.38:.23),0],[base-.17,0,0])
      fin(back,[.24,0,.08*s],[-.12,-.04,.08*s],[shark?-.36:-.18,-.12,(shark?.59:.32)*s])
      if(tall)for(const x of [-.21,.16])oval(ink,x,0,s*.064,.077,.32,.073)
      if(wrasse)oval(0xf34572,0,.03,.116*s,.36,.045,.02)
      if(shark)for(let k=0;k<4;k++)oval(ink,.3+k*.042,0,s*(.121-k*.003),.008,.067,.006)
    }
    fin(tall?pearl:back,[.19,h*.68,0],[-.29,h*.57,0],[tall?-.66:-.19,h+(shark?.32:tall?.4:.075),0])
    eyes(w*.68,.04,.088,shark?.026:.048)
  }
  for(const g of parts)g.deleteAttribute('uv')
  return mergeGeometries(parts)
}

// Замкнені проходи між склом та рифом. Зграя тримає спільний курс,
// але кожна риба має власну фазу хвоста й відхилення від траєкторії.
/** @type {[string,number,number,number,number,number,number,number,number][]} */
const routes=[
  // вид, кількість, центр, півосі, рад/с, масштаб
  ['shoal',24,30,-3.3,169,1.85,1.35,.48,.35],
  ['shoal',18,47,-2.8,183,1.57,1.16,-.41,.4],
  ['banner',4,35,-3.15,170.5,.97,.56,.72,.56],
  ['banner',3,47.9,-3.7,183.6,.74,1.13,-.57,.61],
  ['wrasse',3,30,-4.5,170,1.6,.59,-.76,.7],
  ['wrasse',4,46.4,-4.7,183.5,.65,1.1,.67,.67],
  ['shark',1,29.7,-2.65,168.95,1.65,1.18,.43,1.12],
  ['shark',1,47,-2.65,183.6,1.49,1.45,-.39,1.07],
  ['ray',1,29.7,-5.35,168.9,1.24,.88,-.39,.82],
  ['ray',1,47,-5.35,183.75,1.05,.84,.33,.79],
  ['octopus',1,35.25,-7.16,167.55,0,0,.6,.63],
  ['octopus',1,47,-16.56,186.5,0,0,.47,.63],
]

// Межі всіх фаз bend, включно з кінцями плавців і щупалець.
function envelope(kind,geometry){
  const box=new T.Box3(),p=geometry.attributes.position,pt=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const arm=kind==='octopus', wing=kind==='ray'
    const dx=arm?.09:0, dz=arm?.09:wing?0:.24*Math.max(0,-x)
    const dy=arm?0:wing?.36*z*z:.12*Math.abs(z)
    box.expandByPoint(pt.set(x-dx,y-dy,z-dz))
    box.expandByPoint(pt.set(x+dx,y+dy+(arm?.11:0),z+dz))
  }
  return box
}

export function marine(model){
  const bounds=new T.Box3()
  const pose=new T.Object3D(), batches=new Map(), clock={value:0}
  for(const [kind,count] of routes){
    if(batches.has(kind))continue
    const n=routes.filter(r=>r[0]===kind).reduce((a,r)=>a+r[1],0)
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.52})
    const bend=kind==='ray'?`transformed.y+=.36*p.z*p.z*sin(t+p.x*3.-abs(p.z)*2.);`:
      kind==='octopus'?`float arm=smoothstep(.22,.7,length(p.xz));
      transformed.xz+=arm*.09*vec2(sin(t+p.z*8.),cos(t+p.x*7.));
      transformed.y+=arm*.055*(1.+sin(t*1.3+p.z*6.));`:
      `transformed.z+=.24*max(0.,-p.x)*sin(t+p.x*4.);
       transformed.y+=.12*abs(p.z)*cos(t);`
    mat.customProgramCacheKey=()=>kind
    mat.onBeforeCompile=shader=>{
      shader.uniforms.reefTime=clock
      shader.vertexShader='uniform float reefTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 p=position,transformed=p;
        float id=float(gl_InstanceID);
        float t=reefTime*(${kind==='ray'?'2.6':kind==='octopus'?'1.8':kind==='shark'?'4.2':'10.8'}+.35*sin(id*3.7))+id*4.1;
        ${bend}`)
    }
    const mesh=new T.InstancedMesh(shape(kind),mat,n)
    mesh.userData.volume=envelope(kind,mesh.geometry)
    mesh.name='Reef '+kind;mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    model.add(mesh);batches.set(kind,mesh)
  }
  return function updateMarine(time,distance,water=null){
    clock.value=time
    for(const mesh of batches.values()){
      mesh.visible=distance<65;mesh.count=0
    }
    if(distance>=65)return
    let lane=0
    for(const [kind,count,x,y,z,rx,rz,speed,size] of routes){
      const mesh=batches.get(kind), school=kind==='shoal', den=kind==='octopus'
      for(let i=0;i<count;i++){
        const phase=lane*2.39+i*1.74, a=time*speed+lane*1.73+(school?i*.052:i*6.28/count)
        const c=Math.cos(a),s=Math.sin(a), offset=school?.61*Math.sin(phase):0
        const feed=kind==='wrasse'?.5+.5*Math.sin(phase+time*2):0
        const hide=den?Math.pow(.5+.5*s,3):0
        pose.position.set(x+(rx+offset)*c,y+(den?0:(school?.46:.16)*Math.sin(phase+time*1.4)-feed*.32),z+(rz+offset)*s-1.43*hide*(x<38?1:-1))
        pose.rotation.set(.13*Math.sin(a),den?(x<38?-.55:1.75)+.19*c:Math.atan2(-rz*c*speed,-rx*s*speed),den?0:-.58*feed+.07*Math.sin(phase+time),'YXZ')
        pose.scale.setScalar(size*(1+.11*Math.sin(phase)-hide*.36))
        pose.updateMatrix()
        bounds.copy(mesh.userData.volume).applyMatrix4(pose.matrix)
        const gap=water?water.minimum(bounds)-bounds.max.y:Infinity
        // Починаємо занурення до наближення западини, без зламу швидкості.
        const dive=gap>=.9?0:gap<=.5?.7-gap:(.9-gap)**2/.8
        // У нішах під полицею є лише 6 см вільного ходу до опори.
        pose.matrix.elements[13]-=den?Math.min(.06,dive):dive
        mesh.setMatrixAt(mesh.count++,pose.matrix)
      }
      lane++
    }
    for(const mesh of batches.values())mesh.instanceMatrix.needsUpdate=true
  }
}
