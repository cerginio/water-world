import {expect,test} from 'vitest'
import {Box3,Matrix4,Triangle,Vector3} from 'three'
import { MAPS } from '../src/scene/maps.js'
import { prepareSite } from '../src/scene/objects/castle/v4/profile.js'
import { buildCastleV4 } from '../src/scene/objects/castle/v4/index.js'
import { buildTerrain } from '../src/scene/terrainGeometry.js'
import { TerrainContact } from '../src/scene/TerrainContact.js'

const { map, plan } = prepareSite(MAPS.lagoon)
const { geometry } = buildTerrain(map.heightAt)
const mesh = new TerrainContact(geometry,geometry.parameters.width)
const ground = (x,z) => mesh.at(x,z)


test('мешканці рифу: хвилина руху поза склом і над дном',()=>{
  const castle=buildCastleV4(ground)
  const fish=castle.group.children.filter(m=>m.isInstancedMesh)
  const [x,z]=plan.world(39,170), camera={x,y:-3.4,z}
  castle.updateMarine(camera,0)
  expect(fish.map(m=>m.count)).toEqual([42,7,7,2,2,2])
  const g=castle.group.getObjectByName('Lagoon reef').geometry
  const grid=new Map(), p=g.attributes.position
  for(let i=0;i<(g.index?.count??p.count);i+=3){
    const [a,b,c]=[i,i+1,i+2].map(j=>new Vector3().fromBufferAttribute(p,g.index?g.index.getX(j):j))
    const box=new Box3().setFromPoints([a,b,c]).expandByScalar(.5)
    if(box.max.y < -7)continue
    const triangle=new Triangle(a,b,c)
    for(let u=Math.floor(box.min.x);u<=box.max.x;u++)for(let v=Math.floor(box.min.z);v<=box.max.z;v++){
      const key=u*1000+v
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push(triangle)
    }
  }
  const mat=new Matrix4(), point=new Vector3(), near=new Vector3(),fail=new Set()
  for(let tick=0;tick<=300;tick++){
    castle.updateMarine(camera,tick/5)
    for(const m of fish)for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,mat)
      const shark=m.name==='Reef shark', ray=m.name==='Reef ray', oct=m.name==='Reef octopus'
      const probes=shark?[-1,-.5,0,.5,.75]:ray?[-1,-.5,0,.5,1]:[0]
      for(const t of probes){
        point.set(shark?t:0,oct?.27:0,ray?t:0).applyMatrix4(mat)
        const {x:u,y,z:v}=point, r=shark?.3:ray?.24:oct?.1:.15
        if(!(u<37.5||v>177.5)||y>=-.5||y<ground(...plan.world(u,v)).height+r)throw Error(m.name+' '+point.toArray())
        for(const tri of grid.get(Math.floor(u)*1000+Math.floor(v))??[]){
          if(tri.closestPointToPoint(point,near).distanceToSquared(point)<r*r){
            fail.add(m.name+' '+i);break
          }
        }
      }
    }
  }
  expect([...fail]).toEqual([])
  castle.updateMarine({x:0,y:100,z:0},61)
  expect(fish.every(m=>!m.visible)).toBe(true)
  castle.dispose()
},20000)
