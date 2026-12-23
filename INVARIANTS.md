# Інваріанти Ultra-Water

Архітектурні межі, кожну з яких тримає перевірка: названа мутація реального
коду її валить. Як писати перевірки й рівні прогону — [TESTING.md](TESTING.md);
рішення без механізму — [DECISIONS.md](DECISIONS.md).

## Як це працює

| рівень | коли | команда | вартість | блокує |
|---|---|---|---|---|
| guard | перед **кожним** комітом фази | `npm run guard` | 0.3–1.0 с | **так** |
| fast | після зміни поведінки | `npm test` | 3–4 с | ні |
| probe | приймання фази, браузер | `node scripts/probe-*.mjs` | 44–103 с | ні |

Деталі, бюджети й «як перевірити шов під час роботи» — у
[TESTING.md](TESTING.md#рівні-прогону). Зелений прогін усіх рівнів не доводить
коректності: 4 юніти й 13 проб не покривають нічого, крім названого в них.

## Реєстр

| id | інваріант | механізм | стан |
|---|---|---|---|
| [BOUNDARY-1](#boundary-1--engine--листок) | `src/engine/` імпортує лише `three` і `engine/` | guard-static, baseline 0 | ✓ |
| [BOUNDARY-2](#boundary-2--небо-й-атмосфера-переносні) | файли `src/environment/**` імпортують лише `three`, `three/*` і свою папку | guard-static, baseline 0 | ✓ |
| [BOUNDARY-3](#boundary-3--tilecraft-лише-через-завантажувач) | `@tilecraft` імпортують лише входи платформи: `src/tiles/tilecraftLoader.js`, `src/catalog/tilecraftCatalog.js`, `src/walker/tilecraftWalker.js` | guard-static, baseline 0 | ✓ |
| [BOUNDARY-4](#boundary-4--продукти-залежать-від-платформи) | `src/**` не імпортує `products/**` | guard-static, baseline 0 | ✓ |
| [BOUNDARY-5](#boundary-5--продукт-говорить-зі-сценою-лише-через-контракт) | `products/**` не імпортує `src/**` і не читає `contentWindow.app` сцени | guard-static, baseline 0 | ✓ |
| [BOUNDARY-6](#boundary-6--модуль-оточення-проходить-guard-tilecraft) | у `src/environment/**` немає `addEventListener('click' \| 'mouse…')` і збігів `/\bmessageKey\b\|\bi18n\b\|\.t\s*\(/` — правил I4 і I-C3 Tilecraft | guard-static, baseline 0 | ✓ |
| [SECURITY-1](#security-1--embed-чує-лише-дозволеного-parent) | embed сцени й продукту перевіряє точні parent/source та origin; URL не розширює allowlist | guard: policy checks + два вхідні gates; focused + probe | ✓ |
| [OWNER-1](#owner-1--один-цикл-кадру) | `requestAnimationFrame` — лише в `src/main.js` | guard-static, baseline 0 | ✓ |
| [OWNER-2](#owner-2--один-renderer-і-один-gui) | рівно 1 `new WebGLRenderer` і 1 `new GUI`, обидва в `src/main.js` | guard-static | ✓ |
| [OWNER-3](#owner-3--камеру-пише-лише-її-власник) | камеру/`controls` пише лише `src/scene/cameraRig.js` | guard-static, baseline 0 | ✓ |
| [OWNER-4](#owner-4--писарі-сонця-не-множаться) | `env.params` пише лише `env.set()` модуля оточення; поза ним 0 записів | guard-static, baseline 0 | ✓ |
| [OWNER-5](#owner-5--глобали-пише-лише-корінь-композиції) | `window.*` / `globalThis.*` / `self.*` пише лише `src/main.js` | guard-static, baseline 0 | ✓ |
| [BUDGET-1](#budget-1--семплери-води-в-мінімумах-webgl2) | вода: фрагмент ≤ 16, вершина ≤ 16, разом ≤ 32 семплерів | guard-static | 16/16 |
| [TEX-1](#tex-1--float-текстури-без-лінійної-фільтрації) | `FloatType` — лише з `NearestFilter`; лінійно фільтровані дані — half float (`engine/halfTexture.js`) | guard-static + проба `probe-scene-shore` | ✓ |
| [SIM-1](#sim-1--тайл-бере-воду-в-точці-якоря) | `TileSim` бере воду для тайла в точці його якоря, без орбіти минулого кадру | проба `probe-story-q4` (розвороти в прибої) | ✓ |
| [WALKER-1](#walker-1--дошка-чекає-після-розпаду-плоту) | після C на власному плоті дошка під кайтом чекає на напрямок руху | проба `probe-story-walker-qa` | ✓ |
| [WALKER-2](#walker-2--аватар-зберігає-напрямок-погляду) | після виходу з тіла аватар дивиться в той самий бік, що й персонаж перед виходом | проба `probe-story-walker-qa` | ✓ |
| [WATER-1](#water-1--гребені-закривають-небо-вище-рівня-очей) | гребені у відкритому морі закривають небо вище рівня очей | проба `probe-water-horizon` | ✓ |
| [ROAD-1](#road-1--освітлення-граней-полілінії) | верх і боковини полілінії освітлюються за нормалями своїх граней на суші й воді | проба `probe-polyline-shading` | ✓ |
| [ROAD-2](#road-2--порядок-груп-полілінії) | пізніша група непрозорої полілінії перекриває ранішу на верхній грані | проба `probe-tile-group-order` | ✓ |
| [CASTLE-1](#castle-1--вікна-й-стики-стін) | вікно не прорізає примикання; стіни з’єднуються без щілини в куті | focused `castle-c2.test.js` | ✓ |
| [CASTLE-3](#castle-3--видимі-стики) | На стиках моделей видимі грані не перекриваються в одній площині. Тест охоплює боковини вигнутих маршів Castle IV | focused `castleV4Profile.test.js` | ✓ |
| [CASTLE-2](#castle-2--два-каміни-і-доступ-до-димоходу) | два каміни на внутрішній стіні під спільною шахтою; двері обох кімнат і обхід на P3 вільні | focused `castle-c2.test.js` | ✓ |
| [TYPES-1](#types-1--помилки-типів-не-ростуть) | помилок `tsc --checkJs` не більше baseline, по кожному файлу | guard (окремий процес), baseline 0 | зелене |

«↓» — baseline лише опускається: guard падає і на зростанні, і на зникненні
запису без опущення планки (P12).

---

## BOUNDARY-1 — engine/ — листок

**Формулювання.** Файли `src/engine/` імпортують лише `three` і інші файли
`src/engine/`.

**Походження.** Межа без інциденту: код її вже тримає (ARCHITECTURE.md §2.1,
огляд 2026-11-22). `engine/` — рендер-примітиви (fullscreen, PostFX,
відбиття, таймер), які переносяться в модуль оточення (SCENE-ENVIRONMENT §5);
імпорт води чи сцени зробив би їх частиною світу Ultra-Water.

**Механізм.** guard-static, `BOUNDARY-1 engine-leaf`. Розмір набору: ≥ 4 файли,
інакше правило «дивиться не туди» (P10).

**Перевірюване твердження.** `✓ BOUNDARY-1 engine-leaf — 4 файл(ів) engine/`, 0 порушень.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/engine/gpuTimer.js` + `import { OceanSurface } from '../water/OceanSurface.js'` | ✓ проходить — дефект | ✗ `gpuTimer.js: import «../water/OceanSurface.js»` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleEngineLeaf`.

## BOUNDARY-2 — небо й атмосфера переносні

**Формулювання.** Кожен файл `src/environment/**` (модуль оточення) імпортує
лише `three`, `three/*` і відносні шляхи всередині `src/environment/`.
Прив'язки до Ultra-Water (`src/environment-bindings/`) під правило не
підпадають. До SCENE-ENVIRONMENT E1 правило стосувалося `src/scene/sky.js` і
`src/scene/atmosphere.js` (дозволяло `engine/fullscreen.js`); E1 переніс їх у
модуль із власною копією `fullscreen.js` (рішення власника 2026-11-23 —
розширити це правило замість окремого `check:environment` зі спеки §5.2).

**Походження.** Межа без інциденту (ARCHITECTURE.md §2.1): це природна межа
майбутнього модуля оточення (SCENE-ENVIRONMENT-SPEC §5). Сусіди `scene/` ↔
`water/` уже злиплися (TD13) — небо не повинне.

**Механізм.** guard-static, `BOUNDARY-2 environment-portable`. Правило дивиться
туди, куди треба: без `src/environment/index.js` або з менш ніж 8 файлами в
папці (`ENV_MIN_FILES`, з MOOD-WEATHER M1a — разом із `mood.js`) воно падає.

**Перевірюване твердження.** `✓ BOUNDARY-2 environment-portable — 12 файл(ів) src/environment/`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/scene/sky.js` + `import { WATER_SHADERS } from '../water/OceanSurface.js'` | ✓ проходить — дефект | ✗ `sky.js: import «../water/OceanSurface.js»` |
| `src/environment/skyBake.js` + `import { WATER_GLSL } from '../water/OceanSurface.js'` (E1) | — | ✗ `skyBake.js: import «../water/OceanSurface.js» — модуль оточення імпортує лише three і свою папку` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleEnvironmentPortable`.

## BOUNDARY-3 — Tilecraft лише через завантажувач

**Формулювання.** Специфікатор `@tilecraft…` (статичний, side-effect чи
динамічний `import()`) трапляється лише у вхідних файлах платформи
(`TILECRAFT_ENTRIES`): `src/tiles/tilecraftLoader.js` (моделі) і
`src/catalog/tilecraftCatalog.js` (клієнт каталогу R2, story-quest Q1),
`src/walker/tilecraftWalker.js` (фігура й `moveOnSheet`, story-quest Q2a). Правило
дивиться й у `products/**`: продукт бере Tilecraft лише через платформу.
Розширюється списком входів, а не дозволом усім (STORY-QUEST-SPEC §4).

**Походження.** Коміт `c90f052`, 2026-11-18 (переносима інтеграція Tilecraft):
збірка без Tilecraft (`source=none`) і переносимість (BUILD-DEPLOY-SPEC)
тримаються лише доти, доки решта коду не знає, звідки прийшла модель.

**Механізм.** guard-static, `BOUNDARY-3 tilecraft-entry`. Розмір набору: у
кожному вході зі списку ≥ 1 import (зараз 7, 1 і 2); вхід без жодного — помилка.

**Перевірюване твердження.** `✓ BOUNDARY-3 tilecraft-entry — tiles/tilecraftLoader.js 7, catalog/tilecraftCatalog.js 1, walker/tilecraftWalker.js 2 import(ів)`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/tiles/TileField.js` + `import { thicknessScale } from '@tilecraft/lib/thickness-scale.js'` | ✓ проходить — дефект | ✗ `TileField.js: import «@tilecraft/lib/thickness-scale.js»` |
| `src/catalog/catalog.js` + `import '@tilecraft/lib/story-catalog.js'` (story-quest Q1) | — | ✗ `src/catalog/catalog.js: import «@tilecraft/lib/story-catalog.js» — Tilecraft лише через входи …` |
| `products/story-quest/main.js` + `import '@tilecraft/lib/story-catalog.js'` (Q1) | ✓ проходить — products/ не сканувався | ✗ `products/story-quest/main.js: import «@tilecraft/lib/story-catalog.js»` |
| `src/walker/index.js` + `import '@tilecraft/viewer/engines/three/core/gamifier/characters.js'` (Q2a) | — | ✗ `src/walker/index.js: import «@tilecraft/…/characters.js» — Tilecraft лише через входи …` |
| `src/walker/tilecraftWalker.js`: обидва `import('@tilecraft/…')` замінено на локальні (Q2a) | — | ✗ `src/walker/tilecraftWalker.js: жодного @tilecraft — вхід зі списку не імпортує Tilecraft` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleTilecraftEntry`.

## BOUNDARY-4 — продукти залежать від платформи

**Формулювання.** Жоден файл `src/**` не імпортує `products/**` (відносним шляхом
чи специфікатором зі `/products/`). Зворотний напрям — BOUNDARY-5.

**Походження.** Межа без інциденту, як BOUNDARY-2: STORY-QUEST-SPEC §4 —
платформа дає можливості й події, продукт (`products/story-quest/`) — увесь UI
й рішення. Імпорт продукту з платформи зробив би сцену частиною одного продукту:
другий продукт тягнув би квести й картки першого. Заведено в story-quest Q1
разом із першим продуктом; у QDb самоперевірка «є import з src/» пішла разом із
самими імпортами (BOUNDARY-5).

**Механізм.** guard-static, `BOUNDARY-4 src-off-products`, тим самим розбором
імпортів, що BOUNDARY-1…3. Без жодного файлу в `src/` правило падає.

**Перевірюване твердження.** `✓ BOUNDARY-4 src-off-products — 85 файл(ів) src/`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/main.js` + `import '../products/story-quest/main.js';` | ✓ проходить — дефект | ✗ `src/main.js: import «../products/story-quest/main.js» — платформа не імпортує products/**` |
| `src/embed/state.js` + `import '../products/story-quest/main.js';` (QDb) | — | ✗ `src/embed/state.js: import «../products/story-quest/main.js» — платформа не імпортує products/**` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleProductsOnSrc`.

## BOUNDARY-5 — продукт говорить зі сценою лише через контракт

**Формулювання.** Жоден файл `products/**` не імпортує `src/**` (відносним шляхом,
`/src/…` чи `src/…`) і не звертається до `contentWindow.app` сцени. Сцена для
продукту — `<iframe ?…&embed>` і контракт `src/embed/` (команди, події, `state.read`).
Без винятків.

**Походження.** Межа без інциденту, рішення власника 2026-11-25 (STORY-QUEST-SPEC
§4, §4.4; [docs/story-quest/quest-demo-qa.md](docs/story-quest/quest-demo-qa.md)
«Межі»). До QDb `products/story-quest/main.js` робив `import '../../src/main.js'` і
читав `window.app.catalog` — продукт залежав від нутрощів сцени, і ніщо не
доводило, що контракту досить для продукту. Заведено в story-quest QDb разом зі
спільною оболонкою `products/shared/` і стендом `products/quest-demo-qa/`;
`story-quest` перейшов на оболонку в тій самій фазі.

**Механізм.** guard-static, `BOUNDARY-5 products-off-src`, тим самим розбором
імпортів, що BOUNDARY-1…4, плюс пошук `contentWindow.app`. Правило дивиться туди,
куди треба: без жодного файлу в `products/shared/` воно падає.

**Перевірюване твердження.** `✓ BOUNDARY-5 products-off-src — 8 файл(ів) products/, з них 5 у shared/`.

| мутація | guard до правила | guard після |
|---|---|---|
| `products/story-quest/main.js` + `import '../../src/main.js';` | ✓ проходить — дефект (BOUNDARY-4 вимагав такий import) | ✗ `products/story-quest/main.js: import «../../src/main.js» — продукт говорить зі сценою лише через контракт (src/embed), не імпортом` |
| `products/story-quest/main.js` + `import '/src/embed/protocol.js';` | ✓ проходить — дефект | ✗ `… import «/src/embed/protocol.js» — …` |
| `products/story-quest/main.js` + `document.querySelector('iframe').contentWindow.app` | ✓ проходить — дефект | ✗ `products/story-quest/main.js: contentWindow.app — продукт не читає window.app сцени` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleProductsOffSrc`.
Проби (`scripts/probe-*.mjs`) — не продукт: вони можуть дивитись у `app` iframe.

## BOUNDARY-6 — модуль оточення проходить guard Tilecraft

**Формулювання.** Жоден файл `src/environment/**` не має
`addEventListener('click' | 'mousedown' | 'mouseup' | 'mousemove' | 'mouseenter' |
'mouseleave' | 'mouseover' | 'mouseout')` і збігів `/\bmessageKey\b|\bi18n\b|\.t\s*\(/`
(у коментарях теж). Вирази — ті самі, що в `tilecraft/scripts/audit/guard.mjs`:
`MOUSE_EVENT` правила I4 і тест I-C3 для `core/` (звірено з Tilecraft `276e5d9b`).
Кнопки віджета діють на `pointerup` у межах кнопки й на Enter/Space; тексти дає
хост (`createMoodPad({ text })`, `setText`).

**Походження.** Інцидент 2026-12-03 (SCENE-ENVIRONMENT-SPEC §5.7): пробна копія
модуля 1.0 у Tilecraft `a0c2318c` (`viewer/engines/three/core/environment`) валила
guard Tilecraft двома правилами, обидва на `ui/moodPad.js` — чотири `click`
(I4) і імпорт `./i18n/es/moodPad.js` (I-C3). Ultra-Water таких правил не мав,
тож копія 1.0 вийшла з зеленим guard тут. Заведено в SCENE-ENVIRONMENT E5b разом
із віджетом 1.1.

**Механізм.** guard-static, `BOUNDARY-6 environment-host-neutral`, по тих самих
файлах, що BOUNDARY-2. Правило дивиться туди, куди треба: без
`src/environment/ui/moodPad.js` воно падає. Розбіжність із Tilecraft (там правило
змінилось) цей guard не побачить — на передачі копії (E6) guard Tilecraft
запускається з копією.

**Перевірюване твердження.** `✓ BOUNDARY-6 environment-host-neutral — 12 файл(ів) src/environment/`.

| мутація | guard до правила | guard після |
|---|---|---|
| код 1.0 (`ui/moodPad.js` з `HEAD` E5a + `ui/i18n/es/moodPad.js`) | ✓ проходить — дефект | ✗ `ui/moodPad.js: 4 слухач(ів) click/mouse*` і `ui/moodPad.js: i18n — у Tilecraft I-C3` |
| `ui/moodPad.js`: `press(flowBtn, …)` → `flowBtn.addEventListener('click', …)` | ✓ проходить — дефект | ✗ `ui/moodPad.js: 1 слухач(ів) click/mouse* — у Tilecraft I4; кнопка — pointerup у межах + Enter/Space` |
| `ui/moodPad.js` + `import es from './i18n/es/moodPad.js';` | ✓ проходить — дефект | ✗ `ui/moodPad.js: i18n — у Tilecraft I-C3; тексти дає хост (createMoodPad({ text }))` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleEnvironmentHostNeutral`.
Поведінку кнопок (дотик, миша, клавіатура, без подвійного спрацювання) тримає проба
`scripts/probe-scene-env-moodpad.mjs`.

## SECURITY-1 — embed чує лише дозволеного parent

**Формулювання.** `embed-origin` лише обирає origin із allowlist, не додає довільну адресу.
Production: поточний origin і `https://explore.storytilecraft.space`; dev-дозвіл `http://127.0.0.1:8184`
передається лише з гілки `import.meta.env.DEV` і відсутній у dist. Обидва входи — сцена та оболонка —
слухають лише безпосередній parent з точним origin; у самостійній вкладці зовнішній канал неактивний.

**Походження.** EX-6a explore-ux: нова cross-origin межа без попереднього інциденту;
вимога EXU §6.1 / X25. Попередня same-origin межа не приймала explore взагалі.

**Механізм.** Guard `ruleEmbedParent`: викликає справжню політику `shared/embed-origin.js`
на дозволеному origin, чужому домені, домені-двійнику, production loopback та хибному source;
перевіряє наявність вхідного gate у двох модулях. Це не доказ довільної еквівалентної форми gate:
focused `tests/embed.test.js`, `tests/products.test.js` і `probe-story-embed.mjs --product`
перевіряють відмови та реальний cross-origin канал.

**Перевірюване твердження.** `SECURITY-1 embed-parent` PASS; чужий origin не отримує ready.
Мутація `return requested` замість перевірки allowlist у `shared/embed-origin.js` → guard FAIL,
3 порушення з іменем файла (чужий домен, двійник, loopback); мутацію прибрано.

**Де живе.** `shared/embed-origin.js`, `src/embed/index.js`, `products/shared/productEmbed.js`,
`scripts/audit/guard.mjs` → `ruleEmbedParent`.

## OWNER-1 — один цикл кадру

**Формулювання.** `requestAnimationFrame` викликається лише в `src/main.js`.

**Походження.** Коміт `40bb600`, 2026-10-28 («Fix benchmark sync»): бенчмарк
синхронізується через fence і **призупиняє цикл рендеру** прапорцем
`benchmarking`. Прапорець бачить лише цикл у `main.js`; другий RAF рендерив би
під час заміру й подвоював кадр, а бенчмарк знову брехав би про GPU-час.

**Механізм.** guard-static, `OWNER-1 one-loop`. Розмір набору: у власника ≥ 1
виклик (зараз 4).

**Перевірюване твердження.** `✓ OWNER-1 one-loop — 4 виклик(и) у власника`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/scene/floaters.js` + `function tick() { requestAnimationFrame(tick); }` | ✓ проходить — дефект | ✗ `floaters.js: requestAnimationFrame (1)` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleOneLoop`.

## OWNER-2 — один renderer і один GUI

**Формулювання.** У `src/` рівно один `new WebGLRenderer(` і рівно один
`new GUI(`, обидва в `src/main.js`.

**Походження.** Межа без інциденту (ARCHITECTURE.md TD1, огляд 2026-11-22).
Другий renderer — другий WebGL-контекст (втрата контексту, FD5, відновлюється
лише для першого); другий GUI — друга панель, яку U0 (SCENE-UI-SPEC §3) не сховає.

**Механізм.** guard-static, `OWNER-2 one-renderer-gui`. Рівно 1 — і нуль теж
порушення (перейменований імпорт виводив би правило з-під перевірки).

**Перевірюване твердження.** `✓ OWNER-2 one-renderer-gui — renderer 1, GUI 1`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/scene/sky.js` + `export const previewRenderer = new THREE.WebGLRenderer()` | ✓ проходить — дефект | ✗ `sky.js: new WebGLRenderer` + `renderer: очікувався рівно 1, знайдено 2` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleOneRendererGui`.

## OWNER-3 — камеру пише лише її власник

**Формулювання.** Записи в `camera`/`controls` (`position`, `quaternion`,
`rotation`, `up`, `target`, `controls.enabled`) є лише в
`src/scene/cameraRig.js`. Будь-який інший файл — 0. `controls.enabled`
виводиться з lock-ів із причиною (`rig.lock(reason)` / `rig.release(token)`):
керування ввімкнене рівно тоді, коли жодного lock-а немає.

**Походження.** ARCHITECTURE.md TD2 і §2.3, огляд 2026-11-22: камерою керували
шоти, WASD (`de8e2a8`, 2026-11-07 — четвертий писар), `clampCamera` і
`TileInteraction`, який зберігав і відновлював `controls.enabled` без токена
(27 записів у 2 файлах). Переліт камери (SCENE-UI-SPEC U1) став би п'ятим, і
перетягування кадру під час перельоту відновило б збережене `false` —
керування «залипло» б. U1 звела всіх писарів до `CameraRig`; baseline 27 → 0.

**Механізм.** guard-static, `OWNER-3 camera-writers`: власник
`CAMERA_OWNER` не рахується, `CAMERA_BASELINE` порожній. Межа рахується за
іменами `camera`/`controls`: перейменування отримувача виводить запис з-під
правила (P9). Власник без жодного запису — правило дивиться не туди (P10).
Поведінку lock-ів тримають юніти `tests/cameraFlight.test.js` (`CameraRig`).

**Перевірюване твердження.** `✓ OWNER-3 camera-writers — 0 запис(ів) у 0 файл(ах), baseline 0; власник src/scene/cameraRig.js — 7`.

| мутація | guard до правила | guard після |
|---|---|---|
| `TileInteraction.js` `down()` + `this.camera.position.y += 1` | ✓ проходить — дефект | ✗ `TileInteraction.js: 1 запис(ів) — файл не в baseline` |
| `src/main.js` + `controls.enabled = false;` після `rig.bind(…)` | ✓ проходить — дефект | ✗ `main.js: 1 запис(ів) — файл не в baseline` |
| `src/scene/floaters.js` + `export function flyTo(camera, p) { camera.position.copy(p); }` | ✓ проходить — дефект | ✗ `floaters.js: … — файл не в baseline` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `CAMERA_WRITE`, `CAMERA_OWNER`, `CAMERA_BASELINE`, `baselineRule`;
власник — [src/scene/cameraRig.js](src/scene/cameraRig.js).

## OWNER-4 — писарі сонця не множаться

**Формулювання.** Записи в `env.params` (до SCENE-ENVIRONMENT E1 — `sky.params`;
regex ловить обидва імені) поза власником `src/environment/index.js`
(присвоєння, `Object.assign(env.params…)`, прив'язка GUI `.add(env.params…)`)
— 0. Шоти, слайдери Controls (геттер/сеттер `sunUi`) і `app.mood` пишуть
через `env.set()` (MOOD-WEATHER M1a опустив baseline 6 → 0).

**Походження.** ARCHITECTURE.md TD3, огляд 2026-11-22: сонце пишуть 5
GUI-слайдерів і `setSun` у кожному шоті. Віджет часу доби й погоди
(MOOD-WEATHER M1) стане третім писарем, і шот перезапише вибір людини.
Ціль M1 — один писар.

**Механізм.** guard-static, `OWNER-4 sun-writers`, baseline у `SUN_BASELINE`;
власник `src/environment/index.js` (`SUN_OWNER`, до E1 — `sky.js`) не рахується.

**Перевірюване твердження.** `✓ OWNER-4 sun-writers — 0 запис(ів) у 0 файл(ах), baseline 0`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/tiles/TileField.js` + `export function dusk(sky) { sky.params.elevation = 3; }` | ✓ проходить — дефект | ✗ `TileField.js: 1 запис(ів) — файл не в baseline` |
| `src/tiles/TileField.js` + `export function dusk(env) { env.params.elevation = 3; }` (E1) | — | ✗ `TileField.js: 1 запис(ів) — файл не в baseline` |
| `src/main.js` `setSun` + `env.params.elevation = elevation;` (M1a, baseline 0) | — | ✗ `src/main.js: 1 запис(ів) — файл не в baseline; сонце пишуть лише через env.set()` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `SUN_WRITE`, `SUN_BASELINE`.

## OWNER-5 — глобали пише лише корінь композиції

**Формулювання.** Присвоєння `window.X =`, `globalThis.X =`, `self.X =` є лише
в `src/main.js` (зараз 2: `runBenchmark`, `app`).

**Походження.** ARCHITECTURE.md TD9, огляд 2026-11-22: `window.app` — неявний
API, який читають проби; перейменування ключа видно лише через хвилини
probe-рівня. Другий модуль, що дописує в глобали, розмиває цей API й відкриває
прихований канал між модулями.

**Механізм.** guard-static, `OWNER-5 globals-owner`.

**Перевірюване твердження.** `✓ OWNER-5 globals-owner — 2 запис(и) у src/main.js`.

| мутація | guard до правила | guard після |
|---|---|---|
| `src/tiles/tilecraftLoader.js` + `globalThis.tilecraftDebug = true` | ✓ проходить — дефект | ✗ `tilecraftLoader.js: 1 запис(ів) у window/globalThis` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleGlobals`.

## BUDGET-1 — семплери води в мінімумах WebGL2

**Формулювання.** Програма води оголошує після препроцесора: фрагментна
стадія ≤ 16 семплерів, вершинна ≤ 16, разом ≤ 32 (гарантовані мінімуми
WebGL2). Зараз фрагмент 16/16.

**Походження.** Коміт `9a34841`, 2026-11-02: 17-й текстурний юніт у
фрагментному шейдері — three попереджав щокадру, на частині GPU шейдер не
компілюється. Виправлено тим, що `uSurf` іде у фрагмент вершинним varying
(`#define SURF_VARYING`). ARCHITECTURE.md TD6: будь-яка нова текстура води
(дощ, хмарні тіні) повторить інцидент.

**Механізм.** guard-static, `BUDGET-1 water-samplers`: guard імпортує
`WATER_SHADERS` з `OceanSurface.js` (ті самі рядки, що бере матеріал) і рахує
оголошення після `#define`/`#ifdef`/`#else`. `#if <вираз>` свідомо валить
розбір. Розмір набору: фрагмент ≥ 10, інакше розбір зламався (P10).

**Перевірюване твердження.** `✓ BUDGET-1 water-samplers — fragment 16/16, vertex 10/16, combined 17/32`.

| мутація | guard до правила | guard після |
|---|---|---|
| `OceanSurface.js`: прибрати `'#define SURF_VARYING\n'` з `FRAG` (відкат фіксу `9a34841`) | ✓ проходить — дефект | ✗ `fragment: 17 > 16 (… uSurf …)` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleWaterSamplers`;
розбір — [scripts/audit/glsl-samplers.mjs](scripts/audit/glsl-samplers.mjs);
експорт — `WATER_SHADERS` у [src/water/OceanSurface.js](src/water/OceanSurface.js).

## TEX-1 — float-текстури без лінійної фільтрації

**Формулювання.** Текстура чи render target з `FloatType` має `NearestFilter`
(min і mag). Дані, які шейдер читає з лінійною фільтрацією, — `HalfFloatType`
через [src/engine/halfTexture.js](src/engine/halfTexture.js). Виняток —
`DepthTexture` з `compareFunction` (shadow-семплер, повний у ядрі WebGL2).

**Походження.** scene-ui U4, 2026-11-23: на телефоні власника (Chrome Android,
`OES_texture_float_linear` немає) навколо острова — квадрат 1800 × 1800 м світлої
гладкої «мілини» без прибою з різкою межею. `FloatType` + `LinearFilter` без
розширення — неповна текстура, читається як 0 → глибина 0 у всій карті берега.
Desktop має розширення — жоден рівень перевірок цього не бачив.

**Механізм.** guard-static, `TEX-1 float-filter`: кожен `FloatType` у `src/` —
його інструкція (опції `minFilter:`/`magFilter:`, `WebGL*RenderTarget` без двох
`NearestFilter` — лінійний за замовчуванням three) і наступні інструкції
`<ім'я>.minFilter|magFilter = …`. Розмір: ≥ 10 `FloatType`, інакше правило дивиться
не туди. Поведінково — [scripts/probe-scene-shore.mjs](scripts/probe-scene-shore.mjs):
трекер WebGL перелічує `R/RG/RGB/RGBA32F`, прив'язані до draw з лінійним фільтром
(до фіксу — `RGBA32F` ×2 і `R32F`, після — 0; працює й на деплої).

**Перевірюване твердження.** `✓ TEX-1 float-filter — 16 FloatType`.

| мутація | guard до правила | guard після |
|---|---|---|
| `shoreMap.js`: `floatTex` знову `new THREE.DataTexture(…, THREE.FloatType)` + `tex.minFilter = tex.magFilter = THREE.LinearFilter` (відкат U4) | ✓ проходить — дефект | ✗ `shoreMap.js:69: FloatType + лінійна фільтрація` |
| `terrainGeometry.js`: heightMap знову `FloatType` + `LinearFilter` | ✓ проходить — дефект | ✗ `terrainGeometry.js:30: …` |
| `TileSim.js:320`: `minFilter: THREE.LinearFilter` у float render target | ✓ проходить — дефект | ✗ `TileSim.js:320: …` |
| `WaterQuery.js:27`: прибрати `minFilter`/`magFilter` з float render target | ✓ проходить — дефект | ✗ `WaterQuery.js:27: …` |
| `floaterShadow.js`: прибрати `depth.compareFunction = …` | ✓ проходить — дефект | ✗ `floaterShadow.js:23: …` |

**Де живе.** [scripts/audit/guard.mjs](scripts/audit/guard.mjs) → `ruleFloatFilter`;
хелпер — `halfTexture` у [src/engine/halfTexture.js](src/engine/halfTexture.js);
юніт — [tests/shoreTextures.test.js](tests/shoreTextures.test.js).

## SIM-1 — тайл бере воду в точці якоря

**Формулювання.** Фрагментний шейдер `TileSim` бере висоту й зсув води
(`waterAt(q)`) для тайла в точці його якоря: rest + пружний зсув + зсув кадру, **без**
орбіти, доданої минулого кадру (`s2.zw × s3.y`). Зсув води — функція точки спокою
(Герстнер), а не точки, де тайл уже стоїть.

**Походження.** story-quest Q4, рев'ю власника 2026-11-25: кадр-пліт біля пляжу в
прибої «малюється одночасно в двох положеннях» — мерехтить у русі, у статичному кадрі
майже не видно. З орбітою в точці вибірки положення тайла — ітерація
x = x₀ + D(x); там, де хвиля ламається, dD/dx < −1, і ітерація щокадру скаче між
двома точками: 54 % кроків тайлів розвертаються назад (на глибині — 0). Механізм
існував з T-фаз, але поле стоїть на глибині 5 м і в прибій не потрапляло; мовчали
всі рівні, бо жодна перевірка не ставила кадр у прибій і не дивилась на два сусідні
кадри.

**Механізм.** probe, [scripts/probe-story-q4.mjs](scripts/probe-story-q4.mjs), крок 7:
пліт `my-day` кайтом до мілини, доки не зупиниться (центр над −0.70 м), 30 кадрів
GPU-стану тайлів кадру (`state0.zw`), частка кроків, що розвертаються назад більш ніж
на 2 см. Чому не guard: дефект — у числах, а не в тексті шейдера; статичне правило
на вигляд `q` тримало б форму запису, а не поведінку.

**Перевірюване твердження.** `tiles in the surf reverse on < 0.5 % of steps`; після
фіксу — 10 розворотів на 6 173 тайли × 38 кроків (діагностика), до фіксу — 54.29 %.

| мутація | проба до фіксу | проба після |
|---|---|---|
| `TileSim.js`: `if (false) anchor -= …` (вода знову в зміщеній точці) | — | ✗ `tiles in the surf reverse on 54.29 % of steps (93830/172844, ground -0.70)` |

**Де живе.** [src/tiles/TileSim.js](src/tiles/TileSim.js) → `FRAG`, `anchor`;
перевірка — `reversals` у [scripts/probe-story-q4.mjs](scripts/probe-story-q4.mjs).

## TYPES-1 — помилки типів не ростуть

**Формулювання.** `tsc --checkJs` над `src/` (tsconfig.json, `strict: false`)
дає не більше помилок, ніж baseline, і в жодному файлі не більше, ніж там
записано. Зараз 0 (2026-11-24: 21 у 6 файлах розібрано — неоголошені поля,
JSDoc опцій, `@tilecraft` і дебаг-глобали в `src/types/*.d.ts`). Baseline лише
опускається.

**Походження.** ARCHITECTURE.md TD12, огляд 2026-11-22: клас «виклик замість
значення» ловиться лише в браузері. Запуск через прямий `tsc.js`, не `npx`:
у `three` (інцидент Д5) `npx.cmd` через `execFileSync` на Windows віддавав
порожній stdout, і перевірка мовчки зеленіла; тому порожній вивід при
ненульовому коді — помилка, а не «чисто» (P4).

**Механізм.** guard викликає [scripts/audit/typecheck.mjs](scripts/audit/typecheck.mjs)
окремим процесом і бере лише вердикт; baseline —
[scripts/audit/typecheck-baseline.json](scripts/audit/typecheck-baseline.json).

**Перевірюване твердження.** `typecheck: 0 помилок, baseline тримається.`

| мутація | guard до правила | guard після |
|---|---|---|
| `src/water/shoreMap.js` + `let mutationCount = 0; mutationCount = 'many';` | ✓ проходить — дефект | ✗ `typecheck: 1 помилок проти baseline 0`, `shoreMap.js(341,24): TS2322` (перевірено 2026-11-24) |

**Де живе.** `npm run typecheck`, `npm run typecheck:report`.

---

## WALKER-1 — дошка чекає після розпаду плоту

Під час QA 2026-12-04 після C на власному плоті дошка успадковувала
початкову швидкість звичайного переходу з плоту. Юніти перевіряли
фізику дошки й звичайний перехід, а проба Q5 перевіряла стан малюнка.
`scripts/probe-story-walker-qa.mjs` натискає C й перевіряє за 1,5 с
швидкість 0 м/с, зсув < 0,01 м і рух після W.

| мутація | результат проби |
|---|---|
| `src/main.js`, прибрати `{ stationary: kind === 'break' }` із `fateAction` | FAIL, швидкість 10,90 м/с після 1,5 с |
| робочий код | PASS, швидкість 0 м/с, після W 8,13 м/с |

## WALKER-2 — аватар зберігає напрямок погляду

Під час QA 2026-12-04 після V аватар дивився назад. Раніше перевірки
камери й аватара стежили за переходом і видимістю фігури.
`scripts/probe-story-walker-qa.mjs` повертає персонажа, натискає V і
порівнює горизонтальний напрямок аватара з поглядом персонажа
(скалярний добуток нормованих векторів > 0,999).

| мутація | результат проби |
|---|---|
| `src/walker/index.js`, передати в `avatar.update` `s.yaw` як `bodyYaw` | FAIL, скалярний добуток −1 |
| робочий код | PASS, скалярний добуток 1 |

## WATER-1 — гребені закривають небо вище рівня очей

**Формулювання.** За шторму у відкритому морі видимий силует води
визначають гребені хвиль. Косий погляд на гребінь не перетворює його на прибережну плівку.

**Походження.** QA Story Quest, 2026-12-04. Змішування з кольором сцени для тонкої плівки
(`14588de3`, 2026-11-02) використовувало знакову вертикальну проєкцію. Вище рівня очей
шейдер показував небо поверх гребеня. Попередні проби не вимірювали пікселі в цій смузі.

**Механізм.** `node scripts/probe-water-horizon.mjs` порівнює кадр шторму з тим самим
ракурсом без сітки води. Реалізація в `src/water/OceanSurface.js`.

**Перевірюване твердження.** Середня різниця RGB над рівнем очей більша за 5 з 255.

| Мутація | Результат |
| --- | --- |
| Повернути `vth = thick * V.y` | 0,48 і падіння `Crests above eye level obscure the sky`, замість 10,91. |

## ROAD-1 — освітлення граней полілінії

**Формулювання.** Матеріал призми LCR використовує нормалі граней і для
мініатюри на суші, і для розгорнутого кадру на воді.

**Походження.** QA Story Quest, 2026-12-04, `public-test/squirrel-ginger-8fr`.
Складки видно навіть без деформації водою. Верх і боковини призми мають спільні
вершини, тому згладжені нормалі переносять затінення боковин на верх.
Попередні проби перевіряли геометрію та рух, параметр освітлення не перевіряли.

**Механізм.** `node scripts/probe-polyline-shading.mjs` рендерить той самий кадр
на суші й після розгортання на воді. Спільний матеріал задає `TileField.material`.

**Перевірюване твердження.** В обох станах усі видимі меші полілінії мають
`flatShading === true`, рендер проходить без помилок WebGL.

| Мутація | Результат |
| --- | --- |
| Замінити `flatShading: polyline` на `false` | Проба падає на `polyline caps and walls use face normals on land`. |

## ROAD-2 — порядок груп полілінії

**Формулювання.** Перша поява групи у вихідному `layer.tiles` задає її ранг.
У зоні перекриття верхніх граней непрозорої полілінії в одному шарі кадру
видно пізнішу групу. Перекриття з іншими кадрами та предметами визначає фізична глибина.

**Походження.** QA Story Quest, 2026-12-05, `public-test/squirrel-ginger-8fr`.
Хвилі й обмеження зсуву на ґрунті міняли порядок очей, облич і контурів.

**Механізм.** `node scripts/probe-tile-group-order.mjs` читає пікселі WebGL
для двох груп із протилежним порядком висоти, окремого предмета, сусіднього кадру,
кількох каналів маски та великого шару. Реалізація в `src/tiles/TileGroupOrder.js`.

**Перевірюване твердження.** Пізніша синя група дає RGB `[0, 0, 255]`.
Зелений предмет перед нею дає `[0, 255, 0]`. Сусідній кадр зберігає фізичну глибину.

| Мутація | Результат |
| --- | --- |
| Прибрати відсікання за рангом у `applyOrder` | Ранній червоний штрих дає `[255, 0, 0]` замість синього, проба падає. |

## CASTLE-1 — вікна й стики стін

**Формулювання.** Фасадний отвір не перетинає перпендикулярну стіну. На повороті обидві стіни мають спільний діагональний шов; на Т-стику перегородка доходить до грані стіни. Меш і колізія беруть один контур стику.

**Походження.** Ручне рев’ю C3: перегородки потрапляли в отвори, окремі прямокутні торці не складались у кут. Старий тест пускав лише один промінь у центрі вікна й не перевіряв кути.

**Механізм.** `demo/castle/safe-space-castle/castle-c2.test.js`: 15 променів на кожен проріз; у куті P3 — спільні координати шва й промінь у зовнішній чверті, у Т-стику P1 — примикання до внутрішньої грані. Обидві перевірки падають після вимкнення відповідно `blocksWindow` і спільного обчислення `wallFootprints`; мутації прибрано.

**Де живе.** `src/scene/objects/castle/{layout,wallGeometry,index}.js`.

## CASTLE-2 — два каміни і доступ до димоходу

По каміну на кожному боці внутрішньої перегородки NW/NE; одна шахта з двома виходами на P3. Тверді деталі не входять у двір і коридори дверей; шахту можна обійти по P3. `castle-c2.test.js` звіряє фактичні об’єми `castleInterior()` з `castleLayout()` та штатною колізією. Заміна пари одним каміном на фасадній стіні порушує контракт. Геометрію й кадри див. у [QA замку](demo/castle/safe-space-castle/QA.md#qa-cv11-4-interior-розстановка-інтерєру).

## LAND-REEF-1 — просвіт під хвилею

23.12.2026, land L23: на спаді хвилі риби опинялися над водою. У Lagoon з Castle IV перевіряти повний об’єм з деформацією проти води поточного кадру й твердих меж. Мутація: прибрати віднімання занурення в `marine.js` → [покадрова проба](demo/castle/castle-air/castle-v4/lagoon/probe-reef.mjs) при `waveScale=1.5` має виявити непридатний просвіт (`h <= 0`, [QA-L23-1](demo/castle/castle-air/castle-v4/lagoon/QA.md#qa-l23-1-рух-на-спаді-хвилі)).

## CASTLE-3 — видимі стики

Під час моделювання перевіряти кожне примикання. Спільне ребро допустиме. Якщо дві видимі поверхні лежать в одній площині й перекриваються за площею, обрізати їх до спільної межі або залишити одну зовнішню грань. Оглянути стик під косим кутом у русі.

22.12.2026, land L3, під час огляду до коміту. Крізь парапет проступали мерехтливі світлі сходинки. Перевірки рельєфу й ходи бачили висоти та межі проходу, але не бічні трикутники.

`npm test -- castleV4Profile` → CASTLE-3 у `tests/castleV4Profile.test.js` перевіряє готову геометрію з `src/scene/objects/castle/v4/architecture.js`. На обох зовнішніх краях усіх кроків `plan.bends` (понад 100 ребер) має бути щонайменше два трикутники на ребро. У серединному перерізі їхні інтервали висот можуть перекриватися щонайбільше на 0,00001 м через округлення Float32. Для інших вузлів потрібна окрема перевірка.

| Мутація в `curvedPath` | Результат |
|---|---|
| Початкова L3 до виправлення. Проступ на всю ширину `prism(color,cell,…)` і парапет `band(0,.2)` з глибиною 1,26 м | FAIL у `castleV4Profile.test.js`, перекриття двох трикутників 0,02833 м на ребрі від (83, 36,3) |
| Проступ обрізано по внутрішньому краю парапету, обидва мають спільний низ | PASS |

## Як додати інваріант

Лише з інциденту і лише з механізмом (`invariant-guard:add`). Спершу
питання: яка мутація реального коду валить яку перевірку? Немає відповіді —
це рішення, воно йде в [DECISIONS.md](DECISIONS.md).

1. Факти інциденту: що зламалось, коміт і дата, **чому мовчали перевірки**.
2. Механізм: видно в тексті → guard-static; потрібне обчислення без браузера →
   юніт у `tests/`; лише у взаємодії → probe; дефект у тесті → test-review.
3. П'ять полів: формулювання, походження, механізм, перевірюване твердження
   (число), де живе. Рядок у реєстр. Id — вільний (`grep`), за класом межі
   (`BOUNDARY-`, `OWNER-`, `BUDGET-`, `TYPES-`), не за назвою фази.
4. Мутація: показати в diff, показати падіння з іменем файлу, прибрати.
   Таблиця мутації — у секцію.
5. Статичне правило — у `scripts/audit/guard.mjs` з `id`, що збігається з
   реєстром; прогнати guard.

## Чого ці практики НЕ роблять

- **Не замінюють рев'ю.** Guard ловить класи помилок, що вже траплялися.
  Новий клас першою бачить людина.
- **Не дають покриття.** 10 інваріантів — не тести фіч; 4 юніт-скрипти й 13
  проб покривають лише назване в них.
- **Не працюють без циклу фаз.** Реєстр росте лише тоді, коли фаза виправила
  регресію і має для неї механізм. Без цього через пів року тут будуть ті самі
  11 правил.
- **Не безкоштовні.** Кожне правило — код, що може впасти на легальному
  рефакторингу (P15). Правило, що тричі впало хибно, переписують як похідне
  твердження або видаляють — це нормальний хід, не поразка. Регулярні вирази
  OWNER-3/4/5 особливо чутливі до перейменувань.
