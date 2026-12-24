import { world } from './plan.js'

function point(id,uk,en,es,u,y,v,dx=0,dz=-1){
  const [x,z]=world(u,v), [a,b]=world(u+dx,v+dz)
  return {id,uk,en,es,x,y,z,yaw:Math.atan2(a-x,b-z)}
}
export const garden=point('garden','Цитрусовий сад','Citrus garden','Jardín de cítricos',-42,10,70)
export const stops=[garden,
  point('royal','Скарбниця','Treasury','Tesoro',-39,2,32,1,0),
  point('gallery','Галерея','Gallery','Galería',-34,2,2),
  point('stories','Галерея історій','Story gallery','Historias',-39,2,-20),
  point('west','Західне крило','West wing','Ala oeste',-53.2,2,-20,-1,0),
  point('east','Східне крило','East wing','Ala este',-26.8,2,-20,1,0),
  point('sea','Морський балкон','Sea balcony','Balcón',0,6,72,0,1),
  point('home','Бібліотека','Library','Biblioteca',-52,24,4),
  point('light','Маяк','Lighthouse','Faro',88,4,170),
  point('beach','Пляж','Beach','Playa',109,.26,38,-1,0)]

export function land(walker,p){
  return walker.dropAt({x:p.x,y:p.y+1.5,z:p.z},{x:Math.sin(p.yaw),y:0,z:Math.cos(p.yaw)},0)
}
