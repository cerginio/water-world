import {BoxGeometry, Quaternion, Vector3} from 'three'

// Злам проходить поперек кіля. Кожна половина сідає на свій край провалу.
export function wreck(add){
  const axis=new Vector3(1,0,0)
  for(const side of [-1,1]){
    const bow=side>0
    const point=(s,y,z)=>new Vector3(47+side*(.56+s),
      (bow?-6.65:-7.55)+s*(bow?.35:.23)+y+z*.24,189+s*side*.28+z)
    function timber(a,b,w,h,color){
      const dir=b.clone().sub(a), m=a.clone().lerp(b,.5)
      const g=new BoxGeometry(dir.length()+.018,h,w)
      g.applyQuaternion(new Quaternion().setFromUnitVectors(axis,dir.normalize()))
      add(g,color,m.x,m.y,m.z)
    }
    function hull(s,t,sign){
      const beam=1.64*(1-(bow?.98:.32)*(s/8)**2)
      return point(s,t*1.98+.53*(s/8)**4,sign*beam*(.12+.88*Math.sin(t*1.68)))
    }
    for(let i=0;i<16;i++){
      const s=i*.5
      for(const sign of [-1,1]){
        for(let j=0;j<=10;j++){
          if(i<((j*7+side+3)%4) || (j===8 && i%3===0) || (i===6 && j>5 && !bow))continue
          const t=j/10
          timber(hull(s,t,sign),hull(s+.51,t,sign),.105,.18,
            j===10||j===6?0xd49d59:[0x613219,0x854824,0x512918,0x995634][(i+j*3)%4])
        }
        if(i%2===0){
          for(let k=0;k<5;k++)timber(hull(s,k/5,sign),hull(s,(k+1)/5,sign),.14,.11,0x432319)
          timber(hull(s,1,sign),hull(s,1.22,sign),.085,.085,0x7d492c)
        }
        if(i>2)timber(hull(s,1.22,sign),hull(s+.5,1.22,sign),.1,.09,0xb68248)
      }
      if(i>2 && i%3!==0)timber(hull(s,.91,-1),hull(s,.91,1),.47,.1,0x94613a)
      timber(hull(s,0,1),hull(s+.5,0,1),.28,.27,0x38211b)
    }
    timber(hull(8,0,1),hull(8,1.32,1),.23,.25,0x48251a)
    const spar=point(2.8,4.35,1.7)
    timber(point(4,.3,0),spar,.24,.24,0x754429)
    timber(point(2.9,3.8,-.4),point(3.2,3.8,3.3),.12,.12,0x65341e)
    for(const s of [1,2,6,7])timber(spar,hull(s,1,-1),.038,.038,0x251916)
  }
}
