import {Vector3,Triangle} from 'three'

// На площині перевіряємо площу перетину. Дотик ребрами дозволений.
function overlap(a,b){
  for(const tri of [a,b]){
    for(let i=0;i<3;i++){
      const [x,y]=tri[i], [u,v]=tri[(i+1)%3]
      const project=([p,q])=>(p-x)*(v-y)-(q-y)*(u-x)
      const A=a.map(project), B=b.map(project)
      if(Math.min(Math.max(...A),Math.max(...B))-Math.max(Math.min(...A),Math.min(...B))
        <=1e-5*Math.hypot(u-x,v-y))return false
    }
  }
  return true
}

export function conflicts(model){
  const planes=new Map(), hits=[]
  model.updateMatrixWorld()
  for(const mesh of model.children){
    const color=mesh.material.color.getHexString()
    const {index,attributes:{position}}=mesh.geometry
    for(let i=0;i<(index?.count??position.count);i+=3){
      const points=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld))
      const n=Triangle.getNormal(...points,new Vector3())
      if(!n.lengthSq())continue
      const key=[...n.toArray(),n.dot(points[0])].map(v=>Math.round(v*1e4)).join(',')
      const axes=n.toArray().map(Math.abs)
      const drop=axes.indexOf(Math.max(...axes))
      const tri=points.map(p=>p.toArray().filter((_,j)=>j!==drop))
      const left=Math.min(...tri.map(p=>p[0])), right=Math.max(...tri.map(p=>p[0]))
      if(!planes.has(key))planes.set(key,[])
      for(const prev of planes.get(key)){
        if(prev.color===color||prev.right<=left||prev.left>=right)continue
        if(overlap(prev.tri,tri))hits.push(color+' / '+prev.color+' @ '+points[0].toArray().map(v=>v.toFixed(2)).join(',')+' '+key)
      }
      planes.get(key).push({color,left,right,tri})
    }
  }
  return hits
}
