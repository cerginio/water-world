# scene-environment

Небо, сонце, хмари й запечений куб оточення для будь-якого хоста на `three`
(0.186). Джерело — Ultra-Water `src/environment/`; спека —
`SCENE-ENVIRONMENT-SPEC.md` (§5). Версія — `ENVIRONMENT_VERSION` в `index.js`.

## Межа

- Імпортує лише `three` і файли цієї папки. Без DOM (крім `ui/`), без RAF,
  без камери. Тік дає хост.
- `renderer.toneMapping` модуль не чіпає.
- Світло й тіні — хоста: модуль дає напрямок і колір сонця та подію
  `sun-changed`.

| файл | що |
|---|---|
| `index.js` | єдиний вхід: `createEnvironment`, реекспорт `mood.js`, `ldr.js`, `measure.js` |
| `atmosphere.js`, `sun.js`, `clouds.js` | LUT атмосфери, сонце, шар хмар (GLSL) |
| `skyBake.js`, `skyBackground.js`, `fullscreen.js` | куб неба, тло, повноекранний прохід |
| `state.js` | τ-згладжування параметрів неба |
| `ldr.js` | світло й експозиція для хоста без HDR (`output: 'ldr'`) |
| `mood.js` | карта настрою `MOOD_MAP_V1` + `sampleMood`, крива сонця `SUN_PATH_V1` + `sunAt` |
| `measure.js` | заміри вартості кроків неба (`measureEnvironment`) |
| `ui/moodPad.js` + `ui/moodPad.css` | віджет «вікно погоди» — окремий вхід, чистий DOM |

## Створення

```js
import { createEnvironment, sampleMood, sunAt, MOOD_MAP_V1, SUN_PATH_V1 } from './environment/index.js';

const env = createEnvironment(renderer, {
  output: 'ldr',          // 'hdr' (за замовчуванням, Ultra-Water) | 'ldr' (sRGB, NoToneMapping)
  cubeSize: 256,          // куб неба; Ultra-Water 1024
  envSize: 64,            // куб, з якого PMREM для IBL; менше 64 не дешевше
  background: 'gradient', // 'gradient' (за замовчуванням для ldr) | 'sky' — хмари й диск сонця
  // lowerHemisphere: 'ground' для ldr, 'sea' для hdr
});
```

## Контракт

- **Ідентичність стала.** `env.cube`, `env.envMap`, `env.sun.direction`,
  `env.sun.color`, `env.background` створюються раз і пишуться на місці —
  матеріали можуть тримати їх у uniform-ах.
- **Один writer параметрів.** Хост міняє небо лише через
  `env.setState(next, { tau })` (плавно, τ у секундах, 95 % за 3τ) або
  `env.set(next)` (одразу). `env.params` — лише читати. Ключі:
  `elevation`, `azimuth`, `turbidity`, `rayleigh`, `cloudCoverage`,
  `sunIntensity`, `cloudSpeed`.
- **Тік.** Хост кличе `env.update(dt)` у своєму кадрі, поки `env.active`;
  повертає `{ sunChanged, cubeChanged, moving, faces, pmrem, drift }`. У русі
  куб перепікається по грані за кадр, IBL — після кожних шести граней; після
  `set()` усе в одному `update`.
- **Дрейф хмар — лише з тлом `'sky'`.** З `'gradient'` хмари стоять при
  будь-якому `cloudSpeed`, куб перепікається лише на зміну стану, у спокої
  `env.active === false`; `cloudCoverage` далі сіріє градієнт і світло.
- **Подія** `env.on('sun-changed', fn)` → функція відписки.
- **Втрата контексту:** на `webglcontextrestored` — `env.restoreContext()`
  (наступний `update` перепікає все). Кликати не з мікрозадачі обробника
  `webglcontextlost`, а через `setTimeout`.
- `env.dispose()` звільняє цілі, PMREM, тло.

## Хост LDR (three)

```js
scene.add(env.background);                 // тло робить свою експозицію й AgX
scene.environment = null;                  // або env.envMap — див. «Обмеження»
env.set({ ...sampleMood(MOOD_MAP_V1, v, a).sky, ...sunAt(SUN_PATH_V1, t) });

env.on('sun-changed', () => {
  const l = env.ldrLights();               // пишеться на місці; дорівнює світлу three у ясний полудень
  hemi.color.copy(l.hemisphere.sky); hemi.groundColor.copy(l.hemisphere.ground);
  hemi.intensity = scene.environment ? 0 : l.hemisphere.intensity;   // IBL замінює півсферу
  sun.color.copy(l.sun.color); sun.intensity = l.sun.intensity;
  sun.position.copy(env.sun.direction).multiplyScalar(20);
});

// у кадрі хоста
if (env.active) env.update(dt);
```

Під усіма дев'ятьма якорями `MOOD_MAP_V1` білий папір на `MeshBasicMaterial`
≥ 0.55 sRGB, чорний ≤ 0.25; у ясний полудень світло = `THREE_LIGHTS`
(півсфера 2, сонце 2.5). Демо — Ultra-Water `env-demo.html`.

## Віджет погоди

```js
import { createMoodPad, MOOD_TEXT_EN } from './environment/ui/moodPad.js';
// + <link rel="stylesheet" href=".../environment/ui/moodPad.css">
const pad = createMoodPad({
  get: () => ({ t, v, a, custom: false }), input: (s, final) => { … },
  quiet: () => { … }, flow: (on) => { … },
  text: myStrings,   // рядки хоста у формі MOOD_TEXT_EN; без text — англійські
  parent,
});
pad.setText(otherStrings);   // зміна мови під час сесії
```

**Тексти (1.1).** У модулі лише англійський набір `MOOD_TEXT_EN`; інші мови
тримає хост і передає об'єкт тієї самої форми (`lang`, `button`, `arc`, `pad`,
`sliderV`, `sliderA`, `quiet`, `flow`, `day[3]`, `dayText[5]`, `vText[5]`,
`aText[5]`, `edges`, `invite[3]`, `names`, `words`). Ключа, якого немає, віджет
бере з англійського; `lang` іде в атрибут `lang` віджета, без нього — мова
сторінки. Віджет про мови нічого не знає. Ultra-Water тримає uk/en/es у
`src/environment-bindings/moodText.js`.

**Ввід (1.1).** Лише `pointer*` і клавіатура, без `click`/`mouse*`: кнопки
(відкрити/закрити, запрошення, «тихо», «плин») спрацьовують на `pointerup`
у межах кнопки (вказівник захоплюється на натисканні) і на Enter / Space;
дуга й вікно — перетягування `pointer*`, стрілки, Home/End, Enter; Esc згортає.
Хост, у якого ввід іде через pointer-dispatcher (Tilecraft I4), бере віджет як є.

Розміщення кнопки й панелі в `moodPad.css` — під рейку Ultra-Water
(`--rail-top`); хост задає власне через `#moodPad .mood-button` і
`#moodPad .mood-panel`.

## Обмеження версії 1.1

- **IBL у LDR калібровано лише на полудні** (`LDR_IBL_K`): у тумані на заході
  білий з IBL 0.32 — нижче підлоги 0.55. Хост без IBL (`scene.environment =
  null`) підлоги дотримується під усіма якорями.
- Напрямок вітру хмар сталий (`CLOUD_WIND_DIR`); тіней хмар немає.

## Копія з печаткою

У іншому репозиторії ця папка — копія (спека §5.6 a). Кожен файл починається
рядком `scene-environment@<версія>, source: Ultra-Water <коміт> <дата>`, поруч
`seal.json` з sha256 кожного файла без печатки. Правити копію не можна: зміна —
в Ultra-Water, потім

```
node scripts/pack-environment.mjs <тека копії>
```

Мінорна версія — нова опція чи експорт; мажорна — змінений контракт (значення
за замовчуванням, прибраний експорт, ідентичність `env.cube` / `env.sun.*`).
