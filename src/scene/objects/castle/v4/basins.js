import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

const shader={
  name:'Basin water',
  uniforms:{
    color:{value:null}, tDiffuse:{value:null}, textureMatrix:{value:null},
    time:{value:0}, wind:{value:0}, radius:{value:0}, mirror:{value:0},
    sun:{value:new T.Vector3()}, light:{value:new T.Color()},
  },
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec3 world;
    varying vec2 local;
    void main(){
      local=position.xy;
      projected=textureMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float time,wind,radius,mirror;
    uniform vec3 sun,light;
    varying vec4 projected;
    varying vec3 world;
    varying vec2 local;
    void main(){
      vec2 p=world.xz/radius;
      float t=time*(.7+wind*.55);
      vec2 slope=vec2(1.,.36)*sin(dot(p,vec2(21.,7.6))-t*2.7)
        +vec2(-.37,.81)*sin(dot(p,vec2(-17.,37.))+t*3.6)
        +vec2(.42,.31)*sin(dot(p,vec2(52.,38.))-t*4.8);
      slope*=.054*wind*smoothstep(0.,.16,radius-length(local));
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      vec3 eye=normalize(cameraPosition-world);
      float grazing=1.-clamp(dot(n,eye),0.,1.);
      float glint=pow(max(0.,dot(reflect(-eye,n),sun)),220.);
      vec3 tint=vec3(.022,.31,.36);
      vec3 reflected=tint;
      if(mirror>0.){
        vec2 uv=projected.xy/projected.w+(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.32;
        reflected=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
      }
      float fresnel=mirror*(.22+.66*pow(grazing,3.));
      float alpha=.46+.54*fresnel;
      gl_FragColor=vec4(mix(tint,reflected,fresnel/alpha)+light*glint,alpha);
    }`,
}

export function basins(model,add,stone){
  let eye
  const surfaces=[]
  // Дві відкриті чаші, купальня біля моря та два захищені двори.
  for(const [x,y,z,r,wind] of [
    [12,13,40,2.7,.86],[4,13,40,2.4,.78],[50,3,75,2.6,1],
    [9,34,-42,1.8,.57],[42,30,-33,1.75,.48],
  ]){
    const inner=r-.17, segments=64
    const profile=[[r,0],[r,.34],[r-.025,.37],[inner,.37],[inner,.08]]
    add(new T.LatheGeometry(profile.map(([u,h])=>new T.Vector2(u,h)),segments),stone,x,y,z)
    // Спільні вершини кілець і стінки. Немає накладених кришок циліндрів.
    const ring=(a,b)=>new T.RingGeometry(a,b,segments).rotateX(-Math.PI/2)
    add(ring(0,inner*.74),0x6da6a0,x,y+.08,z)
    add(ring(inner*.74,inner*.79),0xedd596,x,y+.08,z)
    add(ring(inner*.79,inner),0x327478,x,y+.08,z)
    const water=new Reflector(new T.CircleGeometry(inner,segments),{
      shader,textureWidth:512,textureHeight:512,multisample:0,clipBias:.001,
    })
    water.name='Basin water'
    water.rotation.x=-Math.PI/2
    water.position.set(x,y+.28,z)
    const material=water.material
    material.transparent=true
    material.depthWrite=false
    const u=material.uniforms
    u.radius.value=inner
    u.wind.value=wind
    const reflect=water.onBeforeRender
    const center=new T.Vector3()
    // Тільки для основного виду, не всередині відбиття океану чи іншої чаші.
    water.onBeforeRender=function(renderer,scene,camera,geometry,mat,group){
      if(camera!==eye)return
      const distance=center.setFromMatrixPosition(water.matrixWorld).distanceTo(camera.position)
      u.mirror.value=1-T.MathUtils.smoothstep(distance,12,20)
      if(u.mirror.value>0)reflect.call(this,renderer,scene,camera,geometry,mat,group)
    }
    model.add(water)
    surfaces.push(water)
  }
  return function updateBasins(camera,time,sun,light){
    eye=camera
    for(const water of surfaces){
      const u=water.material.uniforms
      u.time.value=time
      u.sun.value.copy(sun)
      u.light.value.copy(light.color).multiplyScalar(light.intensity)
    }
  }
}
