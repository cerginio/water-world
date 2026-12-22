import * as T from 'three'

// Один повтор у метрах для всіх поверхонь. У другій карті R — висота,
// G — шорсткість. Обидві читає стандартний матеріал Three.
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
    rgb[k+3]=relief[k+3]=255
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

export function palette(){
  const cache=new Map()
  return (color,kind)=>{
    if(!kind)return new T.MeshStandardMaterial({color,roughness:.88})
    if(!cache.has(kind))cache.set(kind,maps(kind))
    const [roughness,bumpScale]=finishes[kind]
    return new T.MeshStandardMaterial({name:kind,color,roughness,bumpScale,
      metalness:kind==='brass'?.68:0,...cache.get(kind)})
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
