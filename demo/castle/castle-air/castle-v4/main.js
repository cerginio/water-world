import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {build,places} from './palace.js'

const {model,stand,door}=build()
const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.1,700)
const renderer=new T.WebGLRenderer({antialias:true})
const canvas=renderer.domElement
document.body.append(canvas)
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
scene.background=new T.Color(0xd1e8f4)
scene.fog=new T.Fog(0xd1e8f4,70,176)
scene.add(model,new T.HemisphereLight(0xfffaff,0xffdbca,1.8))
const sun=new T.DirectionalLight(0xffedd2,2.4)
sun.position.set(33,50,24)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-45,right:45,bottom:-45,top:45,near:1,far:130})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.036
scene.add(sun)
const orbit=new OrbitControls(camera,canvas)
orbit.maxPolarAngle=Math.PI*.49
orbit.maxDistance=130
orbit.minDistance=5
const $=s=>document.querySelector(s)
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
function visit(id){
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
    yaw=({home:-Math.PI/2,nest:-Math.PI/2,east:Math.PI/2,dawn:2.4,high:-2.6,west:-2,sea:Math.PI,tide:2.4,sky:Math.PI,court:.45})[id]
    pitch=id==='sky'?-.27:-.1
    hint.value='WASD або стрілки · тягніть для огляду · H додому · Esc огляд'
  }else{
    camera.position.set(45,34,66)
    orbit.target.set(0,3,0)
    orbit.update()
    latch.hidden=true
    hint.value='Тягніть для обертання · коліщатко для наближення'
  }
  dirty=true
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
  if(e.code==='Escape')visit('')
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
  const step=dt*3.4/Math.max(1,Math.hypot(forward,right))
  const dx=step*(right*Math.cos(yaw)-forward*Math.sin(yaw))
  const dz=-step*(forward*Math.cos(yaw)+right*Math.sin(yaw))
  for(const [x,z] of [[pos.x+dx,pos.z],[null,pos.z+dz]]){
    const y=stand(x??pos.x,z)
    if(Math.abs(y-feet)<=.19){
      pos.set(x??pos.x,pos.y,z)
      feet=y
    }
  }
  const dy=feet+1.62-pos.y
  pos.y+=dy*(1-Math.exp(-dt*20))
  if(forward||right||Math.abs(dy)>.001)dirty=true
  camera.rotation.set(pitch,yaw,0,'YXZ')
  latch.hidden=Math.abs(pos.x+21)<.34||Math.abs(pos.x+21)>4.4||Math.abs(pos.z)>2.6
  const current=Object.entries(places).find(([, [,x,,z,w,d]])=>Math.abs(pos.x-x)<=w/2&&Math.abs(pos.z-z)<=d/2)
  spot.value=current?.[0]??''
}
resize()
visit('')
let last=performance.now()
renderer.setAnimationLoop(time=>{
  if(walking)move(Math.min(.045,(time-last)/1000))
  last=time
  if(dirty)renderer.render(scene,camera)
  dirty=false
})
