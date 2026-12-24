import { Group, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { loadVaultModel, vaultCycle } from './mechanism.js';
import { createVaultLighting } from './lighting.js';
import { vaultMountOffset, vaultOpening, vaultOriginX, vaultScale, vaultShell } from './layout.js';
import { createVaultSurfaces } from './surfaces.js';
import { createVaultPresentation } from './presentation.js';
import { addVaultApproach } from './approach.js';

const TOUCH_OFFSETS = [[-10, 0], [10, 0], [0, -10], [0, 10]];

/**
 * @param {HTMLCanvasElement} canvas
 * @param {import('three').Camera} camera
 * @param {import('three').Object3D} model
 * @param {import('three').Object3D} handle
 * @param {() => void} onHandleTap
 */
function bindHandleTap(canvas, camera, model, handle, onHandleTap) {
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
    if (tapped) onHandleTap();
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
 * @param {Vector3} sunDirection
 * @param {{ groundAt: (x: number, z: number) => { height: number } | null, storageMode: string, shared?: Awaited<ReturnType<typeof import('./mechanism.js').vaultSource>> }} options
 */
export async function loadVault(placement, patchProp, sunDirection, { groundAt, storageMode, shared }) {
  const { model, mechanism, storage, disposeRoomDetails } = await loadVaultModel(shared);
  storage.setMode(storageMode);
  const lighting = createVaultLighting(model, sunDirection);
  if (shared) lighting.setCameraLight(true);
  const group = new Group();
  group.name = 'lagoon-vault';
  group.position.set(placement.x, placement.y + vaultMountOffset, placement.z);
  // The door faces +X in the GLB.
  group.rotation.y = Math.atan2(-placement.frontZ, placement.frontX);
  const mount = new Group();
  mount.scale.setScalar(vaultScale);
  mount.position.set(-vaultOriginX * vaultScale, -vaultShell.bottomY * vaultScale, -vaultOpening.z * vaultScale);
  mount.add(model);
  group.add(mount);
  model.updateWorldMatrix(true, true);
  const disposeApproach = shared ? () => {} : addVaultApproach(model, groundAt);

  const materials = new Set();
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.receiveShadow = true;
    const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
    meshMaterials.forEach((material) => materials.add(material));
  });
  for (const material of materials) {
    const surfaceCompile = material.onBeforeCompile;
    const surfaceKey = material.customProgramCacheKey();
    patchProp(material);
    const terrainCompile = material.onBeforeCompile;
    const terrainKey = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      terrainCompile.call(material, shader, renderer);
      surfaceCompile.call(material, shader, renderer);
    };
    material.customProgramCacheKey = () => terrainKey + surfaceKey;
    lighting.patchMaterial(material);
  }
  lighting.update();
  const surfaces = createVaultSurfaces(model, model.getObjectByName('door_hinge'), storage.walkObstacles);

  let targetTime = 0;
  let unbind = () => {};
  let updatePresentation = (dt) => {};
  /** @type {ReturnType<typeof createVaultPresentation> | undefined} */
  let presentation;
  function toggleVaultDoor() {
    if (mechanism.time !== targetTime) return;
    if (targetTime === vaultCycle.open) {
      targetTime = vaultCycle.locked;
    } else {
      mechanism.seek(0);
      lighting.update();
      surfaces.update();
      targetTime = vaultCycle.open;
    }
  }

  return {
    group,
    ...surfaces,
    storageTarget: storage.target,
    toggle: toggleVaultDoor,
    get moving() { return mechanism.time !== targetTime; },
    get opened() { return mechanism.time === vaultCycle.open && targetTime === vaultCycle.open; },
    bindHandle(canvas, camera, toggle) {
      unbind();
      unbind = bindHandleTap(canvas, camera, model, mechanism.handle, toggle);
    },
    /** @param {HTMLCanvasElement} canvas @param {import('three').Camera} camera */
    bind(canvas, camera) {
      unbind();
      presentation?.dispose();
      const hud = createVaultPresentation(model, mechanism.handle, toggleVaultDoor, lighting.setCameraLight);
      presentation = hud;
      updatePresentation = (dt) => {
        const time = mechanism.time;
        const action = time !== targetTime ? null : time === vaultCycle.open ? 'close' : 'open';
        const phase = targetTime !== vaultCycle.locked ? null
          : time < vaultCycle.closed ? 'closing' : time < vaultCycle.locked ? 'locking' : 'locked';
        hud.update(dt, camera, canvas, action, phase);
      };
      unbind = bindHandleTap(canvas, camera, model, mechanism.handle, toggleVaultDoor);
    },
    update(dt) {
      if (mechanism.time !== targetTime) {
        mechanism.seek(Math.min(targetTime, mechanism.time + dt));
        lighting.update();
        surfaces.update();
      }
      updatePresentation(dt);
    },
    /** @param {import('three').WebGLRenderer} renderer @param {import('three').Scene} scene */
    renderOverlay(renderer, scene) {
      presentation?.render(renderer, scene);
    },
    dispose() {
      unbind();
      presentation?.dispose();
      mechanism.dispose();
      disposeApproach();
      disposeRoomDetails();
      group.removeFromParent();
    },
  };
}
