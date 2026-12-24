// Only a fully prepared candidate can replace the object owned by the world.
export function storySession(prepare, present) {
  let current = null, revision = 0;
  function replace(next) {
    const old = current;
    present(next);
    current = next;
    old?.dispose();
  }
  return {
    get current() { return current; },
    async start(item, signal) {
      const ticket = ++revision;
      const next = await prepare(item, signal);
      if (ticket !== revision || signal.aborted) { next.dispose(); return false; }
      replace(next);
      return true;
    },
    end() { revision++; replace(null); },
  };
}
