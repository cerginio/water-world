import * as T from 'three'

// Один повтор у метрах для всіх поверхонь. У другій карті R — висота,
// G — шорсткість, BA — зерно й плями. Обидві читає стандартний матеріал Three.
const repeat=2.4
const finishes={
  ashlar:[.94,.014], paving:[.79,.008], plaster:[.93,.005],
  timber:[.59,.003], boards:[.69,.005], brass:[.32,.001],
}

function maps(kind){
  const plaster=kind==='plaster'
  const n=plaster?512:256, rgb=new Uint8Array(n*n*4), relief=new Uint8Array(rgb.length)
  let seed=137
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const grid=Float32Array.from({length:64*64},rand)
  const mix=(a,b,t)=>a+(b-a)*t
  function noise(u,v,size){
    const x=u*size,y=v*size,i=Math.floor(x),j=Math.floor(y)
    const at=(a,b)=>grid[(a&(size-1))+64*(b&(size-1))]
    return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j)
  }
  const frac=x=>x-Math.floor(x)
  const edge=x=>Math.abs(frac(x+.5)-.5)
  const clamp=x=>Math.min(1,Math.max(0,x))
  for(let i=0;i<n*n;i++){
    const u=(i%n)/n,v=Math.floor(i/n)/n
    const fleck=rand(), fine=noise(u,v,64), cloud=noise(u,v,plaster?32:8)
    let tone=.78+.12*cloud+.1*fleck, height=.42+.14*fine, gloss=.93
    let green=1,blue=1
    if(kind==='timber'||kind==='boards'){
      const across=v+.035*noise(u,v,4)+.007*fine+.013*cloud
      const grain=Math.sin(Math.PI*2*across*81)
      const board=kind==='boards'
      const seam=board?clamp(edge(v*12)*22):1
      tone=(.65+(.055+.14*cloud)*grain+.18*cloud+.08*fleck)*seam+.22*(1-seam)
      if(board)tone*=.88+.22*grid[Math.floor(v*12)]
      height=seam*(.56+.09*grain)
      gloss=.8-.15*grain
      blue=.88+.16*cloud
    }else if(kind==='brass'){
      const patina=clamp((.36-cloud*.6-fine*.4)*6)
      tone=.98-.55*patina-.09*fleck
      green=1+.8*patina
      blue=1+1.6*patina
      gloss=.65+.35*patina+.12*fleck
    }else if(plaster){
      // Скол у вапні відкриває перев'язані ряди охристої цегли.
      const chip=clamp((.235-cloud*.55-fine*.15-fleck*.08-noise(u,v,8)*.22)*32)
      const row=v*96, brick=u*32+.5*(Math.floor(row)%2)
      const clay=chip*clamp(Math.min(edge(row)*8,edge(brick)*22))
      tone*=1-.28*clay
      green=1-.48*clay
      blue=1-.63*clay
      height-=.37*chip-.19*clay
    }else{
      const rough=kind==='ashlar'
      const row=v*6+(rough?.09:0)*(fine-.5)
      const j=(Math.floor(row)+6)%6, count=rough?[3,4,3,5,4,3][j]:3
      const col=u*count+.5*(j%2)+(rough?.11:0)*(cloud-.5)
      const block=grid[j*8+(Math.floor(col)+count)%count]
      const dist=Math.min(edge(row)/6,edge(col)/count)*repeat
      const face=clamp((dist-.005)*65)
      const pore=fleck<.035?.22:0
      tone=mix(rough?.36:1,.61+.24*block+.1*fine+.06*fleck-pore,face)
      green=.95+.08*block
      blue=.89+.16*block
      height=face*(.58+.14*fine-pore)
      gloss=.98-.17*face*block
    }
    const k=i*4
    rgb[k]=255*clamp(tone)
    rgb[k+1]=255*clamp(tone*green)
    rgb[k+2]=255*clamp(tone*blue)
    relief[k]=255*clamp(height)
    relief[k+1]=255*clamp(gloss)
    relief[k+2]=255*(.45*fine+.3*cloud+.25*fleck)
    rgb[k+3]=255
    relief[k+3]=255*cloud
  }
  function texture(bytes){
    const t=new T.DataTexture(bytes,n,n)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.repeat.setScalar(1/(plaster?4*repeat:repeat))
    t.generateMipmaps=true
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.anisotropy=4
    t.needsUpdate=true
    return t
  }
  const bumpMap=texture(relief)
  return {map:texture(rgb),bumpMap,roughnessMap:bumpMap}
}

// Координати в метрах до об'єднання геометрій. За межами зони
// стоку велика відстань лишає поверхню сухою навіть під тим самим дахом.
export function exposure(g,site={}){
  const {position:p,normal}=g.attributes
  const data=new T.BufferAttribute(new Float32Array(p.count*4),4)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const half=site.tread?.[i] ?? 0
    const vertical=Math.abs(normal.getY(i))<.2
    const base=vertical && site.base ? y-site.base(x,z,normal,i) : 99
    const drain=vertical && site.drain ? site.drain(x,y,z,normal,i) : 99
    data.setXYZW(i,half,base,drain,y)
  }
  g.setAttribute('exposure',data)
}

// Статичні маски на самій кладці без додаткових граней на стиках.
export const weathered=kind=>['ashlar','plaster','paving'].includes(kind)

function weather(shader){
  shader.vertexShader='attribute vec4 exposure; varying vec4 vSite; varying vec2 vMeters;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSite = exposure;
      vMeters = uv;`)
  shader.fragmentShader='varying vec4 vSite; varying vec2 vMeters;\n'+
    shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec4 grain = texture2D(bumpMap, vBumpMapUv);
      float scatter = grain.b - 0.5;
      float joint = 1.0 - smoothstep(0.18, 0.55, grain.r);
      float foot = 1.0 - smoothstep(0.02, 0.86, vSite.y + scatter * 0.54);
      float line = vSite.z + scatter * 0.11;
      float runoff = 1.0 - smoothstep(0.07, 0.39 + 0.17 * foot, abs(line) + scatter * 0.19);
      runoff *= 0.77 + 0.23 * sin(71.0 * line + scatter);
      float wet = max(foot * 0.79, runoff);
      float moss = wet * (0.25 + 0.7 * joint + scatter);
      float wear = 0.0;
      if (vSite.x > 0.0) {
        float across = abs(vMeters.y + 0.09 * scatter);
        float edge = vSite.x - across;
        wear = 1.0 - smoothstep(0.18, 0.96, across);
        float patchiness = (grain.a - 0.5) * 0.72 + scatter * 0.39;
        moss = 1.0 - smoothstep(-0.06, 0.24, edge + patchiness - joint * 0.12);
        wet = moss * 0.65;
      }
      float salt = 1.0 - smoothstep(0.35, 1.22, vSite.w + scatter * 0.43);
      vec3 stone = diffuseColor.rgb * (1.0 + 0.26 * wear - 0.53 * wet);
      // Вицвілий відкритий фасад над смугою вологи.
      float sun = step(abs(vSite.z), 30.0) * (1.0 - wet);
      stone = mix(stone, vec3(0.98, 0.88, 0.72), sun * (0.13 + scatter * 0.18));
      stone = mix(stone, vec3(0.068, 0.113, 0.031), clamp(moss, 0.0, 0.91));
      diffuseColor.rgb = mix(stone, vec3(0.91, 0.89, 0.77),
        salt * (0.16 + 0.46 * joint + 0.16 * scatter) * (1.0 - wear));
      roughnessFactor *= 1.0 - 0.4 * wear - 0.22 * wet;`)
}

// Один об'єм породи для склепіння, стін, натікань і дна. Координати в метрах.
function limestone(shader){
  shader.vertexShader='varying vec3 rockP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n rockP=position;')
  shader.fragmentShader=`
    varying vec3 rockP;
    float mineral(vec3 p){
      vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      vec4 a=i.xxyy+vec4(0.,1.,0.,1.);
      vec4 h=a.xyxy+113.*a.zzww+47.*i.z;
      vec4 n=mix(fract(sin(h)*4375.13),fract(sin(h+47.)*4375.13),f.z);
      return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
    }
  `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 q=rockP;
    float west=1.-smoothstep(-44.,-35.,q.x);
    float cloud=mineral(q*.76), chip=mineral(q*6.8), grit=mineral(q*71.);
    float fine=1.-smoothstep(.012,.065,length(fwidth(q)));
    float split=q.x+31.7+.23*(q.z+20.)-.18*q.y+.32*(cloud-.5)+.07*(chip-.5);
    float bed=q.y+.19*q.x-.08*q.z+.39*smoothstep(-.045,.045,split)+.24*cloud+.055*chip;
    float rind=abs(fract(bed*.83)-.5);
    float crack=1.-smoothstep(.008,.045+fwidth(bed),rind);
    float seam=1.-smoothstep(.014,.085,abs(split));
    float iron=1.-smoothstep(.015,.09,abs(rind-.095));
    float drip=mineral(q*vec3(2.6,.15,2.6)+cloud*.36);
    float flow=smoothstep(.57,.84,drip+.11*cloud);
    float channel=abs(q.z+20.+1.6*sin(.56*q.x)+.25*(chip-.5));
    float mud=(1.-smoothstep(.38,1.42,channel))*(1.-smoothstep(2.08,2.41,q.y));
    float pool=(1.-smoothstep(1.85,1.918,q.y+.013*chip))*(1.-smoothstep(.72,1.42,channel));
    float wet=max(pool,max(.55*mud,flow*(1.-smoothstep(5.,8.,q.y))));
    vec3 marl=mix(vec3(.135,.119,.105),vec3(.39,.31,.225),cloud+.14*sin(16.*bed));
    marl=mix(marl,vec3(.55,.225,.067),iron*(.28+.58*cloud));
    vec3 chalk=mix(vec3(.32,.23,.157),vec3(.84,.725,.51),smoothstep(.22,.85,drip+.16*chip));
    vec3 stone=mix(marl,chalk,west)*mix(.73,1.23,chip);
    stone*=1.-(.66*crack+.24*seam)*(1.-.76*west);
    stone=mix(stone,vec3(.19,.103,.057),mud*.68);
    stone*=1.+fine*(.44*(grit-.5)-.38*smoothstep(.8,.96,grit));
    diffuseColor.rgb=mix(stone*(1.-.43*wet),vec3(.044,.064,.061),pool*.9);
    roughnessFactor=mix(.96-.14*chip,.13,wet);
    float relief=(.009*chip+.0018*grit*fine-.013*crack-.019*seam+.018*drip)*(1.-pool);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 dxRock=dFdx(-vViewPosition), dzRock=dFdy(-vViewPosition);
    vec3 rx=cross(dzRock,normal),rz=cross(normal,dxRock);
    float detRock=dot(dxRock,rx);
    normal=normalize(normal-sign(detRock)*(rx*dFdx(relief)+rz*dFdy(relief))/max(abs(detRock),1.e-9));
  `)
}

export function palette(){
  const cache=new Map()
  return (color,kind)=>{
    if(kind==='karst'){
      const stone=new T.MeshStandardMaterial({name:kind,roughness:.9})
      stone.onBeforeCompile=limestone
      return stone
    }
    if(!kind)return new T.MeshStandardMaterial({color,roughness:.88})
    if(!cache.has(kind))cache.set(kind,maps(kind))
    const [roughness,bumpScale]=finishes[kind]
    const material=new T.MeshStandardMaterial({name:kind,color,roughness,bumpScale,
      metalness:kind==='brass'?.68:0,...cache.get(kind)})
    if(weathered(kind))material.onBeforeCompile=weather
    return material
  }
}

// Проєкція до повороту павільйону. Вісь волокон — довга вісь деталі.
export function localUV(g,kind,x0,y0,z0){
  const p=g.attributes.position
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3())
  const grain=kind==='timber'||kind==='boards'
  const axis=size.y>Math.max(size.x,size.z)?1:size.z>size.x?2:0
  const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3()
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i)
    b.fromBufferAttribute(p,i+1)
    c.fromBufferAttribute(p,i+2)
    const normal=b.sub(a).cross(c.sub(a))
    const [x,y,z]=normal.toArray().map(Math.abs)
    const drop=y>Math.max(x,z)?1:x>z?0:2
    let u=drop===0?2:0,v=drop===1?2:1
    if(grain && v===axis)[u,v]=[v,u]
    // Сусідні простінки беруть різні фрагменти однієї кладки.
    const origin=kind==='plaster'?[x0,y0,z0]:[0,0,0]
    for(let j=i;j<i+3;j++)uv.setXY(j,p.getComponent(j,u)+origin[u],p.getComponent(j,v)+origin[v])
  }
  g.setAttribute('uv',uv)
}
