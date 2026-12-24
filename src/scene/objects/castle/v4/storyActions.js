import { TASK_IDS } from '../../../../../shared/questStore.js';

// Palace coordinates. The journal travels with the walker; the screen does not.
export function storyActions(position, story, busy = false) {
  const ready = !!position && !busy;
  const monitor = ready && position.y < 6 && Math.abs(position.x + 39) < 5 &&
    position.z >= -29.3 && position.z < -16;
  const journal = ready && !!story;
  const frame = monitor && journal && story.root.children.length > 1;
  const done = id => story.log.tasks[id].manual || story.log.tasks[id].auto;
  const step = story && TASK_IDS.find(id => story.log.tasks[id].status === 'open' && !done(id));
  return { monitor, journal, frame, step, inspect: frame && step === 'find',
    progress: story ? `${TASK_IDS.filter(done).length}/${TASK_IDS.length}` : '' };
}
