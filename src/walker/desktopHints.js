import { LABELS } from './stick.js';
import es from './i18n/es/desktopHints.js';

const TEXT = {
  uk: { drop: 'Перенестися до камери', help: 'Керування', actions: 'Доступні дії', move: 'Рух', walk: 'Крок', turn: 'Повернутися', look: 'Дивитися вгору / вниз',
    drag: 'Перетягнути мишею', mouseLook: 'Озирнутися', space: 'Пробіл', kite: 'Підняти кайт', pack: 'У рюкзак', unpack: 'Дістати з рюкзака' },
  en: { drop: 'Drop here', help: 'Controls', actions: 'Available actions', move: 'Move', walk: 'Walk', turn: 'Turn', look: 'Look up / down',
    drag: 'Mouse drag', mouseLook: 'Look around', space: 'Space', kite: 'Raise the kite', pack: 'Stow in the backpack', unpack: 'Take out of the backpack' },
};
const textByLocale = { ...TEXT, es };

/** @typedef {{ code: string, name: string }} Shortcut */

function row(key, name, code = '') {
  const item = document.createElement('li');
  if (code) item.dataset.keyCode = code;
  const cap = document.createElement('kbd');
  cap.textContent = key;
  item.append(cap, document.createTextNode(name));
  return item;
}

/** @param {{ mode: () => string, actions: () => Shortcut[], locale: string, toggleCode: string }} options */
export function createDesktopHints({ mode, actions, locale, toggleCode }) {
  const root = document.createElement('aside');
  root.id = 'walkerKeyboard';
  root.hidden = true;
  const contextual = document.createElement('ul');
  contextual.className = 'walker-key-actions';
  const basics = document.createElement('ul');
  basics.className = 'walker-key-basics';
  const help = document.createElement('details');
  const title = document.createElement('summary');
  title.addEventListener('keydown', (event) => { if (event.code === 'Space') event.stopPropagation(); });
  const movement = document.createElement('ul');
  help.append(title, movement);
  root.append(contextual, basics, help);
  document.body.append(root);

  let currentMode = '', currentActions = '';
  const keyName = (code) => code === 'Space' ? textByLocale[locale].space : code.replace(/^Key/, '');
  function update() {
    const state = mode();
    root.hidden = state !== 'eyes' && state !== 'standing';
    if (root.hidden) return;
    const words = textByLocale[locale];
    const labels = LABELS[locale];
    if (state !== currentMode) {
      currentMode = state;
      const walking = state === 'eyes' ? [row('WASD', words.move), row('Shift', words.walk)] : [];
      basics.replaceChildren(...walking, row(keyName(toggleCode), labels[state === 'eyes' ? 'leave' : 'enter'], toggleCode));
    }
    const available = actions();
    const signature = available.map(({ code, name }) => `${code}:${name}`).join(' ');
    if (signature === currentActions) return;
    currentActions = signature;
    contextual.hidden = !available.length;
    contextual.replaceChildren(...available.map(({ code, name }) => row(keyName(code), words[name] ?? labels[name], code)));
  }

  function setLocale(next) {
    locale = next;
    const words = textByLocale[locale];
    root.setAttribute('aria-label', words.help);
    contextual.setAttribute('aria-label', words.actions);
    title.textContent = words.help;
    movement.replaceChildren(row('↑ / ↓', words.move), row('Q / E, ← / →', words.turn), row('R / F', words.look), row(words.drag, words.mouseLook));
    currentMode = '';
    currentActions = '|';
    update();
  }
  setLocale(locale);
  return { update, setLocale };
}
