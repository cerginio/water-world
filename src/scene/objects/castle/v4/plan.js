import {LAGOON} from '../../../lagoonHeight.js'
const c=Math.cos(LAGOON.bearing),s=Math.sin(LAGOON.bearing)
// Прямокутна система палацу. +Z у напрямку виходу з бухти.
export function world(x,z){
  const u=97+z,v=115-x
  return [u*c-v*s,u*s+v*c]
}
export function local(x,z){return [115+x*s-z*c,x*c+z*s-97]}
export const rotation=Math.PI/2-LAGOON.bearing
/** @type {Record<string, [string, number, number, number, number, number]>} */
export const places={
  beach:['Пляж · вхід з піску',108,.26,38,0,0],
  dunes:['Пляж · верхня стежка',108,3.41,4,0,0],
  nest:['Кімната, де починається світ',-64,24,4,10,10],
  home:['Дім · бібліотека',-52,24,4,14,14],
  grove:['Липова тераса',-45,34,-40,13,11],
  cedar:['Кедрова · камінна',-61,46,-80,18,20],
  cedar1:['Кедрова · кабінет',-61,52,-80,18,20],
  cedar2:['Кедрова · спальня',-61,58,-80,18,20],
  cedar3:['Кедрова · музичний салон',-61,64,-80,18,20],
  cedar4:['Кедрова · оранжерея',-61,70,-80,18,20],
  cedar5:['Кедрова · читальня',-61,76,-80,18,20],
  cedar6:['Кедрова · верхня спальня',-61,82,-80,18,20],
  cedar7:['Кедрова · оглядова зала',-61,88,-80,18,20],
  quay:['Тихий причал',81,5,72,12,12],
  deep:['Підводна бібліотека',46,-5,170,16,14],
  light:['Маяк · камінна',88,4,170,18,20],
  light1:['Маяк · кабінет',88,10,170,18,20],
  light2:['Маяк · спальня',88,16,170,18,20],
  light3:['Маяк · ліхтар',88,22,170,18,20],
  sky:['Зала двох горизонтів',0,44,-69,24,16],
  pearl:['Перлинна · зимовий сад',43,40,-59,18,20],
  pearl1:['Перлинна · їдальня',43,46,-59,18,20],
  pearl2:['Перлинна · ательє',43,52,-59,18,20],
  pearl3:['Перлинна · спальня',43,58,-59,18,20],
  pearl4:['Перлинна · обсерваторія',43,64,-59,18,20],
  rain:['Двір дощу',46,30,-30,14,12],
  spring:['Джерело',5,34,-40,16,10],
  court:['Грушевий двір',-6,24,4,26,18],
  east:['Майстерня',39,18,10,15,12],
  reed:['Чайний дім',78,14,4,12,10],
  wind:['Мис вітру',78,7,38,10,14],
  dawn:['Східна лоджія',46,13,38,13,13],
  pool:['Водяне дзеркало',8,13,38,18,12],
  west:['Веранда',-63,16,33,18,12],
  orchard:['Цитрусовий сад',-47,10,76,16,18],
  sea:['Морський балкон',0,6,72,24,14],
  tide:['Купальня',46,3,72,16,14]
}
export const towers=[['cedar','cedar1','cedar2','cedar3','cedar4','cedar5','cedar6','cedar7'],['light','light1','light2','light3'],['pearl','pearl1','pearl2','pearl3','pearl4']]
/** @type {[string, string, number][]} */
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
  if(a==='light'&&b==='quay')return {a,b,width,sx:0,sz:-1,u:X,v:z-d/2,length:z-d/2-Z-D/2,y,Y,kx:0,kz:0}
  // Торці прилягають до фасадів, а марш іде навскіс між центрами дверей.
  const across=Math.abs(X-x)>Math.abs(Z-z)
  const sx=across?Math.sign(X-x):0, sz=across?0:Math.sign(Z-z)
  const u=x+sx*w/2,v=z+sz*d/2
  const length=sx*(X-u)-W/2*Math.abs(sx)+sz*(Z-v)-D/2*Math.abs(sz)
  const kx=sz ? (X-x)/(sz*length) : 0
  const kz=sx && length ? (Z-z)/(sx*length) : 0
  return {a,b,width,sx,sz,u,v,length,y,Y,kx,kz}
}

// Відстань уздовж осі порталу, бічний зсув праворуч, ширина, рівень.
// Рівні сусідні відмітки задають майданчик. Усі стики мають осьову дотичну.
function itinerary({a,b,width,length,y,Y}) {
  const start = [0,0,width,y], end = [length,0,width,Y]
  if (a==='wind' && b==='beach') return [
    start, [10,-5.6,4.2,4], [12.5,-5.6,6.6,4], [15,-5.6,4.2,4], [22,0,3.8,1.3], [length,0,7,Y],
  ]
  if (a==='reed' && b==='wind') return [
    start, [5,1.3,3,11.7], [8,2.1,4,11.7], [14,2.1,3,9.3], [17,1.2,4,9.3], end,
  ]
  if (a==='wind' && b==='dawn') return [
    start, [8,-4.6,4.2,10], [9.5,-4.6,6,10], [11,-4.6,4.2,10], end,
  ]
}

// Вибірка за довжиною дуги, щоб на вигині не змінювався крок.
function flight(link, start, end) {
  const [s,h,w,y] = start, [S,H,W,Y] = end
  const {sx,sz,u,v} = link
  const run = S-s
  const offset = t => h+(H-h)*t*t*(3-2*t)
  const distances = [0]
  for (let i=1;i<=64;i++) {
    distances.push(distances[i-1]+Math.hypot(run/64,offset(i/64)-offset((i-1)/64)))
  }
  const length = distances.at(-1)
  const fan = link.b==='beach' && S===link.length
  const count = y===Y ? Math.ceil(length/.55) : Math.ceil(Math.abs(Y-y)/(fan ? .095 : .17))
  return Array.from({length:count+1}, (_,i) => {
    const f=i/count, distance=f*length
    const j=Math.max(1,distances.findIndex(d => d>=distance))
    const t=(j-1+(distance-distances[j-1])/(distances[j]-distances[j-1]))/64
    const x=u+sx*(s+run*t)-sz*offset(t), z=v+sz*(s+run*t)+sx*offset(t)
    // На крутих віражах зменшуємо розворот проступів, зберігаючи внутрішній край.
    const slope=6*t*(1-t)*(H-h)/run
    const turn=slope*Math.min(1,run*run/(8*Math.abs(H-h)*Math.max(w,W)/2))
    const half=(w+(W-w)*f)/2
    function point(side) {
      const along=-turn*side*half-(fan ? 1.35*f*side*side : 0)
      return [x+sx*along-sz*side*half,z+sz*along+sx*side*half]
    }
    return {x,z,level:y+(Y-y)*f,half,point}
  })
}

function curvedSteps(link) {
  const knots=itinerary(link)
  if (!knots) return
  const steps=[]
  for (let k=1;k<knots.length;k++) {
    const sections=flight(link,knots[k-1],knots[k])
    const fan=link.b==='beach' && k===knots.length-1
    for (let i=1;i<sections.length;i++) {
      const from=sections[i-1], to=sections[i]
      const y=(from.level+to.level)/2
      const cells=[]
      const n=fan ? 12 : 1
      for (let j=0;j<n;j++) {
        const l=2*j/n-1, r=2*(j+1)/n-1
        cells.push([from.point(l),to.point(l),to.point(r),from.point(r)])
      }
      const points=cells.flat()
      const xs=points.map(p=>p[0]), zs=points.map(p=>p[1])
      const left=Math.min(...xs), right=Math.max(...xs), near=Math.min(...zs), far=Math.max(...zs)
      steps.push({
        id:link.a+'-'+link.b,from,to,cells,y,
        x:(left+right)/2,z:(near+far)/2,w:right-left,d:far-near,
        thickness:link.b==='beach' ? Math.min(.38,y-link.Y-.02) : .38,
      })
    }
  }
  return steps
}

// Лівий і правий край за напрямком запису. Вихід із бухти лежить у +Z.
const railings={
  'wind-beach':['wall','balusters'],
  'reed-wind':['garden','timber'],
  'wind-dawn':['arches','balusters'],
}
export const routes = paths.map(route).map(link => ({
  ...link, steps:curvedSteps(link), rails:railings[link.a+'-'+link.b],
}))
export const bends = routes.flatMap(link => link.steps ?? [])
export const passageHeight = 3.4
export const seaPassages = routes.filter(({a,b}) => a === 'deep' || b === 'deep')

// Нижній контур башти накриває також сходову клітку всіх вищих поверхів.
export const pads = Object.entries(places)
  .filter(([id, p]) => p[4] && !towers.some(ids => ids.indexOf(id) > 0))
  .map(([id, [, x, y, z, w, d]]) => {
    const tower = towers.some(ids => ids[0] === id)
    const bottom = tower ? -14 : ['deep', 'quay', 'tide'].includes(id) ? -12 : -2
    return { id, x, y, z, w, d, thickness: .38, bottom }
  })

export function slabsFor(link) {
  if (link.steps) return link.steps
  const { a, b, sx, sz, u, v, length, y, Y, width, kx, kz } = link
  if (!length) return []
  const gallery = y === Y && y < 64
  const breadth = gallery ? (y === 24 ? 11 : 8) : width - .4
  const count = Math.max(1, Math.ceil(Math.abs(Y - y) / .17))
  const stride = length / count
  return Array.from({ length: count }, (_, i) => {
    const t = (i + .5) / count
    const top = y + (Y - y) * t
    // Біля піску залишаємо 2 см під тоншим проступом над рівнем стику.
    const landing = b === 'beach' || b === 'dunes'
    return {
      id: a + '-' + b, x: u + (sx + sz*kx) * length * t, z: v + (sz + sx*kz) * length * t,
      // Охоплюємо косий проступ прямокутником для запасу під ним.
      y: top, w: sx ? stride : breadth + Math.abs(kx)*stride,
      d: sx ? breadth + Math.abs(kz)*stride : stride,
      thickness: landing ? Math.min(.38, top - Y - .02) : .38,
    }
  })
}

export const slabs = [...pads, ...routes.flatMap(slabsFor)]
