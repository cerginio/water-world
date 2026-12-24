import { expect, it } from 'vitest';
import { createLog, tick, logKey } from '../products/shared/quests.js';
import { memoryStore, storyProgress } from '../shared/questStore.js';

it('reads product ticks only for the selected story and current fingerprint', async () => {
  const store = memoryStore();
  const log = tick(createLog({story:'a', fingerprint:'v1'}), 'find');
  await store.put(logKey('a','v1'), log);
  expect(await storyProgress(store,'a','v1')).toEqual({done:1,total:5,cards:0});
  expect(await storyProgress(store,'b','v1')).toBeNull();
  expect(await storyProgress(store,'a','v2')).toBeNull();
});
