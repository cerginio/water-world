import * as T from 'three'
import {reef} from './reef.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import {palette,localUV,exposure,weathered} from './finishes.js'
import {terrace,borderPlants,urn} from './planting.js'
import {pavilion,galleryRoof} from './pavilions.js'
import {places,towers,routes,angles,apron,slabsFor,passageHeight} from './plan.js'

import {basins} from './basins.js'
import {furnish} from './interiors.js'
import {flames} from './flames.js'
import { treasury, galleries } from './underground.js'

export function architecture(ground, underground=true){
  const model=new T.Group(), batches=new Map(), floors=[], walls=[], supports=[]
  const cream=0xffe6bc, ivory=0xfff6df, stone=0xc49274, gold=0xe6a24e,
    roof=0x26606a, tile=0x397d82, wood=0x94543c, rock=0x69647a
  function skew(g,kx,kz) {
    if(kx || kz) g.applyMatrix4(new T.Matrix4().set(
      1,0,kx,0, 0,1,0,0, kz,0,1,0, 0,0,0,1))
    return g
  }
  let detailed=false, inReef=false
  let level='common'
  function finish(c){
    if(c===gold)return 'brass'
    if(c===0xe5b680)return 'boards'
    if([wood,0x623936,0xb46a3e,0xe7a673,0xe5a46f].includes(c))return 'timber'
    if([0xc79f7b,0xa77b60].includes(c))return 'ashlar'
    if(c===cream)return 'plaster'
    if([stone,ivory,0xf6d8af].includes(c))return 'paving'
  }
  let treeRoot
  function add(g,c,x,y,z,angle=0,kind=detailed?finish(c):undefined,wrapped=false,site){
    const tinted=!kind && c!==glass && c!==lantern
    const key=treeRoot?'canopy-'+(kind??'tint')+'-'+(tinted?'':c):tinted?(inReef?'reef':'opaque'):kind+'-'+c
    if(!batches.has(key)) batches.set(key,{color:tinted?0xffffff:c,kind,tinted,common:[],near:[],far:[]})
    const flat=g.index?g.toNonIndexed():g
    if(tinted){
      const tint=new T.Color(c)
      const colors=new Float32Array(flat.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i)
      flat.setAttribute('color',new T.BufferAttribute(colors,3))
    }
    if(!kind)flat.deleteAttribute('uv')
    else if(!wrapped)localUV(flat,kind,x,y,z)
    flat.rotateY(angle).translate(x,y,z)
    if(weathered(kind))exposure(flat,site)
    if(treeRoot){
      const p=flat.attributes.position, flex=new Float32Array(p.count*2)
      for(let i=0;i<p.count;i++){
        flex[2*i]=Math.max(0,p.getY(i)-treeRoot.y)
        flex[2*i+1]=treeRoot.branch
      }
      flat.setAttribute('flex',new T.BufferAttribute(flex,2))
    }
    batches.get(key)[level].push(flat)
  }
  function box(c,x,y,z,w,h,d,solid=false,site){
    add(new T.BoxGeometry(w,h,d),c,x,y+h/2,z,0,undefined,false,site)
    if(solid) walls.push([x,y,z,w,h,d])
  }
  function cone(c,x,y,z,r,R,h,n=12){
    add(new T.CylinderGeometry(R,r,h,n),c,x,y+h/2,z,Math.PI/n)
  }
  function gem(c,x,y,z,w,h,d,detail=0){
    add(new T.DodecahedronGeometry(1,detail).scale(w,h,d),c,x,y,z,x+z)
  }
  // Окремий початковий стан гаю після вилучення випадкових книг та вогню.
  let seed=139453747
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function tree(x,y,z,s){
    treeRoot={y,branch:0}
    add(new T.CylinderGeometry(.1*s,.22*s,2.7*s+.08,12,5),wood,x,y+1.35*s-.04,z,Math.PI/12)
    walls.push([x,y,z,.42*s,2.5*s,.42*s])
    for(let i=0;i<8;i++){
      treeRoot.branch=i+1
      const a=i*2.4
      gem([0x427b60,0x679457,0x93af5c,0xadc56c][i>>1],x+Math.cos(a)*s,y+(2.5+i*.23)*s,z+Math.sin(a)*s,1.35*s,1.45*s,1.24*s)
    }
    treeRoot=undefined
  }
  function spire(x,y,z,r,h){
    cone(gold,x,y,z,r,.98*r,.17)
    cone(roof,x,y+.17,z,r,.67*r,h*.22)
    cone(tile,x,y+.17+h*.22,z,.67*r,.12,h*.78)
    cone(gold,x,y+h,z,.15,0,1.7)
    gem(gold,x,y+h+.35,z,.25,.25,.25)
  }
  // Локальна вісь уздовж фасаду. Проріз має справжню глибину.
  function arch(x,y,z,w,h,side,kz=0){
    const r=w/2-.24, rise=Math.min(r,h*.86), spring=h-rise-.24
    // Approximate the underside by narrow conservative collision strips.
    for(let n=0;n<16;n++){
      const u=r*((n+.5)/8-1), edge=Math.abs(u)+r/16
      const low=spring+rise*Math.sqrt(Math.max(0,1-(edge/r)**2))
      walls.push([x+(side?0:u),y+low,z+(side?u:kz*u),side?.44:r/8,h-low,side?r/8:.44,0,side?0:kz])
    }
    const shape=new T.Shape()
    shape.moveTo(-w/2,h); shape.lineTo(w/2,h); shape.lineTo(w/2,spring)
    shape.lineTo(r,spring); shape.absellipse(0,spring,r,rise,0,Math.PI,false,0)
    shape.lineTo(-w/2,spring); shape.closePath()
    add(skew(new T.ExtrudeGeometry(shape,{depth:.44,bevelEnabled:false,curveSegments:10}).translate(0,0,-.22),0,kz),cream,x,y,z,side?Math.PI/2:0)
    for(const sign of [-1,1]){
      const X=x+(side?0:sign*(w/2-.12)), Z=z+(side?sign*(w/2-.12):kz*(X-x))
      box(ivory,X,y+.22,Z,.36,spring-.44,.36,true)
      box(stone,X,y-.04,Z,.53,.26,.53,true)
      box(stone,X,y+spring-.22,Z,.53,.22,.53,true)
    }
  }
  function floor(x,y,z,w,d,c=cream){
    floors.push([x,y,z,w,d])
    box(c,x,y-.38,z,w,.38,d)
  }
  const lantern=0xffce81, glass=0x44baba
  function bookSign(x,y,z,angle){
    add(new T.BoxGeometry(1.86,1.04,.12),roof,x,y,z,angle)
    for(const sign of [-1,1]){
      const page=new T.BoxGeometry(.67,.58,.08).rotateZ(sign*.14)
      page.translate(sign*.35,0,.1)
      add(page,lantern,x,y,z,angle)
    }
  }
  // Вершини в плані йдуть від початку до кінця вздовж лівого краю,
  // потім назад правим. Торці вертикальні навіть на похилій накривці.
  function prism(color,cell,start,end,depth,finishDepth=depth,upper=cell,wrap) {
    const vertices=[]
    for(const bottom of [false,true]) {
      const face=bottom?cell:upper
      face.forEach(([x,z],i)=>{
        const far=i===1||i===2
        const drop=far?finishDepth:depth
        vertices.push(x,(far?end:start)-(bottom?drop:0),z)
      })
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setIndex([0,2,1,0,3,2,4,5,6,4,6,7,
      0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7])
    const flat=g.toNonIndexed()
    flat.computeVertexNormals()
    if(detailed && wrap){
      // Довжина вздовж шляху та поперечна відстань на верхній грані.
      // На бічних гранях муру висота абсолютна, на поручні — від накривки.
      const uv=[]
      if(wrap.width)wrap.tread=[]
      for(const [i,index] of g.index.array.entries()){
        const k=index%4, far=k===1||k===2
        if(wrap.width && i<6)wrap.tread.push(wrap.width[far?1:0])
        const y=vertices[index*3+1]
        const v=wrap.across[k], u=wrap.along[k]
        const endFace=(i>=18 && i<24)||i>=30
        uv.push(endFace?v:u,i<12?v:wrap.slope?y-(far?end:start):y)
      }
      flat.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    }
    add(flat,color,0,0,0,0,detailed && wrap ? wrap.kind : undefined,!!wrap,wrap)
  }
  // Відстань міряємо окремо на осі кожного поручня. На віялі
  // інтерполюємо між краями готової плити, щоб не відірвати стійки.
  function railing(steps,side,kind,cap) {
    const sections=[steps[0].from,...steps.map(step=>step.to)]
    const edge=sections.map(p=>{
      const a=p.point(side), b=p.point(side*(1-.2/p.half))
      return {x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,y:p.level,
        dx:(b[0]-a[0])*5,dz:(b[1]-a[1])*5,s:0}
    })
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1], b=edge[i]
      b.s=a.s+Math.hypot(b.x-a.x,b.z-a.z)
    }
    const length=edge.at(-1).s
    function at(s){
      const i=edge.findIndex((p,j)=>j>0 && p.s>=s)
      const a=edge[i-1], b=edge[i], t=(s-a.s)/(b.s-a.s)
      const mix=k=>a[k]+(b[k]-a[k])*t
      return {x:mix('x'),z:mix('z'),y:mix('y'),dx:mix('dx'),dz:mix('dz'),s}
    }
    // Кожна смуга має спільний переріз із сусідньою на зламі ухилу.
    function strip(a,b,c,width,top,bottom,endBottom=bottom,topWidth=width){
      const rim=(p,r)=>[p.x+p.dx*r,p.z+p.dz*r]
      const face=r=>[rim(a,r),rim(b,r),rim(b,-r),rim(a,-r)]
      prism(c,face(side*width/2),a.y+top,b.y+top,top-bottom,top-endBottom,
        face(side*topWidth/2),{along:[a.s,b.s,b.s,a.s],across:[0,0,width,width],
          slope:true,kind:finish(c)==='timber'?'timber':'paving'})
    }
    function span(start,end,draw){
      let a=at(start)
      for(const b of edge){
        if(b.s<=start || b.s>=end)continue
        draw(a,b)
        a=b
      }
      draw(a,at(end))
    }
    const timber=kind==='timber', low=kind==='garden', wall=kind==='wall'||kind==='plain'
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1], b=edge[i]
      if(!low && !wall)strip(a,b,cream,.32,.205,.15)
      if(timber){
        strip(a,b,wood,.08,.54,.46)
        strip(a,b,wood,.11,cap+.07,cap-.04)
        strip(a,b,0xb46a3e,.18,cap+.12,cap+.07)
      }else{
        strip(a,b,wall?stone:cream,.26,cap+.04,cap)
        strip(a,b,ivory,.32,cap+.09,cap+.04)
        strip(a,b,ivory,.32,cap+.12,cap+.09,cap+.09,.29)
        strip(a,b,ivory,.29,cap+.13,cap+.12,cap+.12,.23)
      }
    }
    function pier(s){
      const {x,y,z}=at(s)
      cone(stone,x,y-.02,z,.235,.235,.29,8)
      cone(cream,x,y+.27,z,.175,.175,cap-.12,8)
      cone(stone,x,y+cap+.15,z,.185,.235,.065,8)
      cone(ivory,x,y+cap+.215,z,.24,.21,.08,8)
    }
    const start=.26,end=length-.26
    pier(start)
    pier(end)
    if(low||kind==='wall'){
      if(!low)level='near' // папороть у швах
      borderPlants(add,at,length,cap,low)
      level='common'
    }
    if(low||kind==='plain')return
    if(wall){
      // Два ряди з перев'язкою. У заглиблених швах видно основу муру.
      for(let row=0;row<2;row++){
        let s=0, j=row*2
        while(s<length-.04){
          const next=Math.min(length,s+[.84,1.14,.55,.95,1.27][j%5])
          span(s+.012,next-.012,(a,b)=>strip(a,b,[0xc39877,0xab8065,0xd1a986][j%3],
            .24,row ? .89 : .51,row ? .53 : .15))
          s=next
          j++
        }
      }
      return
    }
    const arches=kind==='arches'
    const count=Math.round((end-start)/(timber ? 1.27 : arches ? .88 : .46))
    const pitch=(end-start)/count
    for(let i=0;i<count;i++){
      const s=start+i*pitch
      if(arches){
        // Нижня грань перемички описує півеліпс над наскрізним отвором.
        const soffit=d=>.52+.32*Math.sqrt(Math.max(0,1-(2*(d-s)/pitch-1)**2))
        for(let j=0;j<10;j++){
          const cut=k=>s+pitch*(1-Math.cos(Math.PI*k/10))/2
          span(cut(j),cut(j+1),(a,b)=>strip(a,b,cream,.17,cap,soffit(a.s),soffit(b.s)))
        }
      }
      if(!i)continue
      const {x,y,z}=at(s)
      if(arches){
        if(i%5===0) pier(s)
        else {
          cone(cream,x,y+.06,z,.09,.08,.66,8)
          cone(ivory,x,y+.45,z,.1,.135,.09,8)
        }
      }else if(timber){
        cone(stone,x,y+.03,z,.16,.135,.29,8)
        cone(gold,x,y+.32,z,.155,.145,.07,8)
        cone(wood,x,y+.39,z,.093,.093,.69,4)
        cone(gold,x,y+1.08,z,.127,.04,.12,4)
      }else{
        const profile=[[.085,.12],[.107,.24],[.075,.26],[.071,.3],[.112,.38],
          [.115,.44],[.055,.65],[.05,.74],[.095,.79],[.095,.82],[.12,.84],[.12,.98]]
        const points=profile.map(([r,h])=>new T.Vector2(r,h))
        level='near'
        add(new T.LatheGeometry(points,10),ivory,x,y,z)
        level='far'
        add(new T.LatheGeometry([points[0],points[5],points[7],points[11]],5),ivory,x,y,z)
        level='common'
      }
    }
  }
  // Підпірна стіна повторює повороти настилу. Відступи лишають
  // видимий звис плити й окремий виступ каменів склепіння.
  function masonry(steps,drain) {
    const high=['sky-pearl','cedar-sky'].includes(steps[0].id)
    const pass=steps[0].id==='grove-cedar'
    const poolArch=steps[0].id==='pool-sea'
    const bridge=poolArch || high || pass || steps[0].id==='wind-dawn'
    const sections=[steps[0].from,...steps.map(step=>step.to)]
    const start=Math.round(steps.length*.19), end=steps.length-start
    const profile=sections.map((p,i)=>{
      function edge(side,inset){
        // Розширення оглядового майданчика лишається над склепінням.
        const half=bridge ? Math.min(1.95,p.half) : p.half
        const [x,z]=p.point(side*(half-inset)/p.half)
        // Заводимо торець за відступ цоколя під порогом.
        if(i===0 || (i===steps.length && steps[0].id!=='wind-beach')){
          const next=sections[i===0 ? 1 : i-1]
          const k=.36/Math.hypot(p.x-next.x,p.z-next.z)
          return [x+k*(p.x-next.x),z+k*(p.z-next.z)]
        }
        return [x,z]
      }
      const groundFoot=Math.min(...[-1,0,1].map(side=>ground(...edge(side,.12))))-.35
      // На врізаних садових сходах продовжуємо мур за зануреним ребром.
      const foot=['west-home','orchard-west'].includes(steps[0].id) ? Math.min(p.level-.9,groundFoot) : groundFoot
      const t=2*(i-start)/(end-start)-1
      const vault=(pass?27:high?30:2.55)+(pass?8:high?9:poolArch?3.5:5.1)*Math.sqrt(Math.max(0,1-t*t))
      return {edge,foot,vault,top:p.level-.82}
    })
    let left=0,right=0
    for(let i=0;i<steps.length;i++){
      const a=profile[i], b=profile[i+1]
      // Наприкінці віяла плита вже занурена в пісок.
      if(Math.min(a.top-a.foot,b.top-b.foot)<.02) break
      const face=inset=>[a.edge(-1,inset),b.edge(-1,inset),b.edge(1,inset),a.edge(1,inset)]
      const opening=bridge && i>=start && i<end
      const bottomA=opening ? a.vault : a.foot, bottomB=opening ? b.vault : b.foot
      const rim=opening ? .54 : 0
      const body=face(.27)
      const distance=(i,j)=>Math.hypot(body[i][0]-body[j][0],body[i][1]-body[j][1])
      const l=left+distance(0,1),r=right+distance(3,2)
      prism(steps[0].id==='rain-east' ? 0xb56849 : 0xc79f7b,body,a.top,b.top,a.top-bottomA-rim,b.top-bottomB-rim,body,
        {along:[left,l,r,right],across:[0,0,distance(1,2),distance(0,3)],kind:'ashlar',base:opening?undefined:(x,z)=>ground(x,z),drain})
      left=l
      right=r
      if(opening){
        prism(i%2 ? cream : 0xe7c59a,face(.12),bottomA+rim,bottomB+rim,rim)
      }
      supports.push({cell:opening?face(.12):body,bottom:Math.min(bottomA,bottomB),top:Math.max(a.top,b.top)})
    }
  }

  // Дві поздовжні балки тримають решітку, центральна смуга відкрита.
  function pergola(x,y,z,width,depth){
    for(const sign of [-1,1]){
      const u=x+sign*width/2
      for(const end of [-1,1]){
        const v=z+end*depth/2
        box(cream,u,y,v,.44,.55,.44,true)
        box(wood,u,y+.55,v,.24,2.52,.24,true)
        box(gold,u,y+2.94,v,.32,.13,.32)
      }
      box(wood,u,y+3.07,z,.29,.26,depth+.86)
    }
    const n=Math.ceil((depth+.6)/.49)
    for(let i=0;i<=n;i++){
      const v=z+(depth+.6)*(i/n-.5)
      box(0xb46a3e,x,y+3.33,v,width+1,.18,.16)
      for(const sign of [-1,1]){
        const u=x+sign*(width*.44+.21*Math.sin(i))
        gem(i%2?0x688544:0x91a654,u,y+3.56,v,.84,.29,.47)
        gem(0xef9732,u,y+3.23,v,.12,.15,.12)
      }
    }
  }
  function curvedPath(steps,rails) {
    detailed=rails[0]!=='plain'
    let drain
    const id=steps[0].id
    if(id==='tide-sea'){
      // Лави в заглибленнях по сухому краю горизонтальної полиці.
      for(const x of [20.4,24.6]){
        for(const side of [-1,1])box(0xc79f7b,x+side*1.52,6,69.17,.32,1.56,.84,true)
        box(cream,x,6.94,68.9,2.72,.62,.22,true)
        box(stone,x,7.56,69.17,3.36,.15,.87)
        box(ivory,x,6,69.24,2.72,.36,.63,true)
        box(wood,x,6.36,69.24,2.72,.11,.73,true)
      }
    }
    if(id==='pool-sea'){
      const lip=steps.find(s=>s.to.level<s.from.level).from
      const [x,z]=lip.point(1)
      box(stone,x-.28,lip.level-.29,z,.96,.2,.4)
      for(const side of [-1,1])box(ivory,x-.28,lip.level-.09,z+side*.16,.96,.12,.08)
      drain=(u,h,v,n,i)=>n.getX(i)<-.3 ? v-z : 99
    }
    // Злив на зламі морського краю першої тераси.
    if(steps[0].id==='wind-beach'){
      terrace(steps,add,walls)
      const lip=steps.find(s=>s.from.level===s.to.level && s.from.half>s.to.half).from
      const [x,z]=lip.point(1), y=lip.level-.13
      box(stone,x,y-.14,z+.09,.44,.16,.46)
      for(const side of [-1,1])box(ivory,x+side*.17,y+.02,z+.09,.1,.13,.46)
      drain=(u,h,v,n,i)=>n.getZ(i)>.3 ? u-x : 99
    }
    let run=0
    const caps=rails.map(kind=>kind==='garden' ? .53 : kind==='wall' ? .9 : .92)
    for(const [i,{from,to,y,cells}] of steps.entries()){
      const boards=id==='west-home'||id==='light-quay'||(id==='quay-tide'&&from.x>65)
      const color=boards ? 0xe5b680 : id==='orchard-west' ?
        (from.level===to.level ? 0xe5a46f : i%2 ? 0xb56849 : 0xc97450) :
        from.level===to.level || i%2===0 ? cream : 0xf6d8af
      // Проступ закінчується біля внутрішньої грані парапету.
      // До спільного низу зовнішню боковину утворює тільки парапет.
      function border(side,inset) {
        const edge=p=>p.point(side*(1-inset/p.half))
        return [edge(from),edge(to)]
      }
      const rail=.2, base=.82
      const next=run+Math.hypot(to.x-from.x,to.z-from.z)
      for(const [j,cell] of cells.entries()){
        const left=j===0 ? border(-1,rail) : cell.slice(0,2)
        const right=j===cells.length-1 ? border(1,rail).reverse() : cell.slice(2)
        const slab=[...left,...right]
        const near=j===0?rail:0,far=j===cells.length-1?rail:0
        const a=2*j/cells.length-1,b=2*(j+1)/cells.length-1
        prism(color,slab,y,y,y-from.level+base,y-to.level+base,slab,
          {along:[run,next,next,run],across:[a*from.half+near,a*to.half+near,
            b*to.half-far,b*from.half-far],kind:boards?'boards':'paving',width:[from.half-rail,to.half-rail]})
      }
      for(const side of [-1,1]){
        function band(inset,width) {
          const outer=border(side,inset), inner=border(side,inset+width)
          return side<0 ? [...outer,...inner.reverse()] : [...inner,...outer.reverse()]
        }
        const index=side<0?0:1
        const h=['wall','plain','garden'].includes(rails[index]) ? caps[index] : .15
        const curb=band(0,rail)
        prism(stone,curb,from.level+h,to.level+h,h+base,h+base,curb,
          {along:[run,next,next,run],across:[0,0,rail,rail],kind:'plaster',drain:side>0?drain:undefined})
      }
      run=next
    }
    if(id==='cedar-sky'){
      for(const sign of [-1,1])for(let i=0;i<4;i++){
        const x=-48.5+i*7,z=-80+(x+52)*.275+sign*2.52
        arch(x,46,z,7,5.9,false,.275)
        arch(x,46,z+sign*.44,7,5.9,false,.275)
      }
      add(skew(new T.BoxGeometry(28,.42,6.5),0,.275),stone,-38,52.1,-76.15)
    }
    if(id==='grove-cedar'){
      for(const z of [-69,-68])arch(-61+(z+70)*.65,46-(z+70)*.67,z,4.9,5.9,false)
    }
    if(id==='home-court'){
      for(const x of [-37,-33,-29])arch(x,24,4,4.8,5,true)
      box(roof,-33,29,4,9.4,.28,5.6)
    }
    if(id==='court-east'){
      arch(26,20,10.65,5,5,true)
      for(const sign of [-1,1]){
        add(new T.BoxGeometry(2.95,.18,2.4).rotateZ(-sign*.33),tile,26,25.55,10.65-sign*1.35,Math.PI/2)
        box(wood,26,24.94,10.65+sign*2.52,2.5,.23,.26)
      }
      box(gold,26,25.99,10.65,2.62,.12,.17)
    }
    if(id==='grove-spring'){
      // Лава й навіс лише в кишені, поза смугою ходи.
      for(const x of [-22.2,-18.8]){
        box(wood,x,34,-39.62,.18,2.88,.18,true)
        box(wood,x,36.73,-38.82,.16,.17,2.2)
      }
      for(let j=0;j<8;j++)box(0xe5b680,-20.5,36.91+j*.045,-37.88-j*.29,4.2,.11,.31)
      box(wood,-20.5,34,-39.56,3.2,.44,.49,true)
      box(0xe5b680,-20.5,34.44,-39.56,3.2,.09,.56)
    }
    if(id==='court-spring'){
      // Кам’яне русло зовні правого муру, на рівні проступів.
      let distance=0
      for(const {from,to} of steps){
        const line=(p,k)=>p.point(1+k/p.half)
        for(const [offset,w,dy,c] of [[-.035,.67,-.14,rock],[.5,.13,0,stone],[.06,.39,-.11,0x37868a]]){
          const bed=[line(from,offset),line(to,offset),line(to,offset+w),line(from,offset+w)]
          prism(c,bed,from.level+dy,to.level+dy,c===stone?.45:c===rock?.3:.04)
        }
        distance+=Math.hypot(to.x-from.x,to.z-from.z)
        if(distance>3){
          const [x,z]=line(to,.65)
          gem(0x567b53,x,to.level,z,.44,.38,.55)
          distance=0
        }
      }
    }
    if(id==='spring-sky'){
      for(const z of [-52,-53,-54])arch(9+(z+45)*5/16,39,z,4.3,5.2,false)
      box(roof,6.5,44.2,-53,5.3,.28,3.5)
    }
    if(steps[0].id==='sky-pearl'){
      // Розкрита лоджія на верхній полиці.
      for(const side of [-1,1]){
        for(const k of [8,13]){
          const p=steps.find(s=>Math.abs(s.from.x-12-k)<.01).from
          const [x,z]=p.point(side*.94)
          cone(ivory,x,42,z,.17,.12,3.8)
          cone(gold,x,45.55,z,.15,.28,.25)
        }
      }
      add(skew(new T.BoxGeometry(5.9,.26,5),0,10/22),roof,22.5,45.93,-69+10.5*10/22+2)
    }
    if(steps[0].id==='rain-east'){
      for(const sign of [-1,1])arch(48+sign*3.1,26,-14,3.3,5,true)
      for(const side of [-1,1]){
        const x=48+side*3.1
        // Цегляні контрфорси під п’ятами арок, поза проходом.
        for(const z of [-15.53,-12.47]){
          const base=ground(x,z)-.35
          box(0xa77b60,x,base,z,.84,26-base,.82,true,{base:ground,drain:u=>u-51.46})
          for(let j=0;j<12;j++)box(j%3?0xb45e41:0x9b513e,x,26+j*.25,z,.56,.237,.56)
        }
        box(wood,x,30.98,-14,.42,.26,4.55)
        add(new T.BoxGeometry(3.92,.22,4.7).rotateZ(-side*.29),tile,48+side*1.86,31.7,-14)
        box(gold,48+side*3.75,31,-14,.21,.17,4.75)
      }
      box(roof,48,32.2,-14,.28,.21,4.84)
      cone(roof,51.74,25.9,-12.47,.1,.1,5.18)
      cone(gold,51.74,30.75,-12.47,.11,.24,.31)
      box(roof,51.56,25.84,-12.47,.49,.15,.18)
    }
    railing(steps,-1,rails[0],caps[0])
    railing(steps,1,rails[1],caps[1])
    if(id==='light-quay'||id==='quay-tide'){
      // Парні палі під прогонами; між ними вода лишається відкритою.
      let last=-Infinity
      for(const p of steps.map(step=>step.from)){
        const distance=id==='light-quay'?160-p.z:75-p.x
        if(distance<2||distance-last<5)continue
        last=distance
        for(const side of [-1,1]){
          const [x,z]=p.point(side*(1-.46/p.half))
          const foot=Math.min(ground(x,z)-.45,p.level-1.6)
          cone(wood,x,foot,z,.32,.24,p.level-.71-foot)
          walls.push([x,foot,z,.52,p.level-.71-foot,.52])
        }
      }
      detailed=false
      return
    }
    if(rails[0]!=='plain' && steps!==apron) {
      masonry(steps,drain)
      detailed=false
      return
    }
    detailed=false
    for(const fraction of [.21,.5,.79]){
      const {x,z,level}=steps[Math.floor(steps.length*fraction)].from
      cone(cream,x,-14,z,.75,.48,level+14-.65)
    }
  }
  curvedPath(apron,['balusters','balusters'])
  const openings={}
  for(const link of routes){
    const {a,b,width,sx,sz,u,v,length,y,Y,kx,kz}=link
    const dx=sx+sz*kx, dz=sz+sx*kz
    const covered = a==='deep'||b==='deep'
    openings[a+':'+sx+','+sz]=openings[b+':'+(-sx)+','+(-sz)]=width
    if(link.start)openings[a+':'+sx+','+sz]=link.start.width
    if(length===0)continue // Суміжні кімнати мають спільний поріг.
    if(y===Y&&y<64&&!link.steps)continue
    if(link.steps){curvedPath(link.steps,link.rails);continue}
    const steps=slabsFor(link)
    const n=steps.length, stride=length/n
    for(const [i,step] of steps.entries()){
      const {x:px,y:py,z:pz,thickness}=step
      const w=sx?stride:width-.4, d=sx?width-.4:stride
      floors.push([px,py,pz,w,d,kx,kz])
      add(skew(new T.BoxGeometry(w,thickness,d),kx,kz),i%2?0xf6d8af:cream,px,py-thickness/2,pz)
      for(const sign of [-1,1]){
        const xx=px+sign*sz*(width/2-.1),zz=pz+sign*sx*(width/2-.1)
        walls.push([xx,py-.4,zz,sx?stride:.2,1.18,sx?.2:stride,kx,kz])
      }
    }
    // Усі похилі деталі маршу мають спільний ухил і вертикальні торці.
    const rise=Y-y
    function span(color,offset,base,breadth,height,inset=0){
      const run=length-2*inset
      const g=new T.BoxGeometry(sx?run:breadth,height,sx?breadth:run)
      const p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const along=sx*p.getX(i)+sz*p.getZ(i)
        p.setY(i,p.getY(i)+rise*along/length)
      }
      g.computeVertexNormals()
      add(skew(g,kx,kz),color,u+dx*length/2+sz*offset,(y+Y)/2+base+height/2,v+dz*length/2+sx*offset)
    }
    // Одна боковина та один поручень на всю довжину кожного боку.
    for(const sign of [-1,1]){
      const offset=sign*(width/2-.1)
      const base=rise?-.48:-.4
      span(stone,offset,base,.2,.78-base)
      span(ivory,offset,.78,.26,.1)
    }
    if(covered){
      // Ребра в межах сухого об’єму, без зміни зовнішнього контуру.
      for(let t=2;t<length;t+=sx?4:7){
        const X=u+dx*t,Z=v+dz*t,H=y+rise*t/length
        const rib=new T.Shape()
        rib.moveTo(1.82,0)
        rib.absellipse(0,0,1.82,.85,0,Math.PI,false,0)
        rib.lineTo(-1.68,0)
        rib.absellipse(0,0,1.68,.64,Math.PI,0,true,0)
        rib.closePath()
        const g=new T.ExtrudeGeometry(rib,{depth:.34,bevelEnabled:false,curveSegments:10}).translate(0,0,-.17)
        for(const sign of [-1,1])box(sx?stone:gold,X+sign*sz*1.75,H+.88,Z+sign*sx*1.75,sx?.34:.14,1.54,sx?.14:.34)
        add(g,sx?stone:gold,X,H+2.42,Z,sx?Math.PI/2:0)
      }
      span(roof,0,passageHeight,width+.24,.26)
      // З моря дах спуску читався як одна довга рампа. Низ склепінь
      // повторює ухил герметичної плити, гребені сходять до води уступами.
      if(a==='tide' && b==='deep'){
        let start=0
        for(const [run,h] of [[9,1.9],[12,1.3],[14,1.65],[11,1.1],[12,.9],[8,.55]]){
          const base=y+rise*start/length+passageHeight+.22
          const cap=new T.Shape()
          cap.moveTo(-width/2,0)
          cap.absellipse(0,0,width/2,h,Math.PI,0,true,0)
          cap.closePath()
          const g=new T.ExtrudeGeometry(cap,{depth:run-.16,bevelEnabled:false,curveSegments:8})
          const p=g.attributes.position
          for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+rise*p.getZ(i)/length*(1-p.getY(i)/h))
          g.computeVertexNormals()
          add(g,tile,u,base,v+start+.08)
          start+=run
        }
      }
      for(const sign of [-1,1]){
        const edge=sign*(width/2-.1)
        span(cream,edge,.88,.2,passageHeight-.88)
        span(gold,edge-sign*.12,2.94,.08,.08)
      }
      const bays=Math.ceil(length/5)
      for(let i=0;i<bays;i++){
        const t=(i+.5)/bays
        const x=u+dx*length*t, z=v+dz*length*t, level=y+rise*t
        box(wood,x,level+3.15,z,sx?.22:width,.28,sx?width:.22)
        box(lantern,x,level+3.04,z,sx?.32:1.1,.11,sx?1.1:.32)
      }
    }
    if(n>1){
      span(cream,0,-.82,width-.5,.58,.04)
      for(const t of [.21,.5,.79]){
        const py=y+rise*t-.74
        cone(cream,u+dx*t*length,-14,v+dz*t*length,.75,.48,py+14)
      }
    }
  }
  // Житлові крила прямої галереї.
  for(const {a,sx,u,v,length,y,Y,width,steps} of routes){
    if(steps||!length||y!==Y||y===64)continue
    const center=u+sx*length/2, count=Math.round(length/5),bay=length/count
    const depth=y===24?11:8
    detailed=a==='pool'
    floor(center,y,v,length,depth,detailed?ivory:cream)
    const gap=width+.32
    for(const dir of [-1,1])for(const side of [-1,1]){
      const X=center+dir*(length/2-.16), Z=v+side*(depth+gap)/4
      const outlet=Z+side*.64
      // Парапет сусіднього майданчика закриває низ торця.
      const site=detailed && side===dir ? {
        base:(x,z,n,i)=>dir*n.getX(i)>.9 ? y+.85 : -99,
        drain:(x,h,z,n,i)=>dir*n.getX(i)>.9 ? z-outlet : 99,
      } : undefined
      box(cream,X,y-.06,Z,.32,5.66,(depth-gap)/2,true,site)
      if(site){
        const edge=X+dir*.27
        cone(gold,edge,y+1.14,outlet,.073,.073,4.43)
        cone(gold,edge,y+5.57,outlet,.079,.18,.31)
        for(const h of [1.32,2.88,5.42])box(wood,edge-dir*.06,y+h,outlet,.32,.073,.19)
      }
    }
    for(let i=1;i<count;i+=2){
      const X=u+sx*bay*i
      box(wood,X,y,v+depth/2-1.3,2.7,.45,.84,true)
      box(0xe5a46f,X,y+.45,v+depth/2-1.3,2.72,.14,.86)
    }
    for(const sign of [-1,1]){
      const zz=v+sign*(depth/2-.22)
      for(let i=0;i<count;i++){
        const X=u+sx*bay*(i+.5)
        arch(X,y,zz,bay,5.6,false)
        arch(X,y-7,zz,bay,6.6,false)
        if((i+sign)%3===0)box(cream,X,y,zz,bay-.18,5.47,.34,true)
        else box(stone,X,y-.05,zz,bay-.12,.99,.24,true)
      }
    }
    box(ivory,center,y+5.6,v,length,.28,depth+.35)
    box(cream,center,-2,v,length-.25,y-5,depth-1)
    if(a==='pool'){
      galleryRoof(add,u,y+5.88,v,bay,count)
      detailed=false
      continue
    }
    for(const sign of [-1,1]){
      const g=new T.BoxGeometry(length+.34,.38,depth*.53)
      const p=g.attributes.position
      for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-sign*p.getZ(i)*.72)
      g.computeVertexNormals()
      add(g,roof,center,y+5.91+depth*.18,v+sign*depth*.265)
    }
  }
  const sources=[]
  function candle(x,y,z){
    cone(gold,x,y,z,.135,.11,.04)
    cone(gold,x,y+.04,z,.044,.032,.14)
    cone(gold,x,y+.18,z,.108,.094,.045)
    cone(0xffe6ad,x,y+.225,z,.068,.064,.277)
    cone(0x392020,x,y+.502,z,.009,.006,.035)
    sources.push([x,y+.523,z,.34,.21])
  }
  const furniture={box,cone,gem,add,tree,candle,sources}
  for(const ids of towers){
    const [,x,base,z]=places[ids[0]], top=base+6*(ids.length-1)
    const beacon=ids[0]==='light'
    box(cream,x,-14,z,17.6,base+13.4,19.6,true)
    for(const [level,id] of ids.entries()){
      const y=base+6*level, last=y===top
      floor(x,y,z+3,18,14,0xe5bd8a)
      floor(x-7,y,z-7,4,6,0xe5bd8a)
      box(stone,x,y-.66,z+9.95,18.55,.24,.68)
      for(const sign of [-1,1]){
        box(stone,x+sign*8.94,y-.66,z,.62,.24,20.55)
        for(let i=-2;i<=2;i++){
          if(i!==0&&(Math.abs(i)===2||(!last&&i===-1))){
            box(cream,x+sign*8.84,y,z+i*4,.48,5.62,4,true)
          }else arch(x+sign*8.84,y,z+i*4,4,5.62,true)
          if(i!==0||!openings[id+':'+sign+',0'])box(cream,x+sign*8.84,y,z+i*4,.26,.92,3.98,true)
          if(id==='light'&&sign<0&&i===-2){
            arch(x+i*3.6,y,z+sign*9.84,3.6,5.62,false)
            continue
          }
          if((Math.abs(i)===2&&!(beacon&&last&&i===-2&&sign<0))||(!last&&sign<0&&i!==0)){
            box(cream,x+i*3.6,y,z+sign*9.84,3.6,5.62,.48,true)
          }else arch(x+i*3.6,y,z+sign*9.84,3.6,5.62,false)
          if(ids[0]==='cedar'&&i===0&&sign===1&&level>0){
            if(level%2===1)continue
            box(gold,x,y+1.16,z+9.84,3.54,.026,.03)
            for(const a of [-1.4,1.4])box(gold,x+a,y,z+9.84,.05,1.16,.05)
            walls.push([x,y,z+9.84,3.58,1,.14])
          }else if(i!==0||id==='light'||!openings[id+':0,'+sign])box(cream,x+i*3.6,y,z+sign*9.84,3.58,.92,.26,true)
        }
      }
      // Отвір сходової клітки за салоном. Уздовж вікон можна обійти меблі.
      box(cream,x+2.06,y,z-4,13.88,1.1,.22,true)
      box(wood,x+2.06,y+1.1,z-4,13.88,.1,.26,true)
      if(last)box(stone,x-5.12,y,z-5.55,.18,.98,2.88,true)
      if(last){
        box(stone,x,y-.06,z-7,10,.98,.18,true)
        box(stone,x+5,y-.06,z-8.5,.18,1.08,3,true)
      }
      furnish(id,furniture)
      if(id==='pearl'){
        for(const sign of [-1,1]){
          const u=x+sign*5.8
          box(tile,u,y,z+6.6,2.1,.58,1.24,true)
          box(gold,u,y+.52,z+6.6,2.18,.09,1.31)
          for(let i=0;i<13;i++){
            const a=i*2.4
            gem(i%3?0x477f67:0x90ba6e,u+.75*Math.cos(a),y+.86+i*.055,z+6.6+.38*Math.sin(a),.32,.45,.28)
            gem(i%2?ivory:0xef936f,u+.83*Math.cos(a),y+1.24+i*.055,z+6.6+.43*Math.sin(a),.13,.14,.12)
          }
          box(glass,x+sign*8.83,y+.94,z+4,.08,3.35,2.96,true)
        }
      }
      if(beacon){
        for(const sign of [-1,1])box(0xb54d37,x,y-.36,z+sign*10,18.3,.32,.49)
      }
      if(last)continue
      floor(x+7,y+3,z-7,4,6)
      box(stone,x,y,z-7,.18+10,4.14,.18,true)
      for(const run of [0,1]){
        const direction=run?-1:1, Z=z-5.5-3*run
        for(let i=0;i<18;i++){
          const t=(i+.5)/18
          floor(x+direction*(10*t-5),y+3*(run+t),Z,10/18,3,i%2?cream:0xe9c291)
        }
      }
    }
    const cedar=ids[0]==='cedar'
    box(ivory,x,top+5.62,z,19.4,.5,21.4,true)
    box(gold,x,top+6.12,z,19.65,.21,21.65)
    if(beacon){
      detailed=true
      for(const sign of [-1,1]){
        const X=x+sign*8.52
        for(const side of [-1,1]){
          const Z=z+side*9.5
          box(0xc79f7b,X,-14,Z,1.38,17.35,1.44,false,{base:ground})
          cone(roof,X,base-.68,Z,.14,.14,24.3)
          for(let j=0;j<4;j++)cone(gold,X,base+j*6,Z,.21,.21,.23)
          box(roof,X,top+5.33,Z+side*.72,.28,.24,1.5)
        }
        for(let j=0;j<4;j++)box(gold,x,base+j*6-.17,z+sign*10.24,18.48,.13,.16)
      }
      detailed=false
      bookSign(x-8.52,base+3.68,z,Math.PI/2)
      cone(roof,x,top+6.33,z,14,5,3.2,8)
      cone(gold,x,top+9.53,z,5,5,.36)
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        cone(roof,x+4.4*Math.cos(a),top+9.89,z+4.4*Math.sin(a),.16,.16,6)
      }
      cone(lantern,x,top+10,z,2.1,2.1,5.5,24)
      for(let i=0;i<5;i++)cone(gold,x,top+10.45+i,z,2.26,2.26,.1,24)
      spire(x,top+15.89,z,5.4,6)
    }else spire(x,top+6.33,z,cedar?13.6:13,cedar?23:14)
    for(const sign of [-1,1]){
      if(!beacon)spire(x+sign*8.6,top+6.33,z+9,2.4,cedar?8:5.8)
      for(let i=0;i<ids.length;i++){
        const yy=base+i*6
        box(stone,x+sign*7.2,yy+1.6,z+10.1,1.3,2.9,.25)
        box(roof,x+sign*7.2,yy+1.75,z+10.25,.84,2.58,.1)
      }
    }
  }

  // Майстерня: відкритий двір між навісом гончаря та широкою брамою.
  function workshop(x,y,z,w,d){
    const gap=routes.find(r=>r.a==='east' && r.b==='reed').start.width
    const foot=Math.min(...[-1,1].flatMap(i=>[-1,1].map(j=>ground(x+i*(w/2-.28),z+j*(d/2-.28)))))-.4
    box(0xc79f7b,x,foot,z,w-.55,y-.82-foot,d-.55,true,{base:ground,drain:u=>u-x-6.2})
    for(const side of [-1,1]){
      const jamb=side*(gap/2+.24)
      for(const u of [4,7.18]){
        box(wood,x+u,y,z+jamb,.38,4.1,.38,true)
        box(stone,x+u,y,z+jamb,.58,.54,.58)
        box(gold,x+u,y+3.68,z+jamb,.42,.12,.42)
        add(new T.BoxGeometry(.2,.2,1.48).rotateX(side*.69),wood,x+u,y+3.62,z+jamb-side*.57)
        if(side===1){
          box(wood,x+u,y+4.1,z,.34,.31,7.6)
          box(wood,x+u,y+4.41,z,.24,1.93,.24)
        }
        add(new T.BoxGeometry(.24,.21,4.4).rotateX(side*.45),wood,x+u,y+5.25,z+side*2.02)
      }
      box(wood,x+5.6,y+4.41,z+jamb,5.1,.62,.26)
      box(wood,x+7.18,y+2.52,z+jamb+side*.44,.2,.13,1.02)
      box(lantern,x+7.18,y+1.94,z+jamb+side*.8,.32,.55,.32)
      box(gold,x+7.18,y+1.86,z+jamb+side*.8,.4,.08,.4)
      // Два схили, крокви й жолоб уздовж нижнього краю.
      const pitch=side*.45
      add(new T.BoxGeometry(5.4,.17,4.68).rotateX(pitch),roof,x+5.6,y+5.42,z+side*2.08)
      for(let i=0;i<13;i++)add(new T.BoxGeometry(.09,.1,4.65).rotateX(pitch),tile,x+3.08+i*.42,y+5.53,z+side*2.08)
      box(gold,x+5.6,y+4.29,z+side*4.2,5.5,.15,.18)
      cone(gold,x+6.2,y-.87,z+side*4.2,.085,.085,5.16)
      box(gold,x+6.2,y-.96,z+side*5.2,.2,.18,2.2)
      // Лави та вазони обабіч поперечного проходу.
      box(wood,x-4.8,y,z+side*4.7,2.9,.45,.62,true)
      box(0xe5b680,x-4.8,y+.45,z+side*4.7,3,.11,.68)
      urn((g,c,u,h,t)=>add(g,c,u,y+h,t),x-2.85,z+side*4.7)
      walls.push([x-2.85,y,z+side*4.7,.65,1.25,.65])
    }
    box(wood,x+5.6,y+6.4,z,5.6,.19,.28)
    // Робочий стіл із випаленим посудом під навісом.
    for(const u of [4.5,6.6])box(wood,x+u,y,z-3.47,.22,.85,.82,true)
    box(0xe5b680,x+5.55,y+.85,z-3.47,2.7,.12,.91,true)
    for(let i=0;i<4;i++){
      const u=x+4.58+i*.64, height=.28+i*.08
      cone(0xb46a3e,u,y+.97,z-3.47,.15,.26,height)
      cone(0xb46a3e,u,y+.97+height,z-3.47,.26,.13,.16)
      cone(0x623936,u,y+1.13+height,z-3.47,.14,.14,.05)
    }
  }
  for(const [key,[,x,y,z,w,d]] of Object.entries(places)){
    if(!w||towers.flat().includes(key))continue
    if(angles[key]){
      detailed=true
      pavilion(key,add,floors,walls,ground)
      detailed=false
      continue
    }
    detailed=['east','court','spring','sky','west','orchard','sea'].includes(key)
    floor(x,y,z,w,d,detailed?ivory:key==='home'||key==='nest'?0xd39970:0xffe5bc)
    box(stone,x,y-.82,z,w+.24,.44,d+.24)
    if(key==='deep'){
      // З двох боків — портали, з двох інших — суцільне панорамне скло.
      box(cream,x,-12,z,w-.55,y+12-.82,d-.55,true)
      box(roof,x,y+passageHeight,z,w+.24,.3,d+.24,true)
      for(const sign of [-1,1]){
        box(cream,x+sign*5,y,z-d/2+.15,6,passageHeight,.3,true)
        box(cream,x+w/2-.15,y,z+sign*4.5,.3,passageHeight,5,true)
        box(wood,x+sign*5,y,z-d/2+.6,5.4,2.8,.65,true)
        for(let row=0;row<5;row++){
          for(let i=0;i<24;i++){
            const height=.28+((i*7+row*3)%9)*.02
            box([tile,stone,gold,roof,wood][(i+row)%5],x+sign*5+(i-11.5)*.21,
              y+.18+row*.51,z-d/2+.99,.18,height,.18)
          }
        }
        for(let row=0;row<6;row++)box(wood,x+sign*5,y+.11+row*.51,z-d/2+1,5.4,.07,.29)
        box(lantern,x+sign*5,y+2.86,z-d/2+1,4.7,.08,.16)
        const desk=x+sign*4
        box(wood,desk,y+.67,z+3.8,2.6,.12,1.1,true)
        for(const side of [-1,1])box(wood,desk+side*1.1,y,z+3.8,.14,.67,.95,true)
        box(wood,desk,y,z+2.7,.92,.44,.74,true)
        box(tile,desk,y+.44,z+2.7,.94,.11,.76)
        box(wood,desk,y+.44,z+2.35,.92,.63,.1,true)
        cone(gold,desk+sign*.9,y+.79,z+3.8,.14,.04,.45)
        cone(lantern,desk+sign*.9,y+1.24,z+3.8,.29,.16,.28)
        box(ivory,x+sign*4,y+.79,z+3.8,.68,.06,.42)
        box(lantern,x+sign*4,y+3.25,z+3.8,2.5,.15,.46)
      }
      for(const west of [true,false]){
        const X=west?x-w/2+.15:x, Z=west?z:z+d/2-.15
        const pane=(color,base,height,depth,solid=false)=>
          box(color,X,y+base,Z,west?depth:w,height,west?d:depth,solid)
        pane(stone,0,.5,.32,true)
        pane(glass,.5,2.6,.1,true)
        pane(gold,3.1,.3,.32,true)
        for(let i=-2;i<=2;i++){
          const offset=i*(west?d:w)/4
          box(gold,X+(west?0:offset),y+.5,Z+(west?offset:0),.19,2.6,.19)
        }
      }
      continue
    }
    if(key==='tide'){
      for(const a of [-1,1])for(const c of [-1,1]){
        cone(cream,x+a*5,y,z+c*4,.51,.42,4,20)
      }
      // Керамічний фриз і розетка на осі входу з лоджії.
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        add(new T.BoxGeometry(1.4,.28,.14),i%2?gold:tile,x+7.34*Math.sin(a),y+4.15,z+7.34*Math.cos(a),a)
      }
      for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
        const r=Math.hypot(i,j)
        if(r>6.4)continue
        box(r>5.45?tile:i===j||i===-j?gold:(i+j)%2?ivory:0x73c4bd,x+i*.29,y+.003,z-4.6+j*.29,.275,.012,.275)
      }
      for(const sign of [-1,1]){
        box(gold,x+sign*1.95,y,z+6.32,.19,3.36,.24)
        for(let i=0;i<10;i++)box(i%2?tile:gold,x+sign*1.95,y+.48+i*.195,z+6.18,.17,.17,.05)
        cone(roof,x+sign*5,y,z-4,.54,.54,1.94)
        for(let j=0;j<4;j++)cone(j%2?gold:tile,x+sign*5,y+1.15+j*.2,z-4,.56,.56,.16)
      }
      box(gold,x,y+3.36,z+6.32,4.1,.14,.24)
      cone(ivory,x,y+4,z,7.36,7.36,.3,48)
      cone(tile,x,y+4.3,z,7.3,4.7,1.8,48)
      cone(tile,x,y+6.1,z,4.7,1.8,.74,48)
      arch(x,y,z+d/2-.36,4.5,4.2,false)
      bookSign(x,y+3.72,z+d/2-.68,Math.PI)
      for(const sign of [-1,1]){
        box(wood,x+sign*2.15,y+1.9,z+d/2-.7,.45,.72,.44)
        box(lantern,x+sign*2.15,y+2,z+d/2-.76,.47,.5,.48)
      }
    }
    const garden=['west','orchard','sea'].includes(key)
    const bottom=garden ? Math.min(...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>
      ground(x+a*(w-.55)/2,z+b*(d-.55)/2))))-.4 : key==='quay'||key==='tide'?-12:-2
    if(key==='orchard'){
      pergola(x,y,z-4.8,4.4,6)
      pergola(x+4.6,y,z,5.6,4.6)
      for(const [u,v] of [[-52,80],[-44,72],[-44,80],[-51,72]]){
        for(let i=0;i<18;i++){
          const a=i*2.4
          gem(0xff9f28,u+1.64*Math.cos(a),y+2.56+i*.095,v+1.64*Math.sin(a),.16,.19,.16)
        }
      }
    }
    if(key==='quay'){
      for(const side of [-1,1]){
        const X=x+side*4.4
        cone(wood,X,y,z+4.5,.23,.23,1)
        cone(gold,X,y+.9,z+4.5,.32,.32,.18)
        box(wood,X,y,z-3.5,.62,.48,3,true)
        box(0xe5b680,X,y+.48,z-3.5,.7,.08,3.1)
        cone(tile,X,y,z-1.3,.34,.49,.7)
        for(let j=0;j<9;j++)gem(0x578763,X+.27*Math.cos(2.4*j),y+.77,z-1.3+.27*Math.sin(2.4*j),.18,.39,.2)
      }
    }
    if(key==='west'){
      for(const sign of [-1,1]){
        box(wood,x,y+4.62,z+sign*5.36,w+.8,.38,.32)
        for(let i=-8;i<=8;i++)box(0xb46a3e,x+i,y+4.42,z+sign*5.36,.14,.2,2.26)
      }
    }
    if(key==='court'){
      // Критий кут грушевого двору; чотири осі до брам вільні.
      for(const x of [-17,-13,-9]){
        arch(x,y,-1.45,3.95,4.6,false)
        box(wood,x,y+4.62,-2.86,3.98,.16,3.52)
        for(let j=0;j<6;j++)box(tile,x,y+4.78+j*.15,-1.25-j*.61,3.98,.14,.64)
      }
      for(const [u,v] of [[-11,9],[1,0]])for(let i=0;i<16;i++){
        const a=i*2.4
        gem(i%2?0xd4b242:0xbaba4f,u+2.6*Math.cos(a),y+3.4+.12*i,v+2.6*Math.sin(a),.13,.19,.13)
      }
    }
    if(key==='spring'){
      for(const u of [8,11.8]){
        cone(ivory,u,y,-44,.26,.18,3.6)
        cone(gold,u,y+3.54,-44,.22,.33,.2)
      }
      box(wood,9.9,y+3.74,-44,4.6,.23,.52)
      for(let j=0;j<9;j++)box(wood,7.9+j*.5,y+3.97,-43.1,.16,.16,2.6)
    }
    if(key==='east')workshop(x,y,z,w,d)
    else box(garden?0xc79f7b:cream,x,bottom,z,w-.55,y-.82-bottom,d-.55,true)
    const h=({home:5.4,nest:3.9,west:5,sky:8,east:0,grove:0})[key]
    for(const [sx,sz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const span=sx?d:w, gap=key==='sea'&&sz===1?10:openings[key+':'+sx+','+sz]||0
      const section=(offset,base,width,height,c,solid=true)=>{
        if(width<=0)return
        box(c,x+sx*(w/2-.14)+sz*offset,y+base,z+sz*(d/2-.14)+sx*offset,sx?.28:width,height,sx?width:.28,solid)
      }
      if(underground && key==='orchard' && sz===-1){
        // Split only the east parapet segment; preserve the centred west path.
        for(const [a,b] of [[-8,-6.6],[-3.4,-gap/2],[gap/2,8]]){
          section((a+b)/2,0,b-a,.85,ivory)
          section((a+b)/2,.85,b-a,.1,stone,false)
        }
        continue
      }
      const quiet=key==='nest'||key==='home'
      const closed=(quiet && (gap || (key==='nest' && sz!==1)))
      for(const sign of [-1,1]) {
        const opening=closed&&gap?gap+.44:gap
        if(key==='sky'&&sz===1){
          const width=(span-opening)/2
          section(sign*(span+opening)/4,.98,width-.66,.045,wood,false)
          for(let i=0;i<12;i++)section(sign*(opening/2+width*(i+.5)/12),0,.035,.98,gold,false)
          walls.push([x+sign*(span+opening)/4,y,z+d/2-.14,width,1,.24])
          continue
        }
        section(sign*(span+opening)/4,0,(span-opening)/2,closed?h:.85,quiet?cream:ivory)
        if(!closed){
          const inset=key==='nest'?.28:0
          section(sign*((span+gap)/4-inset/2),.85,(span-gap)/2-inset,.1,stone,false)
        }
      }
      if(closed && gap){
        // Дерево заповнює окремий отвір у кладці, чистий прохід зберігається.
        section(0,2.83,gap+.44,h-2.83,cream,false)
        for(const sign of [-1,1]){
          const off=sign*(gap/2+.11)
          box(wood,x+sx*(w/2-.14)+sz*off,y,z+sz*(d/2-.14)+sx*off,sx?.45:.22,2.65,sx?.22:.45,true)
        }
        box(wood,x+sx*(w/2-.14),y+2.65,z+sz*(d/2-.14),sx?.46:gap+.6,.18,sx?gap+.6:.46)
      }
      if(!h||closed)continue
      const count=(key==='sky' && sx!==0) || key==='west' ? 3 : span>=16?5:3
      for(let i=0;i<count;i++){
        const off=(i-(count-1)/2)*span/count
        arch(x+sx*(w/2-.14)+sz*off,y,z+sz*(d/2-.14)+sx*off,span/count,h,!!sx)
      }
    }
    detailed=false
    if(h){
      box(ivory,x,y+h,z,w+.62,.32,d+.62)
      box(gold,x,y+h+.32,z,w+.8,.14,d+.8)
      const rise=key==='sky'?5:key==='nest'?2.4:4.6
      add(new T.CylinderGeometry(.13,.707,1,4).rotateY(Math.PI/4).scale(w+1.4,rise,d+1.4),key==='nest'?wood:roof,x,y+h+.46+rise/2,z)
      spire(x,y+h+.46+rise,z,1.6,key==='sky'?3.5:3)
    }
  }
  // Півколо має спільну хорду з балконом.
  add(new T.CylinderGeometry(5,5,.62,40,1,false,-Math.PI/2,Math.PI),ivory,0,5.69,79)
  const toe=Math.min(...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>ground(a*1.3,80+b*1.3))))-.4
  cone(stone,0,toe,80,1.3,1.5,4-toe)
  cone(cream,0,4,80,1.5,3.8,1.37)
  for(let i=0;i<=24;i++){
    const a=(i/24-.5)*Math.PI
    const x=4.88*Math.sin(a),z=79+4.88*Math.cos(a)
    box(cream,x,6,z,.17,.89,.17,true)
    if(i===24)break
    const mid=a+Math.PI/48
    add(new T.BoxGeometry(.67,.14,.21),stone,4.87*Math.sin(mid),6.89,79+4.87*Math.cos(mid),mid)
  }
  for(const [x,y,z,s] of [[-11,24,9,1.8],[1,24,0,1.5],[50,30,-32,1.2],[-52,10,80,1.45],[-44,10,72,1.4],[-44,10,80,1.15],[-51,10,72,1.1],[81,7,43.55,.86]])tree(x,y,z,s)
  if(underground){
    detailed=true
    treasury({floor,box,arch,candle,cone,gem})
    function block(c,x,y,z,w,h,d,k,floor=false,solid=true){
      add(skew(new T.BoxGeometry(w,h,d),k,0),c,x,y+h/2,z)
      if(floor)floors.push([x,y+h,z,w,d,k,0])
      else if(solid)walls.push([x,y,z,w,h,d,k,0])
    }
    function crag(x,z,width,angle,seed){
      // Continuous edges at each seam, irregular facets within the wall slab.
      const g=new T.PlaneGeometry(width,9,Math.ceil(width/1.35),10).toNonIndexed()
      const p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i),v=p.getY(i)
        const wave=Math.sin(u*13.73+v*27.13+seed+u*v*4.83)
        const edge=Math.abs(Math.abs(u)-width/2)<.001
        const rim=Math.abs(v)>4.49
        const ridge=Math.sin(u*.87+seed+v*.45)
        if(!edge && !rim){
          p.setX(i,u+.21*wave)
          p.setY(i,v+.19*Math.sin(u*7.9+v*3.1))
        }
        p.setZ(i,edge ? .36 : .48+.24*wave+.17*ridge)
      }
      g.computeVertexNormals()
      add(g,seed%2?0x514951:0x514e59,x,6.5,z,angle)
      walls.push([x,2,z,angle?1.8:width,9,angle?width:1.8])
    }
    galleries({box,arch,cone,gem,block,crag})
    detailed=false
  }
  const updateBasins=basins(model,add,stone)
  for(const key of ['nest','home','deep','tide','sky','east','west'])furnish(key,furniture)
  for(const [x,y,z,w] of [[4,6,76,4],[-11,24,11,3]]){
    box(wood,x,y,z,w,.43,1,true)
    box(0xe7a673,x,y+.43,z,w,.14,1)
  }
  tree(-48,34,-38,1.68)
  for(let i=0;i<18;i++)gem(0xe4a044,-48+Math.sin(i*2.4)*1.76,39+i*.14,-38+Math.cos(i*2.4)*1.76,.94,.87,.94)
  for(const [x,z,s] of [[-21,-34,2],[-25,-32,1.4],[-28,-36,1.7],[-18,-35,1.4],[-26,-24,1.6]]){
    tree(x,ground(x,z)-.35,z,s)
  }
  // Темні кипариси вздовж улоговин, світлі крони на нижчих полицях.
  for(const [cx,cz,count,spread] of [
    [-95,-64,9,13],[-111,-91,17,15],[-129,-95,15,20],[-156,-52,18,22],[-169,-106,19,24],[-86,-86,5,6],[-93,-17,12,16],
    [-38,-111,11,16],[7,-91,7,10],[74,-55,13,16],[21,-16,5,6],
    [-32,30,8,11],[-83,52,5,9],[24,56,4,5],
  ]){
    for(let i=0;i<count;i++){
      const a=i*2.4+rand()*.65, r=spread*Math.sqrt(rand())
      const x=cx+Math.cos(a)*r, z=cz+Math.sin(a)*r
      const y=ground(x,z), s=.72+rand()*.98
      if(y<4)continue
      if(rand()<.38){tree(x,y-.55,z,s*.82);continue}
      cone(wood,x,y-1,z,.19*s,.1*s,3*s+1)
      const lean=(rand()-.5)*.8
      for(let j=0;j<5;j++){
        const w=s*(1.17-.15*j)
        gem([0x214837,0x275437,0x325f42,0x426e44,0x557c49][j],
          x+lean*j*.28,y+(2+j*.96)*s,z+.17*Math.sin(j),w,1.74*s,w*.88)
      }
    }
  }
  // Вікно з двома стулками, полиця для сидіння і вогнище.
  box(wood,-64,24.01,8.14,9.5,.51,1.14,true)
  box(0xe4aa74,-64,24.51,8.14,9.36,.16,1.11)
  box(stone,-68,24.01,4,1.45,3.8,3,true)
  box(wood,-68,25.69,4,1.74,.22,3.4)
  box(0x482933,-67.25,24.15,4,.09,1.44,2.1)
  box(wood,-67.16,24.15,4,.32,.18,1.9)
  sources.push([-67.08,24.31,4,2.1,1.24])
  for(const k of [-1,1])candle(-67.4,25.91,4+k*1.22)
  for(const sign of [-1,1]){
    box(wood,-64+sign*3.18,24.9,8.54,3.1,2.98,.2)
    for(let i=0;i<7;i++)box(tile,-64+sign*(1.9+i*.42),25,8.37,.37,2.84,.23)
  }
  for(const sign of [-1,1]){
    box(wood,-59,24,4+sign*1.17,1.55,2.7,.32,true)
    box(stone,-61+sign*8.46,46,-70,1.42,48,1.7,true)
  }
  box(wood,-59,26.67,4,1.57,.28,2.9)
  detailed=true
  for(const y of [52,64,76,88]){
    floor(-61,y,-68.8,6,2.4)
    box(wood,-61,y+.99,-67.66,6,.14,.22)
    walls.push([-61,y,-67.66,6,1,.22])
    for(let i=-9;i<=9;i++)box(0x623936,-61+i*.31,y,-67.66,.09,1,.12)
    for(const side of [-1,1]){
      box(wood,-61+side*2,y-.68,-69,.4,.32,3.2)
      add(new T.BoxGeometry(.32,.33,3).rotateX(-.72),wood,-61+side*2,y-1.6,-69)
    }
    for(const sign of [-1,1])box(stone,-61+sign*2.9,y,-68.8,.2,1,2.4,true)
  }
  for(let i=0;i<8;i++)for(const side of [-1,1]){
    const y=46+6*i
    arch(-61+side*3.6,y,-69.43,3.6,5.62,false)
    box(0xa77b60,-61+side*8.46,y-.3,-69.8,1.81,.38,2.38)
  }
  // Лава під липою поза віссю до сходів, далі — уступи скелі.
  box(wood,-49,34.4,-40,2.8,.14,.67,true)
  for(const side of [-1,1])box(stone,-49+side,34,-40,.24,.42,.6,true)
  for(let j=0;j<4;j++){
    const x=-53+j*.78,z=-51-j*.94
    gem(j%2?rock:0x867976,x,31,z,2.85,6+j*.4,2.65)
    walls.push([x,28,z,4.6,8,4.3])
  }
  for(const x of [-66,-62,-58,-54,-50,-46])box(wood,x,27.26,4,.21,.23,9.7)
  for(const side of [-1,1]){
    box(wood,-59,26.86,4+side*1.14,1.78,.22,.52)
    box(gold,-59,24.25,4+side*1.14,1.66,.15,.36)
  }
  detailed=false
  // Два напрямки погляду, вільна вісь проходу крізь залу.
  cone(gold,-4.8,44,-62.1,.58,.25,.43)
  cone(tile,-4.8,44.43,-62.1,.72,.72,.22)
  walls.push([-4.8,44,-62.1,1.3,.65,1.3])
  for(let j=0;j<3;j++)add(new T.TorusGeometry(1.45+j*.24,.045,6,56).rotateX(Math.PI/2),gold,-4.8,44.035,-62.1)
  // Дві наскрізні ферми на торцях веж. Нижня галерея має власне склепіння.
  detailed=true
  const bridge=routes.find(({a})=>a==='cedar3')
  const bridgeZ=x=>bridge.v+(x-bridge.u)*bridge.kz
  function timber(x,y,X,Y,offset,size){
    const dx=X-x,dy=Y-y
    const beam=new T.BoxGeometry(Math.hypot(dx,dy)+.08,size,size).rotateZ(Math.atan2(dy,dx))
    add(skew(beam,0,bridge.kz),0x623936,(x+X)/2,(y+Y)/2,bridgeZ((x+X)/2)+offset)
  }
  const bays=14
  for(let i=0;i<=bays;i++){
    const x=bridge.u+i*bridge.length/bays, X=x+bridge.length/bays
    const crown=j=>64.6+3.1*Math.sin(Math.PI*j/bays)
    for(const side of [-1,1]){
      const z=side*1.72
      timber(x,60.9,x,crown(i),z,.32)
      if(i===bays)continue
      timber(x,60.9,X,60.9,z,.46)
      timber(x,crown(i),X,crown(i+1),z,.4)
      timber(x,i%2?crown(i):61,X,i%2?61:crown(i+1),z,.28)
    }
    box(wood,x,63.26,bridgeZ(x),.4,.4,4)
    for(const side of [-1,1])box(gold,x,63.51,bridgeZ(x)+side*1.72,.46,.32,.43)
    if(i===0||i===bays){
      for(const side of [-1,1])box(wood,x,64,bridgeZ(x)+side*1.68,.64,4,.34,true)
      box(wood,x,67.8,bridgeZ(x),.68,.44,4.35)
      box(tile,x,68.25,bridgeZ(x),1.24,.19,4.74)
    }
  }
  detailed=false
  inReef=true
  reef(add,ground)
  inReef=false
  const makeMaterial=palette()
  const ranges=[]
  const vertices=parts=>parts.reduce((sum,g)=>sum+g.attributes.position.count,0)
  for(const [key,{color,kind,tinted,far,common,near}] of batches){
    const material=makeMaterial(color,kind)
    material.vertexColors=tinted
    if(color===glass) Object.assign(material,{transparent:true,opacity:.26,depthWrite:false,roughness:.14})
    if(color===lantern) material.emissive.setHex(lantern).multiplyScalar(2)
    // Обидва діапазони містять спільну середину буфера.
    const geometry=mergeGeometries([...far,...common,...near])
    if(far.length||near.length){
      const start=vertices(far), shared=vertices(common), count=shared+vertices(near)
      geometry.setDrawRange(start,count)
      ranges.push({geometry,start,count,end:start+shared})
    }
    const mesh=new T.Mesh(geometry,material)
    if(key==='reef'){
      mesh.name='Lagoon reef'
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 reefPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n reefPos=position;')
        shader.fragmentShader='varying vec3 reefPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 p=reefPos;
          float light=smoothstep(-16.,-2.,p.y);
          float strata=sin(p.y*18.+sin(p.x*3.)+sin(p.z*4.));
          float grain=fract(sin(dot(floor(p*47.),vec3(3.21,17.2,8.35)))*4375.1);
          float wave=sin(p.x*4.+sin(p.z*3.1))+sin(p.z*5.+sin(p.x*5.)+p.y);
          float glint=pow(max(0.,1.-abs(wave)),8.);
          outgoingLight*=vec3(.69,.94,1.)*(.25+.85*light)*(.78+.18*strata+.23*grain+.82*glint*light);
          outgoingLight=mix(outgoingLight,vec3(.004,.092,.14),.65*smoothstep(9.,36.,length(vViewPosition)));
          #include <opaque_fragment>`)
      }
    }
    mesh.castShadow=color!==glass
    mesh.receiveShadow=true
    model.add(mesh)
  }
  const lamp=new T.Mesh(new T.SphereGeometry(2.42,24,16),new T.MeshStandardMaterial({color:0xffbd56}))
  lamp.position.set(88,34.9,170)
  model.add(lamp)
  let distant=false
  function updateDetail(distance){
    const next=distance>(distant?120:135)
    if(next===distant)return
    distant=next
    for(const {geometry,start,count,end} of ranges){
      geometry.setDrawRange(distant?0:start,distant?end:count)
    }
  }
  return {model,floors,walls,supports,updateDetail,updateBasins,updateFlames:flames(model,sources)}
}
