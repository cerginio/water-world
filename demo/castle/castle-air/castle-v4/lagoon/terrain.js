import * as T from 'three'
import {ground} from './plan.js'

// Детальніша сітка під маєтком, рідша за межами ділянки.
export function terrain(height=ground){
  const axis=[]
  for(let i=-650;i<650;i+=i>=-110&&i<110?1.5:5)axis.push(i)
  const n=axis.length, g=new T.PlaneGeometry(1,1,n-1,n-1)
  g.rotateX(-Math.PI/2)
  const c=new T.Color(), colors=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=axis[i],z=axis[j],y=height(x,z)
    g.attributes.position.setXYZ(j*n+i,x,y,z)
    c.setHex(y<2.8?0xefd39a:y<12?0x99b866:y<38?0x78a05c:y<67?0x567f58:0x74796b)
    colors.push(...c.toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1}))
  mesh.receiveShadow=true
  return mesh
}
