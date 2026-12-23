import {expect,test} from 'vitest';
import {Mesh,BoxGeometry,Vector3} from 'three';
import {override,gust} from '../src/scene/objects/castle/v4/storm.js';
import {advance} from '../src/scene/objects/castle/v4/lens.js';
import {shelter} from '../src/scene/objects/castle/v4/rain.js';

for(const speed of [3,20]) test(`storm restores ${speed} m/s and moving sky`,()=>{
  const ocean={params:{windSpeed:speed,windDirection:-45,waveScale:.18,swellDirection:0,swellWindSpeed:8,fetchKm:120,foamRecovery:.7,choppiness:.8}},spray={params:{amount:.6,size:.3}};
  const env={params:{cloudCoverage:.2,cloudSpeed:1,turbidity:2,sunIntensity:9},target:{cloudCoverage:.7},set(x){Object.assign(this.params,x)},setState(x){this.target=x}};
  const scene={fog:null};
  const state=()=>JSON.stringify([ocean.params,spray.params,env.params,env.target,scene.fog]);
  const before=state();
  for(let i=0;i<3;i++) {
    const off=override({ocean,spray,env,scene});
    off.aim(true,{sea:10,sky:6});
    expect(ocean.params.windSpeed).toBe(speed);
    expect(off.step(1,gust(1))).toBeCloseTo(1-Math.exp(-.1));
    const partial=ocean.params.windSpeed;
    expect(partial).toBeGreaterThan(speed);expect(partial).toBeLessThan(26.5);
    off.aim(false,{sea:10,sky:6});expect(ocean.params.windSpeed).toBe(partial);
    off.step(.5,.7);expect(ocean.params.windSpeed).toBeLessThan(partial);
    off.aim(true,{sea:10,sky:6});off.step(80,.7);
    expect(ocean.params.windSpeed).toBe(26.5);
    off.aim(false,{sea:10,sky:6});off.step(80,.7);
    off.finish();expect(state()).toBe(before);
  }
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
