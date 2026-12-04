# Handoff: scene-environment — заміри неба й переносний модуль оточення

Стан на 2026-12-04. Гілка `master`, E5b закомічено. Фази з
[SCENE-ENVIRONMENT-SPEC.md](../../SCENE-ENVIRONMENT-SPEC.md) v1.1 (далі — «спека»).
E0, E1, E2, E2b, E3, E4, E5a, E5b закрито; відкрито E6 (спека §5.7, §6; E5 спеки
розділено на E5a і E5b — рішення власника 2026-12-04). Код теми — `src/environment/` (модуль) і
`src/environment-bindings/hostBinding.js`, `applySun` і `renderFrame` у `main.js`;
LDR-демо — `env-demo.html` + `demo/envDemo.js`; пакування — `scripts/pack-environment.mjs`.

> **Далі:** E6 — передача копії 1.1 у Tilecraft (спека §5.5, §5.6, §6, §7 п.10); на старті — питання власнику, хто комітить у Tilecraft.

Локальний стенд: `http://localhost:5199/`; правило стенду — `AGENTS.md` →
«Локальний стенд».

## НЕЗАКРИТЕ — почни звідси

Порядок тем, визначений власником 2026-11-23: **E0 → E1 → mood-weather M1a →
M1b → E2 → M2 → …** Після E2 наступна фаза — mood-weather M2
([docs/mood-weather/HANDOFF.md](../mood-weather/HANDOFF.md)); E2b — після неї.
`main.js` у цей час не правлять паралельно інші теми.

Guard для всіх фаз: `npm run guard` зелений (OWNER-1…5, BOUNDARY-1…3,
BUDGET-1, TEX-1, TYPES-1); `npm test` зелений; `?tiles=none` і
`runBenchmark({ shot })` поводяться як до фази. Порядок перевірок —
guard → focused → probe ([TESTING.md](../../TESTING.md#рівні-прогону)).

~~1. **E0 — заміри** (спека §4, §6): мітка `sky` у `GpuTimer`,
   `app.measureEnvironment()`, кнопка Measure sky, проба
   `scripts/probe-scene-env-measure.mjs`.~~ — ЗАКРИТО 2026-11-23: [QA.md](QA.md) → E0;
   рішення §4 — [DECISIONS.md](../../DECISIONS.md) «Оточення: оновлення неба в часі».

~~2. **E1 — виділення модуля** (спека §5.1–§5.3). `src/environment/`
   (`index.js`, `atmosphere.js`, `skyBake.js`, `skyBackground.js`, `sun.js`,
   `fullscreen.js`) + `src/environment-bindings/hostBinding.js` (сонце →
   DirectionalLight і тінь). `main.js` створює оточення через
   `createEnvironment`; `env.cube`, `env.sun.direction`, `env.sun.color` —
   ті самі об'єкти за ідентичністю, що отримують `terrain.js` і
   `OceanSurface.js`. `measureEnvironment.js` переходить у модуль разом із
   небом (проба E0 має лишитися зеленою). `state.js`, `mood.js`, `ldr.js`, `ui/moodPad.js` і
   `seaBinding.js` — не тут (E2, mood-weather M1a/M1b, E3).
   - guard: **BOUNDARY-2 розширюється** на `src/environment/**` (рішення
     власника 2026-11-23, замість окремого `check:environment` зі спеки
     §5.2); `SUN_OWNER` OWNER-4 переїжджає в модуль, baseline лишається 6
     (опускає mood-weather M1a); мутація «файл модуля імпортує `../water/…`» валить guard.
   - проба (рішення власника 2026-11-23): readback 6 граней куба, `sunDir`,
     `sunColor` при тих самих параметрах до й після — різниця ≤ 1/255 на
     канал; плюс знімки шотів `Golden hour`, `Lagoon`, `Aerial`, `Tiles` зі
     зупиненим `elapsed` (новий дебаг-хук) — ≤ 1/255 поза дитером.
     Еталон знімається **до** перенесення коду.
   - QA очима: шоти, підводний вигляд, відновлення після
     `webglcontextrestored`.~~ — ЗАКРИТО 2026-11-23: [QA.md](QA.md) → E1; з API §5.3
     поки лише `createEnvironment`, `params`, `sun`, `cube`, `background`, `update()`,
     `dispose()` — решта в E2.

~~3. **E2 — плавне небо** (спека §4, §5.3 `setState`/`update`, `on`,
   `restoreContext`). `state.js` з τ-згладжуванням; за рішенням E0 (DECISIONS.md): у русі куб 1024² — грань за
   кадр, PMREM не оновлюється; у спокої — `scene.environment` = PMREM копії
   куба 256²; тінь раз на 0.5 с під час руху. Після mood-weather M1b.
   - проба: перехід станів дає монотонну зміну `sunDir`, без кадрів із
     повним перепіканням під час руху; `update()` повертає
     `{ sunChanged, cubeChanged }`.
   - критерій спеки §7 п.3 (≤ 33 мс через `sky`) — телефон власника
     (Xclipse 540, кнопка Measure sky / запис), спека називає Nord 4.~~ — ЗАКРИТО
     2026-11-23: [QA.md](QA.md) → E2; IBL — PMREM 64² і в русі (QA-E2-1 власника,
     DECISIONS уточнено); §7 п.3 на телефоні ще не міряно — відкрите питання нижче.

~~4. **E2b — анімовані хмари** (спека §3.3). Після mood-weather M2. Хмари в `BG_FRAG` з `uTime` і
   вітром хмар; той самий `uTime` у кубі при перепіканні; `cloudSpeed` у
   стані.
   - проба: два знімки тла з різницею 1 с відрізняються в зоні хмар, а без
     хмар (`cloudCoverage = 0`) — ні.
   - критерій §7 п.4 (немає стрибка на відбитті) — запис екрана, власник.~~ — ЗАКРИТО
     2026-11-23: [QA.md](QA.md) → E2b; тіні хмар (§3.3 п.3) не робились; запис §7 п.4
     (QA-E2b-2) і телефон (QA-E2b-5) — за власником, відкрите питання нижче.

~~5. **E3 — LDR** (спека §5.4). `output: 'ldr'`, `lowerHemisphere: 'ground'`,
   `env.ldrLights()`; `ldr.js`; сторінка `env-demo.html` без води:
   MeshStandard + MeshBasic-«кадр» під дев'ятьма якорями.
   - проба: критерії §7 п.5–6 — білий ≥ 0.55, чорний ≤ 0.25 sRGB під усіма
     якорями; ΔE ≤ 2 до three у ясний полудень; `renderer.toneMapping` після
     `createEnvironment` незмінний.
   - потребує даних якорів з mood-weather M1a (`MOOD_MAP_V1`).~~ — ЗАКРИТО
     2026-11-24: [QA.md](QA.md) → E3; IBL у LDR калібровано лише на полудні —
     відкрите питання нижче.

~~6. **E4 — пакет для three** (спека §5.5, §5.6). Печатка версії
   `scene-environment@x.y`, README модуля, чернетка спеки для Tilecraft.
   - перевірка: тест копіює `src/environment/` у тимчасову теку й імпортує
     `index.js`, маючи лише `three`.
   - §8 відповіджено: копія з печаткою зараз (§5.6 a). У чернетку спеки Tilecraft —
     вимкнення дрейфу хмар для three (§5.5 п.6: перепікання лише на зміну стану;
     зараз у LDR куб перепікається й при дрейфі, демо ставить `cloudSpeed 0`).~~ — ЗАКРИТО
     2026-11-24: [QA.md](QA.md) → E4; копію в Tilecraft не покладено (там лише читаємо).

Версія 1.1 (спека §5.7, рішення власника 2026-12-03): пробна копія 1.0 у Tilecraft
`a0c2318c` валить його guard правилами I4 (`click`) і I-C3 (i18n у `core/`) — обидва на
`ui/moodPad.js`. Порядок: E5a → E5b → E6. E5a і E5b не змінюють видимого в Ultra-Water.

~~7. **E5a — дрейф хмар лише для тла `'sky'`** (спека §5.7 п.1, §7 п.7, §8 п.11).
   При `background: 'gradient'` хмари не рухаються, куб на дрейф не перепікається,
   `env.active === false` у спокої при будь-якому `cloudSpeed`; `cloudCoverage` далі
   впливає на світло й колір градієнта. Для `'sky'` — як у 1.0. Код: `index.js`
   (`env.active`, `env.clouds`, гілка дрейфу в `update`); демо `demo/envDemo.js`
   більше не потребує `cloudSpeed: 0`.
   - еталон: `PROBE_MODE=capture` у `probe-scene-env-identity` **до** зміни коду.
   - guard: усе як вище, без нових правил.
   - проба: нова гілка в `probe-scene-env-clouds` (або `probe-scene-env-ldr`) — тло
     `'gradient'`, `cloudSpeed: 1`, 10 с спокою: `env.active === false`, сума `faces`
     з `update()` = 0; `'sky'` — дрейф і перепікання як у 1.0;
     `probe-scene-env-identity` Δ 0 до еталона.
   - QA (чернетка): `qa:open` `env-demo.html`; `qa:action` у консолі
     `envDemo.env.set({ cloudSpeed: 1 })`, почекати 10 с; `qa:inspect`
     `envDemo.env.active`, лічильник кадрів неба; `qa:expected` `false`, тло стоїть,
     колір і світло як до фази. Друге: `qa:open` `/` (Ultra-Water) → хмари пливуть як у 1.0.~~ — ЗАКРИТО
   2026-12-04: [QA.md](QA.md) → E5a; версія модуля ще `1.0` — `1.1` ставить E5b.

~~8. **E5b — віджет 1.1: ввід без `click`, тексти від хоста, правило guard, печатка 1.1**
   (спека §5.7 п.2–5, §7 п.8–9, §8 п.10). Зачіпає код теми mood-weather
   (`src/environment/ui/moodPad.js`; mood-weather зараз стоїть на M4 — конфлікту немає).
   - спершу правило guard (RED на коді 1.0: 4 `click` у `moodPad.js` + імпорт
     `./i18n/es/…`): у `src/environment/**` немає `addEventListener('click' | 'mouse…')`
     і збігів `/\bmessageKey\b|\bi18n\b|\.t\s*\(/`; запис у [INVARIANTS.md](../../INVARIANTS.md)
     з походженням — інцидент 2026-12-03 (новий ID або розширення BOUNDARY-2 — вирішити у фазі,
     за `invariant-guard`).
   - кнопки (запрошення, «тихо», «плин», відкрити/закрити) — `pointerup` у межах кнопки,
     Enter і Space з клавіатури; перетягування — як було.
   - `createMoodPad({ …, text })`: у модулі лише англійський набір (форма
     `MOOD_LOCALES.en` 1.0); uk і es — у `src/environment-bindings/`, передає `main.js`.
   - `ENVIRONMENT_VERSION` 1.1, README модуля (ввід, `text`), `tests/envPackage.test.js` зелений.
   - guard: новий рядок зелений; мутація — повернути один `click` у `moodPad.js` → FAIL;
     повернути імпорт `./i18n/…` → FAIL.
   - focused: `tests/moodPad.test.js`, `tests/mood.test.js` (перевірка, що кожен якір має слова,
     тепер бере словники з bindings).
   - проба: `probe-mood-m1b`, `-m3`, `-m3b` PASS (дотик, миша, клавіатура);
     рядки віджета для uk / en / es збігаються зі знятими до фази.
   - QA (чернетка): `qa:open` `/` на телефоні (Netlify draft); `qa:action` відкрити віджет
     дотиком, «тихо», «плин», закрити; `qa:inspect` реакцію кнопок; `qa:expected` як у 1.0,
     без подвійного спрацювання. Друге: клавіатура — Tab до кнопки, Enter і Space,
     стрілки на дузі й вікні, Esc. Третє: `setLocale('uk'|'en'|'es')` через embed → ті
     самі рядки, що до фази.~~ — ЗАКРИТО 2026-12-04: [QA.md](QA.md) → E5b; тексти — `setText`
   (рішення власника), правило — BOUNDARY-6; ризик синтетичного `click` від програм зчитування — відкрите питання нижче.

9. **E6 — передача копії 1.1 у Tilecraft** (спека §5.5, §5.6, §6, §7 п.10). Виняток із
   «Tilecraft лише читається» (рішення власника 2026-12-03). `scripts/pack-environment.mjs`
   → `D:/work/js-games/ua-dream/tilecraft/viewer/engines/three/core/environment`;
   [чернетка](TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md) → `viewer/engines/three/WEATHER-MOOD-SPEC.md`
   з рядком у реєстрі тем Tilecraft. Плагін `weather-mood` і shell-власник — не тут.
   - перевірка: `seal.json` копії збігається, печатка 1.1; у Tilecraft
     `node scripts/audit/guard.mjs`, `npm run lint`, `npm run typecheck` зелені з копією.
   - guard Ultra-Water: без змін (код тут не міняється).
   - QA: очима нічого — копію ніхто не імпортує до теми Tilecraft; QA-запис — вивід трьох
     команд Tilecraft і `seal.json`.

### Відкриті питання

- **Спека відстає від рішень 2026-11-23:** §5.2 і §7 п.2 ще описують
  `npm run check:environment` (діє BOUNDARY-2 по `src/environment/**`); §5.3
  показує `lowerHemisphere`/`output` — у коді лише `cubeSize`, `envSize` і `params`;
  §4 пропонує куб 512² у русі й PMREM лише в спокої — у коді 1024² по грані й IBL
  64² кожен цикл граней (DECISIONS). Шот
  `Underwater` з §7 п.1 у коді є (E1 його перевірив). Спеку поправити через
  `handoff:spec scene-environment`.
- ~~**Спека §8** — питання власнику п.1–п.4~~ — ВІДПОВІДЖЕНО 2026-11-24
  (спека §8): тло three — стриманий градієнт, повне небо — опція; копія → інверсія;
  тіні — хоста; продукт пропонує настрій, людина вирішує. E3/E4 більше не блоковані.
- **Еталонний телефон — Samsung Xclipse 540** (рішення власника 2026-11-24,
  спека §8 п.5; §6 і §7 п.3 переписано): E0 міряно на ньому. **§7 п.3 для E2 не виміряно:**
  кадр руху = `lut + face`, кожен 6-й — ще `bake64 + pmrem64`; `pmrem64` на телефоні
  невідомий (256² там 20.4 мс) — Measure sky на телефоні. Після E2b ще й попіксельні хмари в тлі й дрейф
  (рядок `sky` щокадру) — на телефоні не міряно (QA-E2b-5).
- **IBL у LDR** (`LDR_IBL_K` 0.42 у `ldr.js`) підібрано на полудні: стоячий білий з IBL
  0.60 проти 0.62 з півсферою, а в тумані на заході 0.32 — нижче підлоги 0.55; проба
  лише звітує. E4: у пакеті є, для three за замовчуванням вимкнений (чернетка §4 п.9, §7 п.2).
- ~~**Ім'я capability в three**~~ — ВІДПОВІДЖЕНО 2026-12-03 (спека §8 п.6): `weather-mood`.
  ~~**IBL у three**~~ — вимкнено (§8 п.7). ~~**Дрейф хмар з тлом `'gradient'`**~~ — фаза E5a
  (§8 п.11).
- ~~**E5b: зміна мови під час сесії**~~ — ВІДПОВІДЖЕНО 2026-12-04: `moodPad.setText(obj)`; `lang`
  — поле набору рядків. Спека §5.7 п.3 цього ще не називає — поправити через `handoff:spec`.
- **Програми зчитування екрана й віджет 1.1** (спека §5.7 п.2 «доступність не гірша, ніж у 1.0»):
  режим перегляду NVDA/JAWS і частина жестів VoiceOver «натискають» кнопку синтетичним `click` без
  `pointer*`/`keydown` — у 1.1 кнопки на нього не відповідають; Enter/Space у фокус-режимі працюють.
  `onclick =` обійшов би вираз I4, але не правило. Рішення — власника; справжнім зчитувачем не перевірено.
- **E6: звірка guard Tilecraft.** Спеку звірено з Tilecraft `a0c2318c`, HEAD зараз
  `276e5d9b` → на старті E6 перечитати правила I4 / I-C3 і формат реєстру тем Tilecraft.
  Хто комітить у Tilecraft (агент у фазі чи власник) — питання власнику на старті E6.
- **Спека §5.3** не має `background`, `ldrLights().iblExposure`; §5.4 каже «куб у тому
  самому LDR-діапазоні», а в коді куб має власну експозицію IBL — поправити разом із
  рештою відставань через `handoff:spec`.
- **Напрямок вітру хмар** сталий (`CLOUD_WIND_DIR`), не пов'язаний із `windDirection`
  моря; тіні хмар (спека §3.3 п.3) — без фази.
- **`probe-scene-ui` на `?tiles=story-8-frames-hibrid: strip after tap`**: падав
  у E0 і E2 і на коді до фази (E2: git stash 2/2), проходив у E1 і після
  виправлення E2 — нестабільна, тема scene-ui.
- **`main.js` правлять кілька тем** (scene-ui, frame-drag, tile-floaters,
  mood-weather): не брати фази паралельно.

## Що зроблено і працює

Baseline (E5b, 2026-12-04): guard зелений (BOUNDARY-2 і BOUNDARY-6 по 12 файлів, OWNER-4 0,
TEX-1 17, typecheck 0); `npm test` 412/412; проби `probe-scene-env-moodpad`, `probe-mood-m1b`,
`-m3`, `-m3b`, `probe-scene-mobile` PASS; `probe-scene-env-identity` — Δ 0 у чотирьох шотах,
`Tiles` FAIL незалежно від теми (факт нижче).

| підсистема | де | контракт | перевірка |
|---|---|---|---|
| модуль оточення | [src/environment/index.js](../../src/environment/index.js) (`createEnvironment(renderer, { output, lowerHemisphere, background })` → `env`: `params`, `target`, `sun.{direction,color}`, `cube`, `envMap`, `background`, `update(dt)`, `on`, `restoreContext`, `dispose`; кроки замірів `updateSun`, `bakeLuts`, `bakeFace`, `bakeCube`, `bakeCubeInto`); `skyBake.js` (`bakeFaceInto`), `skyBackground.js` (небо попіксельно з LUT і хмарами), `sun.js`, `atmosphere.js`, копія `fullscreen.js` | спека §5; лише `three` і своя папка; `env.cube`/`env.envMap`/`env.sun.*` — сталі об'єкти: куб тримають [terrain.js:340](../../src/scene/terrain.js#L340), [OceanSurface.js:750](../../src/water/OceanSurface.js#L750), `envMap` — `scene.environment` | guard BOUNDARY-2, `probe-scene-env-identity` |
| час неба | [src/environment/state.js](../../src/environment/state.js) (`createSkyState`: `setTarget`, `step`, `SKY_EPS`, з E2b і `cloudSpeed`); `env.setState(next, { tau })`, `env.set` = τ 0, `env.dirty`, `update(dt)` → `{ sunChanged, cubeChanged, moving, faces, pmrem, drift }` | експонента з τ на ключ, азимут коротким шляхом; у русі одна грань 1024² за кадр, після кожних 6 граней IBL = PMREM копії 64² (власний `PMREMGenerator`); у спокої — 6 граней + IBL; `set()` — усе в одному `update` (DECISIONS «Оточення: оновлення неба в часі») | `tests/envState.test.js`, `probe-scene-env-smooth` |
| хмари | [src/environment/clouds.js](../../src/environment/clouds.js) (`CLOUD_GLSL`: `skyWithClouds`, `CLOUD_WIND`, `CLOUD_WIND_DIR`); `env.clouds.{offset,cube,ibl}`, `env.active`, `CLOUD_STEP`, `CLOUD_IBL_STEP` в index.js | спека §3.3: зсув = ∫ `cloudSpeed`·`CLOUD_WIND` dt; тло — живий зсув, куб — прогін 6 граней (по одній за кадр), коли відстав на `CLOUD_STEP`, IBL — на `CLOUD_IBL_STEP`; дрейф не робить `dirty`, хост тікає за `active`; дрейфує лише тло `'sky'` — з `'gradient'` зсув стоїть, у спокої `active` false (§5.7 п.1) | `probe-scene-env-clouds` |
| LDR-вихід | [src/environment/ldr.js](../../src/environment/ldr.js) (`skyLight`, `ldrLighting`, `LDR_REFERENCE`, `THREE_LIGHTS`); `env.ldrLights()`; дефайни `ENV_LDR`/`BG_GRADIENT` у `skyBackground.js`, `LOWER_GROUND` і `uOutScale` у `skyBake.js`; демо [env-demo.html](../../env-demo.html) + `demo/envDemo.js` (`window.envDemo`) | спека §5.4: тло саме робить експозицію + AgX, `toneMapping` хоста не чіпає; світло на CPU — у полудень (A6, t 0.5) = three, інакше одна стиснута яскравість (√, 0.45…1.1) і підлога 0.58 sRGB; куб × `iblExposure`, IBL замінює півсферу | `tests/envLdr.test.js`, `probe-scene-env-ldr` |
| сонячне світло | `bindSunLight(env, light, renderer, { shadowEvery })` у [hostBinding.js](../../src/environment-bindings/hostBinding.js) → `applySunLight(update, dt)`; `applySun`, `setSun` у [main.js:170](../../src/main.js#L170) | `renderFrame` при `env.active` кличе `env.update(dt)` у мітці `sky`; світло — кожен `sunChanged`, тінь 4096² у русі раз на 0.5 с, у спокої одразу; `applySun` = `update(0)` для `set()`; інших писарів `env.params` немає (OWNER-4 0); відновлення контексту — `env.restoreContext()` | guard OWNER-4, `probe-scene-env-smooth` |
| пакет для three | `ENVIRONMENT_VERSION` в [index.js](../../src/environment/index.js); [scripts/pack-environment.mjs](../../scripts/pack-environment.mjs) (`packEnvironment`, `sealHeader`, `SEAL_FILE`); [README.md](../../src/environment/README.md) модуля; стилі віджета — [ui/moodPad.css](../../src/environment/ui/moodPad.css) (`index.html` — `<link>`, телефон — у своєму `<style>`) | спека §5.6 a: копія `.js/.css/.md` з печаткою першим рядком і `seal.json` (sha256 без печатки); заміна лише теки з `seal.json`; чернетка спеки three — [TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md](TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md) | `tests/envPackage.test.js` (копія + лише `three`, окремий node) |
| кадр без часу | `?still` + `app.still({ shot, frames, dt })` у [main.js](../../src/main.js) | цикл не стартує; N кадрів із фіксованим dt, після кожного — GPU-fence і зчитування висот; повертає RGBA останнього кадру | [probe-scene-env-identity.mjs](../../scripts/probe-scene-env-identity.mjs) |
| віджет погоди 1.1 | [ui/moodPad.js](../../src/environment/ui/moodPad.js) (`createMoodPad({ get, input, quiet, flow, text })` → `setText`, `sync`, `progress`; `press`, `MOOD_TEXT_EN`); рядки uk/en/es — [moodText.js](../../src/environment-bindings/moodText.js) (`MOOD_TEXT`, `moodTextOf`), передає `main.js` (`setLocale`) | спека §5.7 п.2–3: кнопки — `pointerup` у межах (захоплення) + Enter/Space, без `click`/`mouse*` і без i18n у модулі (BOUNDARY-6 = вирази I4/I-C3 Tilecraft) | guard BOUNDARY-6, `tests/moodPad.test.js`, `probe-scene-env-moodpad` |
| GPU-таймер | [src/engine/gpuTimer.js](../../src/engine/gpuTimer.js) (`GpuTimer`: `begin(label)`, `ms`, `drain`); мітки — `renderFrame` у [main.js](../../src/main.js) | мітки не вкладаються; зміна неба — мітка `sky` всередині кадру таймера | `runBenchmark`, `probe-scene-env-measure` |
| заміри неба | [src/environment/measure.js](../../src/environment/measure.js) (`measureEnvironment`, кроки хоста — `steps: { spectrum }`); `app.measureEnvironment`, кнопка `#pSky` у `#perf`; копіювання панелі — [src/ui/perfCopy.js](../../src/ui/perfCopy.js) (`DoubleTap`, `bindPanelCopy`) | час між GPU-fence, цикл на паузі (`benchmarking`); кроки lut, face, cube, pmrem (1024², довідково), pmrem256/64/32 і bake256/64/32, shadow, spectrum; параметри неба не змінює | `probe-scene-env-measure`, `tests/perfCopy.test.js` |

## Головні виміряні факти

### Небо й `main.js`

- [PMREM неба] розмір PMREM у three = розмір вихідного куба (`_setSize`, `lodMax` 10 для 1024²) → дешевший PMREM — лише з меншої копії куба. (E0)
- [кілька розмірів PMREM] спільний `PMREMGenerator` three (`WebGLEnvironments`) перевикористовує кешований target без перебудови сіток і шейдерів під новий розмір: після PMREM 256² PMREM 1024² рахувався за ~1 мс і неправильно → кожен розмір — власний `PMREMGenerator`, або в `scene.environment` лише один розмір. (E0)
- [телефон власника, Xclipse 540, 460×834] зміна неба ~280 мс: PMREM 1024² 268–280, PMREM 256² 20.4, 6 граней 9.1, lut 1.3, тінь 0.7–1.8, спектр 1.0 мс; кадр ~21 мс. (E0)
- [desktop AMD 890M, 1280×720] PMREM 1024² 26–39, PMREM 256² 2.1–3.7, 6 граней 1.7–5.0, тінь ≤ 0.6 мс (нижче шуму — доказ перемальовування `shadowCalls` = 2). (E0)
- [GPU-таймер у headless Chromium] запити не повертаються (8 у черзі, `opaque` > 1000 мс) → заміри — за GPU-fence, не за `timer.ms`. (E0)
- [телефон без DevTools] числа з HUD — кнопка Measure sky і подвійний дотик по панелі FPS (копіює текст); кожен драфт — нова адреса, старе посилання дає стару збірку. (E0)
- [новий файл у `src/environment/`] BOUNDARY-2 (`ruleEnvironmentPortable`) пускає лише `three` і відносні шляхи всередині папки; < 7 файлів (`ENV_MIN_FILES`) або без `index.js` — FAIL → файл модуля нічого не імпортує з `engine/`, `water/`, `scene/`. (E1)
- [знімки до/після зміни неба чи модуля] `probe-scene-env-identity` (`?still`, 45 кадрів, dt 1/60) дає Δ 0/255 між прогонами одного коду на 890M → еталон знімати `PROBE_MODE=capture` на коді **до** зміни (git stash + лише хук `?still`), потім порівнювати. (E1)
- [`Math.random` у пробі] three бере UUID кожного об'єкта з `Math.random`; копія `fullscreen.js` додала геометрію й камеру й зсунула послідовність, засіяну на старті сторінки → `Underwater` (поплавці з випадковим yaw) 10 000 каналів із Δ до 46 → засівати безпосередньо перед `app.still()`. (E1)
- [IBL шорстких матеріалів у русі] тримати IBL до спокою — пісок під мілкою водою (рельєф) на заході сонця стрибає в один кадр: Δ ближньої половини кадру 34.7/255 → IBL кожен цикл граней, Δ 0.8–1.3; `probe-scene-env-smooth` ловить. (E2)
- [розмір PMREM] PMREM 256² ≈ 2.8–6 мс, 64² 0.65–2.2, 32² не дешевше за 64² (890M) — вартість малих розмірів у накладних проходах → менше за 64² не брати. (E2)
- [зміна розміру `scene.environment`] PMREM іншого розміру міняє дефайни CubeUV → перекомпіляція всіх `MeshStandardMaterial` → один розмір IBL і в русі, і в спокої. (E2)
- [`sun.direction` після `env.set()`] оновлюється лише в наступному `update`, у headless кадр буває > 300 мс → у пробах чекати `!app.env.dirty`, не таймаут. (E2)
- [чутливість проби] світло сонця ×1.02 дає лише 9 каналів > 1/255 у `Lagoon` (автоекспозиція гасить), висота хмар +0.8 % — куб Δ 4.9e-3 → освітлення кадр ловить слабко; для E2/E3 перевіряти ще `sunLight.intensity`/колір. (E1)

- [проба на `env-demo.html`] демо має власний цикл і тікає `update` лише за `env.active` → чекати `!env.dirty` + 0.5 с і стежити за `active` інтервалом, не чекати `!active`: на регресії дрейфу таке чекання дає таймаут замість читабельного FAIL. (E5a)
- [кадри з хмарами в пробах] з E2b хмари пливуть і в `app.still` (`cloudSpeed` 1 за замовчуванням) → проба, що порівнює код, ставить `app.env.set({ cloudSpeed: 0 })` перед кадрами (identity, smooth). (E2b)
- [тло неба] попіксельні хмари проти вибірки з куба 1024² — до 56/255 у тонких хмарах над горизонтом (куб їх розмивав), решта кадру Δ 0; `runBenchmark` 890M ±0.3 мс (шум). (E2b)
- [зміна хмар і автоекспозиція] після `env.set` покриття хмар кадр «пливе» секундами (404 тис. пікселів за 1 с) → перед порівнянням двох кадрів неба 300 кадрів на усталення. (E2b)

- [LDR-світло, нормування] кожне світло на свою фізичну частку від полудня розносить три: шторм — півсфера ×9.3 (чорний > 0.25), світанок — сонце 4.37 > полуденних 2.5 → одна стиснута яскравість на обидва, сонце ділиться за `through`·`cloudPass`. (E3)
- [LDR-світло, відтінок] сіре небо відносно блакитного полудня дає помаранчевий (насиченість 0.56) → відтінок від ясної частини неба, хмари ведуть його до білого. (E3)
- [IBL у LDR] GPU-небо ~2.4× яскравіше за CPU-оцінку `skyLight` опівдні, і відношення залежить від стану (туман на заході — білий 0.32) → `LDR_IBL_K` тримає лише полудень; точніше — лише зчитуванням з GPU. (E3)
- [зчитування неба з GPU для світла] `readRenderTargetPixelsAsync` у three 0.186 бере лише `UnsignedByte`, half/float не читає асинхронно → світло LDR рахується на CPU (`skyLight`), не з куба. (E3)
- [HDR-шлях після змін тла/куба] дефайни `ENV_LDR`/`BG_GRADIENT`/`LOWER_GROUND` і `uOutScale` 1.0 дають Δ 0 у `probe-scene-env-identity` → нові режими — лише дефайнами, HDR-код не міняти. (E3)

- [інтеграція в three, фон] Tilecraft `36dc43ab`: `aura-control` пише `scene.background = backgroundOf() ?? …`, а `backgroundOf` уже віддає градієнт `scene-presentation` → небо оточення йде через цей гачок, не другим writer-ом. (E4)
- [копія модуля поза репозиторієм] стилі `ui/moodPad.js` жили в `index.html` → копія віджета була б без стилів; новий стиль віджета — лише в `ui/moodPad.css`. (E4)

### Віджет погоди 1.1

- [кнопка віджета в пробі] `el.click()` у `page.evaluate` з 1.1 нічого не робить → натискати `page.click`/`page.tap` або парою `pointerdown`+`pointerup` у центрі кнопки (`press` у `probe-mood-m3b`). (E5b)
- [`setPointerCapture` на синтетичному `PointerEvent`] кидає `NotFoundError` (вказівника браузер не знає) → у `press` захоплення в `try`, інакше проба з подіями ловить pageerror. (E5b)
- [назва якоря при зміні мови] `name.dataset.anchor` — id (`A9`), а `text.names` — за ключем назви → ключ тримати в `dataset.name`; у 1.0 перемикання показувало `A9`. (E5b)

### Стенд і проби

- [`probe-scene-env-identity`, шот `Tiles`] з 2026-12-04 Δ 231, 273 956 каналів до еталона E5a і на коді без змін E5b (stash), решта шотів Δ 0 → вміст тайлів змінився поза темою; перед наступним порівнянням перезняти еталон (`PROBE_MODE=capture`) на коді до зміни. (E5b)
- [правка тексту з регулярками через Python-heredoc чи `sed`] `\b` у звичайному рядку Python стає backspace, `\|` у `sed` — альтернативою, що зіпсувала кожен рядок INVARIANTS.md → такі тексти правити Edit або сирими рядками з файлу-скрипта. (E5b)

- [vitest з Git Bash] після `cd /d/…` диск `d:` малою літерою — vitest 5 падає `failed to find the runner` на будь-якому тесті → запускати з PowerShell (`D:`). (E4)

- [демо-сторінка з власним renderer] guard OWNER-1/2 дозволяє RAF і `new WebGLRenderer` лише в `src/main.js` → скрипт демо поза `src/` (`demo/`), поза збіркою, tsc і lint його не бачать. (E3)

- [GPU-таймер у headless] запит одного кадру з міткою `sky` губиться (чекання `timer.ms.sky` падало й до E2) → мітку ловити шпигуном на `timer.begin` під час руху, HUD лише звітувати. (E2)
- [`WEBGL_lose_context` у пробі] `restoreContext()` у мікрозадачі обробника `webglcontextlost` не отримує відповіді — сторінка висить → кликати через `setTimeout`. (E2)
- [холодний браузер] перший `page.goto` у новому Chromium 14–30 с і до E2b (код до E2b — 19.9 с), межа проб 30 с → разовий таймаут `goto` повторити, не шукати причину у фазі. (E2, E2b)
- [HUD на ландшафті телефона] мітка GPU-таймера щокадру (з E2b `sky`) — рядок у панелі FPS; на 915×412 панель 325 px упиралась у рейку → `max-height` над рейкою з прокруткою в `index.html`, `probe-scene-mobile` ловить. (E2b)
- [`app.still` у `?still`] ~0.13–0.15 с на кадр (GPU-fence + 10 мс), не більше 600 кадрів за виклик → довгі рухи — частинами по 300 і τ ≤ 1 с. (E2)
