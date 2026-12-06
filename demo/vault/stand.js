import { Box3, Color, DirectionalLight, Mesh, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createVaultLighting } from '../../src/scene/objects/vault/lighting.js';
import { loadVaultModel, vaultCycle } from '../../src/scene/objects/vault/mechanism.js';
import { vaultOpening, vaultOriginX, vaultRoom } from '../../src/scene/objects/vault/layout.js';

const canvas = document.querySelector('#viewport');
const loading = document.querySelector('#loading');
const inside = document.querySelector('#inside');
const outside = document.querySelector('#outside');
const room = document.querySelector('#room');
const storageChoice = document.querySelector('#storage');
const play = document.querySelector('#play');
const timeline = document.querySelector('#timeline');
const phase = document.querySelector('#phase');
const time = document.querySelector('#time');
const formatTime = new Intl.NumberFormat('uk', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const stageMarks = [
  ['unlocked', 'Відмикання', 'Відімкнено'],
  ['open', 'Відчинення', 'Відчинено'],
  ['closed', 'Зачинення', 'Зачинено'],
  ['locked', 'Замикання', 'Замкнено'],
];

async function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  scene.background = new Color(0x171d22);
  const environment = new RoomEnvironment();
  const generator = new PMREMGenerator(renderer);
  scene.environment = generator.fromScene(environment).texture;
  environment.dispose();
  generator.dispose();
  const light = new DirectionalLight(0xfff1de, 2);
  scene.add(light);

  const camera = new PerspectiveCamera(38, 1, 0.05, 80);
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = 2;
  orbit.maxDistance = 65;

  const { model, mechanism, storage } = await loadVaultModel();
  scene.add(model);
  const building = model.getObjectByName('vault_room');
  const doorPanel = model.getObjectByName('door_panel');
  const center = new Vector3();
  const lighting = createVaultLighting(model, light.position);
  const materials = new Set();
  model.traverse((object) => {
    if (object instanceof Mesh) {
      const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
      meshMaterials.forEach((material) => materials.add(material));
    }
  });
  materials.forEach(lighting.patchMaterial);
  function showRoom() {
    building.visible = room.checked;
    lighting.setEnabled(room.checked);
    if (room.checked) light.position.set(8, 6, 3);
    else light.position.set(-5, 6, 3);
  }
  showRoom();
  let playing = false;
  let lastFrame;

  function setView(showInside) {
    storageChoice.value = '';
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    if (!showInside && room.checked) {
      orbit.target.set(vaultOriginX, 2.2, vaultOpening.z);
      camera.position.set(25, 16, 22);
      orbit.update();
      inside.setAttribute('aria-pressed', 'false');
      outside.setAttribute('aria-pressed', 'true');
      return;
    }
    doorPanel.updateWorldMatrix(true, false);
    new Box3().setFromObject(doorPanel, true).getCenter(center);
    const side = showInside ? -1 : 1;
    const offset = new Vector3(side * 9.5, 0.8, side * 0.85);
    // The local horizontal direction follows the door in its current pose.
    offset.transformDirection(doorPanel.parent.matrixWorld).multiplyScalar(9.6);
    orbit.target.copy(center);
    camera.position.copy(center).add(offset);
    orbit.update();
    inside.setAttribute('aria-pressed', String(showInside));
    outside.setAttribute('aria-pressed', String(!showInside));
  }

  function setPlaying(value) {
    playing = value;
    lastFrame = undefined;
    play.textContent = value ? 'Пауза' : 'Відтворити';
  }

  function showTime(seconds) {
    mechanism.seek(seconds);
    lighting.update();
    timeline.value = String(mechanism.time);
    time.value = formatTime.format(mechanism.time) + ' с';
    const stage = stageMarks.find(([key]) => mechanism.time <= vaultCycle[key]);
    phase.textContent = mechanism.time === 0 ? 'Замкнено'
      : mechanism.time === vaultCycle[stage[0]] ? stage[2] : stage[1];
  }

  function jumpTo(seconds) {
    setPlaying(false);
    showTime(seconds);
  }

  play.addEventListener('click', () => {
    if (!playing && mechanism.time === vaultCycle.locked) showTime(0);
    setPlaying(!playing);
  });
  document.querySelector('#previous-frame').addEventListener('click', () => jumpTo(mechanism.time - 1 / 24));
  document.querySelector('#next-frame').addEventListener('click', () => jumpTo(mechanism.time + 1 / 24));
  document.querySelector('#reset').addEventListener('click', () => jumpTo(0));
  for (const [key] of stageMarks) {
    document.getElementById(key).addEventListener('click', () => jumpTo(vaultCycle[key]));
  }
  timeline.max = String(vaultCycle.locked);
  timeline.addEventListener('input', () => jumpTo(timeline.valueAsNumber));
  inside.addEventListener('click', () => setView(true));
  outside.addEventListener('click', () => setView(false));
  room.addEventListener('change', () => {
    showRoom();
    setView(!room.checked || inside.getAttribute('aria-pressed') === 'true');
  });
  storageChoice.addEventListener('change', () => {
    if (!storageChoice.value) { setView(false); return; }
    storage.setMode(storageChoice.value);
    room.checked = true;
    showRoom();
    jumpTo(vaultCycle.open);
    camera.zoom = 0.88;
    camera.updateProjectionMatrix();
    if (storageChoice.value === 'niches') {
      orbit.target.set((vaultRoom.minX + vaultRoom.maxX) / 2, -0.4, -8.35);
      camera.position.set(-7.3, 2.0, 3.8);
    } else {
      orbit.target.set((vaultRoom.minX + vaultRoom.maxX) / 2, 0.85, vaultRoom.minZ);
      camera.position.set(-6.9, 2.7, 0.75);
    }
    orbit.update();
    inside.setAttribute('aria-pressed', 'false');
    outside.setAttribute('aria-pressed', 'false');
  });

  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
  });
  resize.observe(canvas);
  setView(false);
  showTime(0);
  renderer.setAnimationLoop((now) => {
    if (playing) {
      if (lastFrame !== undefined) showTime(mechanism.time + Math.min((now - lastFrame) / 1000, 0.1));
      if (mechanism.time === vaultCycle.locked) setPlaying(false);
      else lastFrame = now;
    }
    renderer.render(scene, camera);
  });
  for (const control of [inside, outside, room, storageChoice, document.querySelector('#transport')]) control.disabled = false;
  loading.hidden = true;
}

start().catch((error) => {
  loading.textContent = 'Не вдалося завантажити стенд сейфа.';
  console.error(error);
});
