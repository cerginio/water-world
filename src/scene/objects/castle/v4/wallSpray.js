import * as T from 'three';
import { places, world } from './plan.js';

// Wind from the west: +local X and -local Z face the incoming swell.
function faces() {
  const sites=[];
  for(const id of ['light','tide','quay','sea']) {
    const [,u,,v,w,d]=places[id];
    for(const [a,b] of [[1,0],[0,-1]]) {
      for(const f of [-.35,0,.35]) {
        const [x,z]=world(u+w*(a*.5-b*f),v+d*(b*.5+a*f));
        const [X,Z]=world(u+w*(a*.5-b*f)+a,v+d*(b*.5+a*f)+b);
        sites.push({x,z,nx:X-x,nz:Z-z,previous:NaN,ready:0});
      }
    }
  }
  return sites;
}

// One bounded buffer for the dense white core, spreading mist and falling drops.
export function wallSpray(scene) {
  const sites=faces(), capacity=8192, data=new Float32Array(capacity*4);
  const geo=new T.BufferGeometry(), xyz=new T.BufferAttribute(new Float32Array(capacity*3),3);
  const style=new T.BufferAttribute(new Float32Array(capacity*2),2);
  geo.setAttribute('position',xyz); geo.setAttribute('sizeAlpha',style);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec2 sizeAlpha; varying float alpha;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(sizeAlpha.x*projectionMatrix[1][1]*410./max(.1,-p.z),1.,96.);
      alpha=sizeAlpha.y*smoothstep(.6,3.,-p.z)*(1.-smoothstep(80.,290.,-p.z));
    }`,
    fragmentShader:`varying float alpha;
    void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p);
      gl_FragColor=vec4(.71,.86,.95,alpha*(1.-smoothstep(.06,1.,r)));
    }`});
  const cloud=new T.Points(geo,mat);
  cloud.name='Lagoon wall spray'; cloud.visible=false; cloud.frustumCulled=false;
  scene.add(cloud);
  let count=0,last=-1;
  function burst(s,h,power) {
    for(let i=0;i<220*power && count<capacity;i++) {
      const j=count++, drop=i%3!==0, lateral=(Math.random()-.5)*3.2;
      const out=.24+Math.random()*.55, fan=(Math.random()-.5)*5;
      xyz.setXYZ(j,s.x+s.nx*out-s.nz*lateral,h-.6-Math.random(),s.z+s.nz*out+s.nx*lateral);
      const speed=.7+Math.random()*2.9;
      data[4*j]=s.nx*speed-s.nz*fan;
      data[4*j+1]=(6+Math.random()*8)*Math.sqrt(power);
      data[4*j+2]=s.nz*speed+s.nx*fan;
      data[4*j+3]=0;
      style.setXY(j,drop ? .04+Math.random()*.13 : .55+Math.random()*.95,0);
    }
  }
  function update(dt,strength,gust,query,base,tag,points) {
    // Append after the walker and floaters. Ignore stale layouts and repeated GPU reads.
    const fits=base+sites.length<=Math.min(query.capacity,points.length/2);
    const fresh=fits && query.resultTag===tag && query.resultCount===base+sites.length && query.resultTime>last;
    if(fits) sites.forEach((s,i)=>{
      points[2*(base+i)]=s.x+s.nx*.8; points[2*(base+i)+1]=s.z+s.nz*.8;
      if(!fresh)return;
      const h=query.result[4*(base+i)], delta=query.resultTime-last;
      const rise=(h-s.previous)/delta;
      s.previous=h;
      if(delta<.35 && strength>.22 && h>.65 && rise>.6 && query.resultTime>=s.ready) {
        burst(s,h,strength*Math.min(2,.42+.23*h+.09*rise));
        s.ready=query.resultTime+1.25;
      }
    });
    if(fresh)last=query.resultTime;
    for(let j=count-1;j>=0;j--){
      const k=4*j, age=data[k+3]+=dt, size=style.getX(j), mist=size>.5;
      const life=mist?1.55:2.6;
      if(age>=life || xyz.getY(j)<-3){
        count--;
        xyz.copyAt(j,xyz,count); style.copyAt(j,style,count);
        data.copyWithin(k,count*4,count*4+4);
        continue;
      }
      const drift=gust*age*(mist?2.8:.6);
      data[k+1]-=dt*(mist?13:9.81);
      xyz.setXYZ(j,xyz.getX(j)+(data[k]+drift)*dt,xyz.getY(j)+data[k+1]*dt,xyz.getZ(j)+(data[k+2]+.36*drift)*dt);
      style.setY(j,strength*(mist ? .34 : .9)*Math.min(1,age*14)*(1-age/life));
    }
    geo.setDrawRange(0,count); cloud.visible=count>0;
    if(count) xyz.needsUpdate=style.needsUpdate=true;
    return fits?base+sites.length:base;
  }
  function reset(){
    count=0; cloud.visible=false; geo.setDrawRange(0,0);
    for(const s of sites){s.previous=NaN;s.ready=0;}
  }
  return {update,reset,dispose(){cloud.removeFromParent();geo.dispose();mat.dispose();}};
}
