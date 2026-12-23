import * as T from 'three'

// Один пакет: вогнища вздовж кладки, вогники свічок повернуті до ока.
export function flames(model,sources){
  const positions=[],uv=[],params=[],indices=[]
  for(const [x,y,z,width,height] of sources){
    const n=positions.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      positions.push(x,y,z); uv.push(u,v); params.push(width,height,n*.473)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('flame',new T.Float32BufferAttribute(params,3))
  geometry.computeBoundingSphere()
  if(geometry.boundingSphere)geometry.boundingSphere.radius+=2
  const clock={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,toneMapped:false,
    vertexShader:`
      attribute vec3 flame;
      varying vec2 st;
      varying float seed, candle;
      void main(){
        st=uv; seed=flame.z; candle=1.-step(.5,flame.x);
        vec3 p=position+vec3(0.,uv.y*flame.y,0.);
        float dx=(uv.x-.5)*flame.x;
        p.z+=dx*(1.-candle);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.x+=dx*candle;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float clock;
      varying float seed,candle;
      varying vec2 st;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float t=clock+seed, x=st.x*2.-1., y=st.y;
        float heat,halo;
        if(candle>.5){
          float h=y/(.76+.06*sin(t*6.)+.04*sin(t*11.3));
          float lean=h*h*(.21*sin(4.1*t)+.09*sin(9.2*t-3.*h));
          float r=abs(x-lean);
          float shape=.47*sqrt(max(h,0.))*(1.-h);
          heat=(shape-r)*6.+.16;
          heat*=1.-smoothstep(.88,1.,h);
          halo=.38*exp(-5.*length(vec2(x,y-.31)));
        }else{
          vec2 p=vec2(5.*x+seed,3.8*y-2.6*t);
          p.x+=y*(1.15*sin(6.*y-3.*t)+noise(p*.7));
          float n=.55*noise(p)+.3*noise(p*2.15)+.15*noise(p*4.8);
          heat=2.2*(.22+1.12*n-y-.48*x*x-.21);
          halo=.52*exp(-2.2*length(vec2(x,y*1.6)));
        }
        float a=smoothstep(.03,.24,heat);
        vec3 col=mix(vec3(1.,.045,.002),vec3(1.,.43,.018),smoothstep(.1,.63,heat));
        col=mix(col,vec3(1.,.97,.64),smoothstep(.62,1.12,heat));
        float edge=(1.-smoothstep(.76,1.,abs(x)))*(1.-smoothstep(.86,1.,y))*smoothstep(0.,.04,y);
        gl_FragColor=vec4(mix(vec3(1.,.19,.012),col,a),edge*max(a,halo));
        #include <colorspace_fragment>
      }`,
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Hearths and candles'
  model.add(mesh)
  return time=>{clock.value=time}
}
