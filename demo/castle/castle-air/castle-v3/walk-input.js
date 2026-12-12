const keys = new Map([['KeyW',[0,1]],['KeyS',[0,-1]],['KeyA',[-1,0]],['KeyD',[1,0]],
  ['ArrowUp',[0,1]],['ArrowDown',[0,-1]],['ArrowLeft',[-1,0]],['ArrowRight',[1,0]]]);
export function bindWalkInput(canvas,pad,jumpButton,active,look){
  const pressed=new Set();
  let drag,stick,x=0,z=0,jump=false;
  function reset(){
    pressed.clear(); drag=stick=null; x=z=0; jump=false; pad.firstElementChild.style.transform='';
  }
  addEventListener('keydown',e=>{
    if (!active()) return;
    if (keys.has(e.code)){ e.preventDefault(); pressed.add(e.code); }
    if (e.code==='Space'){ e.preventDefault(); if (!e.repeat) jump=true; }
  });
  jumpButton.addEventListener('pointerdown',e=>{
    if (active() && e.button===0){ e.preventDefault(); jump=true; }
  });
  addEventListener('keyup',e=>pressed.delete(e.code));
  addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) reset(); });
  canvas.addEventListener('pointerdown',e=>{
    if (!active() || drag || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId); drag=[e.pointerId,e.clientX,e.clientY];
  });
  canvas.addEventListener('pointermove',e=>{
    if (drag?.[0]!==e.pointerId) return;
    look((e.clientX-drag[1])*.004,(e.clientY-drag[2])*.004);
    drag=[e.pointerId,e.clientX,e.clientY];
  });
  canvas.addEventListener('lostpointercapture',e=>{ if (drag?.[0]===e.pointerId) drag=null; });
  function aim(e){
    const r=pad.getBoundingClientRect(), a=e.clientX-r.left-r.width/2, b=e.clientY-r.top-r.height/2;
    const scale=Math.max(32,Math.hypot(a,b)); x=a/scale; z=-b/scale;
    pad.firstElementChild.style.transform=`translate(${x*32}px,${-z*32}px)`;
  }
  pad.addEventListener('pointerdown',e=>{
    if (!active() || stick!=null || e.button!==0) return;
    pad.setPointerCapture(e.pointerId); stick=e.pointerId; aim(e);
  });
  pad.addEventListener('pointermove',e=>{ if (e.pointerId===stick) aim(e); });
  pad.addEventListener('lostpointercapture',e=>{
    if (e.pointerId===stick){ stick=null; x=z=0; pad.firstElementChild.style.transform=''; }
  });
  return {reset, takeJump(){ const requested=jump; jump=false; return requested; }, motion(){
    let a=x,b=z;
    for (const code of pressed){ const [dx,dz]=keys.get(code); a+=dx; b+=dz; }
    const norm=Math.max(1,Math.hypot(a,b)); return [a/norm,b/norm];
  }};
}
