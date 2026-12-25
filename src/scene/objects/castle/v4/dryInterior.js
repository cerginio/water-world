import { links, halls, bays, passage } from './underground.js'
import { Matrix4, Vector3 } from 'three'
import { places, seaPassages, passageHeight } from './plan.js'

// World point → unit box. The Y shear follows the pitch of each stairway.
export function dryInterior(model,underground=true) {
  model.updateMatrix()
  const inverse = model.matrix.clone().invert()
  function volume(x, y, z, width, depth, slopeX = 0, slopeZ = 0, height = passageHeight, shear = 0) {
    return new Matrix4().makeScale(2 / width, 2 / height, 2 / depth)
      .multiply(new Matrix4().set(
        1, 0, -shear, 0,
        -slopeX, 1, -slopeZ, 0,
        0, 0, 1, 0,
        0, 0, 0, 1))
      .multiply(new Matrix4().makeTranslation(-x, -y - height / 2, -z))
      .multiply(inverse)
  }
  const [, x, y, z, w, d] = places.deep
  const boxes = [volume(x, y, z, w, d)]
  for (const {u,v,sx,sz,length,width,y,Y} of seaPassages) {
    const slope = (Y - y) / length
    boxes.push(volume(u + sx * length / 2, (y + Y) / 2, v + sz * length / 2,
      sx ? length : width, sz ? length : width, sx * slope, sz * slope))
  }
  const cuts=underground ? [volume(-42,5.75,56,3.38,20,.0,.4,4.35),
    volume(-42,1.8,43,3.38,6.1,0,0,4.25),volume(-40,1.8,32,18,16,0,0,8)] : []
  boxes.push(...cuts)
  // Below the surveyed rock cover: clip water, not the mountain surface.
  if(underground){
    for(const {x,z,front} of bays)boxes.push(volume(x-front*4.7,1.8,z,9.6,10.8,0,0,7.5))
    for(const {x,z,d,k} of links)boxes.push(volume(x,1.8,z,passage+7.6,d+.02,0,0,8.8,k))
    // Conservative shader envelopes also cover the eroded bed and throat.
    for(const {x,z,w,d} of halls.slice(1))boxes.push(volume(x,1.4,z,w,d+.04,0,0,9.7))
    boxes.push(volume(-34,1.4,-8.5,14,1.1,0,0,9.7))
  }
  function clipGround(material){
    const compile=material.onBeforeCompile
    material.onBeforeCompile=(shader,renderer)=>{
      compile.call(material,shader,renderer)
      shader.uniforms.uGallery={value:cuts}
      shader.fragmentShader='uniform mat4 uGallery[3];\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        for(int i=0;i<3;i++) {
          vec3 q=(uGallery[i]*vec4(vWPos,1.)).xyz;
          if(all(lessThanEqual(abs(q),vec3(1.)))) discard;
        }
        #include <map_fragment>`)
    }
    material.customProgramCacheKey=()=> 'lagoon-gallery'
    material.needsUpdate=true
  }
  const point = new Vector3()
  function dryAt(position) {
    return boxes.some(matrix => {
      point.copy(position).applyMatrix4(matrix)
      return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1.00001
    })
  }
  function clipWater(material) {
    material.uniforms.uCastleDry = { value: boxes }
    const entry = 'void main() {'
    if (!material.fragmentShader.includes(entry)) throw new Error('Missing dry-volume fragment entry')
    material.fragmentShader = material.fragmentShader.replace(entry, `
uniform mat4 uCastleDry[${boxes.length}];
void main() {
  for (int i = 0; i < ${boxes.length}; ++i) {
    vec3 p = (uCastleDry[i] * vec4(vWorld, 1.0)).xyz;
    if (all(lessThanEqual(abs(p), vec3(1.0)))) discard;
  }`)
    material.needsUpdate = true
  }
  return { dryAt, clipWater, clipGround }
}
