import { Raycaster, Vector3 } from 'three';

/** @typedef {{type:'start'|'frame'|'end', route:string, elapsed:number, mark?:string, completed?:boolean}} TourEvent */
/** @param {{rig:import('../../cameraRig.js').CameraRig, group:import('three').Group, canvas:HTMLCanvasElement, blockers?:import('three').Object3D[]}} options */
export function createCastleTours({ rig, group, canvas, blockers = [] }) {
  /** @type {Map<string,import('./tourRoutes.js').TourRoute>} */
  const routes = new Map();
  /** @type {{spec:import('./tourRoutes.js').TourTrigger, button:HTMLButtonElement, checkedAt:number, occluded:boolean}[]} */
  const triggers = [];
  /** @type {Set<(event:TourEvent)=>void>} */
  const observers = new Set();
  /** @type {{route:import('./tourRoutes.js').TourRoute, elapsed:number, next:number, mark?:string, completed:boolean, first:boolean}|null} */
  let run = null;
  let disposed = false;
  const pose = { position: new Vector3(), target: new Vector3() };
  const world = new Vector3(), screen = new Vector3(), direction = new Vector3(), localEye = new Vector3();
  const caster = new Raycaster();
  const occluders = [group, ...blockers];
  const ui = document.createElement('div');
  ui.className = 'castle-tour-ui';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'castle-tour-stop';
  cancel.textContent = '×';
  cancel.hidden = true;
  cancel.setAttribute('aria-label', 'Stop flyover');
  cancel.onclick = () => rig.stopTrace();
  ui.append(cancel);
  document.body.append(ui);
  const keys = new AbortController();
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && run) { e.preventDefault(); rig.stopTrace(); }
  }, { signal: keys.signal });

  /** @param {TourEvent} event */
  function emit(event) { for (const observer of observers) observer(event); }

  /** @param {string} id */
  function play(id) {
    const route = routes.get(id);
    if (!route || disposed || run) return false;
    const state = { route, elapsed: 0, next: 0, mark: undefined, completed: false, first: true };
    run = state;
    for (const { button } of triggers) button.hidden = true;
    cancel.hidden = false;
    rig.startTrace(dt => {
      const mark = route.marks[state.next];
      const next = state.first ? 0 : Math.min(state.elapsed + dt, route.duration);
      state.first = false;
      if (mark && mark.at <= next) {
        state.elapsed = mark.at;
        state.mark = mark.id;
        state.next++;
      } else state.elapsed = next;
      route.sample(state.elapsed, pose);
      group.localToWorld(pose.position);
      group.localToWorld(pose.target);
      return pose;
    }, () => {
      run = null;
      cancel.hidden = true;
      emit({ type: 'end', route: id, elapsed: state.elapsed, completed: state.completed });
    }, { clamp: route.clamp });
    emit({ type: 'start', route: id, elapsed: 0 });
    return true;
  }

  function updateButtons() {
    const rect = canvas.getBoundingClientRect();
    const eye = rig.camera.position;
    const now = performance.now();
    group.worldToLocal(localEye.copy(eye));
    for (const trigger of triggers) {
      const { spec, button } = trigger;
      const distance = localEye.distanceTo(spec.anchor);
      if (distance > (spec.range ?? 35) || (spec.front && direction.subVectors(localEye, spec.anchor).dot(spec.front) <= 0)) {
        button.hidden = true; trigger.checkedAt = -Infinity; continue;
      }
      group.localToWorld(world.copy(spec.anchor));
      screen.copy(world).project(rig.camera);
      if (Math.abs(screen.x) >= 1 || Math.abs(screen.y) >= 1 || Math.abs(screen.z) >= 1) {
        button.hidden = true; trigger.checkedAt = -Infinity; continue;
      }
      if (now - trigger.checkedAt >= 150) {
        caster.set(eye, direction.subVectors(world, eye).normalize());
        caster.far = Math.max(0, distance - .12);
        trigger.occluded = caster.intersectObjects(occluders, true).length > 0;
        trigger.checkedAt = now;
      }
      button.hidden = trigger.occluded;
      if (!button.hidden) {
        button.style.left = `${rect.left + (.5 + screen.x / 2) * rect.width}px`;
        button.style.top = `${rect.top + (.5 - screen.y / 2) * rect.height}px`;
      }
    }
  }

  return {
    get playing() { return run !== null; },
    /** @param {import('./tourRoutes.js').TourRoute} route */
    addRoute(route) {
      if (routes.has(route.id) || !Number.isFinite(route.duration) || route.duration <= 0 || route.marks.some((m, i) =>
        !Number.isFinite(m.at) || m.at < 0 || m.at > route.duration || (i > 0 && m.at <= route.marks[i - 1].at))) {
        throw new Error(`Invalid or duplicate camera route: ${route.id}`);
      }
      routes.set(route.id, route);
    },
    /** @param {import('./tourRoutes.js').TourTrigger} spec */
    addTrigger(spec) {
      if (!routes.has(spec.route) || triggers.some(t => t.spec.id === spec.id)) throw new Error(`Invalid camera trigger: ${spec.id}`);
      const button = document.createElement('button');
      button.className = 'castle-tour-trigger';
      button.type = 'button';
      button.dataset.castleTour = spec.id;
      button.textContent = spec.label;
      button.hidden = true;
      button.onclick = () => play(spec.route);
      ui.append(button);
      triggers.push({ spec, button, checkedAt: -Infinity, occluded: false });
      return button;
    },
    play,
    /** @param {(event:TourEvent)=>void} observer */
    observe(observer) { observers.add(observer); return () => observers.delete(observer); },
    afterRender() {
      if (!run) { if (triggers.length) updateButtons(); return; }
      const state = run;
      const mark = state.mark;
      state.mark = undefined;
      emit({ type: 'frame', route: state.route.id, elapsed: state.elapsed, mark });
      if (run === state && state.elapsed >= state.route.duration) {
        state.completed = true;
        rig.stopTrace();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (run) rig.stopTrace();
      observers.clear();
      routes.clear();
      triggers.length = 0;
      keys.abort();
      ui.remove();
    },
  };
}
