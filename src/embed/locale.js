export const SCENE_LOCALES = Object.freeze(['uk', 'en', 'es']);

/** The URL takes precedence over the browser language for standalone scenes and embeds. */
export function sceneLocaleOf(requested, browserLanguage) {
  if (SCENE_LOCALES.includes(requested)) return requested;
  const language = (browserLanguage ?? '').toLowerCase();
  if (language.startsWith('uk')) return 'uk';
  if (/^es(?:-|$)/.test(language)) return 'es';
  return 'en';
}
