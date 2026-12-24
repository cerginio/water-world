import {it,expect} from 'vitest';
import {layers,project,panorama} from '../src/scene/objects/castle/v4/atlas.js';
import {local} from '../src/scene/objects/castle/v4/plan.js';
import {stops} from '../src/scene/objects/castle/v4/stations.js';
it('covers every walking station',()=>expect(new Set(layers.flat())).toEqual(new Set(stops)));
layers.forEach((list,i)=>it(`layer ${i}: pins in bounds and distinct views without moving stations`,()=>{
 for(const p of list){
   const before={...p};
   for(const n of project(i,...local(p.x,p.z))) expect(n).toBeGreaterThan(15),expect(n).toBeLessThan(305);
   const start=panorama(p,i,0), end=panorama(p,i,1);
   expect(start.position.distanceTo(end.position)).toBeGreaterThan(1);
   expect(start.target).toEqual(end.target);
   expect(p).toEqual(before);
 }
}));
