import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { CameraRig } from '../../../src/scene/cameraRig.js';
import { exteriorTour, mainGateTour } from '../../../src/scene/objects/castle/tourRoutes.js';
import { PLAN, planPoint } from '../../../src/scene/objects/castle/layout.js';

const sample = (seconds) => {
  const pose = { position: new Vector3(), target: new Vector3() };
  exteriorTour.sample(seconds, pose);
  return pose;
};

describe('castle camera tour', () => {
  it('marks eight directions per lap, with the upper lap above all roofs', () => {
    const [x, z] = planPoint(PLAN.width / 2, PLAN.depth / 2);
    expect(mainGateTour.route).toBe(exteriorTour.id);
    expect(mainGateTour.anchor.y).toBeGreaterThan(PLAN.portalHeight);
    expect(new Set(exteriorTour.marks.map(m => m.id)).size).toBe(16);
    exteriorTour.marks.forEach(({ at }, i) => {
      const p = sample(at).position;
      const bearing = i * Math.PI / 4;
      const radial = new Vector3(p.x - x, 0, p.z - z).normalize();
      expect(radial.distanceTo(new Vector3(Math.sin(bearing), 0, Math.cos(bearing)))).toBeLessThan(1e-10);
      if (i < 8) expect(p.y).toBeCloseTo((PLAN.rise + PLAN.guard) / 2, 0);
      else expect(p.y).toBeGreaterThan(3 * PLAN.rise - PLAN.slab + 4.5 + .62);
    });
    const p0 = sample(0).position, p1 = sample(exteriorTour.duration).position;
    expect(p1.y).toBeGreaterThan(p0.y);
    expect(Math.hypot(p1.x - x, p1.z - z)).toBeGreaterThan(Math.hypot(p0.x - x, p0.z - z));
  });

  it('a temporary camera path leaves the eyes lock intact and returns the camera on cancel', () => {
    const camera = new PerspectiveCamera();
    const controls = { target: new Vector3(), enabled: true, update() {} };
    const rig = new CameraRig({ camera, controls, ground: () => 0 });
    const eyes = { position: new Vector3(3, 2, 1), target: new Vector3(4, 2, 1) };
    rig.ride(() => eyes);
    let ends = 0;
    rig.startTrace(() => sample(6), () => { ends++; });
    rig.update(.1);
    expect(rig.pose()).toEqual(sample(6));
    expect(rig.reasons).toEqual(['eyes', 'camera-route']);
    rig.interrupt();
    rig.interrupt();
    expect(ends).toBe(1);
    expect(rig.pose()).toEqual(eyes);
    expect(rig.reasons).toEqual(['eyes']);
    expect(rig.eyes).toBe(true);
  });
});
