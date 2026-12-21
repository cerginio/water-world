import { SPACES, footprint, inPoly } from './plan.js';

const zones = SPACES.map(s => ({ ...s, polygon:footprint(s) }));
const STILL_RADIUS_M = .15;
const MIN_STOP_MS = 5000;

// Ноги, а не камера: не зараховуємо простір під мостом чи над гравцем.
// Для багаторівневих просторів без окремих полігонів рівнів діє тільки основна підлога.
export function studySpaceAt([x,y,z]) {
  let nearest = null, height = .55;
  for (const s of zones) {
    const dy = Math.abs(y - s.y);
    if (dy < height && inPoly(x,z,s.polygon)) { nearest = s; height = dy; }
  }
  return nearest?.id ?? null;
}

// Усі мітки часу — цілі мс від старту. Додаток зберігає тільки події, не траєкторію.
export function createStudy(start) {
  let current = null, lastRoom = null, still = null;
  const visited = new Set(), found = new Set(), events = [];
  const hidden = new Set(zones.filter(s => s.hidden).map(s => s.id));
  const elapsed = now => Math.round(Math.max(0, now - start));
  const closeStop = atMs => {
    if (still && atMs - still.atMs > MIN_STOP_MS) {
      events.push({ type:'stop', atMs:still.atMs, durationMs:atMs-still.atMs, space:still.space });
    }
    still = null;
  };
  return {
    sample(now, feet, grounded) {
      const atMs = elapsed(now), space = studySpaceAt(feet);
      if (space !== current) {
        closeStop(atMs);
        current = space;
        if (space && space !== lastRoom) {
          events.push({ type:visited.has(space) ? 'return' : 'visit', atMs, space });
          visited.add(space);
        }
        if (space && hidden.has(space) && !found.has(space)) {
          events.push({ type:'discovery', atMs, space });
          found.add(space);
        }
        if (space) lastRoom = space;
      }
      if (!grounded) { closeStop(atMs); return; }
      if (still && Math.hypot(...feet.map((v,i) => v - still.feet[i])) > STILL_RADIUS_M) closeStop(atMs);
      still ??= { atMs, space, feet:[...feet] };
    },
    interrupt(now, reason) {
      const atMs = elapsed(now);
      closeStop(atMs);
      events.push({ type:reason, atMs });
      current = null;
      if (reason === 'respawn') lastRoom = null;
    },
    finish(now) {
      const durationMs = elapsed(now);
      closeStop(durationMs);
      return { schemaVersion:1, durationMs, hiddenSpacesFound:[...found], events:[...events].sort((a,b) => a.atMs-b.atMs) };
    },
  };
}
