import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {build,places,paths} from './palace.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFile} from 'node:fs/promises'
import {conflicts} from './surfaces.mjs'
const {model,stand,door}=build()
const hits=conflicts(model)
assert.equal(hits.length,0,'Накладання граней різних кольорів (зачинені двері)\n'+hits.slice(0,5).join('\n'))
assert.equal(stand(0,25.4),0)
assert.equal(stand(0,26),undefined)
assert.equal(stand(-21,0),1)
door.visible=true
assert.equal(stand(-21,0),undefined)
door.visible=false
for(const [,x,y,z] of Object.values(places))assert.equal(stand(x,z),y)
for(const key of Object.keys(places)){
  const degree=paths.filter(([a,b])=>a===key||b===key).length
  assert(key==='nest'?degree===1:degree>=2,key)
}
// Промінь згори виявляє навіть ті опори, що перетинають сходинку під кутом.
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.05)
let treads=0
for(const edge of paths){
  const [a,b]=edge
  const [,x,y,z]=places[a], [,X,Y,Z]=places[b]
  if(y!==Y){
    const sx=Math.sign(X-x), sz=Math.sign(Z-z)
    const start=(sx?places[a][4]:places[a][5])/2
    const end=Math.hypot(X-x,Z-z)-(sx?places[b][4]:places[b][5])/2
    const count=Math.ceil(Math.abs(Y-y)/.17)
    for(let i=0;i<count;i++){
      treads++
      for(const fraction of [.15,.5,.85])for(const offset of [-.6,0,.6]){
        const along=start+(end-start)*(i+fraction)/count
        const px=x+sx*along+sz*offset, pz=z+sz*along+sx*offset
        ray.ray.origin.set(px,stand(px,pz)+1,pz)
        const hit=ray.intersectObject(model,true)[0]
        assert(hit&&Math.abs(hit.distance-1)<1e-4,a+' → '+b+' сходинка '+(i+1))
      }
    }
  }
  let prev=y
  for(let i=0;i<=600;i++){
    const t=i/600, h=stand(x+(X-x)*t,z+(Z-z)*t)
    assert(Math.abs(h-prev)<.19,a+' → '+b+' @ '+t+' '+prev+' / '+h)
    prev=h
  }
  if(a==='nest')continue
  const reached=new Set([a])
  for(const node of reached) for(const path of paths){
    if(path===edge) continue
    const [u,v]=path
    if(u===node)reached.add(v)
    if(v===node)reached.add(u)
  }
  assert(reached.has(b),a+' → '+b)
}
console.log(paths.length,'переходів,',treads,'сходинок перевірено')
if(process.argv.includes('--export')){
  globalThis.FileReader=class {
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer()
      this.onloadend()
    }
  }
  const bytes=await new GLTFExporter().parseAsync(model,{binary:true})
  await writeFile(new URL('./palace.glb',import.meta.url),new Uint8Array(bytes))
}
