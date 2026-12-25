import { carve, section } from './karst.js'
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
export const passage=6.4
export const links = [[24,22],[22,15],[15,12]].map(([a,b])=>({
  x:axis((a+b)/2).x,z:(a+b)/2,d:a-b,k:(axis(a).x-axis(b).x)/(a-b)
}))

export function galleries({box,arch,add}){
  const slate=0x455362, ochre=0xc48b53, brass=0xe6a24e
  // The final dressed stone belongs to the treasury, not the grotto.
  for(const [a,b] of [[-49,-42-passage/2],[-42+passage/2,-31]]){
    box(slate,(a+b)/2,2,24.2,b-a,7.8,.4,true)
  }
  box(slate,-42,7,24.2,passage,2.8,.4,true)
  arch(-42,2,24.2,passage,5,false)
  carve(add)
  for(const {x,z,front,id} of bays){
    const royal=id==='royal', half=royal?8:4, top=royal?9.8:9.2
    const stone=royal?ochre:front>0?0x39716f:0x914f37
    for(const side of [-1,1]){
      box(stone,x+front*.21,2,z+side*(half+3.4)/2,.4,top-2,half-3.4,true)
      box(brass,x+front*.45,2,z+side*3.48,.08,5.6,.18)
    }
    box(stone,x+front*.21,7.6,z,.4,top-7.6,6.8,true)
    box(brass,x+front*.45,7.6,z,.08,.18,7.14)
  }
}

export function treasury({floor,box,arch,cone,gem,glass,sources}) {
  const iron=0x43333a, rim=0xc48039
  function lamp(x,y,z,ceiling=0){
    const ring=(r,R,h,H,c=rim)=>cone(c,x,y+h,z,r,R,H,16)
    ring(.152,.128,0,.065,iron)
    ring(.124,.124,.065,.044)
    ring(.055,.032,.109,.055,iron)
    ring(.109,.13,.109,.33,glass)
    for(const dx of [-.092,.092])for(const dz of [-.092,.092])
      box(iron,x+dx,y+.102,z+dz,.018,.34,.018)
    ring(.16,.16,.439,.026)
    ring(.16,.066,.465,.104,iron)
    ring(.072,.072,.569,.045)
    if(ceiling){
      ring(.021,.021,.614,ceiling-y-.614,iron)
      cone(rim,x,ceiling-.12,z,.068,.21,.15)
    }
    sources.push([x,y+.164,z,.085,.224,'gas'])
  }
  function torch(x,y,z){
    cone(iron,x,y,z,.055,.076,.31)
    cone(rim,x,y+.31,z,.08,.134,.12)
    cone(iron,x,y+.43,z,.14,.14,.046)
    cone(0x612c1e,x,y+.476,z,.11,.088,.062)
    sources.push([x,y+.53,z,.224,.56,'torch'])
  }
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
        const x=-42+side*1.29
        if(i<6)lamp(x,y+1.12,z)
        else{
          box(iron,-42+side*1.55,y+.74,z,.08,1.68,.56)
          for(const dz of [-.29,.29])box(rock,-42+side*1.46,y+1.12,z+dz,.24,1.3,.09)
          box(rock,-42+side*1.39,y+2.42,z,.39,.11,.68)
          torch(x,y+1.12,z)
        }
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
      for(const dz of [-.48,.48])lamp(X,5.18,Z+dz)
    }
  }
  // Stand clear of the royal door and the path down the centre.
  cone(iron,-45,2,32,.34,.16,.21)
  cone(rim,-45,2.21,32,.105,.065,1.67)
  cone(iron,-45,3.88,32,.09,.19,.09)
  torch(-45,3.97,32)
  lamp(-42,axis(59.5).y+2.53,59.5,axis(59.5).y+3.65)
  for(const [x,z] of [[-42,21],[-37,17],[-31,11],[-37,2],[-33,-7],[-36,-20],[-43,-21],[-53,-19],[-27,-20]]){
    const [ground,roof]=section(x,z)
    lamp(x,ground+2.68,z,roof+.1)
  }
  for(let i=0;i<8;i++){
    const X=-47+i*2
    if(Math.abs(X+42)<passage/2+.5)continue
    box(brass,X,2.01,24.48,.08,6,.08)
    gem(0x288a88,X,6,24.6,.48,.8,.24)
  }
}
