import { world } from './plan.js'

// Palace coordinates. The two cave wings share the central return aisle.
export const halls = [
  { id:'royal', name:'Скарбниця', x:-40,z:32,w:18,d:16 },
  { id:'gallery', name:'Галерея', x:-34,z:2,w:14,d:20 },
  { id:'cave', name:'Печера', x:-40,z:-20,w:38,d:22 },
]
export function axis(z) {
  const turn = Math.max(0,Math.min(1,(22-z)/7))
  return {x:-42+8*turn, y:Math.max(2,10-.4*Math.max(0,66-z)), z}
}

// Survey the existing contact triangles and collision spans, not the height formula.
export function survey(castle, ground) {
  const {clear}=castle.traversal()
  function sample(x,y,z,height,radius) {
    const [X,Z]=world(x,z)
    return {x,y,z, surface:ground(X,Z).height,
      blocked:!clear(X,y,Z,height,radius), dry:castle.dryAt({x:X,y:y+1,z:Z})}
  }
  const section=[]
  for(let z=70;z>=-31;z-=.25){
    const {x,y}=axis(z)
    const point=sample(x,y,z,3.5,1.3)
    section.push(point)
  }
  const rooms=halls.map(hall=>{
    let cover=Infinity, hits=0, dry=0
    for(let x=hall.x-hall.w/2;x<=hall.x+hall.w/2;x+=.5){
      for(let z=hall.z-hall.d/2;z<=hall.z+hall.d/2;z+=.5){
        const p=sample(x,1,z,10,.36)
        cover=Math.min(cover,p.surface-11)
        if(p.blocked)hits++
        if(p.dry)dry++
      }
    }
    return {...hall,cover,hits,dry}
  })
  return {section,rooms}
}
// Closed landing at the far end until the next gallery is connected.
export function treasury({floor,box,arch,candle,cone,gem}) {
  const rock=0x725046, ash=0xaa8064, brass=0xe6a24e
  floor(-42,10,66.5,3.2,1,ash)
  for(let i=0;i<50;i++){
    const z=65.8-.4*i,y=axis(z).y
    floor(-42,y,z,3.2,.4,i%2?0xc99c76:0xbf936e)
    box(brass,-42,y,z+.17,3.1,.012,.045)
  }
  floor(-42,2,43,3.2,6,ash)
  for(let i=0;i<27;i++){
    const z=66.5-i,y=axis(z).y
    for(const side of [-1,1]){
      box(rock,-42+side*1.78,y-1,z,.4,5.4,1,true)
      if(i%4===1){
        box(brass,-42+side*1.34,y+1,z,.5,.12,.4)
        candle(-42+side*1.29,y+1.12,z)
      }
    }
    box(ash,-42,y+3.9,z,3.24,.5,1,true)
    if(i%4===0)arch(-42,y,z,3.2,3.95,false)
  }
  const {x,z,w,d}=halls[0]
  floor(x,2,z,w,d,ash)
  box(rock,x,9.8,z,w,.6,d,true)
  box(rock,x,2,24.2,w,7.8,.4,true)
  for(const X of [-48.8,-31.2])box(rock,X,2,z,.4,7.8,d,true)
  for(const [X,W] of [[-46.3,5.4],[-35.7,9.4]])box(rock,X,2,39.8,W,7.8,.4,true)
  box(rock,-42,5.9,39.8,3.2,3.9,.4,true)
  arch(-42,2,39.8,3.2,3.95,false)
  for(const Z of [26,32,38]){
    arch(x,2,Z,12,7.8,false)
    for(const X of [-46,-34]){
      box(rock,X,2,Z,.84,3,.84,true)
      cone(brass,X,5,Z,.68,.65,.18)
      for(const dz of [-.48,.48])candle(X,5.18,Z+dz)
    }
  }
  for(let i=0;i<8;i++){
    const X=-47+i*2
    box(brass,X,2.01,24.48,.08,6,.08)
    gem(0x288a88,X,6,24.6,.48,.8,.24)
  }
}
