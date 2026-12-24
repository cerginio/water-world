import {expect,test} from 'vitest';
import {Mesh,BoxGeometry,Vector3} from 'three';
import {override,gust} from '../src/scene/objects/castle/v4/storm.js';
import {advance} from '../src/scene/objects/castle/v4/lens.js';
import {shelter,downpour} from '../src/scene/objects/castle/v4/rain.js';
import {dryInterior} from '../src/scene/objects/castle/v4/dryInterior.js';

test('L25c: rain and lens respect vaults even without any roof meshes',()=>{
  const interior=dryInterior(new Scene());
  const rain=downpour([],interior);
  try {
    const mat=rain.mesh.material;
    expect(mat.fragmentShader).toContain('uCastleDry[i] * vec4(vWorld');
    for(const [x,z] of [[-32,32],[-34,2],[-38,18.5],[-60,-20],[-20,-20]]){
      const p=new Vector3(x,3.6,z);
      expect(rain.covered(p)).toBe(true);
      expect(mat.uniforms.uCastleDry.value.some(m=>p.clone().applyMatrix4(m).toArray().every(n=>Math.abs(n)<=1))).toBe(true);
      expect(rain.covered(new Vector3(x,25,z))).toBe(false);
    }
  } finally {rain.dispose()}
});

for(const speed of [3,20]) test(`storm restores ${speed} m/s and moving sky`,()=>{
  const ocean={params:{windSpeed:speed,windDirection:-45,waveScale:.18,swellDirection:0,swellWindSpeed:8,fetchKm:120,foamRecovery:.7,choppiness:.8}},spray={params:{amount:.6,size:.3}};
  const env={params:{cloudCoverage:.2,cloudSpeed:1,turbidity:2,sunIntensity:9},target:{cloudCoverage:.7},set(x){Object.assign(this.params,x)},setState(x){this.target=x}};
  const scene={fog:null};
  const state=()=>JSON.stringify([ocean.params,spray.params,env.params,env.target,scene.fog]);
  const before=state();
  for(let i=0;i<3;i++) {
    const off=override({ocean,spray,env,scene});
    off.aim(true,{sea:10,sky:6});
    expect(off.progress).toBe(0);
    expect(ocean.params.windSpeed).toBe(speed);
    expect(off.step(1,gust(1))).toBeCloseTo(1-Math.exp(-.1));
    expect(off.progress).toBeCloseTo(1-Math.exp(-.1));
    const partial=ocean.params.windSpeed;
    expect(partial).toBeGreaterThan(speed);expect(partial).toBeLessThan(26.5);
    off.aim(false,{sea:10,sky:6});expect(ocean.params.windSpeed).toBe(partial);
    expect(off.progress).toBe(0);
    off.step(.5,.7);expect(ocean.params.windSpeed).toBeLessThan(partial);
    expect(off.progress).toBeCloseTo(1-Math.exp(-.05));
    off.aim(true,{sea:10,sky:6});off.step(80,.7);
    expect(off.progress).toBe(1);
    expect(ocean.params.windSpeed).toBe(26.5);
    off.aim(false,{sea:10,sky:6});off.step(80,.7);
    off.finish();expect(state()).toBe(before);
  }
});
import {wallSpray} from '../src/scene/objects/castle/v4/wallSpray.js';
import {Scene} from 'three';

test('wall plume needs a rising crest and a fresh matching water read',()=>{
  const scene=new Scene(), spray=wallSpray(scene), cloud=scene.children[0];
  const points=new Float32Array(128).fill(42);
  const query={capacity:64,resultTag:1,resultCount:0,resultTime:0,result:new Float32Array(256)};
  const step=()=>spray.update(.02,1,.75,query,2,1,points);
  query.resultCount=step();
  expect(query.resultCount).toBe(26);
  expect(Array.from(points.slice(0,4))).toEqual([42,42,42,42]);
  query.resultTime=1;step();
  query.result[8]=1.7;query.resultTime=1.1;query.resultTag=2;step();
  expect(cloud.visible).toBe(false);
  query.resultTag=1;step();
  expect(cloud.visible).toBe(true);
  const count=cloud.geometry.drawRange.count;
  step();expect(cloud.geometry.drawRange.count).toBe(count);
  for(let i=0;i<140;i++)step();
  expect(cloud.visible).toBe(false);
  query.capacity=2;expect(step()).toBe(2);
  spray.dispose();expect(scene.children).toHaveLength(0);
});
test('a bead absorbs its neighbour and clears under cover',()=>{
  const drops=[{x:.2,y:.5,r:.006},{x:.2,y:.501,r:.008}];
  advance(drops,.01,true); expect(drops).toHaveLength(1);expect(drops[0].r).toBeCloseTo(.01);
  advance(drops,1,false);expect(drops).toHaveLength(0);
});
test('the same roof covers the lens below but not outside or above',()=>{
  const mesh=new Mesh(new BoxGeometry(6,.25,6));mesh.position.set(12,5,0);
  const roof=shelter([mesh]);
  expect(roof.covered(new Vector3(12,2,0))).toBe(true);
  expect(roof.covered(new Vector3(12,6,0))).toBe(false);
  expect(roof.covered(new Vector3(18,2,0))).toBe(false);
  roof.texture.dispose();
});
