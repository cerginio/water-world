import * as T from 'three'

// Місця посадок визначають ті самі перерізи, що й підлогу та огорожі.
const greens=[0x427b60,0x679457,0x93af5c,0xadc56c]
const bark=0x623936, oak=0xb46a3e, clay=0xc55f40
function shoot(add,a,b,r,R,color){
  const axis=b.clone().sub(a)
  const g=new T.CylinderGeometry(R,r,axis.length(),7)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
  add(g,color,...a.clone().lerp(b,.5).toArray())
}

function tuft(add,p,w,h,d,i){
  add(new T.IcosahedronGeometry(1,0).scale(w,h,d),greens[i%4],...p.toArray(),i*2.4)
}

export function terrace(steps,add,walls){
  const {x,z,level:y}=steps.find(s=>s.from.level===s.to.level && s.from.half>s.to.half).from
  const root=new T.Vector3(x-.84,y,z-2.45)
  const fork=root.clone().add(new T.Vector3(.08,2.13,.09))
  shoot(add,root,fork,.24,.155,bark)
  walls.push([root.x,y,root.z,.49,2.2,.49])
  for(let i=0;i<9;i++){
    const a=i*2.4, r=i<6?1.64:.73
    const tip=new T.Vector3(root.x+r*Math.cos(a),y+3.16+.15*i,root.z+r*Math.sin(a))
    const elbow=fork.clone().lerp(tip,.5)
    elbow.y+=.21
    shoot(add,fork,elbow,.115,.076,bark)
    shoot(add,elbow,tip,.08,.04,bark)
    tuft(add,tip,1.28,.72,1.08,i%2)
    for(let j=0;j<4;j++){
      const b=a+j*1.57
      tuft(add,tip.clone().add(new T.Vector3(.74*Math.cos(b),.29+.11*j,.67*Math.sin(b))),
        .76,.49,.73,1+(i+j)%3)
    }
  }

  // Лава йде за косим краєм тераси, сидіння звернене до балюстради.
  const angle=-.35,c=Math.cos(angle),s=Math.sin(angle)
  const X=x+.63,Z=z-2.43
  function plank(u,v,t,w,h,d,color){
    add(new T.BoxGeometry(w,h,d),color,X+c*u+s*t,y+v,Z-s*u+c*t,angle)
  }
  for(const u of [-.54,.54]){
    plank(u,.19,0,.15,.38,.38,0xc79f7b)
    plank(u,.62,-.17,.075,.5,.065,bark)
  }
  for(let i=-1;i<=1;i++)plank(0,.42,i*.145,1.44,.08,.134,oak)
  for(const v of [.63,.79])plank(0,v,-.11,1.44,.134,.05,oak)
  walls.push([X,y,Z,1.44/c,.88,.43/c,s/c,-s/c])
}

export function borderPlants(add,at,length,cap,hedge){
  if(hedge){
    for(let i=0;1.2+i*.29<length-1.2;i++){
      const {x,y,z}=at(1.2+i*.29)
      const p=new T.Vector3(x,y+cap+.27,z)
      tuft(add,p,.27,.25,.35,i%2)
      p.y+=.16+.055*Math.sin(i*.65)
      tuft(add,p,.23,.17,.27,1+i%3)
    }
    return
  }
  // Папороть виходить із горизонтального шва між рядами каменю.
  for(const f of [.18,.27,.66,.72,.83,.88]){
    const {x,y,z,dx,dz}=at(f*length)
    for(let i=-3;i<=3;i++){
      const a=i*.43
      const u=dx*Math.cos(a)-dz*Math.sin(a),v=dz*Math.cos(a)+dx*Math.sin(a)
      const stem=new T.Vector3(x+.09*dx,y+.52,z+.09*dz)
      let last=stem
      for(let j=1;j<=6;j++){
        const t=j/6
        const tip=stem.clone().add(new T.Vector3(.34*t*u,.68*t-.56*t*t,.34*t*v))
        shoot(add,last,tip,.008,.006,greens[1])
        for(const side of [-1,1]){
          const w=(7-j)*.013*side
          tuft(add,new T.Vector3(tip.x-v*w*.6,tip.y+.012,tip.z+u*w*.6),
            .024,.016,Math.abs(w),j%3+1)
        }
        last=tip
      }
    }
  }
}

export function urn(put,u,t){
  const profile=[[0,0],[.22,0],[.23,.09],[.16,.14],[.19,.25],[.34,.52],
    [.35,.68],[.24,.82],[.23,.91],[.28,.94],[.28,1],[.21,1],[.2,.9],[0,.9]]
  put(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),clay,u,0,t)
  for(const [h,r] of [[.64,.35],[.71,.33],[.96,.28]]){
    put(new T.TorusGeometry(r,.015,6,24).rotateX(Math.PI/2),0xe6a24e,u,h,t)
  }
  put(new T.CylinderGeometry(.201,.2,.04,24),bark,u,.925,t)
  for(let i=0;i<22;i++){
    const a=i*2.4,h=.24+.13*Math.sin(i)
    const leaf=new T.OctahedronGeometry(1).scale(.047,h,.03).rotateZ(.27+i*.035).rotateY(a)
    put(leaf,greens[i%4],u-.16*Math.cos(a),1.08,t+.16*Math.sin(a))
  }
}

export function vine(put,u,t,h){
  const add=(g,color,x,y,z,angle=0)=>put(g.rotateY(angle),color,u+x,y,t+z)
  let last=new T.Vector3(.22,0,0)
  for(let i=1;i<=54;i++){
    const a=i*.25
    const p=new T.Vector3(.22*Math.cos(a),i*h/54,.22*Math.sin(a))
    shoot(add,last,p,.021,.022,bark)
    for(let j=0;j<3;j++){
      const b=a+.42*(j-1)
      tuft(add,new T.Vector3(.26*Math.cos(b),p.y+.06*j,.26*Math.sin(b)),.112,.135,.11,(i+j)%4)
    }
    last=p
  }
}
