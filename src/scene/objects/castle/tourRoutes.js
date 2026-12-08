import { Vector3, MathUtils } from 'three';
import { PLAN, planPoint } from './layout.js';

const turn = 2 * Math.PI, duration = 24;
const [x, z] = planPoint(PLAN.width / 2, PLAN.depth / 2);
const midWall = (PLAN.rise + PLAN.guard) / 2;
const aboveTowers = 3 * PLAN.rise - PLAN.slab + 4.5 + .62 + 9;
const bearings = ['south-wall', 'se-T-B', 'east-wall', 'ne-T-C', 'north-wall', 'nw-T-A', 'west-wall', 'sw-T-D'];

/** @typedef {{id:string, duration:number, clamp?:boolean, marks:{id:string, at:number}[], sample:(seconds:number, pose:{position:Vector3,target:Vector3})=>void}} TourRoute */
/** @type {TourRoute} */
export const exteriorTour = {
  id: 'exterior', duration,
  marks: ['wall-height', 'above-towers'].flatMap((lap, i) => bearings.map((bearing, j) => ({
    id: `${lap}-${bearing}`, at: duration * (i * 8 + j + .5) / 16,
  }))),
  sample(seconds, { position, target }) {
    const lap = 2 * MathUtils.clamp(seconds / duration, 0, 1);
    // Start halfway between two bearings, so every marked frame is fully inside its lap.
    const angle = turn * (lap - 1 / 16);
    const rise = MathUtils.smootherstep(lap, 15 / 16, 17 / 16);
    const radius = 65 + lap + 5 * rise;
    position.set(x + radius * Math.sin(angle), MathUtils.lerp(midWall, aboveTowers, rise) + .8 * (lap - .5), z + radius * Math.cos(angle));
    target.set(x, MathUtils.lerp(midWall, 5, rise), z);
  },
};

/** @typedef {{id:string, route:string, label:string, anchor:Vector3, front?:Vector3, range?:number}} TourTrigger */
/** @type {TourTrigger} */
export const mainGateTour = {
  id: 'main-gate', route: exteriorTour.id, label: 'Castle flyover',
  anchor: new Vector3(PLAN.width / 2, PLAN.portalHeight + 1.15, PLAN.depth + .53),
  front: new Vector3(0, 0, 1), range: 95,
};
