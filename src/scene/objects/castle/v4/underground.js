import { world } from './plan.js'

// Palace coordinates. The two cave wings share the central return aisle.
// Local X points into the room when multiplied by front.
export const bays = [
  {id:'royal',x:-34.8,z:32,front:-1,mode:'niches'},
  {id:'west',x:-57.4,z:-20,front:1,mode:'hanging'},
  {id:'east',x:-22.6,z:-20,front:-1,mode:'mixed'},
]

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

// Matching mitres for the floor, walls, collision strips and dry volumes.
export const links = [[24,22],[22,15],[15,12],[-8,-9]].map(([a,b])=>({
  x:axis((a+b)/2).x,z:(a+b)/2,d:a-b,k:(axis(a).x-axis(b).x)/(a-b)
}))

export function galleries({box,arch,cone,gem,block,crag}){
  const slate=0x455362, ochre=0xc48b53, brass=0xe6a24e
  for(const {x,z,d,k} of links){
    block(slate,x,1.62,z,4,.38,d,k,true)
    block(slate,x,6,z,4,.45,d,k)
    for(const sign of [-1,1])block(slate,x+sign*1.8,2,z,.4,4,d,k)
    block(brass,x,2,z,.09,.014,d,k,false,false)
  }
  function gate(left,right,x,z,top){
    for(const [a,b] of [[left,x-1.6],[x+1.6,right]])box(slate,(a+b)/2,2,z,b-a,top-2,.4,true)
    box(slate,x,6,z,3.2,top-6,.4,true)
    arch(x,2,z,3.2,4,false)
  }
  gate(-49,-31,-42,24.2,9.8)
  gate(-41,-27,-34,11.8,10)
  gate(-41,-27,-34,-7.8,10)
  gate(-59,-21,-34,-9.2,11)
  for(const {x,z,w,d,id} of halls.slice(1)){
    const cave=id==='cave', top=cave?11:10
    block(cave?0x67594c:0x968670,x,1.62,z,w,.38,d,0,true)
    box(slate,x,top,z,w,.5,d,true)
    if(!cave)for(const sign of [-1,1])box(slate,x+sign*(w/2-.2),2,z,.4,top-2,d,true)
  }
  box(brass,-34,2,2,.09,.014,20)
  for(let i=0;i<5;i++){
    const z=10-4*i
    arch(-34,2,z,11,8,false)
    for(const sign of [-1,1]){
      const x=-34+sign*5.38
      box(ochre,x,2,z,.64,2.4,.64,true)
      cone(brass,x,4.4,z,.51,.45,.2)
      gem(0x389b98,x,5,z+.28,.23,.39,.2)
    }
  }
  box(slate,-40,2,-30.8,38,9,.4,true)
  for(const sign of [-1,1]){
    // Align the rock face with the room-side edge of the vault surround.
    const x=-40+sign*17
    for(const side of [-1,1])crag(x,-20+side*8.3,4.6,-sign*Math.PI/2,sign+3)
  }
  for(const {x,z,front,id} of bays){
    const royal=id==='royal', half=royal?8:11, top=royal?9.8:11
    const stone=royal?ochre:front>0?0x39716f:0x914f37
    for(const side of [-1,1]){
      box(stone,x+front*.21,2,z+side*(half+3.4)/2,.4,top-2,half-3.4,true)
      box(brass,x+front*.45,2,z+side*3.48,.08,5.6,.18)
    }
    box(stone,x+front*.21,7.6,z,.4,top-7.6,6.8,true)
    box(brass,x+front*.45,7.6,z,.08,.18,7.14)
  }
  crag(-40,-30.6,37.2,0,3)
  box(brass,-34,2,-14.5,.09,.014,11)
  // Two rock screens frame the side chambers; leave the cross aisle open.
  for(const x of [-46,-30]){
    const vein=x===-46?0x399b99:0xcd7744
    for(const z of [-28,-25,-15,-12]){
      box(slate,x,2,z,2.9,9,3,true)
      for(let j=0;j<5;j++){
        const t=Math.sin(x+z*2+j*3.7)
        gem(j===2?vein:0x514951,x,2.7+j*1.9+t*.3,z,1.98,2.15+t*.4,2.08)
      }
    }
  }
  for(let i=0;i<54;i++){
    const x=-56+4*(i%9),z=-29+3.5*Math.floor(i/9)
    const length=1.5+1.2*Math.sin(i*7.31)
    gem(i%2?0x534950:0x696267,x,10.9,z,3.7,length,3.7)
    if(i%3)cone(0x66585a,x,10-length*1.6,z,.04,.84,1+length*1.6,7)
  }
}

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
  box(brass,-42,2,28,.09,.014,8)
  box(rock,-48.8,2,z,.4,7.8,d,true)
  for(const [X,W] of [[-46.3,5.4],[-35.7,9.4]])box(rock,X,2,39.8,W,7.8,.4,true)
  box(rock,-42,5.9,39.8,3.2,3.9,.4,true)
  arch(-42,2,39.8,3.2,3.95,false)
  for(const Z of [26,28,38]){
    arch(-41.25,2,Z,9.5,7.8,false)
    for(const X of [-46,-36.5]){
      box(rock,X,2,Z,.84,3,.84,true)
      cone(brass,X,5,Z,.68,.65,.18)
      for(const dz of [-.48,.48])candle(X,5.18,Z+dz)
    }
  }
  for(let i=0;i<8;i++){
    const X=-47+i*2
    if(Math.abs(X+42)<2)continue
    box(brass,X,2.01,24.48,.08,6,.08)
    gem(0x288a88,X,6,24.6,.48,.8,.24)
  }
}
