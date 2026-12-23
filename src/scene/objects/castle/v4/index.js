import { reefWater } from './reefWater.js'
import { marine } from './marine.js'
import { dryInterior } from './dryInterior.js'
import { architecture } from './architecture.js'
import { world, local, rotation, bends } from './plan.js'

const up = Object.freeze({ x: 0, y: 1, z: 0 })

// Group nearby spans before running the exact skewed footprint checks.
function byStrip(parts, depthIndex, unpack = part => [part[2], part[depthIndex]/2 + 1 + Math.abs(part[depthIndex + 2] ?? 0) * (part[3]/2 + 1)]) {
  const strips = new Map()
  const strip = z => Math.floor(z / 6)
  for (const part of parts) {
    const [z, reach] = unpack(part)
    for (let i=strip(z-reach); i<=strip(z+reach); i++) {
      if (!strips.has(i)) strips.set(i, [])
      strips.get(i).push(part)
    }
  }
  return z => strips.get(strip(z)) ?? []
}

// Ребра комірки обходяться проти годинникової стрілки в площині XZ.
function contains(cell,x,z) {
  let [u,v]=cell[3]
  for(const [a,b] of cell){
    if((a-u)*(z-v)-(b-v)*(x-u)<-1e-7) return false
    u=a
    v=b
  }
  return true
}

function nearSegment([u,v],[a,b],x,z,r) {
  const dx=a-u, dz=b-v
  const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
  return (x-u-dx*t)**2+(z-v-dz*t)**2 < r*r
}

const beach=bends.filter(step=>step.id==='wind-beach').at(-1)
const dunesEdge=bends.filter(step=>step.id==='reed-dunes').at(-1).to
function atBeach(x,z) {
  return beach.cells.some(([,a,b])=>nearSegment(a,b,x,z,.32) ||
    (z>=a[1] && z<=b[1] && x>=a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])))
}

export function buildCastleV4(terrain, dunes = false) {
  const { model, floors, walls, supports, updateDetail, updateBasins, updateFlames } = architecture((x,z) => terrain(...world(x,z)).height)
  const [windX,windZ]=world(78,38)
  const [ox, oz] = world(0,0)
  model.position.set(ox,0,oz)
  model.rotation.y = rotation
  model.name = 'Castle IV'
  const animate=marine(model), [reefX,reefZ]=world(39,176)
  let water
  animate(0,Infinity)

  const floorsAt = byStrip(floors, 4)
  const wallsAt = byStrip(walls, 5)
  const supportsAt = byStrip(supports, 0, ({cell})=>{
    const z=cell.map(p=>p[1])
    const min=Math.min(...z), max=Math.max(...z)
    return [(min+max)/2,(max-min)/2+1]
  })
  const bendsAt = byStrip(bends, 0, p => [p.z, p.d/2+1])
  function floorAt(x,z,feet) {
    let best
    if (z >= 79 && Math.hypot(x,z-79) < 4.54) best = 6
    for (const [X,Y,Z,w,d,kx=0,kz=0] of floorsAt(z)) {
      if (Math.abs(X-x-kx*(Z-z)) > w/2+1e-6 || Math.abs(Z-z-kz*(X-x)) > d/2+1e-6) continue
      if (best === undefined || Math.abs(Y-feet) < Math.abs(best-feet)) best = Y
    }
    for(const step of bendsAt(z)){
      if(Math.abs(x-step.x)>step.w/2+1e-6 || Math.abs(z-step.z)>step.d/2+1e-6) continue
      if(step.cells.some(cell=>contains(cell,x,z)) &&
        (best===undefined || Math.abs(step.y-feet)<Math.abs(best-feet))) best=step.y
    }
    return best
  }

  /** @type {import('../../../../walker/groundWalk.js').WalkSupport} */
  function resolveWalk(from,to,radius) {
    const [x,z] = local(to.x,to.z)
    if (x > 110 || x < -85 || z < -95 || z > 185) return
    const [u,v] = local(from.x,from.z)
    const here = floorAt(u,v,from.y)
    const aboard = here !== undefined && Math.abs(here-from.y) < .02
    const entry = atBeach(x,z) || (x>=dunesEdge.x-.3 && Math.abs(z-dunesEdge.z)<dunesEdge.half-.2)
    const next = floorAt(x,z,from.y)
    // Один підкрок walker може охопити кілька вузьких проступів.
    const supported = next !== undefined && Math.abs(next-from.y) <= .72 && (aboard || entry)
    if (aboard && !supported && !entry) return null
    const y = supported ? next : from.y
    if (wallsAt(z).some(([X,Y,Z,w,h,d,kx=0,kz=0]) => Y < y+1.85 && Y+h > y+.31 &&
      Math.abs(X-x-kx*(Z-z)) < w/2+radius && Math.abs(Z-z-kz*(X-x)) < d/2+radius)) return null
    for(const {cell,bottom,top} of supportsAt(z)){
      if(bottom>=y+1.85 || top<=y+.31) continue
      if(contains(cell,x,z) || cell.some((p,i)=>nearSegment(p,cell[(i+1)%4],x,z,radius))) return null
    }
    for(const step of bendsAt(z)){
      if(Math.abs(step.y-y)>1.3 || Math.abs(step.x-x)>step.w/2+radius+.2 ||
        Math.abs(step.z-z)>step.d/2+radius+.2) continue
      const first=step.cells[0],last=step.cells.at(-1)
      if(nearSegment(first[0],first[1],x,z,radius+.2) ||
        nearSegment(last[2],last[3],x,z,radius+.2)) return null
    }
    if (supported) return { x:to.x, y, z:to.z, normal:up }
  }

  const [x,z] = world(109,dunes ? 4 : 38)
  const [cx,cz] = world(92,184), [tx,tz] = world(0,-9)
  return {
    group:model, resolveWalk, updateBasins, ...dryInterior(model),
    updateMarine({x,y,z},time,frame=null) {
      updateFlames(time)
      const distance=Math.hypot(x-reefX,y,z-reefZ)
      if(distance<65 && frame){
        water??=reefWater(model,frame.surface)
        water.sample(frame.renderer,frame.camera)
      }
      animate(time,distance,frame?water:null)
    },
    updateDetail({x,y,z}) {
      updateDetail(Math.hypot(x-windX,y-7,z-windZ))
    },
    spawn:{ x,z,yaw:rotation-Math.PI/2 },
    camera:{ x:cx,y:96,z:cz }, target:{ x:tx,y:39,z:tz },
    dispose() {
      water?.dispose()
      model.removeFromParent()
      const textures=new Set()
      for (const mesh of model.children) {
        if ('geometry' in mesh && 'material' in mesh) {
          if ('isInstancedMesh' in mesh) mesh.dispose()
        mesh.geometry.dispose()
          if(mesh.material.map)textures.add(mesh.material.map)
          if(mesh.material.bumpMap)textures.add(mesh.material.bumpMap)
          if('isReflector' in mesh)mesh.dispose()
          else mesh.material.dispose()
        }
      }
      for(const texture of textures)texture.dispose()
    },
  }
}
