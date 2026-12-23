import { reefWater } from '../../../../../src/scene/objects/castle/v4/reefWater.js'
import { Box3, Vector3, Triangle, Matrix4 } from 'three'

// Консервативна нижня межа просвіту: розширюємо AABB до першого
// перетину з трикутником (SAT), з точністю 1 см, максимум 50 см.
export function solids(group,terrain){
  const grid=new Map(),inv=group.matrixWorld.clone().invert()
  function cells(box,visit){
    for(let i=Math.floor(box.min.x);i<=box.max.x;i++){
      for(let j=Math.floor(box.min.z);j<=box.max.z;j++)if(visit(i*1000+j))return true
    }
    return false
  }
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),box=new Box3()
  function add(g,transform,name){
    const p=g.attributes.position
    function point(v,i){v.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(transform)}
    for(let i=0;i<(g.index?.count??p.count);i+=3){
      point(a,i);point(b,i+1);point(c,i+2)
      box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
      if(box.min.y>1||box.max.y< -30||box.max.x<23||box.min.x>55||box.min.z>191||box.max.z<160)continue
      const item={tri:new Triangle(a.clone(),b.clone(),c.clone()),name,box:box.clone()}
      cells(box,k=>{if(!grid.has(k))grid.set(k,[]);grid.get(k).push(item)})
    }
  }
  for(const mesh of group.children)if(mesh.isMesh&&!mesh.isInstancedMesh)add(mesh.geometry,mesh.matrix,mesh.name)
  add(terrain,inv,'ground')
  const test=new Box3()
  return (volume,limit=50)=>{
    const overlap=d=>{
      test.copy(volume).expandByScalar(d/100)
      return cells(test,k=>grid.get(k)?.some(t=>test.intersectsBox(t.box)&&test.intersectsTriangle(t.tri)))
    }
    if(!overlap(limit))return limit
    if(overlap(0))return -1
    let lo=0,hi=limit
    while(hi-lo>1){const mid=(lo+hi)>>1;if(overlap(mid))hi=mid;else lo=mid}
    return lo
  }
}

// Виклик після входу до Castle IV. Збираємо найгірший кадр кожного виду.
export async function inspectReef(app,seconds=32){
  const group=app.scene.getObjectByName('Castle IV'), gap=solids(group,app.terrain.geometry)
  const fish=group.children.filter(m=>m.isInstancedMesh), mat=new Matrix4(),box=new Box3()
  const stats={},images={},frame=()=>new Promise(requestAnimationFrame)
  const start=await frame(),time=()=>app.surface.uniforms.uTime.value,initial=time()
  const raster=reefWater(group,app.surface,320)
  let frames=0,now=start
  try {
  do {
    frames++
    raster.sample(app.renderer,app.camera)
    let total=0,photo
    for(const f of fish){
      const r=stats[f.name]??={water:Infinity,solid:50}
      if(!f.visible)throw Error(f.name)
      total+=f.count
      for(let j=0;j<f.count;j++){
        f.getMatrixAt(j,mat)
        box.copy(f.userData.volume).applyMatrix4(mat)
        r.solid=Math.min(r.solid,gap(box,r.solid))
        const h=raster.minimum(box)-box.max.y
        if(!Number.isFinite(h)||h<=0||r.solid<=0)throw Error([f.name,j,h,r.solid,time(),mat.elements.slice(12)])
        if(h<r.water){
          r.water=h;r.id=j;r.t=time();r.frame=frames
          images[f.name]=photo??=app.renderer.domElement.toDataURL('image/jpeg',.85)
        }
      }
    }
    if(total!==62)throw Error('count '+total)
    now=await frame()
  }while((now-start)<seconds*1000)
  } finally { raster.dispose() }
  return {frames,initial,end:time(),scale:app.ocean.params.waveScale,stats,images}
}
