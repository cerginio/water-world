import * as THREE from 'three';
import { reflect } from './storyReflection.js';
import { local } from './plan.js';
import { storyActions } from './storyActions.js';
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

export function mountGallery(group, locale, selected, renderer) {
  const words = () => labels[locale()] ?? labels.en;
  const face = monitor(group, words()[0]);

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
    face.material = next ? paper : original;
    if (next) { next.root.position.z = -2; draw(next); }
  });
  // Resolve fine strokes before the world pass; boost only uncovered paper, not the ink.
  const original = face.material;
  const target = new THREE.WebGLRenderTarget(1536,768, {samples:4, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter});
  const camera = new THREE.OrthographicCamera(-4,4,2,-2,.1,4);

  const paper = new THREE.ShaderMaterial({
    uniforms:{ sheet:{value:target.texture} },
    vertexShader:`varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D sheet; varying vec2 v;
      void main(){vec4 ink=texture2D(sheet,v); float bg=pow(max(0.,1.-ink.a),12.);
        gl_FragColor=vec4(ink.rgb/max(.001,ink.a)*3.+vec3(32.*bg),1.);}`,
  });
  function draw(story) {
    const old = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0,0);
      renderer.clear();
      renderer.render(story.root,camera);
    } finally {
      renderer.setRenderTarget(old);
      renderer.setClearColor(color,alpha);
    }
  }
  const reflection = () => ({
    uk:['Що відгукнулося в цій історії?', 'Зберегти думку', 'Мої думки'],
    en:['What stayed with you from this story?', 'Save thought', 'My thoughts'],
    es:['¿Qué te dejó esta historia?', 'Guardar reflexión', 'Mis reflexiones'],
  }[locale()]);
  function controls() {
    const current = session.current;
    if (!current) return home();
    const {item,root,index} = current;
    const [,change,end] = actions();
    show(item.title || item.slug, `${index+1} / ${root.children.length}`,
      [change, home, "switch"], [2, () => tasks()], [end, () => { session.end(); panel.close(); }, "end"]);
  }
  function tasks(portable = false) {
    const current = session.current;
    const context = storyActions(position,current);
    const back = portable ? [actions()[5], () => panel.close()] : [6,controls];
    const extra = context.inspect ? [[searchLabel(),inspect]] : [];
    const heading = () => `${words()[2]} · ${storyActions(position,current).progress}`;
    show(heading(),current.item.title,[reflection()[2], () => notes(portable),'notes'],...extra,back);
    const first = panel.querySelector('button');
    for (const id of TASK_IDS) {
      const task = current.log.tasks[id];
      if (task.status !== 'open') continue;
      const row = document.createElement('label');
      row.className = 'quest-row';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = task.auto || task.manual;
      box.disabled = task.auto;
      row.append(box, taskNames[id][locale()] ?? taskNames[id].en);
      first.before(row);
      box.onchange = async () => {
        panel.inert = true;
        try {
          const next = tick(current.log,id,box.checked);
          await (await store).put(current.key,next);
          current.log = next;
          panel.querySelector('h2').textContent = heading();
        } catch { box.checked = task.manual; panel.querySelector('p').textContent = words()[12]; }
        finally { panel.inert = false; }
      };
    }
  }
  function notes(portable) {
    const current = session.current;
    const [prompt,save,label] = reflection();
    const input = document.createElement('textarea');
    input.rows = 3;
    input.setAttribute('aria-label',prompt);
    async function record() {
      if (panel.inert || current !== session.current || !input.value.trim()) return;
      panel.inert = true;
      try {
        const next = reflect(current.log,input.value);
        await (await store).put(current.key,next);
        current.log = next;
        notes(portable);
      } catch { panel.querySelector('p').textContent = words()[12]; }
      finally { panel.inert = false; }
    }
    show(`${label} · ${current.item.title}`,prompt,[save,record,'primary'],[6,()=>tasks(portable)]);
    const button = panel.querySelector('button');
    button.className = 'primary';
    button.disabled = true;
    input.oninput = () => { button.disabled = !input.value.trim(); };
    button.before(input);
    for (const card of [...current.log.cards].reverse()) {
      const note = document.createElement('blockquote');
      note.textContent = card.text;
      panel.append(note);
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
  function show(title, info, ...items) {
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
    for (const [label, action, style] of items) {
      const button = document.createElement('button');
      button.textContent = typeof label === 'string' ? label : words()[label];
      const kinds = {1:'stories',2:'quests',3:'progress',4:'next',5:'primary',6:'back',7:'primary',8:'primary',10:'primary'};
      button.className = style ?? kinds[label] ?? (label === searchLabel() ? 'frames' : 'back');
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
  const bar = document.createElement('section');
  bar.id = 'galleryBar';
  const title = document.createElement('strong');
  const previous = document.createElement('button');
  const count = document.createElement('span');
  previous.textContent = '◀';
  advance.textContent = '▶';
  bar.append(title, previous, count, advance, launch);
  document.body.append(bar);
  previous.onclick = () => invoke('frame', () => select(session.current.index-1));
  const journal = document.createElement('button');
  journal.id = 'storyJournal';
  journal.hidden = true;
  document.body.append(journal);
  let position = null;
  const available = () => storyActions(position, session.current, panel.open || panel.inert);
  const searchLabel = () => ({uk:'Оглянути кадри', en:'Inspect frames', es:'Examinar cuadros'}[locale()]);
  function select(index) {
    const story = session.current;
    const frames = story.root.children;
    frames[story.index].visible = false;
    story.index = (index + frames.length) % frames.length;
    frames[story.index].visible = true;
    draw(story);
  }
  function inspect() {
    const story = session.current;
    if (!storyActions(position,story).inspect) return;
    show(searchLabel(), story.item.title, [6, () => tasks(true)]);
    const grid = document.createElement('div');
    grid.className = 'story-grid';
    story.root.children.forEach((_, i) => {
      const button = document.createElement('button');
      button.textContent = String(i+1);
      button.setAttribute('aria-pressed', String(i === story.index));
      button.onclick = () => { select(i); panel.close(); };
      grid.append(button);
    });
    panel.insertBefore(grid,panel.lastChild);
  }
  /** @type {Array<[HTMLButtonElement, string, string, () => void]>} */
  const bindings = [
    [launch, 'monitor', 'M', controls],
    [advance, 'frame', 'N', () => select(session.current.index+1)],
    [journal, 'journal', 'J', () => tasks(true)],
  ];
  function invoke(name, action) {
    if (!available()[name] || document.querySelector('dialog[open]')) return false;
    action();
    if (name !== 'frame') panel.showModal();
    return true;
  }
  for (const [button,name,key,action] of bindings) {
    button.setAttribute('aria-keyshortcuts',key);
    button.onclick = () => invoke(name,action);
  }
  function keydown(e) {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
      e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]')) return;
    for (const [,name,key,action] of bindings) {
      if (e.code === 'Key'+key && invoke(name,action)) e.preventDefault();
    }
  }
  window.addEventListener('keydown',keydown);
  panel.oncancel = e => panel.inert ? e.preventDefault() : request?.abort();
  panel.onclose = () => { if (!panel.open) request?.abort(); };
  panel.onclick = e => {
    if (panel.inert) return;
    const b = panel.getBoundingClientRect();
    if (e.target === panel && (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)) { request?.abort(); panel.close(); }
  };
  panel.onkeydown = e => e.stopPropagation();
  return {
    active: () => panel.open,
    update(state) {
      if (state) {
        const [x,z] = local(state.x,state.z);
        position = {x,z,y:state.y};
      } else position = null;
      const a = available(), story = session.current;

      const stick = document.getElementById('walkerControls');
      if (stick && journal.parentElement !== stick) stick.append(journal);
      bar.hidden = !a.monitor;
      title.hidden = !story;
      previous.hidden = !a.frame;
      count.hidden = !a.frame;
      const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
      if (a.monitor && story) {
        set(title, story.item.title || story.item.slug);
        set(count, `${story.index+1}/${story.root.children.length}`);
        const prev = {uk:'Попередній кадр',en:'Previous frame',es:'Cuadro anterior'}[locale()];
        if (previous.ariaLabel !== prev) previous.ariaLabel = prev;
        if (advance.ariaLabel !== actions()[0]) advance.ariaLabel = actions()[0];
      }
      for (const [button,name,key] of bindings) {
        if (button.hidden !== !a[name]) button.hidden = !a[name];
        if (!a[name] || name === 'frame') continue;
        let text;
        if (name === 'monitor') text = story ? `☰ ${words()[1]}` : words()[0];
        else {
          text = `📖 ${actions()[4]} · ${a.progress}`;
        }
        if (!stick) text = `${key} · ${text}`;
        if (button.textContent !== text) button.textContent = text;
      }
    },
    dispose() {
      window.removeEventListener('keydown',keydown);

      request?.abort(); session.end(); target.dispose(); paper.dispose(); original.map.dispose(); original.dispose(); face.geometry.dispose(); face.removeFromParent(); journal.remove(); bar.remove(); panel.remove();
    },
  };
}
