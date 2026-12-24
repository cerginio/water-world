import { expect, it, vi } from 'vitest';
import { storySession } from '../src/scene/objects/castle/v4/storySession.js';

const item = () => ({dispose: vi.fn()});
it('keeps A until B is ready; failed and cancelled candidates never replace it', async () => {
  const a=item(), b=item(), cancel=new AbortController(), live=new AbortController();
  const present=vi.fn(), session=storySession(async value => value, present);
  await session.start(a,live.signal);
  await expect(session.start(Promise.reject(Error('offline')),live.signal)).rejects.toThrow('offline');
  const loading=session.start(b,cancel.signal);
  cancel.abort();
  expect(await loading).toBe(false);
  expect(b.dispose).toHaveBeenCalledOnce();
  expect(session.current).toBe(a);
  expect(a.dispose).not.toHaveBeenCalled();
  expect(present).toHaveBeenCalledTimes(1);
});
it('drops stale results after switching or leaving and releases each resource once', async () => {
  const a=item(), b=item(), c=item(), late=item(), signal=new AbortController().signal;
  const session=storySession(async value => value, vi.fn());
  await session.start(a,signal);
  const pending=session.start(b,signal);
  const latest=session.start(c,signal);
  expect(session.current).toBe(a);
  await Promise.all([pending,latest]);
  expect(session.current).toBe(c);
  const leaving=session.start(late,signal);
  session.end(); await leaving; session.end();
  expect(session.current).toBeNull();
  for(const entry of [a,b,c,late]) expect(entry.dispose).toHaveBeenCalledOnce();
});
