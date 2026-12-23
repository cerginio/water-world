import * as THREE from 'three';

// Screen height units. A collision conserves wet area; heavier beads run faster.
export function advance(drops,dt,exposed) {
  for(let i=drops.length-1;i>=0;i--) {
    const a=drops[i];
    a.y-=dt*(.03+1150*a.r*a.r+(exposed?0:.52));
    if(a.y < -a.r){drops.splice(i,1);continue;}
    for(let j=i-1;j>=0;j--) {
      const b=drops[j];
      if((a.x-b.x)**2+(a.y-b.y)**2>(a.r+b.r)**2) continue;
      const area=a.r*a.r+b.r*b.r;
      b.x+=(a.x-b.x)*a.r*a.r/area; b.y+=(a.y-b.y)*a.r*a.r/area;
      b.r=Math.sqrt(area); drops.splice(i,1); break;
    }
  }
}

export function lens() {
  const w=768,h=432,field=new Uint8Array(w*h), drops=[];
  const tex=new THREE.DataTexture(field,w,h,THREE.RedFormat);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  let carry=0;
  return {tex,drops,step(dt,aspect,exposed,clear,strength=1){
    if(clear) drops.length=0;
    if(exposed) {
      carry+=dt*175*strength;
      while(carry>=1){carry--;drops.push({x:Math.random()*aspect,y:Math.random(),r:.003+Math.random()**2*.016});}
    }
    advance(drops,dt,exposed);
    field.fill(0);
    for(const {x,y,r} of drops) {
      const cx=x*w/aspect,cy=y*h,rx=r*w/aspect,ry=r*h;
      for(let j=Math.max(0,Math.floor(cy-ry));j<=Math.min(h-1,cy+ry);j++)
        for(let i=Math.max(0,Math.floor(cx-rx));i<=Math.min(w-1,cx+rx);i++) {
          const z=1-((i-cx)/rx)**2-((j-cy)/ry)**2;
          if(z>0) field[j*w+i]=Math.min(255,23000*r*Math.sqrt(z));
        }
    }
    tex.needsUpdate=true;
  }};
}
