import { it, expect } from 'vitest';
import { createLog, restoreLog } from '../shared/questLog.js';
import { reflect } from '../src/scene/objects/castle/v4/storyReflection.js';
const scene = {story:'a',fingerprint:'v1'};
it.each([undefined,'carried','west','complete'])('notes do not require a route (%s)', fragment => {
  const log = restoreLog({...createLog(scene),fragment},scene);
  expect(reflect(log,'  ')).toBe(log);
  const saved = reflect(log,' hello ');
  expect(saved.tasks.find).toEqual(log.tasks.find);
  expect(saved.tasks.note.auto).toBe(true);
  expect(restoreLog(saved,scene).cards[0].text).toBe('hello');
  expect(restoreLog(saved,{...scene,fingerprint:'v2'}).cards).toEqual([]);
});
