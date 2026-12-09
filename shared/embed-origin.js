// Хости вбудовування: explore і Workspace (прод, демо, sim, локальний стенд); дзеркало RELEASE_HOST_ORIGINS js-games.
export const HOST_ORIGINS = Object.freeze([
  'https://explore.storytilecraft.space',
  'https://ws.storytilecraft.space',
  'https://stc-demo-workspace.onrender.com',
  'https://stc-sim-islands.onrender.com',
  'https://workspace.stc.test:41834',
]);

// Origin з URL лише звужує allowlist, але не надає дозволу.
export function parentOrigin(location, { devOrigin = null } = {}) {
  const requested = new URL(location.href).searchParams.get('embed-origin');
  if (!requested) return location.origin;
  const allowed = [...HOST_ORIGINS, location.origin];
  if (devOrigin) allowed.push(devOrigin);
  return allowed.includes(requested) ? requested : null;
}

export function acceptsParent(event, target, origin) {
  return !!origin && target.parent !== target && event.source === target.parent && event.origin === origin;
}
