import { AnimationMixer, Box3, Group, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const modelUrl = new URL('./vault.glb', import.meta.url).href;
const SCALE = 0.55;
// Seconds on the authored clip, with the idle time at either end trimmed.
const OPEN = { from: 1.65, to: 3.5 };
const CLOSE = { from: 5.25, to: 8.5 };
const TOUCH_OFFSETS = [[-10, 0], [10, 0], [0, -10], [0, 10]];

/**
 * @param {HTMLCanvasElement} canvas
 * @param {import('three').Camera} camera
 * @param {Group} model
 * @param {import('three').Object3D} handle
 * @param {() => void} toggle
 */
function bindHandleTap(canvas, camera, model, handle, toggle) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const ray = new Raycaster();
  const point = new Vector2();
  /** @type {PointerEvent | null} */
  let press = null;

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const at = (dx, dy) => {
      point.set(2 * (event.clientX - rect.left + dx) / rect.width - 1,
        1 - 2 * (event.clientY - rect.top + dy) / rect.height);
      ray.setFromCamera(point, camera);
      return ray.intersectObject(handle, false).length > 0
        && ray.intersectObject(model, true)[0]?.object === handle;
    };
    model.updateWorldMatrix(true, true);
    return at(0, 0) || (event.pointerType === 'touch' && TOUCH_OFFSETS.some(([dx, dy]) => at(dx, dy)));
  }

  function cancel(event) {
    if (press?.pointerId === event.pointerId) press = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    press = event.isPrimary && event.button === 0 && hit(event) ? event : null;
  }, options);
  const moved = (event) => Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 8;
  canvas.addEventListener('pointermove', (event) => {
    if (press?.pointerId === event.pointerId && moved(event)) press = null;
  }, options);
  canvas.addEventListener('pointerup', (event) => {
    if (press?.pointerId !== event.pointerId) return;
    const tapped = !moved(event) && hit(event);
    press = null;
    if (tapped) toggle();
  }, options);
  canvas.addEventListener('pointercancel', cancel, options);
  canvas.addEventListener('lostpointercapture', cancel, options);
  return () => listeners.abort();
}

/**
 * Animated source from 3d-book's steps experiment (2e40f28). The parent places the
 * building on the map while the GLB keeps the mechanism's original node transforms.
 * @param {ReturnType<typeof import('../lagoon.js').lagoonVaultPlacement>} placement
 * @param {(material: import('three').Material) => void} patchProp
 */
export async function loadVault(placement, patchProp) {
  const { scene: model, animations } = await new GLTFLoader().loadAsync(modelUrl);
  const clip = animations.find((item) => item.name === 'outside_object.003Action');
  const handle = model.getObjectByName('outside_object011');
  if (!clip || clip.duration < CLOSE.to || !handle) throw new Error('Vault GLB is missing the door clip or handle.');
  const bounds = new Box3().setFromObject(model, true);
  const center = bounds.getCenter(new Vector3());
  const group = new Group();
  group.name = 'lagoon-vault';
  group.position.set(placement.x, placement.y - 0.35, placement.z);
  // The door faces +X in the GLB.
  group.rotation.y = Math.atan2(-placement.frontZ, placement.frontX);
  const mount = new Group();
  mount.scale.setScalar(SCALE);
  mount.position.set(-center.x * SCALE, -bounds.min.y * SCALE, -center.z * SCALE);
  mount.add(model);
  group.add(mount);

  const materials = new Set();
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.receiveShadow = true;
    const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
    meshMaterials.forEach((material) => materials.add(material));
  });
  materials.forEach(patchProp);

  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();
  action.paused = true;
  mixer.update(0);
  let next = OPEN;
  let moving = false;
  let unbind = () => {};
  function toggle() {
    if (moving) return;
    action.time = next.from;
    moving = true;
  }

  return {
    group,
    /** @param {HTMLCanvasElement} canvas @param {import('three').Camera} camera */
    bind(canvas, camera) {
      unbind = bindHandleTap(canvas, camera, model, handle, toggle);
    },
    update(dt) {
      if (!moving) return;
      action.time = Math.min(next.to, action.time + dt);
      mixer.update(0);
      if (action.time === next.to) {
        moving = false;
        next = next === OPEN ? CLOSE : OPEN;
      }
    },
    dispose() {
      unbind();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      group.removeFromParent();
    },
  };
}
