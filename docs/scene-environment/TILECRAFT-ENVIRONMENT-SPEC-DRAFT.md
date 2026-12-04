# Чернетка: погода-настрій (небо, сонце, настрій) у three — для Tilecraft

Статус: **чернетка** з Ultra-Water, фаза scene-environment E4, 2026-11-24;
рішення власника й повторна звірка — 2026-12-03. Фаза E6
([SCENE-ENVIRONMENT-SPEC.md](../../SCENE-ENVIRONMENT-SPEC.md) §6) переносить її в
Tilecraft як `viewer/engines/three/WEATHER-MOOD-SPEC.md`; там вона проходить
звичайним циклом спеки окремої теми. До того вона нічого не вимагає.
Звірено з кодом Tilecraft `36dc43ab` (2026-11-24) і `a0c2318c` (2026-12-03,
гілка `feat/islands_mvp`) лише читанням і пробною копією 1.0.

Джерела: [SCENE-ENVIRONMENT-SPEC.md](../../SCENE-ENVIRONMENT-SPEC.md) §5.4–§5.7,
§8 (відповіді власника); [MOOD-WEATHER-SPEC.md](../../MOOD-WEATHER-SPEC.md)
(віджет і карта настрою); README модуля —
[src/environment/README.md](../../src/environment/README.md).

## 1. Мета

Сцена three отримує небо, сонце й настрій погоди з того самого модуля, що й
Ultra-Water: людина обирає настрій у вікні погоди, сцена плавно змінює тло й
світло; продукт (story-space, frame-flight) може запропонувати початковий
настрій. Кадри на `MeshBasicMaterial` лишаються читабельними під будь-яким
настроєм.

Поза межами: океан, рельєф, PostFX Ultra-Water, тіні хмар, туман, дощ, IBL.

## 2. Що вже є в three і що з цим робити

| що | де (на `a0c2318c`) | наслідок для цієї спеки |
|---|---|---|
| Тон-мапінг вимкнено | `engine/renderer.js:49` `toneMapping = NoToneMapping` | модуль у режимі `output: 'ldr'` робить експозицію й AgX сам у тлі; `toneMapping` не змінюється (критерій §6 п.4) |
| Світло сцени | `shell/viewer-session.js:728–731`: `HemisphereLight(0xffffff, 0x596778, 2)` + `DirectionalLight(0xffffff, 2.5)` at (-10, 20, -8) | це рівно `THREE_LIGHTS` модуля; `env.ldrLights()` у ясний полудень дає ті самі числа |
| Стартовий фон | `shell/viewer-session.js:685` `scene.background = new THREE.Color('#1b1d21')` до створення `aura-control` | не другий writer: ініціалізація до власника; у перевірці §6 п.5 — названий виняток |
| Writer фону №1 | `shell/aura-control.js:241–242, 650` `backgroundMode`: `model` / `white` / `black`; `scene.background = backgroundOf() ?? …` | `backgroundOf` — уже наявний гачок переваги; оточення стає його джерелом, а не другим writer-ом |
| Writer фону №2 | `shell/scene-presentation.js` `setEnvironment('light' \| 'calm', { ground })` — градієнт `DataTexture` 1×64 через той самий `backgroundOf`; продукт бачить його як `presentation.control()` | лишається палітрою без неба; нова capability зветься `weather-mood` (§4 п.5) |
| Прев'ю стану сцени | `shell/scene-state-preview.js:71–74`: окрема `THREE.Scene`, копіює `scene.background` і світло, крім DirectionalLight, ставить свій DirectionalLight | не writer сцени; у режимі `sky` фон основної сцени `null`, тож прев'ю — без неба (прийнято власником) |
| Тік | `bus.emit('render-frame', { now })` у `viewer-session.js:1749` | `dt` рахує власник оточення з `now`; власного RAF немає (guard: «власний requestAnimationFrame») |
| Втрата контексту | `engine/renderer.js:52` слухає `webglcontextrestored` | після відновлення — `env.restoreContext()` через `setTimeout` (у мікрозадачі обробника відповідь не приходить) |
| Делегат плагіна | SHELL-PLUGIN-CONFIG §5.1 `runtime: { enabled, setEnabled }`; приклад — `plugins/aura.js` | плагін погоди оголошує ту саму пару |
| Guard | `scripts/audit/guard.mjs`: I4 (жодного `click`/`mouse*` у `viewer/engines/three/**`), I-C3 (`core/` без i18n) | копія модуля 1.0 валила обидва на `ui/moodPad.js`; копія 1.1 — зелена (SCENE-ENVIRONMENT §5.7) |

## 3. Розкладка

```
core/environment/*             копія src/environment/ з печаткою (не правити)
shell/weather-mood-control.js  власник: env, світло, джерело фону, тік, context loss, capability
plugins/weather-mood.js        панель: монтує ui/moodPad.js з текстами з i18n Tilecraft, runtime-делегат
```

Копію кладе й оновлює `node scripts/pack-environment.mjs <tilecraft>/viewer/engines/three/core/environment`
з Ultra-Water. Кожен файл має першим рядком
`scene-environment@<версія>, source: Ultra-Water <коміт> <дата>`; `seal.json`
— sha256 кожного файла без печатки. Перевірка в Tilecraft (пропозиція):
тест, що перераховує sha256 копії й порівнює з `seal.json`, — локальна правка
копії падає. Інверсія (модуль живе в Tilecraft, Ultra-Water імпортує через
`@tilecraft`) — після стабілізації API (SCENE-ENVIRONMENT §8 п.2).

## 4. Вимоги

1. **Один writer `scene.background`.** `aura-control` лишається єдиним, хто
   пише `scene.background` (крім стартового кольору в `viewer-session.js`,
   §2). Режим `sky` у `backgroundMode` (четвертий поряд із
   `model | white | black`) бере значення з `backgroundOf`, яке в цьому режимі
   віддає власник погоди. Тло неба — це `env.background` (Mesh у сцені), не
   текстура: у режимі `sky` власник додає його в сцену, а `backgroundOf`
   віддає `null` (прозорий фон під мешем). За замовчуванням — стриманий
   градієнт (`background: 'gradient'`), повне небо з хмарами — опція
   (`'sky'`; SCENE-ENVIRONMENT §8 п.1).
2. **Один writer світла.** Власник погоди отримує посилання на
   HemisphereLight і DirectionalLight з `viewer-session` (не створює другу
   пару) і пише їх на `env.on('sun-changed')` з `env.ldrLights()`. Позиція
   сонця — `env.sun.direction × R`, де R покриває сцену.
3. **Runtime-делегат** `enabled` / `setEnabled` (SHELL-PLUGIN-CONFIG §5.1).
   Вимкнення повертає попередній `backgroundMode` і значення світла, зняті
   при вмиканні; `env.update` більше не викликається; `env` не знищується
   до shutdown (повторне вмикання не створює другий).
4. **Тік** — з `render-frame`: `if (env.active) env.update(dt)`, `dt` з різниці
   `now`, обмежений зверху (пропозиція: 0.1 с) — після фонової вкладки τ не
   стрибає.
5. **Products** — capability **`weather-mood`**:
   `setMood(v, a)`, `setDay(t)`, `state()`, подія `weather-mood-changed`.
   Продукт задає початковий настрій; після першого дотику людини до віджета
   її вибір має перевагу до кінця сесії: `setMood`/`setDay` продукту
   повертають `{ ok: false, code: 'person-chose' }`, `state()` показує
   `chosenBy: 'product' | 'person'` (SCENE-ENVIRONMENT §8 п.4). Текст відмови —
   через `messageKey` у shell (I-C3), не в копії модуля.
6. **Вартість.** `cubeSize: 256`, тіней від сонця за замовчуванням немає.
   Перепікання — лише на зміну стану: модуль 1.1 при `background: 'gradient'`
   сам не рухає хмари й не перепікає куб, `cloudSpeed: 0` від хоста не
   потрібен. Тінь — рішення хоста: модуль дає напрямок, колір і
   `sun-changed`, тінь не створює й не перемальовує (SCENE-ENVIRONMENT §8 п.3).
7. **Context loss** — `env.restoreContext()` після `webglcontextrestored`
   (через `setTimeout`).
8. **Масштаб.** Небо спрямоване, від масштабу сцени не залежить; R для
   позиції сонця й `shadow.camera` (якщо хост увімкне тінь) — від меж сцени.
9. **IBL вимкнено** (`scene.environment` не пишеться; рішення власника
   2026-12-03). Кадри на `MeshBasicMaterial` світла не бачать, а у LDR IBL
   відкалібровано лише на ясний полудень — у тумані на заході білий з IBL
   0.32 < 0.55. Без IBL підлога читабельності тримається під усіма дев'ятьма
   якорями. Повернення — окремою фазою, якщо з'являться MeshStandard-сцени,
   що виглядають пласко.
10. **Віджет.** `plugins/weather-mood.js` монтує `createMoodPad` з
    `core/environment/ui/moodPad.js`, передає `text` — рядки зі свого i18n
    (форма — англійський набір модуля), і підключає `ui/moodPad.css`; позицію
    `#moodPad .mood-button` і `#moodPad .mood-panel` задає під свій layout
    (у CSS модуля — розміщення Ultra-Water під `--rail-top`). Ввід віджета
    1.1 — `pointer*` і клавіатура, без `click` (I4).

## 5. Поведінка, яку бачить людина

- Увімкнули погоду: фон стає градієнтом неба поточного настрою, світло — як
  до вмикання (ясний полудень за замовчуванням), кадри не змінюють кольору.
- Обрали настрій у вікні погоди: тло й світло переходять за кілька секунд
  (τ з `MOOD_TAU`), без стрибка; кадри лишаються читабельними.
- Вимкнули: фон і світло — як до вмикання.

## 6. Критерії приймання (у Tilecraft)

1. Під усіма дев'ятьма якорями `MOOD_MAP_V1` і в точках дня 0.05 / 0.5 / 0.95
   кадр на `MeshBasicMaterial` має білий ≥ 0.55 і чорний ≤ 0.25 sRGB.
2. Ясний полудень з увімкненою погодою — ΔE ≤ 2 до three без неї на
   кадрі й на MeshStandard (Ultra-Water `probe-scene-env-ldr` дає 0.00–1.88).
3. Після ввімкнення й вимкнення `scene.background`, `scene.environment` і
   світло дорівнюють значенням до ввімкнення.
4. `renderer.toneMapping` після `createEnvironment` — `NoToneMapping`.
5. Інваріант «один writer»: статична перевірка — `scene.background =` лише в
   `aura-control.js` і стартовий у `viewer-session.js`;
   `new THREE.HemisphereLight` / `DirectionalLight` для основної сцени — лише
   у `viewer-session.js` (прев'ю `scene-state-preview.js` — окрема сцена,
   названий виняток).
6. У спокої (стан не змінюється) `env.active === false` і `env.update` не
   викликається — нуль перепікань за 10 с, при будь-якому `cloudSpeed`.
7. Втрата й відновлення контексту (`WEBGL_lose_context`) — небо й світло
   відновлюються без перезавантаження сторінки.
8. Продукт після дотику людини: `setMood` повертає відмову, `state().chosenBy`
   = `'person'`.
9. Guard Tilecraft (`node scripts/audit/guard.mjs`), `npm run lint`,
   `npm run typecheck` зелені з копією й плагіном.
10. **Телефон** (Samsung Xclipse 540, драфт-деплой): кнопка Measure sky /
    `measureEnvironment` дає вартість `update` для куба 256² і зміни настрою;
    числа записані у QA теми. Довідка з Ultra-Water: PMREM 256² там 20.4 мс,
    6 граней 1024² — 9.1 мс; межа приймання — кадр зміни неба ≤ 33 мс.

## 7. Відкриті питання

Немає. Закрито рішеннями власника 2026-12-03 (SCENE-ENVIRONMENT §8 п.6–11):
ім'я capability — `weather-mood`; IBL — вимкнено; дрейф хмар із тлом-градієнтом
— вимикає модуль 1.1; вартість на телефоні — критерій §6 п.10; віджет — один
на два хости (1.1 без `click`, тексти від хоста).
