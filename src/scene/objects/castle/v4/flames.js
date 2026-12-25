import * as T from 'three'

// Nested rings, curling side tongues and depth-tested optical accents.
export function flames(model,sources){
  const positions=[],uv=[],params=[],indices=[],emitters=[]
  for(const [x,y,z,w,h,kind] of sources){
    const seed=x*.83+z*2.39+y*1.7
    const flow=kind==='gas'?.055:kind==='torch'?1:w>.5?.75:.32
    emitters.push({x,y:y+h*.34,z,seed,flow,d:Infinity})
    const count=w>.5?3:0
    for(let i=-count;i<=count;i++)for(const layer of (flow>.7?[0,1,2,3,4]:[0,1,2])){
      for(let j=0;j<=10;j++)for(let k=0;k<10;k++){
        const n=positions.length/3, next=k===9?n-9:n+1
        positions.push(x,y,z+w*i*.115)
        params.push(kind?w:w*(count?.245:.21),h*(1-.105*Math.abs(i)),flow,seed+i*3.1)
        uv.push(k*Math.PI/5,j/10+2*layer)
        if(j)indices.push(n-10,n,next,next,next-10,n-10)
      }
    }
    // Only the scattered light and flying embers face the eye.
    for(let id=0;id<=(kind==='torch'?6:0);id++){
      const n=positions.length/3
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(x,y+h*.32,z)
        params.push(-1-id,h,flow,seed)
        uv.push(u,v)
      }
      indices.push(n,n+1,n+2,n,n+2,n+3)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('flame',new T.Float32BufferAttribute(params,4))
  geometry.computeBoundingSphere()
  if(geometry.boundingSphere)geometry.boundingSphere.radius+=2
  const clock={value:0},gust={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{clock,gust},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform float clock,gust;
      attribute vec4 flame;
      varying vec2 field;
      varying float layer,heat,burst,flow;
      void main(){
        flow=flame.z;
        float t=clock*6.+flame.w;
        burst=flow*smoothstep(1.33,1.96,sin(.51*t)+sin(1.21*t));
        float pulse=flow*(.12*sin(t)+.07*sin(1.83*t))+.22*burst;
        float draft=flow*gust*smoothstep(39.,66.,position.z)*(1.-smoothstep(12.,16.,position.y));
        if(flame.x<0.){
          layer=flame.x;
          field=uv;
          heat=.9+pulse;
          vec3 p=position;
          vec2 size=vec2(.94,1.1);
          if(layer< -1.5){
            float phase=flame.w+layer*2.39;
            float age=fract(clock*(.63+.16*sin(phase))+phase);
            float angle=phase+age*3.4;
            p.y+=flame.y*(.03+age*1.14);
            p.xz+=flame.y*(vec2(cos(angle),sin(angle))*(.09+.34*age)-vec2(0.,draft*age*.45));
            size=vec2(.016,.043);
            heat=smoothstep(.04,.32,age)*(1.-smoothstep(.48,.99,age))*(.55+.45*sin(phase+clock*4.));
          }
          vec4 eye=modelViewMatrix*vec4(p,1.);
          eye.xy+=uv*size*flame.y;
          gl_Position=projectionMatrix*eye;
          return;
        }
        layer=floor(uv.y*.5);
        float f=uv.y-layer*2., a=uv.x;
        float side=step(2.5,layer);
        float h=f*mix(.48+.26*layer,.56+.21*sin(t*.71+layer*3.),side);
        float swirl=9.*h-t+layer*.57;
        float ripple=sin(3.*a+swirl)+.55*sin(5.*a-13.*h+t*1.42);
        float r=flame.x*sqrt(f)*(1.-f)*mix(.57+.43*layer,.54,side);
        r*=1.+flow*(.24*ripple+.13*sin(17.*h-1.6*t));
        vec3 p=position+vec3(r*cos(a),flame.y*h*(.98+pulse),r*sin(a));
        p.xz+=flame.y*h*h*(flow*vec2(.24*sin(t-4.*h),.19*cos(1.3*t-6.*h))-vec2(0.,draft*.36));
        float curl=layer*3.14+swirl*.52;
        p.xz+=flame.x*side*(.56+.17*sin(swirl))*sin(f*2.35)*vec2(cos(curl),sin(curl));
        field=vec2(cos(a),sin(a));
        heat=f+.08*flow*ripple-.13*burst;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 field;
      varying float layer,heat,burst,flow;
      void main(){
        vec2 q=abs(field);
        float d=length(q);
        if(layer<0.){
          float glow=exp(-4.6*d)*(1.-smoothstep(.56,1.,d));
          float glint=exp(-9.*q.x-95.*q.y)+exp(-80.*q.x-11.*q.y);
          float alpha=(.63*glow+(.48+burst)*glint)*heat;
          vec3 color=vec3(1.,.22,.012);
          if(layer< -1.5){
            alpha=heat*(1.-smoothstep(.12,1.,d));
            color=vec3(1.,.58,.075);
          }
          gl_FragColor=vec4(color,alpha);
        }else{
          float wave=sin(heat*22.+field.x*5.+field.y*3.);
          float edge=smoothstep(.53,1.03,heat+.052*wave);
          vec3 gold=mix(vec3(1.,.95,.32),vec3(1.,.29,.002),edge);
          vec3 red=mix(vec3(1.,.126,.001),vec3(.94,.009,.001),edge);
          vec3 hot=mix(vec3(1.,1.,.93),gold,smoothstep(.56,1.,heat));
          vec3 color=layer<.5?hot:layer<1.5?gold:mix(red,gold,.19+.16*wave+.28*burst);
          float alpha=layer<.5?1.:layer<1.5?.71:layer<2.5?.29+.12*wave:.68;
          if(flow<.1)color=mix(vec3(.026,.38,1.),color,smoothstep(.04,.31,heat));
          gl_FragColor=vec4(color,alpha*(1.-.73*edge));
        }
        #include <colorspace_fragment>
      }`,
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Hearths and candles'
  model.add(mesh)
  // Fade at the third candidate; no changes to the shader light count on approach.
  const lights=[new T.PointLight(0xffa34a,0,3.8),new T.PointLight(0xffa34a,0,3.8)]
  mesh.add(...lights)
  return (time,eye,y,wind=0)=>{
    const [x,z]=eye
    clock.value=time
    gust.value=T.MathUtils.clamp((wind-6)/20,0,1)
    for(const e of emitters)e.d=Math.hypot(x-e.x,y-e.y,z-e.z)
    emitters.sort((a,b)=>a.d-b.d)
    const limit=Math.min(9,emitters[2]?.d??9)
    lights.forEach((light,j)=>{
      const e=emitters[j]
      if(!e)return
      light.position.set(e.x,e.y,e.z)
      const t=time*6+e.seed
      const flash=T.MathUtils.smoothstep(Math.sin(.51*t)+Math.sin(1.21*t),1.33,1.96)
      light.intensity=5.6*T.MathUtils.smoothstep(limit-e.d,0,.65)*(1+e.flow*(.12*Math.sin(t)+.07*Math.sin(1.83*t)+.85*flash))
    })
  }
}
