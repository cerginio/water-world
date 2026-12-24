import * as THREE from 'three';
import { downpour } from './rain.js';
import { wallSpray } from './wallSpray.js';
import { lens } from './lens.js';

export function gust(t) {
  return .72+.16*Math.sin(1.7*t)+.09*Math.sin(3.13*t)+.03*Math.sin(7.23*t);
}

const stormSky={cloudCoverage:.98,cloudSpeed:4,turbidity:8,sunIntensity:1.4};
const spectrum={windDirection:20,swellDirection:20,swellWindSpeed:17,fetchKm:125,foamRecovery:.23};
const mix=(a,b,k)=>a+(b-a)*k;
// One reversible envelope. A new command starts at the displayed value, not at an endpoint.
export function override({ocean,spray,env,scene}) {
  const sea={...ocean.params}, mist={...spray.params}, sky={...env.params}, target={...env.target}, fog=scene.fog;
  const haze=new THREE.FogExp2(0x526372,0);
  let on=false, delegated=false, k=0, waves=0, tau=1, initialGap=0;
  const gap=()=>Math.max(Math.abs(Number(on)-k),delegated?0:Math.abs(Number(on)-waves));
  function aim(next,times,toMood=false){
    on=next; tau=times.sea;
    if(next && delegated){
      for(const key of ['windSpeed','waveScale','choppiness']) sea[key]=ocean.params[key];
      waves=0;
      mist.amount=spray.params.amount;
      Object.assign(sky,env.params); Object.assign(target,env.target);
    }
    delegated=toMood;
    initialGap=gap();
    if(!delegated) env.setState(on?stormSky:sky,{tau:times.sky});
  }
  function step(dt,g){
    const old=k, rate=-Math.expm1(-dt/tau);
    k=mix(k,Number(on),rate);
    waves=mix(waves,Number(on),rate);
    if(Math.abs(waves-Number(on))<.001) waves=Number(on);
    if(Math.abs(k-Number(on))<.001) k=Number(on);
    const p=ocean.params;
    if(old!==k) {
      for(const key in spectrum) p[key]=mix(sea[key],spectrum[key],k);
      spray.params.size=mix(mist.size,1.75,k);
      ocean.dirty=true;
    }
    if(!delegated){
      if(waves!==Number(on)) ocean.dirty=true;
      p.windSpeed=mix(sea.windSpeed,26.5,waves); p.waveScale=mix(sea.waveScale,1.55,waves);
      p.choppiness=mix(sea.choppiness,.56+.12*g,waves);
      spray.params.amount=mix(mist.amount,2.5,waves);
    }
    haze.density=.0065*k; scene.fog=haze;
    return k;
  }
  function finish(){
    for(const key in spectrum) ocean.params[key]=sea[key];
    spray.params.size=mist.size;
    if(!delegated){
      Object.assign(ocean.params,sea);Object.assign(spray.params,mist);
      env.set(sky);env.setState(target,{tau:6});
    }
    ocean.dirty=true; scene.fog=fog;
  }
  return {aim,step,finish,get progress(){return initialGap ? 1-gap()/initialGap : 1;},get on(){return on;},get delegated(){return delegated;},get level(){return k;}};
}

function bendPalms(decor,castle) {
  const wind=new THREE.Vector4();
  castle.traverse(mesh=>{
    if(!mesh.geometry?.attributes.flex) return;
    const material=mesh.material.clone(), base=mesh.material;
    material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-branches';
    material.onBeforeCompile=(shader,renderer)=>{
      base.onBeforeCompile.call(material,shader,renderer);
      shader.uniforms.uBend={value:wind};
      shader.vertexShader='attribute vec2 flex; uniform vec4 uBend;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        if(uBend.z>0.) {
          vec3 dir=normalize(vec3(.94,0.,.342)*mat3(modelMatrix));
          float branch=step(.5,flex.y);
          float force=mix(uBend.x,uBend.y+.08*sin(flex.y+uBend.z*4.),branch);
          transformed+=uBend.w*dir*(.022*flex.x*flex.x*force);
          transformed.y+=uBend.w*branch*.05*sin(position.z*3.+uBend.z*9.);
        }`);
    };
    mesh.material=material;
  });
  const mat=decor.getObjectByName('palms-0')?.material;
  if(!mat) return wind;
  const original=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'lagoon-wind';
  mat.onBeforeCompile=(shader,renderer)=>{
    original.call(mat,shader,renderer);
    shader.uniforms.uBend={value:wind};
    shader.vertexShader='uniform vec4 uBend;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      if(uBend.z>0.) {
        float phase=instanceMatrix[3].x*.24+instanceMatrix[3].z*.18;
        float leaf=smoothstep(.03,.13,color.g-color.r);
        float h=max(position.y,0.);
        float sway=mix(uBend.x,uBend.y,leaf)+.08*sin(phase+uBend.z*3.);
        vec3 axis=normalize(vec3(.94,0.,.342)*mat3(instanceMatrix));
        transformed+=uBend.w*axis*(.018*h*h*sway+leaf*.3*sin(position.z*1.7+uBend.z*6.+phase));
        transformed.y+=uBend.w*leaf*.18*sin(position.x*2.+uBend.z*10.+phase);
      }`);
  };
  mat.needsUpdate=true;
  return wind;
}

function lightning() {
  const points=[];
  for(let i=0;i<5;i++) {
    const angle=i*2*Math.PI/5;
    let x=185*Math.cos(angle),z=185*Math.sin(angle);
    for(let y=155;y>0;y-=5) {
      points.push(x,y,z); x+=Math.random()*9-4; z+=Math.random()*9-4;
      points.push(x,y-5,z);
      if(Math.random()<.14) points.push(x,y-5,z,x+14,y-20,z+6);
    }
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:new THREE.Color(30,40,65),fog:false}));
}

export function weatherButtons({root,locale,quiet,scene,decor,castle,ocean,spray,env,post,camera,reduced,surface,timing}) {
  const box=document.createElement('div'), calm=document.createElement('button'), storm=document.createElement('button');
  box.className='land-weather'; calm.type=storm.type='button'; storm.className='land-storm';
  storm.setAttribute('aria-pressed','false');
  box.append(calm,storm); root.append(box);
  function translate(lang) {
    [calm.textContent,storm.textContent]=({uk:['Тиша','Шторм'],es:['Calma','Tormenta'],en:['Quiet','Storm']})[lang];
  }
  translate(locale);
  const u=post.matComp.uniforms;
  let impacts,restore,rain,water,wind,bolt,foam,t=0;
  function stop() {
    if(!restore) return;
    impacts.reset();
    restore.finish(); restore=null;
    surface.uniforms.uFoam.value.copy(foam);
    ocean.resetFoam=true;
    rain.mesh.visible=bolt.visible=false;
    spray.uniforms.uGale.value.set(0,0);
    u.uStorm.value.set(0,0); u.tRain.value=null; wind.set(0,0,0,0);
    water.drops.length=0; storm.setAttribute('aria-pressed','false');
  }
  function release(quiet=false){
    if(!restore) return false;
    restore.aim(false,timing(quiet),true);
    storm.setAttribute('aria-pressed','false');
    return true;
  }
  calm.onclick=()=>quiet();
  storm.onclick=()=>{
    if(restore){
      restore.aim(!restore.on,timing(false));
      storm.setAttribute('aria-pressed',String(restore.on));
      return;
    }
    if(!castle()) return;
    if(!rain) {
      impacts=wallSpray(scene);
      const site=castle();
      rain=downpour([site.group,decor.getObjectByName('hut')].filter(Boolean),site);
      wind=bendPalms(decor,castle().group); water=lens(); bolt=lightning(); scene.add(rain.mesh,bolt);
    }
    foam=surface.uniforms.uFoam.value.clone();
    restore=override({ocean,spray,env,scene}); t=0;
    restore.aim(true,timing(false));
    u.tRain.value=water.tex; storm.setAttribute('aria-pressed','true');
  };
  return {stop,release,translate,get progress(){return restore?.progress ?? 1;},get holdsMood(){return restore && !restore.delegated;},get active(){return !!restore;},
    update(dt){
      t+=dt;
      const g=gust(t);
      const k=restore.step(dt,g);
      if(!restore.on && !k){stop();return;}
      wind.set(g,gust(t-.28),t,k);
      surface.uniforms.uFoam.value.set(.42+.24*g,2.2,foam.z,1.22);
      surface.uniforms.uFoam.value.lerp(foam,1-k);
      spray.uniforms.uGale.value.set(4.7*g*k,1.71*g*k);
      rain.motion.x+=dt*13*g; rain.motion.z+=dt*4.73*g; rain.motion.y-=dt*12;
      rain.mesh.material.uniforms.strength.value=k;
      const flash=reduced.matches?0:k*k*Math.exp(-((t+4)%6.7)*11);
      bolt.visible=flash>.09; bolt.position.set(camera.position.x,0,camera.position.z);
      u.uStorm.value.set(k,flash);
    },
    wallSamples(dt,query,base,tag,points){
      return impacts.update(dt,restore.level,gust(t),query,base,tag,points);
    },
    lens(dt,clear){
      rain.mesh.visible=!clear;
      water.step(dt,camera.aspect,!clear&&!rain.covered(camera.position),clear,restore.level);
    },
    dispose(){stop();impacts?.dispose();box.remove();rain?.dispose();water?.tex.dispose();bolt?.removeFromParent();bolt?.geometry.dispose();bolt?.material.dispose();},
  };
}
