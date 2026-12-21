import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {places,world} from './plan.js'
import {terrain} from './terrain.js'
import {lagoonHeight} from '../../../../../src/scene/lagoonHeight.js'
import {build} from './palace.js'

const {model,stand,door,shade,lamp}=build()
const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.12,2600)
const renderer=new T.WebGLRenderer({antialias:true})
const canvas=renderer.domElement
document.body.append(canvas)
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
scene.background=new T.Color(0xd1e8f4)
scene.fog=new T.Fog(0xd1e8f4,280,1140)
scene.add(model,new T.HemisphereLight(0xfffaff,0xffdbca,1.8))
const sun=new T.DirectionalLight(0xffedd2,2.4)
sun.position.set(130,210,110)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-142,right:142,bottom:-142,top:142,near:1,far:470})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.036
scene.add(sun)
const orbit=new OrbitControls(camera,canvas)
orbit.maxPolarAngle=Math.PI*.49
orbit.maxDistance=960
orbit.minDistance=5
const $=s=>document.querySelector(s)
const action=$('#action'), rise=$('#turn')
let seated=false,lit=false
const glowMap=document.createElement('canvas')
glowMap.width=glowMap.height=128
const ctx=glowMap.getContext('2d')
const halo=ctx.createRadialGradient(64,64,0,64,64,64)
halo.addColorStop(0,'#fffada')
halo.addColorStop(.28,'#ffb239ad')
halo.addColorStop(1,'#ff9b1800')
ctx.fillStyle=halo
ctx.fillRect(0,0,128,128)
const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glowMap),depthWrite:false,blending:T.AdditiveBlending}))
glow.position.copy(lamp.position)
glow.scale.setScalar(21)
glow.visible=false
const lanternLight=new T.PointLight(0xffbf60,0,13)
lanternLight.position.set(82,25,163)
model.add(glow,lanternLight)
const spot=$('#spot'), latch=$('#door'), hint=$('output')
for(const [id,[name]] of Object.entries(places))spot.add(new Option(name,id))
let walking=false, yaw=0,pitch=0,feet=0,drag=null,dirty=true
const keys=new Set()
function resize(){
  camera.aspect=innerWidth/innerHeight
  renderer.setSize(innerWidth,innerHeight)
  camera.updateProjectionMatrix()
  dirty=true
}
addEventListener('resize',resize)
orbit.addEventListener('change',()=>dirty=true)
let original
function compare(on){
  if(on&&!original){
    original=new T.Group()
    const sea=new T.Mesh(new T.PlaneGeometry(3400,3400),new T.MeshStandardMaterial({color:0x3c9ead}))
    sea.rotation.x=-Math.PI/2
    original.add(terrain((x,z)=>lagoonHeight(...world(x,z))),sea)
    scene.add(original)
  }
  if(original)original.visible=on
  model.visible=!on
  $('#before').classList.toggle('active',on)
  $('#before').textContent=on?'З палацом':'До забудови'
  renderer.shadowMap.needsUpdate=dirty=true
}
$('#before').onclick=()=>compare(model.visible)
function visit(id){
  compare(false)
  $('#before').hidden=!!id
  seated=false
  action.hidden=rise.hidden=true
  $('#shore').hidden=!id
  walking=!!id
  orbit.enabled=!walking
  $('#outside').classList.toggle('active',!walking)
  $('#walk').classList.toggle('active',walking)
  drag=null
  keys.clear()
  spot.value=id
  if(walking){
    const [,x,y,z]=places[id]
    feet=y
    camera.position.set(x,y+1.62,z)
    yaw=({beach:Math.PI/2,dunes:Math.PI/2,home:-Math.PI/2,nest:-Math.PI/2,court:0,grove:0,rain:0,sky:Math.PI})[id]??Math.PI
    pitch=id==='sky'?-.27:-.12
    if(id==='sky')yaw=2.57
    if(id==='deep')lookFrom(46,166,46,-3.15,176)
    if(id==='nest'){yaw=2.95;pitch=-.05}
    if(id==='light3')lookFrom(81,161.3,0,34,-30)
    if(id==='quay')yaw=Math.PI
    if(id==='light')yaw=1.57
    hint.dataset.place=''
    hint.value='WASD · Shift швидше · тягніть для огляду · H додому · I сховати меню · Esc огляд'
  }else{
    camera.position.set(194,126,337)
    orbit.target.set(13,25,48)
    orbit.update()
    latch.hidden=true
    hint.value='Тягніть для обертання · коліщатко для наближення'
  }
  dirty=true
}
$('#shore').onclick=()=>visit('beach')
function lookFrom(x,z,X,Y,Z){
  const y=feet+(seated?1.48:1.62)
  camera.position.set(x,y,z)
  yaw=Math.atan2(x-X,z-Z)
  pitch=Math.atan2(Y-y,Math.hypot(X-x,Z-z))
  dirty=true
}
function standUp(){
  if(!seated)return
  seated=false
  lookFrom(-4.8,-56.6,80,36,200)
}
rise.onclick=standUp
let garden=false
action.onclick=()=>{
  const id=action.dataset.place
  if(id==='nest')shade.visible=!shade.visible
  if(id==='sky'){
    garden=seated&&!garden
    seated=true
    lookFrom(-4.8,-55.1,...(garden?[-52,24,4]:[80,36,200]))
  }
  if(id.startsWith('cedar'))lookFrom(-52,-52.55,-55,40,-28)
  if(id==='light3'){
    glow.visible=lit=!lit
    lanternLight.intensity=lit?65:0
    lamp.material.emissive.setHex(lit?0xffba39:0)
    lamp.material.emissiveIntensity=lit?4:0
  }
  renderer.shadowMap.needsUpdate=dirty=true
}
function updateAction(id){
  const label=id==='nest'?(shade.visible?'Відкрити віконниці':'Закрити віконниці'):
    id==='sky'?(!seated?'Сісти біля вікна':garden?'До моря':'До саду'):
    id.startsWith('cedar')?'Поглянути на липу':
    id==='light3'?(lit?'Погасити маяк':'Запалити маяк'):''
  rise.hidden=!seated
  action.hidden=!label
  if(action.dataset.place!==id)action.dataset.place=id
  if(action.textContent!==label)action.textContent=label
}
$('#outside').onclick=()=>visit('')
$('#walk').onclick=()=>visit('home')
spot.onchange=()=>{visit(spot.value);spot.blur()}
latch.onclick=()=>{
  door.visible=!door.visible
  latch.textContent=door.visible?'Відчинити двері':'Зачинити двері'
  renderer.shadowMap.needsUpdate=dirty=true
}
addEventListener('keydown',e=>{
  if(e.target===spot)return
  if(e.code==='KeyI'&&!e.repeat)document.body.classList.toggle('quiet')
  if(e.code==='Escape'){document.body.classList.remove('quiet');visit('')}
  if(e.code==='KeyH')visit('home')
  keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>keys.clear())
canvas.onpointerdown=e=>{
  if(!walking)return
  canvas.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY]
}
canvas.onpointermove=e=>{
  if(!drag)return
  yaw-=(e.clientX-drag[0])*.005
  pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.005,-1.45,1.45)
  drag=[e.clientX,e.clientY]
  dirty=true
}
canvas.onlostpointercapture=()=>drag=null
const held=(a,b)=>Number(keys.has(a)||keys.has(b))
function move(dt){
  const pos=camera.position
  const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')
  const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
  if(seated&&(forward||right))standUp()
  const step=dt*(keys.has('ShiftLeft')?6:3.4)/Math.max(1,Math.hypot(forward,right))
  const dx=step*(right*Math.cos(yaw)-forward*Math.sin(yaw))
  const dz=-step*(forward*Math.cos(yaw)+right*Math.sin(yaw))
  for(const [x,z] of [[pos.x+dx,pos.z],[null,pos.z+dz]]){
    const y=stand(x??pos.x,z,feet)
    if(Math.abs(y-feet)<=.19){
      pos.set(x??pos.x,pos.y,z)
      feet=y
    }
  }
  const dy=feet+(seated?1.48:1.62)-pos.y
  pos.y+=dy*(1-Math.exp(-dt*20))
  if(forward||right||Math.abs(dy)>.001)dirty=true
  camera.rotation.set(pitch,yaw,0,'YXZ')
  latch.hidden=Math.abs(pos.x+59)<.34||Math.abs(pos.x+59)>5.4||Math.abs(pos.z-4)>2.6
  const current=Object.entries(places).find(([, [,x,y,z,w,d]])=>Math.abs(feet-y)<.2&&Math.abs(pos.x-x)<=w/2&&Math.abs(pos.z-z)<=d/2)
  const id=current?.[0]??''
  updateAction(id)
  if(document.activeElement!==spot&&spot.value!==id){
    spot.value=id
  }
  if(id!==hint.dataset.place){
    hint.dataset.place=id
    hint.value=/^(cedar|pearl|light)/.test(id)
      ? 'Сходи за салоном · стоячи обличчям до моря, поверніть праворуч і зайдіть за перегородку'
      : 'WASD · Shift швидше · тягніть для огляду · H додому · I сховати меню · Esc огляд'
  }
}
resize()
const start=new URLSearchParams(location.search).get('start')
visit(Object.hasOwn(places,start)?start:'')
let last=performance.now()
renderer.setAnimationLoop(time=>{
  if(walking)move(Math.min(.045,(time-last)/1000))
  last=time
  if(dirty){
    const below=walking&&camera.position.y<0
    scene.background.setHex(below?0x469ba7:0xd1e8f4)
    scene.fog.color.copy(scene.background)
    scene.fog.near=below?6:walking?280:Math.max(280,camera.position.distanceTo(orbit.target)-100)
    scene.fog.far=scene.fog.near+(below?33:860)
    renderer.render(scene,camera)
  }
  dirty=false
})


$('#island').onclick=()=>{
  visit('')
  camera.position.set(390,540,695)
  orbit.target.set(90,20,20)
  orbit.update()
}
