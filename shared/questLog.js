import { QUEST_LOG_VERSION, TASK_IDS } from './questStore.js';
const freeze = Object.freeze;
/**
 * @param {{ story: string, fingerprint?: string | null, frames?: { id: any, index: number }[] }} scene
 * @returns {any}
 */
export function createLog({ story, fingerprint = null, frames = [] }) {
  return freeze({
    version: QUEST_LOG_VERSION, story, fingerprint,
    frames: frames.map((f) => ({ id: String(f.id), index: f.index })),
    found: [], water: [], sea: false, fates: {},
    tasks: Object.fromEntries(TASK_IDS.map((id) => [id, { manual: false, auto: false, status: 'open' }])),
    cards: [],
  });
}

/**
 * A saved log back, or a fresh one when it is not ours (another version, another story).
 * The frames come from the scene each time: the model is the same (the key has its fingerprint).
 * @param {any} saved @param {{ story: string, fingerprint?: string | null, frames?: { id: any, index: number }[] }} scene
 */
export function restoreLog(saved, scene) {
  const fresh = createLog(scene);
  if (!saved || saved.version !== QUEST_LOG_VERSION || saved.story !== scene.story ||
      (saved.fingerprint ?? null) !== fresh.fingerprint) return fresh;
  const tasks = { ...fresh.tasks };
  for (const id of TASK_IDS) if (saved.tasks?.[id]) tasks[id] = { ...fresh.tasks[id], ...saved.tasks[id] };
  return freeze({ ...fresh, found: [...(saved.found ?? [])], water: [...(saved.water ?? [])], sea: !!saved.sea,
    fates: { ...(saved.fates ?? {}) }, tasks, cards: [...(saved.cards ?? [])],
    frames: fresh.frames.length ? fresh.frames : [...(saved.frames ?? [])] });
}

export const mark = (log, id, patch) => ({ ...log.tasks, [id]: { ...log.tasks[id], ...patch } });
/** The person's own tick (or untick): weighs the same as the fact (§3.2). @param {any} log @param {string} task @param {boolean} [on] */
export function tick(log, task, on = true) {
  if (!TASK_IDS.includes(task)) return log;
  return freeze({ ...log, tasks: mark(log, task, { manual: on }) });
}
