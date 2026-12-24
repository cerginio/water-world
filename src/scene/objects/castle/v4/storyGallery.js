import * as THREE from 'three';
import { local } from './plan.js';
import { createStoryCatalog } from '../../../../catalog/index.js';
import { storyRelief } from './storyRelief.js';
import { storySession } from './storySession.js';
import { restoreLog, tick } from '../../../../../shared/questLog.js';
import { openQuestStore, storyProgress, logKey, TASK_IDS } from '../../../../../shared/questStore.js';


function monitor(group, title) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#07182c');
  sky.addColorStop(.58, '#176466');
  sky.addColorStop(1, '#061425');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = ctx.fillStyle = '#ffd391';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 1004, 492);
  ctx.beginPath();
  ctx.arc(512, 294, 80, Math.PI, 2*Math.PI);
  ctx.fill();
  for (let j=0; j<12; j++) {
    const w = j ? 160-10*j : 926;
    ctx.fillRect(512-w/2+12*Math.sin(j*4), 298+j*12, w, 5-j*.3);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px Georgia';
  ctx.fillText(title, 512, 144, 920);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8,4), new THREE.MeshBasicMaterial({map, toneMapped:false}));
  face.position.set(-39,4.7,-29.3);
  group.add(face);
  return face;
}

const taskNames = {
  "find": {
    "uk": "Знайти частини",
    "en": "Find the parts",
    "es": "Encontrar las partes"
  },
  "water": {
    "uk": "Повернути воді",
    "en": "Return them to the water",
    "es": "Devolverlas al agua"
  },
  "sea": {
    "uk": "Вийти в море",
    "en": "Go out to sea",
    "es": "Salir al mar"
  },
  "fate": {
    "uk": "Вирішити долю кадру",
    "en": "Decide a frame's fate",
    "es": "Decidir el destino de un cuadro"
  },
  "note": {
    "uk": "Записати думку",
    "en": "Write a thought down",
    "es": "Anotar un pensamiento"
  }
};

const labels = {
  uk: ['Галерея історій','Історії','Квести','Прогрес','Далі','Вибрати','Назад','Почати','Продовжити','Ще немає збереження','Відкрити','Каталог порожній','Не вдалося завантажити','Картки'],
  en: ['Story gallery','Stories','Quests','Progress','Next','Select','Back','Start','Continue','No save yet','Open','Empty catalog','Could not load','Cards'],
  es: ['Galería de historias','Historias','Misiones','Progreso','Siguiente','Elegir','Atrás','Empezar','Continuar','Sin partida','Abrir','Catálogo vacío','Error al cargar','Tarjetas'],
};

export function mountGallery(group, locale, selected) {
  const words = () => labels[locale()] ?? labels.en;
  const face = monitor(group, words()[0]);
  const cover = face.material.map;
  const actions = () => ({
    uk:['Наступний кадр','Змінити','Завершити','Скасувати','Завдання','Вийти'],
    en:['Next frame','Switch','End story','Cancel','Tasks','Exit'],
    es:['Siguiente cuadro','Cambiar','Terminar','Cancelar','Tareas','Salir'],
  }[locale()] ?? []);
  const session = storySession(async (item, signal) => {
    const payload = await catalog.load(item.id, {signal});
    const key = logKey(item.id, payload.fingerprint);
    store ??= openQuestStore('story-quest');
    const saved = await (await store).get(key);
    signal.throwIfAborted();
    const relief = await storyRelief(payload, signal);
    const frames = relief.source.model.frames.map(({id},index) => ({id, index}));
    const log = restoreLog(saved, {story:item.id, fingerprint:payload.fingerprint, frames});
    return {...relief, item, key, log};
  }, next => {
    face.material.map = next ? null : cover;
    face.material.color.set(next ? 0x092331 : 0xffffff);
    face.material.needsUpdate = true;
    if (next) face.add(next.root);
  });
  function controls() {
    const current = session.current;
    if (!current) return home();
    const {item,root,index} = current;
    const [,change,end] = actions();
    show(item.title || item.slug, `${index+1} / ${root.children.length}`,
      [change, home], [words()[2], tasks], [end, () => { session.end(); panel.close(); }]);
  }
  function tasks() {
    const current = session.current;
    show(words()[2], current.item.title, [6,controls]);
    for (const id of TASK_IDS) {
      const task = current.log.tasks[id];
      if (task.status !== 'open') continue;
      const button = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = task.auto || task.manual;
      box.disabled = task.auto;
      button.style.cssText = 'display:flex;align-items:center;gap:12px;min-height:44px;font:16px system-ui';
      button.append(box, taskNames[id][locale()] ?? taskNames[id].en);
      panel.insertBefore(button,panel.lastChild);
      box.onchange = async () => {
        const next = tick(current.log,id,box.checked);
        panel.inert = true;
        try {
          await (await store).put(current.key,next);
          current.log = next;
        } catch { box.checked = task.manual; panel.querySelector('p').textContent = words()[12]; }
        finally { panel.inert = false; }
      };
    }
  }

  const catalog = createStoryCatalog({}); // never replace the scene’s active story
  const launch = document.createElement('button');
  launch.id = 'galleryOpen';
  launch.hidden = true;
  const panel = document.createElement('dialog');
  panel.id = 'storyGallery';
  document.body.append(launch, panel);
  let stories = [], index = 0, request, store;
  function show(title, info, ...actions) {
    request?.abort();
    const heading = document.createElement('h2');
    heading.textContent = title;
    const text = document.createElement('p');
    text.textContent = info;
    if (title === words()[0]) {
      const hint = { uk:'Торкнися поза меню, щоб вийти', en:'Tap outside to exit', es:'Toca fuera para salir' };
      text.textContent = [info, hint[locale()] ?? hint.en].filter(Boolean).join(' · ');
    }
    panel.replaceChildren(heading, text);
    for (const [label, action] of actions) {
      const button = document.createElement('button');
      button.textContent = typeof label === 'string' ? label : words()[label];
      button.onclick = action;
      panel.append(button);
    }
    panel.querySelector('button')?.focus();
  }
  function home() {
    show(words()[0], stories.find(s => s.id === selected)?.title ?? '',
      [1, () => browse(1)], [2, () => browse(2)], [3, () => browse(3)]);
  }
  async function browse(mode) {
    const w = words();
    show(w[mode], '…', [6, home]);
    const {signal} = request = new AbortController();
    try {
      if (!stories.length) {
        const result = await catalog.list({signal});
        if (signal.aborted) return;
        stories = result.stories;
        if (!stories.length) return show(w[mode], w[result.errors.length ? 12 : 11], [6, home]);
        index = Math.max(0, stories.findIndex(s => s.id === selected));
      }
      if (mode === 3 && stories.some(s => s.id === selected)) return choose(mode, stories.find(s => s.id === selected));
      card(mode);
    } catch { if (!signal.aborted) show(w[mode], w[12], [6, home]); }
  }
  function card(mode) {
    const item = stories[index];
    show(item.title || item.slug, `${words()[mode]} · ${index+1} / ${stories.length}`,
      [4, () => { index = (index+1)%stories.length; card(mode); }],
      [5, () => choose(mode, item)], [6, home]);
  }
  async function choose(mode, item) {
    selected = item.id;
    const w = words(), title = item.title || item.slug;
    const back = [6, () => card(mode)];
    async function enter(kind) {
      show(title, '…', [actions()[3], () => session.current ? controls() : card(mode)]);
      const {signal} = request = new AbortController();
      try {
        if (!await session.start(item,signal)) return;
        if (kind === 'quests') tasks();
        else panel.close();
      } catch {
        if (!signal.aborted) show(title,w[12],[6, () => session.current ? controls() : card(mode)]);
      }
    }
    if (mode === 1) return show(title, w[1], [10, () => enter('story')], [2, () => choose(2,item)], back);
    show(title, '…', back);
    const {signal} = request = new AbortController();
    try {
      const {fingerprint} = await catalog.load(item.id, {signal});
      store ??= openQuestStore('story-quest');
      const progress = await storyProgress(await store, item.id, fingerprint);
      if (signal.aborted) return;
      const info = progress ? `${w[3]} · ${progress.done}/${progress.total} · ${w[13]}: ${progress.cards}` : w[9];
      show(title, info, [progress ? 8 : 7, () => enter('quests')], [6, home]);
    } catch { if (!signal.aborted) show(title, w[12], back); }
  }
  const advance = document.createElement('button');
  advance.id = 'galleryFrame';
  advance.hidden = true;
  document.body.append(advance);
  advance.onclick = () => {
    const story = session.current;
    if (!story) return;
    const frames = story.root.children;
    frames[story.index].visible = false;
    story.index = (story.index+1)%frames.length;
    frames[story.index].visible = true;
  };
  launch.onclick = () => { controls(); panel.showModal(); };
  panel.oncancel = () => request?.abort();
  panel.onclose = () => { if (!panel.open) request?.abort(); };  panel.onclick = e => {
    const b = panel.getBoundingClientRect();
    if (e.target === panel && (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)) { request?.abort(); panel.close(); }
  };
  panel.onkeydown = e => e.stopPropagation();
  return {
    active: () => panel.open,
    update(state) {
      const [x,z] = state ? local(state.x,state.z) : [0,0];
      const near = state && state.y < 6 && Math.abs(x+39)<5 && z>=-29.3 && z < -16;
      if (launch.hidden !== !near) launch.hidden = !near;
      const story = session.current;
      const caption = story ? story.item.title || story.item.slug : words()[0];
      if (near && launch.textContent !== caption) launch.textContent = caption;
      const visible = near && story && story.root.children.length > 1;
      if (advance.hidden !== !visible) advance.hidden = !visible;
      if (visible) {
        const label = `${actions()[0]} · ${story.index+1}/${story.root.children.length}`;
        if (advance.textContent !== label) advance.textContent = label;
      }
    },
    dispose() { request?.abort(); session.end(); advance.remove(); panel.remove(); launch.remove(); },
  };
}
