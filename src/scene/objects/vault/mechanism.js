import { AnimationClip, AnimationMixer, MathUtils, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addVaultBoltReceivers } from './boltReceivers.js';
import { buildVaultArchitecture } from './architecture.js';

const modelUrl = new URL('./vault.glb', import.meta.url).href;
const hingeClipName = 'door_swing';
const mechanismClipNames = /^(?:(?:conection_rotate\.\d{3}|cylinder_rotate\.\d{3}|inside_object(?:\.\d{3})?)Action|(?:exterior_handle|handle_shaft|locking_bolts|radial_link_\d{2})_motion)$/;
const unlockDuration = 40 / 24;
const swingOpen = { from: 1.65, to: 3.5 };
const swingClosed = { from: 5.25, to: 8.5 };

export const vaultCycle = {
  unlocked: unlockDuration,
  open: unlockDuration + (swingOpen.to - swingOpen.from),
  closed: unlockDuration + (swingOpen.to - swingOpen.from) + (swingClosed.to - swingClosed.from),
  get locked() { return this.closed + unlockDuration; },
};

export const vaultSource = () => new GLTFLoader().loadAsync(modelUrl);

/** @param {Awaited<ReturnType<typeof vaultSource>>} [shared] */
export async function loadVaultModel(shared) {
  const { scene, animations } = shared ?? await vaultSource();
  const model = shared ? scene.clone() : scene;
  // Geometry and clips are immutable. Each lighting patch owns its uniforms.
  if (shared) {
    const materials = new Map();
    const copy = m => {
      if (!materials.has(m)) materials.set(m, m.clone());
      return materials.get(m);
    };
    model.traverse(o => {
      if (o instanceof Mesh) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
    });
  }
  const mechanism = createVaultMechanism(model, animations);
  model.updateMatrixWorld(true);
  const bolts = model.getObjectByName('locking_bolts');
  const originalRoom = model.getObjectByName('vault_room');
  if (!(bolts instanceof Mesh) || !(originalRoom instanceof Mesh)) throw new Error('Vault GLB is missing the bolts or room.');
  const worldToModel = model.matrixWorld.clone().invert();
  const extended = worldToModel.clone().multiply(bolts.matrixWorld);
  mechanism.seek(vaultCycle.closed);
  bolts.updateWorldMatrix(true, false);
  const retracted = worldToModel.multiply(bolts.matrixWorld);
  mechanism.seek(0);
  originalRoom.removeFromParent();
  if (!shared) originalRoom.geometry.dispose();
  const { room, storage, dispose } = buildVaultArchitecture(model);
  model.updateMatrixWorld(true);
  const disposeReceivers = addVaultBoltReceivers(model, room, bolts, extended, retracted);
  return {
    model,
    mechanism,
    storage,
    disposeRoomDetails() {
      disposeReceivers();
      dispose();
    },
  };
}

/**
 * @param {import('three').Object3D} model
 * @param {import('three').AnimationClip[]} animations
 */
export function createVaultMechanism(model, animations) {
  const hingeClip = animations.find((clip) => clip.name === hingeClipName);
  const mechanismClips = animations.filter((clip) => mechanismClipNames.test(clip.name));
  const handle = model.getObjectByName('exterior_handle');
  if (!hingeClip || hingeClip.duration < swingClosed.to || !handle ||
      mechanismClips.length !== 99 || mechanismClips.some((clip) => clip.duration < unlockDuration)) {
    throw new Error('Vault GLB is missing clips for the door, handle or radial linkage.');
  }

  const mixer = new AnimationMixer(model);
  const doorSwing = mixer.clipAction(hingeClip).play();
  const boltDrive = mixer.clipAction(new AnimationClip(
    'vault_handle_and_bolts', unlockDuration, mechanismClips.flatMap((clip) => clip.tracks),
  )).play();
  doorSwing.paused = true;
  boltDrive.paused = true;
  let time = 0;

  function seek(seconds) {
    time = MathUtils.clamp(seconds, 0, vaultCycle.locked);
    if (time <= vaultCycle.open) {
      doorSwing.time = swingOpen.from + Math.max(0, time - vaultCycle.unlocked);
    } else {
      doorSwing.time = swingClosed.from + Math.min(time, vaultCycle.closed) - vaultCycle.open;
    }

    // Sample one authored stroke in both directions. The original return
    // tracks start at different times and one link has no return keys.
    boltDrive.time = Math.min(time, unlockDuration, vaultCycle.locked - time);
    mixer.update(0);
  }

  seek(0);
  return {
    handle,
    get time() { return time; },
    seek,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    },
  };
}
