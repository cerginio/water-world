import { BufferGeometry, Float32BufferAttribute } from 'three'

// Round each bank independently, pinning the vault jambs and masonry seams.
function round(points,closed=false){
  for(let pass=0;pass<3;pass++){
    const next=closed?[]:[points[0]]
    for(let i=closed?0:1;i<points.length;i++){
      const [x,z]=points.at(i-1),[u,v]=points[i]
      for(const t of [.25,.75])next.push([x+(u-x)*t,z+(v-z)*t])
    }
    if(!closed)next.push(points.at(-1))
    points=next
  }
  return points
}
const banks=[
  round([[-40.6,12],[-40.6,6],[-39,3],[-40,-1],[-38,-5],[-38.4,-9],[-41,-12],[-45,-9.6],[-47,-12],[-51,-9.4],[-55,-12],[-57.4,-16.6]]),
  round([[-57.4,-23.4],[-56,-27],[-52,-30],[-48,-29],[-46,-24],[-44,-26],[-44,-30.4],[-41,-30.6],[-34,-30.5],[-33,-26],[-28,-29],[-24,-26],[-22.6,-23.4]]),
  round([[-22.6,-16.6],[-24,-10],[-27,-10.4],[-28,-15.5],[-30,-14],[-29,-10],[-30.5,-6],[-28,-3],[-27.4,1],[-27.4,12]])
]
export const rim=banks.flat()
export const pillars=[
  [[-48,-14],[-46.5,-16.9],[-44.7,-16.1],[-44.3,-14.5],[-46,-13]],
  [[-32.3,-24],[-30.6,-26.5],[-28.8,-25],[-29.6,-22.6],[-31,-22]],
  [[-52,-24],[-50.5,-25.1],[-49.7,-24],[-50.4,-23.3]]
].map(p=>round(p,true))
const paths=[...banks,...pillars.map(r=>[...r,r[0]].reverse())]
const strips=new Map()
for(const path of paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z
  const edge={x,z,dx,dz,length2:dx*dx+dz*dz}
  for(let j=Math.floor(Math.min(z,v)-1);j<=Math.floor(Math.max(z,v)+1);j++){
    if(!strips.has(j))strips.set(j,[])
    strips.get(j).push(edge)
  }
}
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const clamp=t=>Math.max(0,Math.min(1,t))
const {sin,cos,abs,exp}=Math
function vertex(x,z){
  const natural=clamp((2-z)/5), apron=clamp((Math.min(x+52,-28-x))/3)
  const channel=z+20+1.6*sin(.56*x)
  const bed=.33+.22*sin(.65*x+.31*z)+.12*cos(z*1.12-x*.44)-.46*exp(-channel*channel*.44)
  const floor=2+natural*apron*clamp((Math.hypot(x+34,z+20)-1)/2)*clamp(Math.hypot(x+39,z+20)/2)*Math.max(-.18,bed)
  const neck=exp(-((z+7)**2)/14), shelf=exp(-((x+44)**2+(z+21)**2)/11)
  const crown=8.6+1.12*sin(.43*x+.32*z)+.84*cos(.71*z-.18*x)+.22*sin(1.7*x+.6*z)*cos(.9*z)+.3*cos(1.37*x-z)
  const roof=10+natural*(Math.max(5.5,Math.min(10.85,crown-3.1*neck-3.6*shelf))-10)
  // Flat lintels, and an uninterrupted wall behind the story screen.
  const pad=Math.max(clamp(1-apron)*clamp((7-abs(z+20))/2),clamp((-25-z)/2)*clamp(6-abs(x+39)))
  return [floor,roof+pad*(9-roof)]
}
const grid=new Map()
function node(x,z){
  const key=x*128+z
  if(!grid.has(key))grid.set(key,vertex(x/2,z/2))
  return grid.get(key)
}
// Interpolate the very same diagonal as the rendered facets.
export function section(x,z){
  x*=2;z*=2
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j
  const a=node(i,j),b=node(i+1,j+1),c=u>v?node(i+1,j):node(i,j+1)
  return a.map((n,k)=>n*(1-Math.max(u,v))+b[k]*Math.min(u,v)+c[k]*abs(u-v))
}
export function karstAt(x,z,r=0){
  if(z>12+1e-6||z< -31||x< -57.400001||x> -22.599999)return
  if(z>=12)return // The connecting slab owns the shared edge.
  // The right-hand ray also crosses the east door, but the door is not rock.
  let inside=z>=-23.4&&z< -16.6, nearest=r*r, contact
  for(const {x:a,z:b,dx,dz,length2} of strips.get(Math.floor(z))??[]){
    if((b>z)!==(b+dz>z)&&x<a+dx*(z-b)/dz)inside=!inside
    if(!r)continue
    const t=clamp(((x-a)*dx+(z-b)*dz)/length2)
    const px=x-a-t*dx,pz=z-b-t*dz,d2=px*px+pz*pz
    if(d2<nearest){
      nearest=d2
      const d=Math.sqrt(d2)
      if(d>1e-8)contact={nx:px/d,nz:pz/d,d}
    }
  }
  if(!inside||(r>0&&!contact&&nearest<r*r))return {edge:true}
  const [floor,roof]=section(x,z)
  return {floor,roof,edge:!!contact,contact}
}

// A ground substep is shorter than the body radius. Keep tangential motion.
export function slideBank(x,z,r){
  for(let i=0;i<5;i++){
    const p=karstAt(x,z,r)
    if(!p?.edge)return [x,z]
    if(!p.contact)return null
    const {nx,nz,d}=p.contact
    x+=(r-d+1e-5)*nx;z+=(r-d+1e-5)*nz
  }
  return null
}

export function carve(add){
  // Shared indices give the rock continuous normals before batching.
  let points=[],indices=[]
  function point(x,y,z){points.push(x,y,z);return points.length/3-1}
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  function flush(color){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(points,3));g.setIndex(indices)
    g.computeVertexNormals();add(g,color,0,0,0);points=[];indices=[]
  }
  for(const k of [0,1]){
    const ids=new Map()
    function p(i,j){
      const key=i*128+j
      if(!ids.has(key))ids.set(key,point(i/2,node(i,j)[k],j/2))
      return ids.get(key)
    }
    for(let j=-62;j<24;j++)for(let i=j< -18?-116:-84;i<(j< -18?-44:-52);i++){
      const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1)
      if(k)quad(a,b,c,d);else quad(a,d,c,b)
    }
    flush(k?0x655f60:0x887568)
  }
  function join(a,b){for(let j=1;j<b.length;j++)quad(a[j-1],b[j-1],b[j],a[j])}
  for(const path of paths){
    const column=path[0]===path.at(-1)
    let prev,first
    for(let i=0;i<path.length;i++){
      if(column&&i===path.length-1){join(prev,first);break}
      const [x,z]=path[i], [a,b]=path[i-1]??(column?path.at(-2):path[i]), [u,v]=path[i+1]??path[i]
      const length=Math.hypot(u-a,v-b),nx=(b-v)/length,nz=(u-a)/length
      const [base,roof]=section(x,z),phase=1.3*x+.72*z+.45*sin(2*z)
      const seam=smooth((17.4-abs(x+40))/1.8)*smooth((8-z)/4)*smooth((z+30)/1.1)
      const rib=[]
      for(let j=0;j<=20;j++){
        const y=base-1+(roof-base+2.4)*j/20
        const flute=sin(phase*3+.4*y)+.45*sin(phase*6-.7*y)
        const foot=exp(-((y-base+.22)**2)/.36)
        const arch=smooth((y-4.45)/Math.max(1.1,roof-4.4))
        const ledge=sin(2.4*y+phase+.62*cos(phase*2))
        const offset=seam*(.065*flute+.048*ledge+foot*(.34+.1*flute)+
          arch*((column ? .55 : 1.04)+.35*sin(phase)+.16*flute+.15*ledge))
        rib.push(point(x+nx*offset,y,z+nz*offset))
      }
      if(prev)join(prev,rib);else first=rib
      prev=rib
    }
  }
  flush(0x756861)
  // Fluted pendant groups with bell roots and blunt, off-centre tips.
  for(const [x,z,len] of [[-49,-16,2.7],[-48,-15,1.9],[-49.5,-15.8,1.3],[-40,-15,2.1],[-40.8,-15.4,1.6],[-32,-23,2.4],[-33,-23.5,1.7],[-28,-16,1.7],[-32,-2,1.8]]){
    const [,roof]=section(x,z),tip=Math.max(5,roof-len)
    let prev
    for(let i=0;i<=12;i++){
      const t=i/12,ring=[]
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8,r=(.065*Math.sqrt(t)+.23*t+.79*t**5)*(1+.15*cos(5*a+x)+.08*sin(3*a+z+t))
        ring.push(point(x+r*cos(a)+.16*sin(t*3+x),tip+(roof-tip+1)*t,z+r*sin(a)+.11*t))
      }
      if(prev)for(let j=0;j<16;j++){const k=(j+1)%16;quad(prev[j],ring[j],ring[k],prev[k])}
      prev=ring
    }
  }
  flush(0x756861)
}
