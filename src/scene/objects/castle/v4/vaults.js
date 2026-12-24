import { vaultScale, vaultShell, vaultOriginX, vaultMountOffset, vaultPlinth } from '../../vault/layout.js'
import { vaultSource } from '../../vault/mechanism.js'
import { loadVault } from '../../vault/index.js'
import { bays } from './underground.js'
import { world, local } from './plan.js'

export function placement({x,z,front}) {
  const [X,Z]=world(x-front*(vaultShell.maxX-vaultOriginX)*vaultScale,z)
  const [u,v]=world(x,z), [a,b]=world(x+front,z)
  return {x:X,z:Z,y:2-vaultMountOffset-(vaultPlinth.topY-vaultShell.bottomY)*vaultScale,frontX:a-u,frontZ:b-v}
}

// Keep the full swing clear. Inside, the door can always be operated even
// when the exterior handle is hidden behind the steel plate.
export function sector(bay,p){
  const [x,z]=local(p.x,p.z)
  const depth=(x-bay.x)*bay.front, side=Math.abs(z-bay.z)
  const near=p.y>=1.7 && p.y<6 && side<3.25 && depth>=-8.5 && depth<5.8
  return {near, unsafe:depth>-.8 && depth<3.35 && side<2.2}
}

export async function installVaults(scene,camera,canvas,patchProp,sun,body,locale=()=> 'en'){
  const shared=await vaultSource()
  const items=[]
  const listeners=new AbortController()
  const control=document.createElement('button')
  control.type='button'
  control.className='lagoon-vault-action'
  control.hidden=true
  control.style.cssText='position:fixed;left:50%;bottom:calc(22% + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;min-height:48px;padding:8px 14px;border:1px solid #e6b874;border-radius:24px;background:#172b32ed;color:#ffe4ae;font:bold 15px system-ui;touch-action:manipulation'
  const touch=navigator.maxTouchPoints>0 || matchMedia('(any-pointer:coarse)').matches
  let active
  control.addEventListener('click',()=>{if(active)action(active)},{signal:listeners.signal})
  if(touch)document.body.append(control)
  function dispose(){
    control.remove()
    listeners.abort()
    for(const {vault} of items)vault.dispose()
    shared.scene.traverse(o=>o.geometry?.dispose())
  }
  function action(item){
    const p=body()
    if(!p)return
    const {near,unsafe}=sector(item.bay,p)
    if(near&&!unsafe&&!item.vault.moving)item.vault.toggle()
  }
  try{
    for(const bay of bays){
      const vault=await loadVault(placement(bay),patchProp,sun,{shared,storageMode:bay.mode,groundAt:()=>null})
      const item={bay,vault}
      items.push(item)
      vault.group.name='Lagoon vault '+bay.id
      vault.bindHandle(canvas,camera,()=>action(item))
      scene.add(vault.group)
    }
  }catch(error){dispose();throw error}
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyO'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||
      e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))return
    for(const item of items)action(item)
  },{signal:listeners.signal})
  return {
    items,dispose,
    update(dt){
      const p=touch && body()
      active=p && items.find(({bay,vault})=>{
        const {near,unsafe}=sector(bay,p)
        return near && !unsafe && !vault.moving
      })
      if(active){
        const labels=locale()==='uk'?['Відкрити сейф','Зачинити сейф']:
          locale()==='es'?['Abrir caja fuerte','Cerrar caja fuerte']:['Open vault','Close vault']
        const label=labels[Number(active.vault.opened)]
        if(control.textContent!==label)control.textContent=label
      }
      if(control.hidden===!!active)control.hidden=!active
      for(const {vault,bay} of items){
        vault.update(dt)
        const [x,z]=local(camera.position.x,camera.position.z)
        vault.group.visible=camera.position.y<10 && Math.hypot(x-bay.x,z-bay.z)<45
      }
    },
    storageTarget(holder,y){
      for(const {bay,vault} of items){
        if(y<2 || y>9 || !vault.occupies(holder.x,holder.z))continue
        const slot=vault.storageTarget(holder,y)
        if(slot)return {...slot,id:bay.id+':'+slot.id}
      }
    }
  }
}
