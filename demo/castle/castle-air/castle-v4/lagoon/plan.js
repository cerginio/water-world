import {LAGOON,lagoonHeight,lagoonLand} from '../../../../../src/scene/lagoonHeight.js'
const c=Math.cos(LAGOON.bearing),s=Math.sin(LAGOON.bearing)
// Прямокутна система палацу. +Z у напрямку виходу з бухти.
export function world(x,z){
  const u=97+z,v=115-x
  return [u*c-v*s,u*s+v*c]
}
export function local(x,z){return [115+x*s-z*c,x*c+z*s-97]}
export const rotation=Math.PI/2-LAGOON.bearing
export const places={
  beach:['Пляж · вхід з піску',108,.26,38,0,0],
  dunes:['Пляж · верхня стежка',108,3.41,4,0,0],
  nest:['Кімната, де починається світ',-64,24,4,10,10],
  home:['Дім · бібліотека',-52,24,4,14,14],
  grove:['Липова тераса',-52,34,-30,13,11],
  cedar:['Кедрова · камінна',-52,46,-62,18,20],
  cedar1:['Кедрова · кабінет',-52,52,-62,18,20],
  cedar2:['Кедрова · спальня',-52,58,-62,18,20],
  cedar3:['Кедрова · музичний салон',-52,64,-62,18,20],
  cedar4:['Кедрова · оранжерея',-52,70,-62,18,20],
  cedar5:['Кедрова · читальня',-52,76,-62,18,20],
  cedar6:['Кедрова · верхня спальня',-52,82,-62,18,20],
  cedar7:['Кедрова · оглядова зала',-52,88,-62,18,20],
  quay:['Тихий причал',81,5,72,12,12],
  deep:['Підводна бібліотека',46,-5,170,16,14],
  light:['Маяк · камінна',88,4,170,18,20],
  light1:['Маяк · кабінет',88,10,170,18,20],
  light2:['Маяк · спальня',88,16,170,18,20],
  light3:['Маяк · ліхтар',88,22,170,18,20],
  sky:['Зала двох горизонтів',0,44,-62,24,16],
  pearl:['Перлинна · зимовий сад',46,40,-62,18,20],
  pearl1:['Перлинна · їдальня',46,46,-62,18,20],
  pearl2:['Перлинна · ательє',46,52,-62,18,20],
  pearl3:['Перлинна · спальня',46,58,-62,18,20],
  pearl4:['Перлинна · обсерваторія',46,64,-62,18,20],
  rain:['Двір дощу',46,30,-30,14,12],
  spring:['Джерело',0,34,-30,16,10],
  court:['Грушевий двір',0,24,4,26,18],
  east:['Майстерня',46,18,4,15,12],
  reed:['Чайний дім',78,14,4,12,10],
  wind:['Мис вітру',78,7,38,10,14],
  dawn:['Східна лоджія',46,13,38,13,13],
  pool:['Водяне дзеркало',0,13,38,18,12],
  west:['Веранда',-52,16,38,18,12],
  orchard:['Цитрусовий сад',-52,10,72,16,18],
  sea:['Морський балкон',0,6,72,24,14],
  tide:['Купальня',46,3,72,16,14]
}
export const towers=[['cedar','cedar1','cedar2','cedar3','cedar4','cedar5','cedar6','cedar7'],['light','light1','light2','light3'],['pearl','pearl1','pearl2','pearl3','pearl4']]
export const paths=[
  ['tide','deep',4],['deep','light',4],['light','quay',2.8],['quay','tide',4],
  ['wind','beach',3.4],['reed','dunes',3.2],
  ['nest','home',2],['home','grove',3.4],['grove','cedar',4],
  ['cedar','sky',5],['sky','pearl',4],['pearl','rain',3.6],
  ['rain','east',4],['east','reed',3],['reed','wind',3],['wind','dawn',3.6],
  ['east','dawn',4],['dawn','tide',4],['tide','sea',4.6],['sea','orchard',4],
  ['orchard','west',4],['west','home',3.2],['home','court',4],
  ['court','east',5],['court','spring',6],['spring','sky',5],
  ['grove','spring',3],['court','pool',7],['pool','sea',6],['pool','dawn',3],
  ['cedar3','pearl4',3.6]
]
export function route([a,b,width]){
  const [,x,y,z,w,d]=places[a], [,X,Y,Z,W,D]=places[b]
  // Вхід з пірса потрапляє на бічний майданчик сходів маяка.
  if(a==='light'&&b==='quay')return {a,b,width,sx:0,sz:-1,u:X,v:z-d/2,length:z-d/2-Z-D/2,y,Y}
  const sx=Math.sign(X-x), sz=Math.sign(Z-z)
  const u=x+sx*w/2,v=z+sz*d/2
  const length=Math.abs(X-sx*W/2-u)+Math.abs(Z-sz*D/2-v)
  return {a,b,width,sx,sz,u,v,length,y,Y}
}
const beds=paths.map(route).filter(p=>p.length&&p.y<64)
const pads=Object.values(places).filter(p=>p[4]>0)
const smooth=t=>Math.max(0,Math.min(1,t))**2*(3-2*Math.max(0,Math.min(1,t)))
export function ground(x,z){
  const p=world(x,z), original=lagoonHeight(...p)
  if(x< -112||x>115||z< -113||z>115)return original
  const land=lagoonLand(...p)
  if(land<=4)return original
  const ridge=(cx,cz,w,d)=>Math.exp(-(((x-cx)/w)**2+((z-cz)/d)**2))
  const raised=original+18*ridge(-50,-45,35,34)+12*ridge(38,-52,30,31)+10*ridge(-30,18,50,50)
  // Віяло огляду із Зали двох горизонтів до західного саду.
  const along=Math.max(0,Math.min(59,z+55))
  let cap=39-along*.42+Math.max(0,Math.abs(x+5+along*.74)-5-along*.25)*1.45
    +Math.max(0,-55-z,z-4)*1.5
  for(const [,X,Y,Z,w,d] of pads){
    cap=Math.min(cap,Y-1.6+Math.hypot(Math.max(0,Math.abs(x-X)-w/2),Math.max(0,Math.abs(z-Z)-d/2))*1.12)
  }
  for(const {u,v,sx,sz,length,y,Y,width} of beds){
    const t=Math.max(0,Math.min(length,(x-u)*sx+(z-v)*sz))
    const dist=Math.hypot(x-u-t*sx,z-v-t*sz)
    cap=Math.min(cap,y+(Y-y)*t/length-2+Math.max(0,dist-width/2)*1.25)
  }
  const fade=smooth((108-x)/8)*smooth((land-4)/18)*smooth(Math.min(x+112,115-x,z+113,115-z)/25)
  return original+fade*(Math.max(.15,Math.min(cap,raised))-original)
}
