import { bays, links } from './underground.js'
import { karstAt, slideBank } from './karst.js'
import { traversal } from './traverse.js'
import { reefWater } from './reefWater.js'
import { marine } from './marine.js'
import { dryInterior } from './dryInterior.js'
import { architecture } from './architecture.js'
import { world, local, rotation, bends, seaPassages, passageHeight } from './plan.js'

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

export function buildCastleV4(terrain, dunes = false, underground = true) {
  const { model, floors, walls, supports, updateDetail, updateBasins, updateFlames } = architecture((x,z) => terrain(...world(x,z)).height, underground)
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
    if(underground && feet<6){
      const cave=karstAt(x,z)
      if(cave&&!cave.edge)return cave.floor
    }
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
    const result=stepOnCastle(from,to,radius)
    if(result!==null || !underground || from.y<1.7 || from.y>10.1)return result
    const [u,v]=local(from.x,from.z)
    if(v< -31 || v>67 || u< -67 || u> -13 || !dry.dryAt(from))return null
    // Skewed masonry and rectangular jambs: retry only along the wall.
    // Each projected step must still pass every solid and vault check.
    const [x,z]=local(to.x,to.z),dx=x-u,dz=z-v
    const k=links.find(link=>Math.abs(v-link.z)<=link.d/2)?.k
    const directions=k?[[k,1]]:Math.abs(dx)>Math.abs(dz)?[[1,0],[0,1]]:[[0,1],[1,0]]
    for(const [a,b] of directions){
      const t=(dx*a+dz*b)/(a*a+b*b)
      if(Math.abs(t)<1e-7)continue
      const [X,Z]=world(u+t*a,v+t*b)
      const slide=stepOnCastle(from,{...to,x:X,z:Z},radius)
      if(slide)return slide
    }
    return null
  }

  function stepOnCastle(from,to,radius) {
    let [x,z] = local(to.x,to.z)
    if (x > 110 || x < -85 || z < -95 || z > 185) return
    if(from.y>=1.7 && from.y<6){
      if(underground && z<24 && z>=-31 && x>=-57.4 && x<=-22.6){
        const slide=slideBank(x,z,radius)
        if(!slide)return null
        if(slide[0]!==x || slide[1]!==z){
          x=slide[0];z=slide[1]
          const [X,Z]=world(x,z)
          to={...to,x:X,z:Z}
        }
      }
      const surface=vaultGround(x,z,to,radius,from)
      if(surface===null)return null
      if(surface)return {x:to.x,z:to.z,y:surface.height,normal:surface.normal}
    }
    const [u,v] = local(from.x,from.z)
    // A substep can start on the final sloping centimetres of a vault ramp.
    const ramp = from.y>=1.7 && from.y<6 ? vaultGround(u,v,from,radius) : undefined
    const here = ramp?.height ?? floorAt(u,v,from.y)
    const aboard = here !== undefined && Math.abs(here-from.y) < .02
    const entry = atBeach(x,z) || (x>=dunesEdge.x-.3 && Math.abs(z-dunesEdge.z)<dunesEdge.half-.2)
    const next = floorAt(x,z,from.y)
    // Один підкрок walker може охопити кілька вузьких проступів.
    const supported = next !== undefined && Math.abs(next-from.y) <= .72 && (aboard || entry)
    // Never delegate lost underground support to the island high above.
    if (!supported && !entry && (aboard || (underground && from.y<6 && from.y>=1.7 &&
      v>=-31 && v<=40 && u>=-67 && u<=-13 && dry.dryAt(from)))) return null
    const y = supported ? next : from.y
    if (wallsAt(z).some(([X,Y,Z,w,h,d,kx=0,kz=0]) => Y < y+1.85 && Y+h > y+.31 &&
      Math.abs(X-x-kx*(Z-z)) < w/2+radius*(underground && z>=12 && z<=24 && y<6 ? Math.hypot(1,kx) : 1) &&
      Math.abs(Z-z-kz*(X-x)) < d/2+radius)) return null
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

  const dry=dryInterior(model,underground)
  // All overlapping vertical spans, not just the floor nearest the old feet.
  const vaults=[]
  function vaultGround(x,z,to,radius,from=to){
    if(underground && !vaults.length && bays.some(b=>Math.abs(x-b.x)<.3+radius && Math.abs(z-b.z)<3.5))return null
    for(const {bay,vault} of vaults){
      const depth=(x-bay.x)*bay.front, side=Math.abs(z-bay.z)
      if(depth>3.7 || depth< -9.7 || side>5.6)continue
      if(vault.moving && depth>-.8 && depth<3.35 && side<2.2)return null
      if(!vault.pathClear(from,to,radius))return null
      const surface=vault.floorAt(to.x,to.z)
      if(surface)return surface
    }
  }
  function intervals(X,Z,r){
    const [x,z]=local(X,Z), result=[]
    const cave=underground && karstAt(x,z,r)
    if(cave){
      if(cave.edge)result.push([1,11.1])
      else result.push([cave.floor-.38,cave.floor],[cave.roof,11.1])
    }
    const touches=cell=>contains(cell,x,z)||cell.some((p,j)=>nearSegment(p,cell[(j+1)%4],x,z,r))
    const hit=(u,v,w,d,kx=0,kz=0)=>Math.abs(u-x-kx*(v-z))<w/2+r*Math.hypot(1,kx) &&
      Math.abs(v-z-kz*(u-x))<d/2+r*Math.hypot(1,kz)
    for(const [u,y,v,w,d,kx,kz] of floorsAt(z))if(hit(u,v,w,d,kx,kz))result.push([y-.38,y])
    for(const [u,y,v,w,h,d,kx,kz] of wallsAt(z))if(hit(u,v,w,d,kx,kz))result.push([y,y+h])
    for(const {cell,bottom,top} of supportsAt(z))if(touches(cell))result.push([bottom,top])
    for(const step of bendsAt(z))if(step.cells.some(touches))result.push([step.y-.38,step.y])
    if(z>=79 && Math.hypot(x,z-79)<4.54+r)result.push([5.62,6])
    // Sloping roof and side panes are meshes rather than ordinary wall boxes.
    for(const {u,v,sx,sz,length,width,y,Y} of seaPassages){
      const along=(x-u)*sx+(z-v)*sz, across=Math.abs((x-u)*sz+(z-v)*sx)
      if(along < -r || along>length+r || across>width/2+.12+r)continue
      const slope=(Y-y)/length, base=y+slope*along, margin=Math.abs(slope)*r
      result.push([base+passageHeight-margin,base+passageHeight+.26+margin])
      if(across<=width/2-.25+r)result.push([base-.82-margin,base-.24+margin])
      if(across>=width/2-.1-r)result.push([base-.82-margin,base+passageHeight+margin])
    }
    const surface=vaultGround(x,z,{x:X,z:Z},r)
    if(surface===null)result.push([1.8,9.25])
    else if(surface)result.push([1.8,surface.height])
    return result
  }
  const [x,z] = world(109,dunes ? 4 : 38)
  const [cx,cz] = world(92,184), [tx,tz] = world(0,-9)
  return {
    vaults, group:model, resolveWalk, updateBasins, ...dry, traversal:()=>traversal(intervals,dry.dryAt),
    updateMarine({x,y,z},time,frame=null) {
      updateFlames(time,local(x,z),y,frame?.wind)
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
