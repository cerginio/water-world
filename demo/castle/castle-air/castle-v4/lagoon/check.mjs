import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {build} from './palace.js'
import {places,towers,paths,ground,world,local,rotation} from './plan.js'
import {lagoonHeight} from '../../../../../src/scene/lagoonHeight.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFile} from 'node:fs/promises'
import {conflicts} from '../surfaces.mjs'
const {model,stand,door,land}=build()
model.remove(land)
const hits=conflicts(model)
assert.equal(hits.length,0,hits.slice(0,4).join('\n'))
model.add(land)
const links=paths.map(([a,b])=>[a,b])
links.push(['beach','dunes'])
for(const ids of towers)for(let i=1;i<ids.length;i++)links.push([ids[i-1],ids[i]])
for(const edge of links){
  const [start,end]=edge
  const seen=new Set([start])
  for(const key of seen)for(const path of links){
    if(edge===path)continue
    if(path.includes(key))path.forEach(id=>seen.add(id))
  }
  // Кінцеві житлові поверхи над кільцевими маршрутами мають один підхід.
  const spur=start==='nest'||/^cedar[4-7]$|^light[1-3]$/.test(end)
  assert.equal(seen.has(end),!spur,start+' / '+end)
}
function walk(points){
  let feet=points[0][1]
  for(let i=1;i<points.length;i++){
    const [x,,z]=points[i-1],[X,Y,Z]=points[i]
    const n=Math.ceil(Math.hypot(X-x,Z-z)/.1)
    for(let j=1;j<=n;j++){
      const px=x+(X-x)*j/n,pz=z+(Z-z)*j/n
      const h=stand(px,pz,feet)
      assert(Math.abs(h-feet)<=.19,[px,pz,feet,h].join(' '))
      assert(px>=108||ground(px,pz)<h,[px,pz,'рельєф'].join(' '))
      feet=h
    }
    assert(Math.abs(feet-Y)<.1)
  }
}
function both(points){walk(points);walk(points.toReversed())}
both([[108,.26,38],[110,ground(110,38),38],[110,ground(110,4),4],[108,3.41,4]])
for(const [a,b] of paths){
  const A=places[a].slice(1),B=places[b].slice(1)
  if(a==='nest')door.visible=false
  if(a==='light'&&b==='quay')both([A,[81,4,170],[81,4,160],B])
  else both([A,B])
}
for(const ids of towers)for(const id of ids.slice(0,-1)){
  const [,x,y,z]=places[id]
  both([[x,y,z],[x-7,y,z],[x-7,y,z-5.5],[x+7,y+3,z-5.5],
    [x+7,y+3,z-8.5],[x-7,y+6,z-8.5],[x-7,y+6,z],[x,y+6,z]])
}
both([[81,22,161.3],[81,22,170],[88,22,170]])
both([[-4.8,44,-56.6],[0,44,-56.6],[0,44,-62]])
const water=model.children.find(m=>m.material.color.getHex()===0x3c9ead)
const ray=new Raycaster()
for(const x of [46,65,88]){
  const z=x===46?120:170
  ray.set(new Vector3(x,10,z),new Vector3(0,-1,0))
  assert.equal(ray.intersectObject(water).length>0,x===88,'виріз моря '+x)
}
for(const id of towers[0]){
  const y=places[id][2]
  assert.equal(stand(-52,-52.55,y),y)
  const eye=new Vector3(-52,y+1.62,-52.55)
  const delta=new Vector3(-55,40,-28).sub(eye)
  ray.set(eye,delta.clone().normalize())
  const hit=ray.intersectObjects(model.children).find(h=>h.object.visible)
  assert(hit&&hit.distance>delta.length()-5&&hit.distance<delta.length()+3,id+' липа '+hit?.distance)
}
door.visible=true
assert.equal(stand(-59,4,24),undefined)
door.visible=false
let min=0,max=0
for(let x=-120;x<=120;x+=2)for(let z=-120;z<=120;z+=2){
  const p=world(x,z), original=lagoonHeight(...p),h=ground(x,z)
  const [X,Z]=local(...p)
  assert(Math.hypot(x-X,z-Z)<1e-8)
  if(original<=0)assert.equal(h,original)
  min=Math.min(min,h-original);max=Math.max(max,h-original)
}
console.log('Двобічні переходи',paths.length,'між поверхами',links.length-paths.length-1,'зміна висоти',min,max)
if(process.argv.includes('--export')){
  globalThis.FileReader=class {
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer()
      this.onloadend()
    }
  }
  const [x,z]=world(0,0)
  model.position.set(x,0,z)
  model.rotation.y=rotation
  const bytes=await new GLTFExporter().parseAsync(model,{binary:true})
  await writeFile(new URL('./lagoon.glb',import.meta.url),new Uint8Array(bytes))
}
