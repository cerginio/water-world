import * as T from 'three'
import {places} from './plan.js'

// Фасад предмета дивиться вздовж +Z; повороти на чверть оберту.
// Один і той самий переріз задає видимий об’єм та стіну Walker.
export function furnish(id,{box,cone,gem,add,tree,candle,sources}) {
  const [,x,y,z]=places[id]
  const walnut=0x663829, brass=0xe6a24e, linen=0xffedcd, jade=0x246469,
    brick=0xab4c34, glow=0xffce81, ink=0x273344, honey=0xe1a054
  const sides=[-1,1]
  function frame(u,v,q=0){
    const c=[1,0,-1,0][q],s=[0,1,0,-1][q]
    return (color,a,h,b,w,H,d,solid=false)=>box(color,x+u+c*a+s*b,y+h,z+v+c*b-s*a,s?d:w,H,s?w:d,solid)
  }
  function rug(u,v,w,d,color){
    const put=frame(u,v)
    put(color,0,.006,0,w,.016,d)
    for(const k of sides){
      put(honey,0,.022,k*(d/2-.14),w-.2,.006,.055)
      put(honey,k*(w/2-.14),.022,0,.055,.006,d-.35)
      for(const j of sides)put(linen,k*(w/2-.31),.022,j*(d/2-.31),.15,.008,.15)
    }
  }
  function seat(u,v,q,w,color){
    const put=frame(u,v,q)
    put(walnut,0,0,0,w,.35,.82,true)
    put(color,0,.35,0,w,.16,.84)
    put(color,0,.5,-.33,w,.57,.18)
    for(const k of sides){
      put(walnut,k*(w/2-.065),.5,0,.13,.18,.81)
      put(linen,k*(w/2-.23),.51,-.14,.28,.32,.18)
    }
  }
  function table(u,v,w,d,h=.76){
    const put=frame(u,v)
    for(const i of sides)for(const j of sides)put(walnut,i*(w/2-.13),0,j*(d/2-.13),.12,h-.1,.12)
    put(walnut,0,h-.1,0,w,.1,d,true)
    put(brass,0,h-.13,0,w-.08,.03,d-.08)
    return put
  }
  function lamp(u,v,h){
    cone(brass,x+u,y+h,z+v,.15,.045,.38)
    cone(glow,x+u,y+h+.38,z+v,.24,.14,.29)
    cone(brass,x+u,y+h+.67,z+v,.15,.04,.05)
  }
  function writing(u,v,q,color){
    const put=table(u,v,2.4,1.05)
    put(linen,0,.76,0,.72,.025,.5)
    put(ink,0,.785,.04,.39,.01,.025)
    put(color,-.81,.76,0,.42,.09,.55)
    candle(x+u+.88,y+.76,z+v)
    seat(u,v+(q===0?-1.12:1.12),q,.83,color)
  }
  function library(u,v,q){
    const put=frame(u,v,q)
    put(walnut,0,0,0,2.7,2.46,.44,true)
    for(let i=0;i<5;i++){
      put(honey,0,.12+i*.45,.25,2.7,.05,.17)
      for(let j=0;j<13;j++)put([jade,brick,honey,ink,linen][(j+3*i)%5],(j-6)*.19,.17+i*.45,.26,.165,.25+((i+j*3)%4)*.04,.1)
    }
    put(walnut,0,2.46,0,2.84,.12,.65)
  }
  function bed(u,v,q,color){
    const put=frame(u,v,q)
    put(walnut,0,0,0,2.14,.37,2.48,true)
    put(walnut,0,.37,-1.15,2.14,1.08,.18,true)
    put(color,0,.7,-1.04,1.9,.61,.05)
    put(linen,0,.37,.09,2.1,.25,2.28)
    for(const k of sides)put(0xfffcf0,k*.46,.62,-.69,.83,.16,.46)
    put(color,0,.62,.48,2.11,.1,1.48)
    put(honey,0,.72,.86,2.12,.025,.12)
  }
  function fire(u,v,q){
    const put=frame(u,v,q)
    put(0xc78463,0,0,-.08,2.75,2.27,.85,true)
    put(0xf1c898,0,2.27,-.23,1.72,3.35,.55,true)
    put(ink,0,.13,.38,1.85,1.52,.1)
    for(const k of sides){
      put(linen,k*1.1,0,.43,.32,1.81,.34)
      put(brass,k*1.1,1.62,.43,.42,.15,.41)
      candle(x+u+(q===3?-.24:.24),y+2.04,z+v+k)
    }
    put(walnut,0,1.8,0,3,.24,1.29)
    put(ink,0,0,.53,2.8,.14,.72)
    put(brass,0,2.64,.067,1.22,1.54,.06)
    put(jade,0,2.71,.105,1.08,1.4,.03)
    put(honey,0,3.21,.13,.4,.4,.03)
    put(walnut,0,.14,.59,1.66,.19,.3)
    put(brick,0,.33,.59,1.52,.07,.22)
    sources.push([x+u+(q===3?-.66:.66),y+.38,z+v,1.86,1.27])
  }
  function globe(u,v,r){
    cone(brass,x+u,y,z+v,.35,.17,1.02)
    box(walnut,x+u,y,z+v,.6,.35,.6,true)
    for(const a of [0,1.57,.7])add(new T.TorusGeometry(r,.037,6,36).rotateY(a),brass,x+u,y+1+r,z+v)
    gem(jade,x+u,y+1+r,z+v,.26,.26,.26)
  }
  function tea(u,v){
    const put=table(u,v,1.31,.72,.48)
    put(jade,0,.48,0,.98,.035,.49)
    for(const k of sides)cone(linen,x+u+k*.32,y+.515,z+v,.059,.093,.13)
  }
  // У вежах наскрізні осі x=0, z=0 та західний підхід до сходів вільні.
  if(/^(cedar|pearl|light)/.test(id)){
    for(const k of sides){
      const rail=frame(0,0)
      rail(walnut,0,5.25,k*9.52,17.2,.22,.21)
      rail(brass,0,5.21,k*9.52,17.2,.04,.24)
      rail(walnut,k*8.46,5.25,0,.27,.22,18.86)
      // Ручна кераміка на простінку між арками, а не перед склом.
      rail(brass,k*8.43,2.38,2,.48,.12,.19)
      rail(glow,k*8.22,2.5,2,.24,.45,.24)
      rail(walnut,k*8.22,2.95,2,.31,.06,.31)
    }
  }
  switch(id){
    case 'cedar':
      fire(8.08,7.72,3); rug(4.93,6.43,5.08,4.86,brick)
      seat(2.94,6.65,1,2.5,jade); seat(5.17,4.62,0,1.24,honey); tea(4.83,6.73)
      library(-8.34,7.65,1); writing(-5.3,5.82,2,jade); break
    case 'light':
      fire(-8.08,7.64,1); rug(-4.9,6.3,5,4.7,jade)
      seat(-3.15,6.8,3,1.45,brick); seat(-5.4,4.65,0,2.14,brick); tea(-5.21,6.72)
      globe(5.8,5.6,.64); break
    case 'cedar1':
      library(8.34,7.7,3); rug(4.9,5.6,4.7,3.4,jade); writing(5.35,5.9,0,brick)
      seat(-5,5,0,2.3,honey); tea(-5,6.34); break
    case 'cedar2':
      rug(5.55,7,5.1,4.85,jade); bed(7.31,7.63,3,jade)
      table(7.45,6.06,.76,.76); lamp(7.45,6.06,.76); seat(-4.4,4,0,1.5,brick); break
    case 'cedar3': {
      rug(4.9,5.65,5.4,5.7,brick)
      const piano=frame(5,6.97,2)
      piano(ink,0,0,0,2.48,1.34,.83,true); piano(walnut,0,.72,.52,2.42,.12,.38,true)
      for(let i=0;i<32;i++){
        piano(linen,(i-15.5)*.069,.84,.53,.065,.04,.32)
        if(![2,6].includes(i%7))piano(ink,(i-15)*.069,.88,.46,.039,.05,.18)
      }
      piano(linen,0,.95,.43,.78,.34,.026)
      seat(5,5.47,0,1.25,brick)
      for(const t of [3.7,5.4,7.1])seat(-3.2,t,1,1.16,jade)
      break
    }
    case 'cedar4':
      for(const [u,t,s] of [[-5,6,.83],[6,7,1],[4,3.4,.63]]){
        tree(x+u,y,z+t,s)
        cone(brick,x+u,y,z+t,.34,.56,.63)
        cone(brass,x+u,y+.6,z+t,.58,.58,.08)
        frame(u,t)(walnut,0,.02,0,.85,.39,.85,true)
      }
      seat(-3.35,4,0,2.32,jade); break
    case 'cedar5':
      for(const k of sides)library(k*8.34,7.6,k===1?3:1)
      rug(-4.65,5.8,4,4.6,brick); writing(-4.6,5.3,2,jade)
      seat(4.37,5.5,0,1.23,honey); table(5.6,5.5,.71,.71); lamp(5.6,5.5,.76); break
    case 'cedar6':
      rug(-5.38,6.9,5.5,4.7,brick); bed(-6.64,8.29,2,brick)
      table(-5.1,8.1,.74,.74); lamp(-5.1,8.1,.76); writing(4.6,4.5,0,honey); break
    case 'cedar7':
      globe(-4.1,4.76,.86); seat(4.4,4.26,0,2.62,jade); tea(4.4,5.6); break
    case 'pearl':
      tree(x-5.8,y,z+3.1,.72); seat(4.13,3.35,0,2.48,brick); tea(4.13,4.68); break
    case 'pearl1': {
      rug(0,5.25,7.1,4.84,jade); table(0,5.25,5.2,1.52)
      for(const k of sides)for(const u of [-1.76,0,1.76]){
        seat(u,5.25+k*1.52,k===1?2:0,.92,brick)
        cone(linen,x+u,y+.76,z+5.25+k*.45,.2,.24,.04)
        cone(brass,x+u+.34,y+.76,z+5.25+k*.35,.066,.094,.18)
      }
      for(const u of [-1.12,0,1.12])candle(x+u,y+.76,z+5.25)
      break
    }
    case 'pearl2':
      writing(5.67,4.64,2,jade); library(-8.34,7.65,1)
      table(-4.8,5,3.14,1.86)
      for(let i=0;i<4;i++)frame(-4.8,5)([ink,jade,honey,brick][i],0,.76+.04*i,0,2.6-i*.2,.04,1.7-i*.2)
      for(const k of sides)cone(brass,x-4.8+k*1.21,y+.76,z+5.68,.09,.09,.24)
      break
    case 'pearl3':
      rug(5.78,6.6,4.98,5.12,0x775483); bed(6.7,8.29,2,0x775483)
      table(5.13,8.34,.7,.7); lamp(5.13,8.34,.76); seat(-5,5,1,2.54,jade); tea(-3.54,5); break
    case 'pearl4':
      rug(4.36,5,4.2,4.2,ink); globe(4.36,5,1.05); writing(-5.1,5,0,ink); break
    case 'light1':
      globe(-3.5,5.4,.49); library(-8.34,7.62,1); writing(-5.78,4.6,2,jade); break
    case 'light2':
      bed(-7.31,7.54,1,ink); table(-7.7,5.97,.72,.72); lamp(-7.7,5.97,.76)
      rug(-4.73,7,2.4,3.94,brick); seat(4,4,0,1.2,brick); break
    case 'light3':
      for(const k of sides)seat(k*5.8,4.53,0,1.28,ink)
      table(4.6,4.53,.76,.76); lamp(4.6,4.53,.76); break
    case 'home':
      for(const k of sides)library(k*4.43,-6.47,0)
      rug(-4,3.77,4.41,4.04,jade); writing(-4.22,3.5,2,brick)
      seat(4.5,4.3,3,2.28,honey); tea(3.12,4.3); break
    case 'nest':
      bed(-1.3,-3.45,0,brick); table(.26,-3.88,.72,.72); lamp(.26,-3.88,.76)
      rug(-.57,.22,4.71,3.72,jade); seat(1.34,1.79,3,1.06,brick); tea(-.16,1.76); break
    case 'sky':
      for(const k of sides){
        rug(k*6,4.43,5.46,4.22,k===1?jade:brick)
        seat(k*6,3.05,0,2.84,k===1?brick:jade); tea(k*6,4.6)
        seat(k*8.18,4.89,k===1?3:1,1.22,honey)
      }
      break
    case 'deep':
      rug(-4,3.3,3.69,3.36,jade); rug(4,3.3,3.56,3.12,brick); break
    case 'east':
      table(-4.72,-3.53,1.85,.65)
      for(const k of sides)cone(jade,x-4.72+k*.57,y+.76,z-3.53,.12,.22,.21)
      break
    case 'west':
      seat(-5.5,3.76,1,2.62,brick); tea(-4.09,3.76); seat(-2.66,3.76,3,1.32,jade); break
    case 'tide':
      seat(-5.78,2.52,1,1.65,jade)
      for(let i=0;i<3;i++)frame(-5.78,2.52)(i===1?jade:linen,0,.51+i*.09,0,.45,.09,.38)
      break
  }
}
