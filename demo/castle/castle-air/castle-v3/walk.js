import { Matrix4, Quaternion, Vector3 } from 'three';

export const EYE = 1.7;
export const WALK_LIMITS = { turnRate: 90, turnAcceleration: 240 };
const PACE = 3; // м/с
const UP = new Vector3(0, 1, 0);
const DEG = 180 / Math.PI;

export function viewRotation(direction) {
  const forward = direction.clone().normalize();
  // Зберігаємо той самий діапазон нахилу, що й у ручному огляді.
  const minHorizontal = Math.tan(.08) * Math.abs(forward.y);
  if (Math.hypot(forward.x, forward.z) < minHorizontal) {
    const yaw = Math.atan2(forward.x, forward.z);
    forward.x = Math.sin(yaw) * minHorizontal;
    forward.z = Math.cos(yaw) * minHorizontal;
  }
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), forward, UP));
}

export function createWalk(floorPoints, startRotation, endRotation) {
  const nodes = [{ distance: 0, rotation: startRotation, time: 0, speed: 0 }];
  const segments = [];
  let length = 0;
  function addNode(distance, rotation) {
    const prev = nodes.at(-1);
    const travel = (distance - prev.distance) / PACE;
    const angle = prev.rotation.angleTo(rotation) * DEG;
    // Межі першої та другої похідних smootherstep.
    const duration = Math.max(travel, 1.875 * angle / WALK_LIMITS.turnRate,
      Math.sqrt(5.78 * angle / WALK_LIMITS.turnAcceleration));
    if (duration > 1e-6) nodes.push({ distance, rotation, time: prev.time + duration, speed: 0 });
  }

  for (let i = 1; i < floorPoints.length; i++) {
    const a = floorPoints[i - 1], b = floorPoints[i];
    const size = a.distanceTo(b);
    if (size < 1e-6) continue;
    const rotation = viewRotation(b.clone().sub(a));
    if (!segments.length) addNode(0, rotation);
    addNode(length + size / 2, rotation);
    segments.push({ a, b, start: length, size, rotation });
    length += size;
  }
  addNode(length, segments.at(-1).rotation);
  addNode(length, endRotation);

  // Монотонна кубічна інтерполяція відстані з неперервною швидкістю.
  for (let i = 1; i < nodes.length - 1; i++) {
    const prev = nodes[i - 1], node = nodes[i], next = nodes[i + 1];
    const before = (node.distance - prev.distance) / (node.time - prev.time);
    const after = (next.distance - node.distance) / (next.time - node.time);
    if (before && after) node.speed = 2 * before * after / (before + after);
  }

  const duration = nodes.at(-1).time;
  const floor = new Vector3();
  return {
    duration,
    place(camera, time) {
      const end = nodes.findIndex((node, i) => i > 0 && node.time >= time);
      const index = end < 0 ? nodes.length - 1 : end;
      const a = nodes[index - 1], b = nodes[index];
      const dt = b.time - a.time;
      const u = Math.min(1, (time - a.time) / dt);
      const s = u * u * (3 - 2 * u);
      const distance = a.distance + s * (b.distance - a.distance)
        + dt * u * (1 - u) * ((1 - u) * a.speed - u * b.speed);
      const segment = segments.find(seg => distance <= seg.start + seg.size) ?? segments.at(-1);
      floor.lerpVectors(segment.a, segment.b, (distance - segment.start) / segment.size);
      camera.position.copy(floor).addScaledVector(UP, EYE);
      const turn = u * u * u * (u * (u * 6 - 15) + 10);
      camera.quaternion.slerpQuaternions(a.rotation, b.rotation, turn);
      return floor;
    },
  };
}
