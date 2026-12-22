import { Matrix4, Vector3 } from 'three'
import { places, seaPassages, passageHeight } from './plan.js'

// World point → unit box. The Y shear follows the pitch of each stairway.
export function dryInterior(model) {
  model.updateMatrix()
  const inverse = model.matrix.clone().invert()
  function volume(x, y, z, width, depth, slopeX = 0, slopeZ = 0) {
    return new Matrix4().makeScale(2 / width, 2 / passageHeight, 2 / depth)
      .multiply(new Matrix4().set(
        1, 0, 0, 0,
        -slopeX, 1, -slopeZ, 0,
        0, 0, 1, 0,
        0, 0, 0, 1))
      .multiply(new Matrix4().makeTranslation(-x, -y - passageHeight / 2, -z))
      .multiply(inverse)
  }
  const [, x, y, z, w, d] = places.deep
  const boxes = [volume(x, y, z, w, d)]
  for (const {u,v,sx,sz,length,width,y,Y} of seaPassages) {
    const slope = (Y - y) / length
    boxes.push(volume(u + sx * length / 2, (y + Y) / 2, v + sz * length / 2,
      sx ? length : width, sz ? length : width, sx * slope, sz * slope))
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
    if (!material.fragmentShader.includes(entry)) throw new Error('Missing ocean fragment entry')
    material.fragmentShader = material.fragmentShader.replace(entry, `
uniform mat4 uCastleDry[${boxes.length}];
void main() {
  for (int i = 0; i < ${boxes.length}; ++i) {
    vec3 p = (uCastleDry[i] * vec4(vWorld, 1.0)).xyz;
    if (all(lessThanEqual(abs(p), vec3(1.0)))) discard;
  }`)
    material.needsUpdate = true
  }
  return { dryAt, clipWater }
}
