import * as T from 'three'
import { WATER_SHADERS } from '../../../../water/OceanSurface.js'

// Повторно растеризуємо ті самі трикутники, з тією ж камерою, LOD і FFT.
// Змінюється тільки проєкція: 32 × 32 м у координатах палацу.
export function reefWater(model,surface,n=160){
  const pixels=new Float32Array(n*n*4)
  const target=new T.WebGLRenderTarget(n,n,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  model.updateWorldMatrix(true,false)
  const material=new T.ShaderMaterial({
    glslVersion:T.GLSL3,side:T.DoubleSide,
    uniforms:{...surface.uniforms,reefInverse:{value:model.matrixWorld.clone().invert()}},
    vertexShader:`uniform mat4 reefInverse;
      #define main oceanVertex
      ${WATER_SHADERS.vertex}
      #undef main
      void main(){
        oceanVertex();
        vec2 localXZ=(reefInverse*vec4(vWorld,1.)).xz;
        gl_Position=vec4((localXZ-vec2(39.,176.))/16.,vWorld.y/64.,1.);
      }`,
    fragmentShader:`in vec3 vWorld; out vec4 result;
      void main(){ result=vec4(vWorld.y,0.,0.,1.); }`,
  })
  const mesh=new T.Mesh(surface.mesh.geometry,material)
  mesh.frustumCulled=false
  return {
    sample(renderer,camera){
      mesh.geometry=surface.mesh.geometry
      const prev=renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(target)
        renderer.clear()
        renderer.render(mesh,camera)
        // WaterQuery повертає попередній кадр, зокрема після повернення з LOD.
        renderer.readRenderTargetPixels(target,0,0,n,n,pixels)
      } finally { renderer.setRenderTarget(prev) }
    },
    minimum({min,max}){
      let h=Infinity
      const k=n/32
      const x0=(min.x-23)*k-.5,x1=(max.x-23)*k-.5
      const z0=(min.z-160)*k-.5,z1=(max.z-160)*k-.5
      // Плавно вводимо сусідні семпли до входу плавця в їхню комірку.
      for(let z=Math.floor(z0)-2;z<=Math.ceil(z1)+2;z++){
        for(let x=Math.floor(x0)-2;x<=Math.ceil(x1)+2;x++){
          const border=Math.max(0,x0-x-1,x-x1-1,z0-z-1,z-z1-1)
          h=Math.min(h,pixels[4*(z*n+x)]+border*border)
        }
      }
      return h
    },
    dispose(){ target.dispose();material.dispose() },
  }
}
