// The scene's contract for products (STORY-QUEST-SPEC §4.4; HANDOFF story-quest QDa): the
// protocol, the closed list of commands, the anchors on a fake island, a step's timeout.
import { describe, expect, it } from 'vitest';
import { CHANNEL, createEmbedServer, EmbedError, until, VERSION } from '../src/embed/protocol.js';
import { ANCHOR, resolveAnchor, shallowPoint } from '../src/embed/anchors.js';
import { createCommands } from '../src/embed/commands.js';
import { sceneLocaleOf } from '../src/embed/locale.js';
import { acceptsParent, parentOrigin } from '../shared/embed-origin.js';

describe('embed parent boundary', () => {
  const location = (origin) => ({ origin: 'https://water.storytilecraft.space', href: 'https://water.storytilecraft.space/?embed&embed-origin=' + encodeURIComponent(origin) });
  it('allows explore, but neither an arbitrary URL origin nor a production loopback', () => {
    expect(parentOrigin(location('https://explore.storytilecraft.space'))).toBe('https://explore.storytilecraft.space');
    expect(parentOrigin(location('https://evil.example'))).toBe(null);
    expect(parentOrigin(location('http://127.0.0.1:8184'))).toBe(null);
    expect(parentOrigin(location('http://127.0.0.1:8184'), { devOrigin: 'http://127.0.0.1:8184' })).toBe('http://127.0.0.1:8184');
    expect(parentOrigin(location('https://explore.storytilecraft.space.evil.example'))).toBe(null);
  });
  it('allows the Workspace hosts exactly, without wildcard', () => {
    for (const origin of ['https://ws.storytilecraft.space', 'https://stc-demo-workspace.onrender.com', 'https://stc-sim-islands.onrender.com', 'https://workspace.stc.test:41834'])
      expect(parentOrigin(location(origin))).toBe(origin);
    expect(parentOrigin(location('http://localhost:41834'))).toBe(null);
    expect(parentOrigin(location('https://workspace.stc.test'))).toBe(null);
  });
  it('requires the exact parent and origin, and is inactive in a standalone tab', () => {
    const parent = {}, target = { parent };
    expect(acceptsParent({ source: parent, origin: 'allowed' }, target, 'allowed')).toBe(true);
    expect(acceptsParent({ source: {}, origin: 'allowed' }, target, 'allowed')).toBe(false);
    expect(acceptsParent({ source: parent, origin: 'evil' }, target, 'allowed')).toBe(false);
    expect(acceptsParent({ source: parent, origin: 'allowed' }, target, null)).toBe(false);
    expect(acceptsParent({ source: parent, origin: 'allowed' }, parent, 'allowed')).toBe(false);
  });
});

const serverWith = (commands) => {
  const sent = [];
  return { sent, server: createEmbedServer({ commands, send: (m) => sent.push(m) }) };
};

describe('embed protocol', () => {
  it('answers hello with the version and the command names', async () => {
    const { sent, server } = serverWith({ 'a.b': () => 1, 'c.d': () => 2 });
    expect(await server.receive({ channel: CHANNEL, type: 'hello' })).toBe(true);
    expect(sent).toEqual([{ channel: CHANNEL, type: 'ready', version: VERSION, commands: ['a.b', 'c.d'] }]);
  });

  it('ignores what is not on its channel', async () => {
    const { sent, server } = serverWith({ x: () => 1 });
    expect(await server.receive({ type: 'hello' })).toBe(false);
    expect(await server.receive('hello')).toBe(false);
    expect(await server.receive({ channel: 'other', type: 'call', id: 1, cmd: 'x' })).toBe(false);
    expect(sent).toEqual([]);
  });

  it('an unknown command is a refusal, not an exception — also for Object.prototype names', async () => {
    const { sent, server } = serverWith({ x: () => 1 });
    await server.receive({ channel: CHANNEL, type: 'call', id: 7, cmd: 'nope' });
    await server.receive({ channel: CHANNEL, type: 'call', id: 8, cmd: 'toString' });
    expect(sent.map((m) => [m.id, m.ok, m.reason])).toEqual([[7, false, 'unknown-command'], [8, false, 'unknown-command']]);
  });

  it('a result carries the value; a refusal carries the reason', async () => {
    const { sent, server } = serverWith({
      ok: (args) => args.n * 2,
      no: () => { throw new EmbedError('not-possible', 'nope'); },
      bug: () => { throw new Error('boom'); },
    });
    await server.receive({ channel: CHANNEL, type: 'call', id: 1, cmd: 'ok', args: { n: 21 } });
    await server.receive({ channel: CHANNEL, type: 'call', id: 2, cmd: 'no' });
    await server.receive({ channel: CHANNEL, type: 'call', id: 3, cmd: 'bug' });
    expect(sent[0]).toMatchObject({ id: 1, ok: true, value: 42 });
    expect(sent[1]).toMatchObject({ id: 2, ok: false, reason: 'not-possible', message: 'nope' });
    expect(sent[2]).toMatchObject({ id: 3, ok: false, reason: 'failed', message: 'boom' });
  });

  it('events go out on the channel', () => {
    const { sent, server } = serverWith({});
    server.emit('raft.sea', { frameId: '2' });
    expect(sent).toEqual([{ channel: CHANNEL, type: 'event', name: 'raft.sea', detail: { frameId: '2' } }]);
  });

  it('until: the value once true, a timeout refusal otherwise', async () => {
    let n = 0;
    await expect(until(() => (++n >= 3 ? 'there' : null), 1000, 'n', 1)).resolves.toBe('there');
    await expect(until(() => false, 20, 'never', 5)).rejects.toMatchObject({ reason: 'timeout' });
  });
});

// a round island 100 m in radius, sloping 0.1 down from its 10 m top; the field 300 m out on +x
const island = {
  ground: (x, z) => ({ height: 10 - Math.hypot(x, z) * 0.1 }),
  spawn: () => ({ x: 95, z: 0, yaw: Math.PI / 2 }),
  center: () => ({ x: 300, z: 0 }),
  frames: () => [{ index: 0, id: 'a', x: 300, z: 0 }, { index: 1, id: 'b', x: 310, z: 5 }],
  decks: () => [{ id: 'a', x: 300, z: 0, ux: 0, uz: 1, hu: 4, hv: 3 }],
};

describe('embed anchors', () => {
  it('shallow: the last step before the wading line on the field side, facing out', () => {
    const p = shallowPoint(island);
    const h = island.ground(p.x, p.z).height;
    expect(h).toBeGreaterThanOrEqual(ANCHOR.wade);
    expect(island.ground(p.x + ANCHOR.step, p.z).height).toBeLessThan(ANCHOR.wade);
    expect(p.z).toBe(0);
    expect(p.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('open-sea: the field\'s bearing, past the shore map and the bed', () => {
    const p = resolveAnchor('open-sea', island);
    expect([p.x, p.z]).toEqual([ANCHOR.openSea, 0]);
    expect(ANCHOR.openSea).toBeGreaterThan(1200);
  });

  it('frame / over / beside by the frame index; beside clears both rims by 6 m', () => {
    expect(resolveAnchor('frame:1', island)).toEqual({ x: 310, z: 5 });
    expect(resolveAnchor('over:0', island)).toEqual({ x: 300, z: 0 });
    const p = resolveAnchor('beside:0', island, { deck: { hu: 2 } });
    expect([p.x, p.z]).toEqual([300, 4 + 2 + ANCHOR.beside]);
  });

  it('refusals: unknown anchor, unknown frame, a frame not on the water', () => {
    expect(() => resolveAnchor('moon', island)).toThrow(expect.objectContaining({ reason: 'unknown-anchor' }));
    expect(() => resolveAnchor('frame:9', island)).toThrow(expect.objectContaining({ reason: 'unknown-frame' }));
    expect(() => resolveAnchor('beside:1', island)).toThrow(expect.objectContaining({ reason: 'not-on-water' }));
  });
});

describe('embed commands', () => {
  const world = (over = {}) => ({ ...island, host: null, raft: null, fates: null, minis: null,
    ready: () => true, failed: () => null, story: () => 'test/x', hints: () => ({}), ...over });

  it('the list is closed: the cards\' steps Q2a–Q5b and the weather, nothing else', () => {
    expect(Object.keys(createCommands(world())).sort()).toEqual([
      'catalog.list', 'catalog.read',
      'fate.give', 'fate.keep', 'fate.undo', 'fly.land', 'fly.takeOff', 'fly.to', 'kite.set',
      'minis.hydrate', 'minis.lift', 'minis.put', 'minis.stow', 'minis.take', 'minis.unpack', 'mood.quiet', 'mood.set', 'raft.board', 'raft.moveTo',
      'scene.locale', 'scene.tech', 'state.read', 'story.load',
      'swim.dive', 'swim.in', 'swim.rise', 'walker.eyes', 'walker.look', 'walker.place', 'walker.shore']);
    expect(Object.isFrozen(createCommands(world()))).toBe(true);
  });

  it('a step whose state does not come refuses with timeout', async () => {
    const c = createCommands(world({ ready: () => false }), { wait: { ready: 30 } });
    await expect(c['walker.place']({})).rejects.toMatchObject({ reason: 'timeout' });
  });

  it('a story that failed refuses with story-failed', async () => {
    const c = createCommands(world({ ready: () => false, failed: () => 'network' }));
    await expect(c['raft.board']({ frame: 0 })).rejects.toMatchObject({ reason: 'story-failed' });
  });

  it('bad args are refused before the scene is touched', async () => {
    const c = createCommands(world({ fates: { give: () => { throw new Error('touched'); } } }));
    await expect(c['fate.give']({ frame: 0, kind: 'burn' })).rejects.toMatchObject({ reason: 'bad-args' });
    await expect(c['mood.set']({ v: 2, a: 0 })).rejects.toMatchObject({ reason: 'bad-args' });
  });

  it('catalog.list: plain stories by folder; a catalog down is a catalog-failed refusal', async () => {
    const seen = [];
    const catalog = { list: async (o) => { seen.push(o); return { fallback: false, errors: [{ folder: 'b', code: 'network', message: 'x' }],
      stories: [{ id: 'a/s', folder: 'a', slug: 's', title: 'S', credit: 'Ann', frameCount: 3, sizeBytes: 9 }] }; } };
    const c = createCommands(world({ catalog, ready: () => false }));
    await expect(c['catalog.list']({ local: true })).resolves.toEqual({ fallback: false, errors: [{ folder: 'b', code: 'network' }],
      stories: [{ id: 'a/s', folder: 'a', slug: 's', title: 'S', credit: 'Ann', frameCount: 3 }] });
    expect(seen).toEqual([{ local: true }]);
    const down = createCommands(world({ catalog: { list: async () => { throw Object.assign(new Error('down'), { code: 'network' }); } } }));
    await expect(down['catalog.list']({})).rejects.toMatchObject({ reason: 'catalog-failed' });
  });

  it('story.load: the ack carries the SHA-256 of the bytes received; the scene gets the same bytes', async () => {
    const bytes = new TextEncoder().encode('{"layers":[{"tiles":[]}]}');
    const got = [];
    const c = createCommands(world({ loadStory: async (b) => { got.push(b); }, story: () => 'bytes', fingerprint: () => 'fnv1a-x' }));
    const ack = await c['story.load']({ bytes: bytes.buffer });
    const expected = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
    expect(ack).toMatchObject({ sha256: expected, story: 'bytes', fingerprint: 'fnv1a-x' });
    expect(Array.from(got[0])).toEqual(Array.from(bytes));
  });

  it('story.load: no bytes is bad-args before the scene is touched; a story the scene refuses is story-failed', async () => {
    const touched = createCommands(world({ loadStory: async () => { throw new Error('touched'); } }));
    for (const bytes of [undefined, 'text', new Uint8Array(0), { length: 3 }])
      await expect(touched['story.load']({ bytes })).rejects.toMatchObject({ reason: 'bad-args' });
    const refused = createCommands(world({ loadStory: async () => { throw Object.assign(new Error('bad'), { code: 'invalid' }); } }));
    await expect(refused['story.load']({ bytes: new Uint8Array([123]) })).rejects.toMatchObject({ reason: 'story-failed' });
  });

  it('catalog.read: the state and the error code as plain data', async () => {
    const catalog = { state: 'failed', story: { id: 'a/s' }, error: { code: 'not-found', message: 'gone' } };
    await expect(createCommands(world({ catalog }))['catalog.read']({}))
      .resolves.toEqual({ state: 'failed', story: 'a/s', error: { code: 'not-found', message: 'gone' } });
  });

  it('scene.tech: toggles only what differs, answers the panels and the rate', async () => {
    const tech = { controls: false, fps: true, toggle(name) { this[name] = !this[name]; } };
    const c = createCommands(world({ tech, fps: () => 59.6 }));
    await expect(c['scene.tech']({ controls: true, fps: true })).resolves.toEqual({ controls: true, fps: true, rate: 60 });
    await expect(c['scene.tech']({})).resolves.toEqual({ controls: true, fps: true, rate: 60 });
  });

  it('scene.locale: supported languages reach the scene, anything else is refused untouched', async () => {
    const seen = [];
    const c = createCommands(world({ setLocale: (l) => { seen.push(l); return l; } }));
    for (const locale of ['en', 'uk', 'es']) await expect(c['scene.locale']({ locale })).resolves.toEqual({ locale });
    await expect(c['scene.locale']({ locale: 'de' })).rejects.toMatchObject({ reason: 'bad-args' });
    expect(seen).toEqual(['en', 'uk', 'es']);
  });

  it('scene language: URL before browser, and English as the fallback', () => {
    expect(sceneLocaleOf('es', 'en-US')).toBe('es');
    expect(sceneLocaleOf('en', 'es-MX')).toBe('en');
    expect(sceneLocaleOf(null, 'es-MX')).toBe('es');
    expect(sceneLocaleOf(null, 'uk-UA')).toBe('uk');
    expect(sceneLocaleOf('de', 'est')).toBe('en');
  });

  it('the backpack: stow with empty hands and unpack of one not packed are refused', async () => {
    const item = { frameId: 'a', state: 'ground' };
    const minis = { active: true, get: () => item, stow: () => null, unpack: () => null, packed: [] };
    const c = createCommands(world({ minis }));
    await expect(c['minis.stow']({})).rejects.toMatchObject({ reason: 'not-possible' });
    await expect(c['minis.unpack']({ frame: 0 })).rejects.toMatchObject({ reason: 'not-possible' });
    await expect(createCommands(world())['minis.stow']({})).rejects.toMatchObject({ reason: 'no-miniature' });
  });

  it('minis.lift: only a frame on the water, a deck, not the one underfoot; minis.put: something in the hands', async () => {
    const lifted = [];
    const host = (deck) => ({ mode: 'eyes', state: { deck } });
    const item = { frameId: 'f0', state: 'water' };
    const frames = () => [{ index: 0, id: 'f0', x: 0, z: 0 }];
    const minis = { active: true, get: () => item, carried: null, lift: (id) => { lifted.push(id); return item; } };
    const base = { minis, frames };
    const on = createCommands(world({ ...base, decks: () => [{ id: 'f0' }], ensureHost: async () => host({ id: 'f0' }) }));
    await expect(on['minis.lift']({ frame: 0 })).rejects.toMatchObject({ reason: 'not-possible' });
    const fated = createCommands(world({ ...base, decks: () => [], ensureHost: async () => host(null) }));
    await expect(fated['minis.lift']({ frame: 0 })).rejects.toMatchObject({ reason: 'not-on-water' });
    item.state = 'ground';
    await expect(fated['minis.lift']({ frame: 0 })).rejects.toMatchObject({ reason: 'not-possible' });
    expect(lifted).toEqual([]);
    await expect(fated['minis.put']({})).rejects.toMatchObject({ reason: 'not-possible' });
  });

  it('a frame that is not a deck cannot be boarded', async () => {
    const host = { mode: 'eyes', state: {}, walker: { board: () => { throw new Error('touched'); } } };
    const c = createCommands(world({ ensureHost: async () => host }));
    await expect(c['raft.board']({ frame: 1 })).rejects.toMatchObject({ reason: 'not-on-water' });
  });
});
