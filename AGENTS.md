# AGENTS

## Language

docs: uk
reports: uk

## Локальний стенд

На пряму вимогу власника: під час роботи з цим проєктом піднімати dev-стенд
на `http://localhost:5199/` і залишати його запущеним для перевірки власником
після завершення ходу, рев’ю та коміту. Якщо стенд уже працює, використовувати
його без запуску другого процесу. Зупиняти лише на пряму вимогу власника або
для необхідного перезапуску, після якого знову підняти стенд.

Ця вимога власника має пріоритет над правилом навички handoff про зупинку
сервера перед передачею фази на рев’ю.

**Телефон — лише драфт Netlify** (рішення власника 2026-11-25): мобільні пристрої
перевіряють тільки на `https://story-quest--edge-of-elements.netlify.app/`
(`node scripts/deploy-netlify.mjs --alias story-quest`); ця адреса є в правилі CORS R2.
Dev-стенд із `--host` для телефона не пропонувати. QA-сценарій для телефона —
лише дотики (стік, кнопки, жести), без консолі й клавіатури.

## Реєстр тем

| тема | HANDOFF.md | код | інваріанти |
|---|---|---|---|
| tile-floaters | [HANDOFF.md](HANDOFF.md) | `src/tiles/`, `vite.config.js`, `src/main.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| frame-drag | [docs/frame-drag/HANDOFF.md](docs/frame-drag/HANDOFF.md) | `src/tiles/`, `src/scene/`, `src/main.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| scene-ui | [docs/scene-ui/HANDOFF.md](docs/scene-ui/HANDOFF.md) | `src/ui/`, `src/scene/cameraFlight.js`, `src/scene/cameraRig.js`, `src/scene/stationPoses.js`, `index.html`, `src/main.js`, `src/tiles/TileInteraction.js`, `src/water/shoreMap.js`, `src/engine/halfTexture.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| scene-environment | [docs/scene-environment/HANDOFF.md](docs/scene-environment/HANDOFF.md) | `src/environment/`, `src/environment-bindings/`, `src/engine/gpuTimer.js`, `src/main.js`, `demo/envDemo.js`, `scripts/pack-environment.mjs`; E6 — `tilecraft/viewer/engines/three/core/environment` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| mood-weather | [docs/mood-weather/HANDOFF.md](docs/mood-weather/HANDOFF.md) | `src/environment/mood.js`, `src/environment/ui/`, `src/environment-bindings/seaBinding.js`, `index.html`, `src/main.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| story-quest | [docs/story-quest/HANDOFF.md](docs/story-quest/HANDOFF.md) | `src/catalog/`, `src/walker/`, `src/tiles/`, `src/embed/`, `products/story-quest/`, `products/quest-demo-qa/`, `products/shared/`, `scripts/deploy-netlify.mjs`, `vite.config.js`, `src/main.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| terra | [docs/terra/HANDOFF.md](docs/terra/HANDOFF.md) | `src/scene/maps.js`, `src/scene/islandHeight.js`, `src/scene/lagoonHeight.js`, `src/scene/lagoonDecor.js`, `src/scene/decor.js`, `src/scene/terrain.js`, `src/scene/maps/`, `src/scene/stationPoses.js`, `src/scene/cameraRig.js`, `src/walker/deck.js`, `src/walker/groundWalk.js`, `src/walker/walker.js`, `src/water/shoreMap.js`, `src/embed/anchors.js`, `src/embed/state.js`, `src/tiles/miniatureLayout.js`, `products/shared/contract.js`, `products/story-quest/`, `src/main.js` | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| castle | [demo/castle/safe-space-castle/HANDOFF.md](demo/castle/safe-space-castle/HANDOFF.md) | `demo/castle/safe-space-castle/`, `src/main.js`, `src/scene/objects/castle/`, `src/walker/index.js`, `src/walker/walker.js`, `src/walker/groundWalk.js` (лише опційний вибір опори для замку; поза замком поведінка незмінна) | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба |
| castle-v2 | [demo/castle/castle-air/castle-v2/HANDOFF.md](demo/castle/castle-air/castle-v2/HANDOFF.md) | `demo/castle/castle-air/castle-v2/`, `src/scene/objects/castle/` (лише V2 і оборотні патчі за opt-in), `src/main.js` (лише підключення V2), `products/story-quest/main.js` (лише передача opt-in для QA). `demo/castle/safe-space-castle/` — база для читання й регресії, не редагувати | [INVARIANTS.md](INVARIANTS.md); guard — `npm run guard` з кореня, потім focused, потім проба; V1.1 без прапорця V2 незмінний |
| castle-v3 | [demo/castle/castle-air/castle-v3/HANDOFF.md](demo/castle/castle-air/castle-v3/HANDOFF.md) | `demo/castle/castle-air/castle-v3/` (окремий застосунок до CV3-7 включно; рушій не чіпати). `safe-space-castle/` і `castle-v2/` не читати й не брати як основу | власних поки немає; `node check.mjs` у теці теми, потім `node probe.mjs` (стенд 5199) |
| land | [demo/castle/castle-air/castle-v4/lagoon/HANDOFF.md](demo/castle/castle-air/castle-v4/lagoon/HANDOFF.md) | `demo/castle/castle-air/castle-v4/lagoon/`, `src/scene/objects/castle/v4/`, `src/main.js`, `src/ui/scene.css`, `src/scene/cameraRig.js`, `src/scene/terrain.js`, `src/scene/maps.js`, `src/scene/terrainGrid.js`, `src/scene/terrainGeometry.js`, `src/scene/TerrainContact.js`, `src/scene/lagoonDecor.js`, `src/scene/decor.js`, `scripts/probe-scene-shore.mjs`, `tests/castleV4Profile.test.js`, `tests/castleV4Walk.test.js`, `INVARIANTS.md`, `DECISIONS.md` | [INVARIANTS.md](INVARIANTS.md) і [LANDSCAPE.md](demo/castle/castle-air/castle-v4/lagoon/LANDSCAPE.md). Guard → focused → проби. Зміни рельєфу лише в Lagoon з Castle IV |

## Перевірки фази

Порядок: **guard → focused → probe** ([TESTING.md](TESTING.md#рівні-прогону)).
`npm run guard` (< 2 с) — перед кожним комітом фази; лише він має право
блокувати. Повний прогін — не доказ і не місце, з якого починати. Звіт фази
дає числа **окремо по рівнях**: guard, `npm test`, назва й час кожної проби.

Baseline OWNER-3, OWNER-4 і TYPES-1 лише опускаються: фаза, що прибрала
писаря камери чи сонця або помилку типів, опускає планку в тому ж коміті
(`npm run guard -- --baseline` друкує нові числа, `npm run typecheck -- --baseline`).

Фаза, що виправила регресію **і має для неї механізм** (мутацію, яка валить
перевірку), додає рядок у [INVARIANTS.md](INVARIANTS.md) —
`invariant-guard:add`. Фаза, що прийняла рішення без механізму, додає його в
[DECISIONS.md](DECISIONS.md). Фаза без того й іншого не додає нічого.
