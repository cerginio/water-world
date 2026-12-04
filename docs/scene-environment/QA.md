# QA: scene-environment

**Деплой:** `node scripts/deploy-netlify.mjs --alias story-quest`

Локально з каталогу `D:/work/_tools/water-3d/Ultra-Water`: `npm install`, потім
`npm run dev`. Стенд — `http://localhost:5199/`; якщо вже працює, другий процес
не запускати. Інтернет не потрібен. За правилом `AGENTS.md` стенд лишається
запущеним після рев'ю.

Телефон — лише драфт Netlify `https://story-quest--edge-of-elements.netlify.app/`
(рядок «Деплой» вище; рішення власника 2026-11-25, `AGENTS.md` → «Локальний стенд»).
Сценарії для телефона — лише дотики. Старі сценарії нижче, що кажуть про `--host`,
відкривайте на драфті.

## E6. Передача пакета 1.1 у Tilecraft

**Прийнято власником через `handoff:next` 2026-12-04.**

Копія в `viewer/engines/three/core/environment/` має печатку Ultra-Water
`bbd7356` від 2026-12-04. Специфікація — `viewer/engines/three/WEATHER-MOOD-SPEC.md`,
тема `weather-mood` — у `ua-dream/AGENTS.md`. За дорученням власника Codex
створив коміт Tilecraft `442a9d15` у гілці `feat/islands_mvp`. Перевірки
передачі виконано в терміналі. Підключення пакета до сцени належить до теми
Tilecraft `weather-mood`.

- Ultra-Water — перед комітом guard пройшов за 0,37 с, typecheck 0 помилок.
  Під час рев’ю focused 3/3,
  `npm test` 412/412.
- Tilecraft — перед комітом guard пройшов по 306 файлах, I4 — 0 слухачів,
  I-C3 — пройшов, shared strict — 0 діагностик. Окремий typecheck — 0 помилок.
  Імпорт пакета й 14/14 SHA-256 підтверджено.
- `npm run lint` до і після копіювання повернув код 1 із тими самими
  9 помилками `eslint(no-unused-expressions)` і 133 попередженнями.
  Цільовий oxlint для пакета повернув код 0 без діагностик.

### QA-E6-1. Печатка пакета

**qa:mode:** cli
**qa:open:** PowerShell, `D:/work/js-games/ua-dream/tilecraft`.
**qa:action:** виконати в терміналі цей блок. Git-блоби джерела мають LF,
перевірка враховує перетворення Git на CRLF під час checkout.

```powershell
@'
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { ENVIRONMENT_VERSION } from './viewer/engines/three/core/environment/index.js';

const root = 'viewer/engines/three/core/environment';
const seal = JSON.parse(readFileSync(root + '/seal.json', 'utf8'));
assert.equal(seal.version, '1.1');
assert.equal(ENVIRONMENT_VERSION, seal.version);
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => (entry.parentPath + '/' + entry.name).slice(root.length + 1).replaceAll('\\', '/'))
  .filter(file => file !== 'seal.json');
assert.deepEqual(files.sort(), Object.keys(seal.files).sort());
const stamp = 'scene-environment@' + seal.version + ', source: Ultra-Water ' + seal.commit + ' ' + seal.date;
for (const [file, hash] of Object.entries(seal.files)) {
  const lines = readFileSync(root + '/' + file, 'utf8').replaceAll('\r\n', '\n').split('\n');
  assert.ok(lines.shift().includes(stamp), file);
  if (file.endsWith('.md')) assert.equal(lines.shift(), '', file);
  assert.equal(createHash('sha256').update(lines.join('\n')).digest('hex'), hash, file);
}
console.log(stamp + ' — ' + files.length + '/' + files.length + ' SHA-256 OK');
'@ | node --input-type=module
```

**qa:inspect:** рядок версії та кількість підтверджених SHA-256 у stdout.
**qa:expected:** `scene-environment@1.1, source: Ultra-Water bbd7356 2026-12-04 — 14/14 SHA-256 OK`.

### QA-E6-2. Guard Tilecraft

**qa:mode:** cli
**qa:open:** PowerShell, `D:/work/js-games/ua-dream/tilecraft`.
**qa:action:** виконати `node scripts/audit/guard.mjs`.
**qa:inspect:** рядки I4 та I-C3 і код виходу.
**qa:expected:** код 0, I4 — 0 слухачів, I-C3 позначено `✓`.

### QA-E6-3. Typecheck Tilecraft

**qa:mode:** cli
**qa:open:** PowerShell, `D:/work/js-games/ua-dream/tilecraft`.
**qa:action:** виконати `npm run typecheck`.
**qa:inspect:** підсумок typecheck.
**qa:expected:** код 0 і `typecheck: 0 помилок, baseline тримається.`

### QA-E6-4. Лінтер копії

**qa:mode:** cli
**qa:open:** PowerShell, `D:/work/js-games/ua-dream/tilecraft`.
**qa:action:** виконати `./node_modules/.bin/oxlint.cmd viewer/engines/three/core/environment`.
**qa:inspect:** діагностики для `core/environment/` і код виходу.
**qa:expected:** код 0, діагностик немає.


## E5b. Віджет 1.1: ввід без `click`, тексти від хоста

**Прийнято власником через `handoff:next` 2026-12-04.**

Спека §5.7 п.2–5, §7 п.8–9, §8 п.10. Видимого в Ultra-Water не змінено: той самий
віджет, ті самі рядки.

- **Ввід.** Кнопки віджета (кругла кнопка, запрошення, «Затихнути», «Плин дня») діють
  на `pointerup` у межах кнопки й на Enter/Space (`press` у
  [ui/moodPad.js](../../src/environment/ui/moodPad.js)). Вказівник захоплюється на
  натисканні: палець, що зісковзнув і піднявся поза кнопкою, нічого не робить.
  Утримуваний Space спрацьовує один раз. Перетягування на дузі й вікні — як було.
- **Тексти.** У модулі лишився тільки англійський набір `MOOD_TEXT_EN`, `MOOD_LOCALES` прибрано.
  Хост дає рядки через `createMoodPad({ text })` і `moodPad.setText(text)` (рішення власника
  2026-12-04 на старті E5b: `setText`, а не `setLocale` з картою). uk/en/es лежать у
  [src/environment-bindings/moodText.js](../../src/environment-bindings/moodText.js)
  (`MOOD_TEXT`, `moodTextOf`); `main.js` передає їх під час створення і в `setLocale`.
  Файл `src/environment/ui/i18n/es/moodPad.js` видалено.
- **Guard.** Нове правило BOUNDARY-6 `environment-host-neutral` використовує ті самі
  регулярні вирази, що I4 та I-C3 у Tilecraft `276e5d9b`. Запис —
  [INVARIANTS.md](../../INVARIANTS.md#boundary-6--модуль-оточення-проходить-guard-tilecraft).
- **Версія** — `scene-environment@1.1`; README модуля описує ввід і `text`.
- **Попутно виправлено.** Якщо мову перемикали, коли було видно назву якоря, вона ставала
  id якоря (`A9` замість «Calm»), бо словник шукали за `dataset.anchor` (id).
  Тепер ключ — `dataset.name`.

Guard зелений (BOUNDARY-2 12 файлів, **BOUNDARY-6 12 файлів**, OWNER-4 0, TEX-1 17,
typecheck 0, 0.28 с). Focused `moodPad`, `mood`, `envPackage`, `products` — 90/90;
`npm test` 412/412. Проби (AMD Radeon 890M, стенд 5199):

| перевірка | результат |
|---|---|
| guard на коді 1.0 (`moodPad.js` і `i18n/es` з `HEAD`) | ✗ BOUNDARY-6: `4 слухач(ів) click/mouse*` і `i18n` |
| мутація: `press(flowBtn, …)` → `addEventListener('click', …)` | ✗ BOUNDARY-6: `1 слухач(ів) click/mouse*` |
| мутація: `import es from './i18n/es/moodPad.js'` | ✗ BOUNDARY-6: `i18n — у Tilecraft I-C3` |
| рядки віджета uk/en/es: збудований у мові (`?lang=`) і після кожного перемикання — 12 знімків × 15 полів, до і після фази | 171 з 180 полів збігаються; 9 відрізняються лише назвою якоря після перемикання (`A9` → «Штиль»/«Calm»/«Calma», виправлення вище) |
| `probe-scene-env-moodpad` (нова) | миша, зісковзування, Enter/Space, утримуваний Space, Esc, дотик (412×915), назва при зміні мови — PASS 9.1 с |
| мутація: `press` без перевірки «в межах кнопки» | `probe-scene-env-moodpad` FAIL `a press that slides off and lifts outside does nothing` |
| `probe-mood-m1b`, `-m3`, `-m3b` (у m3b «Затихнути» і «Плин дня» натискаються подіями pointer, а не `.click()`) | PASS 8.2 / 29.6 / 59.7 с |
| `probe-scene-mobile` | PASS 16.4 с |
| `probe-scene-env-identity` (еталон E5a) | Golden hour, Lagoon, Aerial, Underwater — Δ 0/255; **Tiles — Δ 231, 273 956 каналів і на коді без змін фази** (stash) — незалежно від E5b |

### QA-E5b-1. Телефон: кнопки віджета з одного дотику

**qa:mode:** browser
**qa:open:** на телефоні `https://story-quest--edge-of-elements.netlify.app/`
**qa:action:** торкнутися круглої кнопки погоди → провести пальцем по вікну вгору до «вітер» →
торкнутися «Затихнути» → торкнутися значка «Плин дня» біля дуги, потім ще раз → торкнутися
круглої кнопки.
**qa:inspect:** панель погоди, камінець у вікні, значок «Плин дня».
**qa:expected:** перший дотик відкриває панель, і вона лишається відкритою (не блимає й не
закривається сама). «Затихнути» з'являється при вітрі; після дотику камінець плавно пливе
вниз до «тиша», а кнопка зникає. «Плин дня» вмикається першим дотиком і вимикається другим.
Останній дотик закриває панель. Кожна кнопка спрацьовує один раз. Емуляцію дотику на
412×915 перевіряє проба `probe-scene-env-moodpad`; справжній телефон — лише очима.

### QA-E5b-2. Телефон: палець зісковзнув з кнопки — нічого

**qa:mode:** browser
**qa:open:** на телефоні `https://story-quest--edge-of-elements.netlify.app/`
**qa:action:** покласти палець на круглу кнопку погоди, не відпускаючи відвести його на
3–4 см убік, на сцену, і відпустити.
**qa:inspect:** панель погоди.
**qa:expected:** панель не відкрилась. Для миші це перевіряє проба.

### QA-E5b-3. Клавіатура, як у 1.0

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?desktop&lang=uk`
**qa:action:** клацнути по сцені, Tab до круглої кнопки погоди → Enter → Space → Space →
Tab (запрошення) → Enter → Tab (дуга) → → → Tab («Плин дня») → Tab (вікно) → ↑ ↑ → Esc.
**qa:inspect:** панель, сонце на дузі, камінець, фокус.
**qa:expected:** Enter відкриває панель, Space закриває, Space знову відкриває. Enter на
запрошенні згортає його до першого речення. → двічі зсуває сонце вправо, ↑ двічі піднімає
камінець до вітру. Esc закриває панель, і фокус повертається на круглу кнопку. Сторінка від
Space не прокручується. Проби `probe-mood-m3b` і `probe-scene-env-moodpad` це перевіряють.

### QA-E5b-4. Мова наживо — ті самі рядки, назва якоря теж

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?desktop&lang=uk`
**qa:action:** відкрити віджет мишею, навести вказівник на правий нижній кут вікна (якір
«Штиль») і не рухати; у DevTools → Console по черзі `app.setLocale('en')`, `app.setLocale('es')`,
`app.setLocale('uk')`.
**qa:inspect:** підпис над вказівником, кнопка під вікном, слова під вікном, підписи дуги.
**qa:expected:** назва — «Calm» → «Calma» → «Штиль» (не `A9`); слова — «calm · peace» →
«calma · paz» → «спокій · умиротворення»; під дугою — «dawn noon sunset» → «amanecer mediodía
atardecer» → «світанок полудень захід». Проба `probe-scene-env-moodpad` перевіряє назву і `lang`.

### QA-E5b-5. Guard тримає правила Tilecraft

**qa:mode:** cli
**qa:open:** PowerShell, каталог `D:\work\_tools\water-3d\Ultra-Water`
**qa:action:** `npm run guard`
**qa:inspect:** рядок BOUNDARY-6 і підсумок.
**qa:expected:** `✓ BOUNDARY-6 environment-host-neutral — 12 файл(ів) src/environment/`,
`Інваріанти цілі.`, `typecheck: 0 помилок`.

### QA-E5b-6. Копія 1.1 живе лише з three

**qa:mode:** cli
**qa:open:** PowerShell, каталог `D:\work\_tools\water-3d\Ultra-Water` (не Git Bash — vitest там
не знаходить runner)
**qa:action:** `npx vitest run tests/envPackage.test.js`
**qa:inspect:** підсумок vitest.
**qa:expected:** `Tests  N passed`, 0 failed: у копії версія `1.1`, `ui/moodPad.js` експортує
`createMoodPad` і `MOOD_TEXT_EN` та не експортує `MOOD_LOCALES`.

### Свідомо не зроблено в E5b

- **Активація кнопок допоміжними технологіями (ризик, рішення власника).** Програма зчитування
  екрана в режимі перегляду (NVDA/JAWS browse mode, частина жестів VoiceOver) «натискає»
  кнопку синтетичним `click`, без `pointer*` і без `keydown`. У 1.0 це працювало, а в 1.1
  кнопки на такий `click` не відповідають. Клавіатура у фокус-режимі (Enter/Space) працює.
  Обхід через `onclick =` формально пройшов би регулярний вираз I4, але суперечить самому
  правилу, тому його не робили. Без справжньої програми зчитування не перевірено.
- Спека §5.7 п.3 не називає `setText` і `lang` у наборі рядків — поправити через
  `handoff:spec scene-environment` разом з іншими відставаннями спеки.
- Копію в Tilecraft не покладено — це фаза E6.

## E5a. Дрейф хмар лише для тла `'sky'`

**Прийнято власником через `handoff:next` 2026-12-04.**

Спека §5.7 п.1, §7 п.7, §8 п.11. З тлом `'gradient'` (LDR, three) хмари не
рухаються при будь-якому `cloudSpeed`: куб на дрейф не перепікається, у спокої
`env.active === false` — хост не тікає небо взагалі. `cloudCoverage` далі сіріє
градієнт і світло. Тло `'sky'` (Ultra-Water) — без змін.

Зміни: `drifting()` в [src/environment/index.js](../../src/environment/index.js)
перевіряє `background === 'sky'`; демо [demo/envDemo.js](../../demo/envDemo.js)
більше не ставить `cloudSpeed: 0`; README модуля — дрейф у контракті, пункт
обмежень 1.0 про дрейф прибрано. Версія модуля лишається `1.0` — `1.1` ставить E5b.

Guard зелений (BOUNDARY-2 13 файлів, OWNER-4 0, TEX-1 17, typecheck 0); focused
`envState`, `envLdr`, `envPackage`, `mood`, `moodPad` 95/95; `npm test` 410/410.
Проби (AMD Radeon 890M, стенд 5199):

| проба | результат |
|---|---|
| `probe-scene-env-identity` (еталон знято на коді до E5a) | Δ 0/255, куб і сонце Δ 0 у п'яти шотах, 23.1 с |
| `probe-scene-env-clouds` (нова гілка E5a) | `env-demo` `'gradient'`, `cloudSpeed` 1, 10 с: 0 тіків, 0 граней, `active` жодного разу, зсув хмар 0; `?bg=sky`: 601 тік, 174 грані, зсув 0.030; Golden hour — як в E2b; PASS 49.6 с |
| мутація: `drifting()` без `background === 'sky'` | `probe-scene-env-clouds` FAIL `gradient: env.active stays false at rest` (600 тіків, 174 грані) |
| `probe-scene-env-ldr` | PASS 1.3 с, ΔE76 полудня 0.00…1.88, як в E3 |

### QA-E5a-1. Градієнт: хмари стоять, небо не тікає

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=-1,1&day=0.5`
**qa:action:** у DevTools → Console: `envDemo.env.set({ cloudSpeed: 1 })`, почекати 10 с, потім
`({ active: envDemo.env.active, off: envDemo.env.clouds.offset.toArray() })`.
**qa:inspect:** вивід консолі.
**qa:expected:** `{ active: false, off: [0, 0] }`; тло — рівний сірий градієнт без руху.
Проба `probe-scene-env-clouds` це перевіряє.

### QA-E5a-2. Повне небо в демо дрейфує, як у 1.0

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=-1,1&day=0.5&bg=sky`
**qa:action:** у Console: `envDemo.env.set({ cloudSpeed: 1 })`, почекати 10 с, потім
`({ active: envDemo.env.active, off: envDemo.env.clouds.offset.toArray() })`.
**qa:inspect:** хмари на тлі + вивід консолі.
**qa:expected:** хмари помітно пливуть; `active: true`, `off` ≈ `[0.024, 0.018]` (довжина ≈ 0.030
за 10 с). Проба це перевіряє.

### QA-E5a-3. Ultra-Water: хмари над морем пливуть, як до фази

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Golden hour`; не торкатися 10 с.
**qa:inspect:** небо над горизонтом і його відбиток у воді.
**qa:expected:** хмари повільно пливуть, відбиток іде за ними без стрибка — як після E2b.
Кадр `probe-scene-env-identity` — Δ 0 до еталона, рух — `probe-scene-env-clouds`.

### QA-E5a-4. Покриття хмар далі сіріє градієнт

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=1,0&day=0.5`, потім
`http://localhost:5199/env-demo.html?mood=-1,1&day=0.5`
**qa:action:** нічого; порівняти дві сторінки.
**qa:inspect:** тло вгорі кадру.
**qa:expected:** ясний полудень (`mood=1,0`) — блакитний градієнт; шторм (`mood=-1,1`) — майже
сірий; обидва нерухомі, як в E3.

### Свідомо не зроблено в E5a

- Віджет без `click`, тексти від хоста, правило guard і версія `1.1` — фаза E5b.
- Хмари в кубі тла `'gradient'` стоять на зсуві 0 — їхній вигляд у кубі
  (видно лише з IBL, а IBL у three вимкнено, §8 п.7) не змінювався.

## E4. Пакет для three

**Прийнято власником через `handoff:next` 2026-11-24.** Копію в Tilecraft не
покладено; ім'я capability — відкрите питання чернетки §7 п.1.

Модуль оточення готовий до копіювання в Tilecraft (спека §5.6 a — копія з
печаткою):

- **версія** — `ENVIRONMENT_VERSION = '1.0'` в `src/environment/index.js`;
- **пакування** — `node scripts/pack-environment.mjs <тека>` копіює
  `src/environment/` (`.js`, `.css`, `.md`; 14 файлів), ставить першим рядком
  кожного файла печатку `scene-environment@1.0, source: Ultra-Water <коміт> <дата>`
  (`-dirty`, якщо `src/environment/` має незакомічені зміни) і пише `seal.json`
  з sha256 кожного файла без печатки. Повторне пакування в ту саму теку
  замінює копію повністю; непорожню теку без `seal.json` скрипт не чіпає;
- **README модуля** — [src/environment/README.md](../../src/environment/README.md):
  межа, створення, контракт, рецепт LDR-хоста, віджет, обмеження 1.0, печатка;
- **стилі віджета погоди** переїхали з `index.html` у
  `src/environment/ui/moodPad.css` (рядки 99–209 без змін, `index.html`
  підключає файл `<link>` перед своїм `<style>`); розкладка телефона —
  Ultra-Water — лишилась в `index.html`. Інакше копія віджета приходила б без
  стилів;
- **чернетка спеки для Tilecraft** —
  [TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md](TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md),
  звірена з кодом Tilecraft `36dc43ab` читанням. Головна знахідка: у three вже
  є `scene-presentation.setEnvironment('light' | 'calm')`, що пише фон через той
  самий `backgroundOf` в `aura-control` — ім'я й роль capability вирішує
  власник Tilecraft (чернетка §7 п.1).

Перевірка §5.6 — `tests/envPackage.test.js`: пакує в тимчасову теку поза
репозиторієм, де в `node_modules` лише `three` (junction), і окремий процес
node імпортує звідти `index.js` і `ui/moodPad.js`. Мутація «`sun.js` імпортує
`lil-gui`» валить тест (`ERR_MODULE_NOT_FOUND`), guard BOUNDARY-2 — теж.

Guard зелений (BOUNDARY-2 12 файлів, OWNER-4 0, TEX-1 16, TYPES-1 0); `npm test`
161/161 (+3); `npm run lint` без нових зауважень; `npm run build` +
`verify:dist` — стилі віджета в `dist/assets/index-*.css`. Проби (AMD Radeon
890M, стенд 5199):

| проба | результат |
|---|---|
| `probe-scene-env-identity` (еталон E3) | Δ 0/255, куб і сонце Δ 0 у п'яти шотах, 48.4 с |
| `probe-scene-env-ldr` | PASS 2.9 с, ΔE76 полудня 0.00…1.88, як в E3 |
| `probe-mood-m1b` | PASS 13.5 с |
| `probe-mood-m3` | перший прогін — виняток на холодному браузері, повтор PASS 38.5 с |
| `probe-mood-m3b` | PASS 99.8 с |
| `probe-scene-mobile` | PASS 23.3 с |

### Свідомо не зроблено в E4

- **Копію в Tilecraft не покладено.** Tilecraft з Ultra-Water лише читається;
  скрипт і чернетка — вхід для фази в репозиторії Tilecraft.
- **Дрейф хмар з тлом-градієнтом досі перепікає куб.** Для three — `cloudSpeed: 0`
  у кожному `setState` (README, чернетка §4 п.6); зміна модуля — питання 1.1
  (чернетка §7 п.3).
- **IBL у пакеті є, але за замовчуванням для three вимкнений** (чернетка §4
  п.9): калібровано лише полудень.
- **Спеку SCENE-ENVIRONMENT не правили** (§5.2 `check:environment`, §5.3 API) —
  через `handoff:spec scene-environment`.
- Перевірки sha256 копії на боці Tilecraft немає — лише пропозиція в чернетці §3.

### QA-E4-1. Пакування ставить печатку

**qa:mode:** cli
**qa:open:** PowerShell, каталог `D:\work\_tools\water-3d\Ultra-Water`, після коміту фази.
**qa:action:** `node scripts/pack-environment.mjs $env:TEMP\scene-env-qa`, потім
`Get-Content $env:TEMP\scene-env-qa\state.js -TotalCount 1`.
**qa:inspect:** вивід обох команд.
**qa:expected:** перша друкує `scene-environment@1.0, source: Ultra-Water <коміт фази> <сьогоднішня дата> — a copy: …`
(без `-dirty`) і `14 files → …\scene-env-qa`, exit 0; друга — той самий рядок
після `// `.

### QA-E4-2. `seal.json` перелічує всі файли

**qa:mode:** cli
**qa:open:** PowerShell, той самий каталог, після QA-E4-1.
**qa:action:** `Get-Content $env:TEMP\scene-env-qa\seal.json`.
**qa:inspect:** JSON.
**qa:expected:** `"name": "scene-environment"`, `"version": "1.0"`, `commit`
як у QA-E4-1, у `files` 14 ключів, серед них `README.md`, `ui/moodPad.css`,
`ui/moodPad.js`, `index.js`; значення — 64 шістнадцяткові символи.

### QA-E4-3. Чужу теку скрипт не перезаписує

**qa:mode:** cli
**qa:open:** PowerShell, той самий каталог.
**qa:action:** `node scripts/pack-environment.mjs $env:TEMP`; потім
`Remove-Item -Recurse -Force $env:TEMP\scene-env-qa`.
**qa:inspect:** вивід першої команди й `$LASTEXITCODE`.
**qa:expected:** `pack-environment: …\Temp is not empty and has no seal.json — not a previous copy (--force to overwrite)`,
exit 1; у `$env:TEMP` нічого не змінилось.

### QA-E4-4. Копія живе лише з `three`

**qa:mode:** cli
**qa:open:** PowerShell (Git Bash з `cd /d/…` дає диск `d:` малою літерою, і
vitest 5 падає `failed to find the runner` на будь-якому тесті), каталог
`D:\work\_tools\water-3d\Ultra-Water`.
**qa:action:** `npx vitest run tests/envPackage.test.js`.
**qa:inspect:** підсумок vitest.
**qa:expected:** `Tests  3 passed (3)`.

### QA-E4-5. Вікно погоди виглядає як до фази

**qa:mode:** browser
**qa:open:** `http://localhost:5199/`
**qa:action:** натиснути круглу кнопку погоди праворуч від рейки внизу.
**qa:inspect:** кнопка й відкрита панель.
**qa:expected:** кнопка 56 px з мініатюрою неба й моря праворуч від рейки;
панель над рейкою: запрошення, дуга сонця, вікно погоди 240 px з дев'ятьма
картинками й чотирма словами по краях, слова настрою під вікном. Без
незастилізованих кнопок і тексту в лівому верхньому куті (ознака, що
`moodPad.css` не підключився).

### QA-E4-6. Вікно погоди на телефоні — нижній аркуш

**qa:mode:** browser
**qa:open:** `http://localhost:5199/` у DevTools, режим пристрою 360×780 (або
телефон на стенді з `--host`).
**qa:action:** оновити сторінку, натиснути кнопку погоди.
**qa:inspect:** кнопка й аркуш.
**qa:expected:** кнопка в правому нижньому куті над рейкою; аркуш на всю
ширину над рейкою, вікно ~312 px. Покриває `probe-mood-m1b` (`sheet 344×578`,
`window 312 px`); очима — що нічого не налазить і не обрізане.

### QA-E4-7. README і чернетка читаються без Ultra-Water

**qa:mode:** cli
**qa:open:** [src/environment/README.md](../../src/environment/README.md) і
[TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md](TILECRAFT-ENVIRONMENT-SPEC-DRAFT.md) у редакторі.
**qa:action:** прочитати як агент Tilecraft, що бачить лише копію модуля.
**qa:inspect:** README «Хост LDR (three)», чернетка §2 і §7.
**qa:expected:** з README зрозуміло, як підключити небо й світло в three без
інших файлів; чернетка називає реальні файли Tilecraft (`aura-control.js`,
`scene-presentation.js`, `viewer-session.js:724`) і чотири відкриті питання,
серед них ім'я capability.

## E3. LDR-вихід оточення

**Прийнято власником через `handoff:next` 2026-11-24.** IBL у LDR відкалібровано
лише на полудні — відкрите питання HANDOFF.

Модуль оточення тепер віддає й **LDR**: для хоста на sRGB-канві з
`NoToneMapping` (three), а не лише HDR для Ultra-Water (спека §5.4).
`createEnvironment(renderer, { output: 'ldr' })` дає:

- **тло** з власною експозицією й кривою AgX (копія three), записане в колірний
  простір канви. `renderer.toneMapping` модуль не чіпає, тож кадри на
  `MeshBasicMaterial` не змінюються;
- **тло за замовчуванням — стриманий градієнт** (зеніт → горизонт, усереднений
  по колу, сіріє з хмарністю, без хмар і диска сонця). Повне небо з хмарами —
  `background: 'sky'` (§8 п.1);
- **нижню півсферу `'ground'`** — нейтральний ґрунт замість моря (`lowerHemisphere`);
- **`env.ldrLights()`** — колір та інтенсивність DirectionalLight і кольори
  HemisphereLight, по-новому при кожній зміні сонця (`src/environment/ldr.js`):
  - у ясний полудень (A6, `t = 0.5`) рівно нинішнє світло three: 2 / 2.5, біле,
    ґрунт `#596778`;
  - в інших станах — колір відносно цього полудня і стиснута яскравість
    (√ від фізичного відношення, у межах 0.45…1.1);
  - хмари забирають частку сонця й сірять небо;
  - підлога: білий аркуш, освітлений лише півсферою, не темніший за 0.58 sRGB;
- **IBL** (`env.envMap`) у LDR має власну експозицію (`iblExposure`) і **замінює**
  півсферу, а не додається до неї.

Нова сторінка **`env-demo.html`** без води. Вона налаштована як переглядач three:
кадр на `MeshBasicMaterial` («кадр», ліворуч), та сама сторінка на
`MeshStandardMaterial` — стоячи (по центру) і лежачи (праворуч унизу), ґрунт,
матова й дзеркальна кулі. Праворуч угорі — дев'ять якорів, час доби, перемикачі
`IBL` і `three зараз` (нинішнє світло three на тлі `#1b1d21`). Сторінка лише для
dev-стенду: її скрипт `demo/envDemo.js` лежить поза `src/` (власний renderer і
цикл — guard OWNER-1/2) і в збірку не входить. URL:
`?mood=v,a&day=t&bg=sky&ibl=1&ref=three`.

HDR Ultra-Water не змінився: `probe-scene-env-identity` проти еталона, знятого
на коді до фази, дає Δ 0 у кадрі, кубі й сонці в п'яти шотах.

Guard зелений (BOUNDARY-2 12 файлів, OWNER-4 0, TEX-1 16, TYPES-1 0); `npm test`
158/158 (+31 у новому `tests/envLdr.test.js`); `npm run lint` без нових
зауважень. Проби (AMD Radeon 890M, Chromium ANGLE D3D11, `errors=[]`):

| проба | результат |
|---|---|
| нова `probe-scene-env-ldr` | PASS 1.5 с. §7 п.6: `toneMapping` 0 до, після `createEnvironment` і в кінці. §7 п.5, 9 якорів × `t` 0.05/0.5/0.95, світло півсфери: кадр білий ≥ 1.000, чорний ≤ 0.078; стоячий аркуш білий ≥ 0.574 (A7, захід), чорний ≤ 0.064; лежачий білий ≥ 0.740, чорний ≤ 0.180 (полудень A6). Ясний полудень проти three, ΔE76: кадр 0.00 / 0.00, стоячий 0.00 / 0.00, лежачий білий 0.00, чорний 1.88 (сонце з напрямку оточення, не з three) |
| `probe-scene-env-identity` | еталон до фази → Δ 0/255, куб і сонце Δ 0 у п'яти шотах |
| `probe-scene-env-smooth` | PASS 29.5 с |
| `probe-scene-env-clouds` | PASS 27.9 с |
| `probe-scene-env-measure` | PASS 8.6 с |
| `probe-mood-m2`, `probe-mood-m3b` | PASS 62 с / 63 с |
| `probe-scene-mobile` | PASS |

### Свідомо не зроблено в E3

- **IBL у LDR відкалібровано лише на полудні.** Множник `LDR_IBL_K` 0.42
  підібрано на стенді так, щоб опівдні стоячий білий з IBL дорівнював
  півсфері (0.60 проти 0.62). В інших станах GPU-небо й CPU-оцінка розходяться:
  у тумані на заході стоячий білий з IBL лише 0.32, нижче підлоги. Проба це
  звітує, але не перевіряє. Нинішній three IBL не використовує.
- Світло LDR рахує CPU-модель (пропускання атмосфери + евристика хмар), без
  зчитування з GPU: відповідність небу на око, а не фізична.
- У LDR хмари дрейфують, як і в HDR (`cloudSpeed`), і куб перепікається при
  дрейфі. Спека §5.5 п.6 для three хоче перепікання лише на зміну стану. Демо
  ставить `cloudSpeed 0`; вимкнути дрейф для three — у спеці Tilecraft (E4).
- Критерій для кадру на `MeshBasicMaterial` виконується через незмінний
  `NoToneMapping`: такий кадр не залежить від світла. Підлогу читабельності
  для освітлених аркушів (`MeshStandard`) додано понад спеку.
- `env-demo.html` не в збірці й не на деплої; на телефоні — dev-стенд із `--host`.
- Тіні сонця в демо немає (§8 п.3: тінь — рішення хоста).

### QA-E3-1. Ясний полудень дорівнює нинішньому three

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=1,0&day=0.5`
**qa:action:** увімкнути й вимкнути `three зараз` кілька разів.
**qa:inspect:** три аркуші «Кадр / Frame» і рядки стану в панелі праворуч угорі.
**qa:expected:** змінюється лише тло (небо ↔ темно-сірий `#1b1d21`), а для
лежачого аркуша — ледь помітно відтінок чорного; лівий і стоячий аркуші не
змінюються. Стан без `three зараз`:
`sun #ffffff × 2.50`, `hemi #ffffff/#596778 × 2.00`, `gain 1.00`. ΔE міряє
`probe-scene-env-ldr`, очі — що на перемиканні нічого не «стрибає».

### QA-E3-2. Під усіма якорями аркуші читаються

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?day=0.95`
**qa:action:** по черзі натиснути всі дев'ять кнопок якорів (A1…A9); потім
повзунок «Час доби» на 0.05 і ще раз A1, A7, A9.
**qa:inspect:** стоячий аркуш (по центру) і лежачий (праворуч унизу).
**qa:expected:** на кожному якорі напис «Кадр» на білому й «Frame» на чорному
читаються; білий не сірішає до середнього сірого, чорний не світлішає. На
заході й світанку світло тепле (бежевий білий), у шторм A1 — сіре й
тьмяніше, без кольорових відтінків. Числа (білий ≥ 0.55, чорний ≤ 0.25) покриває
`probe-scene-env-ldr`; очі — природність відтінку.

### QA-E3-3. Тло за замовчуванням стримане, повне небо — опцією

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=1,0&day=0.5`, потім
`http://localhost:5199/env-demo.html?mood=1,0&day=0.5&bg=sky`
**qa:action:** відкрити обидві адреси по черзі.
**qa:inspect:** небо над горизонтом.
**qa:expected:** перша — рівний градієнт від блідо-блакитного вгорі до
світлого горизонту, без хмар і без диска сонця. Друга — блакитне небо з
білими хмарами. Світло на аркушах і рядки стану в обох однакові.

### QA-E3-4. Шторм у повному небі сірий, але не чорний

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=-1,1&day=0.5&bg=sky`
**qa:action:** нічого.
**qa:inspect:** небо і стоячий аркуш.
**qa:expected:** небо суцільно сіре з темнішими хмарами, без пересвіту й без
кольорових плям; стоячий білий аркуш світло-сірий, читається. Рядок стану:
`sun #ffffff × 0.32`, `clouds 0.95`.

### QA-E3-5. IBL відбиває небо й замінює півсферу

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html?mood=1,0&day=0.5`
**qa:action:** увімкнути `IBL`.
**qa:inspect:** дзеркальна куля ліворуч під кадром і стоячий аркуш.
**qa:expected:** куля, що без IBL була чорною, відбиває небо й ґрунт; стоячий
аркуш лишається приблизно тієї ж яскравості (не пересвічується); у панелі
`hemi … × 0 (IBL)`. На заході в тумані (`?mood=-1,-1&day=0.95&ibl=1`) стоячий
аркуш помітно темніший — відомо, див. «Свідомо не зроблено в E3».

### QA-E3-6. Ultra-Water виглядає як до фази

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Golden hour`, потім `Lagoon`.
**qa:inspect:** небо, вода, острів.
**qa:expected:** так само, як до E3: хмари, диск сонця, море під горизонтом у
відбитті. Покрито `probe-scene-env-identity` (Δ 0), очі — для певності.

### QA-E3-7. Тон-мапінг хоста не змінюється

**qa:mode:** browser
**qa:open:** `http://localhost:5199/env-demo.html`
**qa:action:** DevTools → Console:
`[envDemo.toneMapping.before, envDemo.toneMapping.after, envDemo.toneMapping.now()]`
**qa:inspect:** вивід консолі.
**qa:expected:** `[0, 0, 0]` (`THREE.NoToneMapping`).

## E2b. Анімовані хмари

**Прийнято власником через `handoff:next` 2026-11-23.** Запис §7 п.4 (QA-E2b-2) і
телефон (QA-E2b-5) — ще не зроблені, відкрите питання HANDOFF.

Хмари пливуть за вітром хмар (спека §3.3). Розведено масштаби:

- **тло** малює небо попіксельно щокадру — LUT неба й шар хмар (спільний GLSL
  `src/environment/clouds.js`) зі зсувом, що росте на `cloudSpeed × 0.003`
  одиниць площини хмар за секунду (×1 ≈ 0.43°/с над головою, ~19 м/с на висоті
  2.5 км; напрямок сталий);
- **куб** (відбиття у воді, туман) тримає зсув свого останнього запікання; коли
  живі хмари відійшли на 0.001 одиниці (×1 — раз на ~⅓ с), куб перепікає шість
  граней по одній за кадр із найновішого зсуву; **IBL** — лише коли хмари відійшли
  на 0.02 (×1 — раз на ~7 с);
- зсув інтегрується, а не дорівнює `час × швидкість`, тож зміна `cloudSpeed` не
  смикає хмари.

`cloudSpeed` — новий ключ стану неба (`env.setState`/`set`, τ як в інших), слайдер
у Controls → Sun & sky (0–5), за замовчуванням 1. Настрій тепер передає небу
«швидкість хмар» з таблиці якорів (A1 ×4 … A9 ×0.2). Дрейф **не** є зміною неба:
`app.env.dirty` лишається `false`, тож `app.mood.state().moving` не «тремтить»;
тікати оточення щокадру хостові каже новий `app.env.active`. Тіні хмар на воді й
рельєфі (третій пункт §3.3) — не в цій фазі.

Що змінилося на екрані без руху: тонкі хмари біля горизонту в тлі різкіші — куб
1024² їх розмивав. Проти коду до E2b при `cloudSpeed 0`: куб і сонце Δ 0
(відносна 2–9·10⁻⁴, шум half float), `Underwater` і `Tiles` (неба в кадрі немає)
Δ 0; `Golden hour` / `Lagoon` / `Aerial` — до 56/255 на 56–70 тис. каналів, усе в
смузі хмар над горизонтом, вода й острів Δ 0. Еталон `probe-scene-env-identity`
перезнято на коді E2b; проба тепер ставить `cloudSpeed 0` перед кадрами (порівнює
код, не час).

Guard зелений за 0.7 с (BOUNDARY-2 11 файлів, OWNER-4 0, TEX-1 16, TYPES-1 21);
`npm test` 109/109 (+1 у `tests/envState.test.js`). Проби (AMD Radeon 890M,
Chromium ANGLE D3D11, `errors=[]`):

| проба | результат |
|---|---|
| нова `probe-scene-env-clouds` | PASS 94 с: Golden hour, хмари 0.38 × 1 — за 1 с 2 148 пікселів неба змінились > 6/255 (макс 11); зсув 0.00300 = 0.003 × 1 с; куб відстає на 0.0008 (≤ 0.001 + прогін граней); 60 тіків, 18 граней (3 прогони), ≤ 1 грань за тік, `dirty` весь час `false`; `cloudCoverage 0` і `cloudSpeed 0` — 0 пікселів > 6/255 (макс 3, зерно post), 0 тіків, `active false` |
| `probe-scene-env-identity` | новий еталон E2b — PASS, повторний прогін Δ 0 у п'яти шотах |
| `probe-scene-env-smooth` | PASS 146 с (з `cloudSpeed 0`: проба про рух стану, дрейф — у пробі хмар); ключі `update()` + `drift` |
| `probe-scene-env-measure` | PASS 13 с |
| `probe-mood-m2` | PASS 92 с |
| `probe-mood-m1b` | PASS 15 с (двічі перед тим — таймаут першого `goto` холодного браузера, відома пастка) |
| `probe-mood-m1a` anchors + field | PASS 15 с |
| `probe-scene-mobile` | PASS після правки CSS (нижче) |
| `probe-scene-rail`, `probe-scene-ui` | PASS 104 с / 61 с |

`probe-scene-mobile` спершу впав на ландшафті 915×412: панель FPS перекрила рейку
на 1 px. Причина: з дрейфом мітка `sky` тепер у GPU-таймерах щокадру — у HUD на
рядок більше (панель 314 → 325 px). Виправлено в `index.html`: на ландшафті
телефона панель не нижча за простір над рейкою, далі прокручується.

`runBenchmark` (1280×720, 890M, медіана 4 × 300 кадрів): Golden hour 13.78 мс
(до E2b 13.81), Aerial 14.11 (13.81), Lagoon 16.42 (16.39) — у межах шуму.

### Свідомо не зроблено в E2b

- Тіні хмар (спека §3.3, третій пункт).
- Напрямок вітру хмар сталий (на північний схід у площині xz), не пов'язаний з
  `windDirection` моря.
- Ціна попіксельного тла й дрейфу на телефоні не міряна — QA-E2b-5.

### QA-E2b-1. Хмари пливуть

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Golden hour`; не торкатися 20 с.
**qa:inspect:** хмари у верхній половині кадру.
**qa:expected:** хмари повільно й рівно зсуваються в один бік (вище над головою —
помітніше, біля горизонту — ледь), форма плавно змінюється; ніяких ривків чи
застигань. Покрито `probe-scene-env-clouds` (рух є), очі — рівність руху.

### QA-E2b-2. Відбиття хмар у воді йде слідом без стрибків (§7 п.4)

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Golden hour`; Sun & sky → `cloudSpeed` → 5;
запис екрана 30 с.
**qa:inspect:** відбиття хмар і неба на воді між берегом і горизонтом, на записі
покадрово.
**qa:expected:** відбиття хмар пливе разом із хмарами в небі; немає періодичного
«клацання» чи стрибка відбиття (куб перепікається по грані кожні кілька кадрів).
Лише очі й запис власника — автоматом не ловиться.

### QA-E2b-3. Швидкість хмар міняється без ривка

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Lagoon`; Sun & sky → `cloudSpeed` → 5, через
5 с → 0, через 5 с → 1.
**qa:inspect:** хмари в небі.
**qa:expected:** на 5 хмари явно швидші, на 0 стоять, на 1 — знову повільно
пливуть; у мить зміни повзунка хмари не перескакують на інше місце.

### QA-E2b-4. Настрій задає швидкість хмар; дрейф — не рух настрою

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** у консолі `app.mood.set(-1, 1)`, потім
`app.env.params.cloudSpeed`; далі `app.mood.to(1, -1)`, чекати 60 с, потім
`[app.env.params.cloudSpeed.toFixed(2), app.env.dirty, app.env.active]`.
**qa:inspect:** вивід консолі й небо.
**qa:expected:** після `set(-1, 1)` — `4` (A1, хмари мчать); через 60 с після
`to(1, -1)` — `['0.20', false, true]`: небо дійшло до A9, хмари ледь пливуть,
`dirty` уже `false`, хоч хмари рухаються.

### QA-E2b-5. Телефон: FPS з хмарами й рядок `sky`

**qa:mode:** browser
**qa:open:** на телефоні `http://<IP ПК>:5199/?fps` (стенд з `--host`).
**qa:action:** дочекатися 10 с; повернути телефон горизонтально; подвійний дотик
по панелі FPS — текст у буфер.
**qa:inspect:** число FPS, рядок `sky` у GPU-таймерах, низ панелі й рейка станцій.
**qa:expected:** FPS не нижчий, ніж до E2b на тому самому виді (якщо є число з
E0/E2 — порівняти); рядок `sky` є і тримається ~0.1–2 мс; горизонтально панель
не залазить на рейку (за потреби прокручується). Скопійований текст — у звіт.

## E2. Плавне небо

**Прийнято власником через `handoff:next` 2026-11-23** після провалу й виправлення
QA-E2-1. §7 п.3 (≤ 33 мс на телефоні) — не виміряно, відкрите питання HANDOFF.

**Провал QA-E2-1 (власник, 2026-11-23) і виправлення.** На заході сонця в
`Lagoon` дальня вода (відбиття куба) змінювалася плавно, а ближня — пісок під
мілкою водою — тримала полуденне світло ~25 с і перестрибувала в один кадр, коли
рух скінчився. Причина: пісок — рельєф на `MeshStandardMaterial`, його розсіяне
світло (IBL) за рішенням E0 оновлювалося лише в спокої. Тепер IBL — PMREM із
копії неба **64²**, і перераховується **після кожного циклу з шести граней**
(кожен 6-й кадр руху) і ще раз у спокої. Рішення E0 уточнено в DECISIONS
«Оточення: оновлення неба в часі». Стрибок ближньої половини кадру в мить
зупинки (Lagoon, 50° → 5°, τ 0.3 с, середнє по каналах): **34.7/255 до → 0.8–1.3/255
після**; тепер це перевірка в `probe-scene-env-smooth`, а мутація «IBL лише в спокої»
її валить.

Небо тепер уміє рухатися: `app.env.setState(стан, { tau })` веде параметри неба
(`elevation`, `azimuth`, `sunIntensity`, `cloudCoverage`, `turbidity`, `rayleigh`)
до цілі експоненційно з τ у секундах — 95 % шляху за 3τ, без перескоку.
`app.env.set(стан)` — як і раніше, одразу. За рішенням E0 (DECISIONS «Оточення:
оновлення неба в часі»):

- **у русі** світло сонця йде за небом кожен кадр, куб неба 1024² (вода, тло)
  перепікається **по одній грані за кадр**, тінь 4096² — раз на 0.5 с, IBL
  шорстких матеріалів (рельєф, скелі, поплавці, тайли) — PMREM із копії неба 64²
  кожен 6-й кадр (`app.env.envMap` = `scene.environment`);
- **у спокої** — ще шість граней із кінцевого стану, потім IBL і тінь.

Віджет погоди й `app.mood.set` поки що міняють небо одразу — плавні переходи
віджета робить mood-weather M2 через цей `setState`.

Що змінилося на екрані без руху: IBL рахується з копії неба 64², а не з куба
1024². Еталон E1 проти IBL 256² (перша спроба E2): кадр Δ ≤ 2/255 (Aerial — 90
каналів, Tiles — 137, решта ≤ 1/255); 64² проти 256²: Δ ≤ 3/255 (Aerial — 1417
каналів, Tiles — 326, решта ≤ 1/255); куб і сонце Δ 0. Еталон
`probe-scene-env-identity` перезнято на коді E2 з 64² (повторний прогін — Δ 0 у
всіх п'яти шотах).

Guard зелений за 0.3 с (BOUNDARY-2 10 файлів, OWNER-4 0, TEX-1 16, TYPES-1 21);
`npm test` 104/104 (+6 у `tests/envState.test.js`), lint без нових попереджень.
Проби після виправлення (AMD Radeon 890M, Chromium ANGLE D3D11, `errors=[]`):

| проба | результат |
|---|---|
| нова `probe-scene-env-smooth` | PASS 30 с: A9 t 0.1 → A1 t 0.5, τ 1 с, dt 1/60 — 547 тіків, 541 у русі, у кожному одна грань; IBL 90 разів у русі, проміжки ≤ 6 тіків; параметри й кут сонця до цілі монотонні; висота 95.0 % на 3τ; тінь 17 разів за 9.03 с руху + 1 у спокої; останній тік — IBL у спокої; кінець = `set()` тієї ж цілі біт у біт (сонце, 309 420 зразків куба); `scene.environment === env.envMap`; втрата + відновлення контексту — 6 граней + IBL за один тік; Lagoon 50° → 5°: ближня вода в мить зупинки Δ 0.77/255 (поріг 5) |
| `probe-scene-env-identity` | новий еталон (64²) — PASS, Δ 0 |
| `probe-scene-env-measure` | PASS 8 с: `lut` 0.54, `face` 0.47, `cube` 1.87, `pmrem` (1024², довідково) 29.2, `pmrem256` 2.80, `pmrem64` 0.65, `bake64` 0.51 мс; HUD: `pmrem64` 1.00 |
| `probe-mood-m1b` | PASS 8 с |
| `probe-mood-m1a` | anchors 9/9 PASS; до виправлення (IBL 256²) — ще field Δ 0, readable 0/3 (відкритий провал M1a, числа в межах ±0.03 від таблиці M1a) |
| `probe-scene-mobile` | PASS 17 с |
| `probe-scene-rail` | PASS 91 с |
| `probe-scene-ui` | PASS 57 с; до виправлення падав на `strip after tap` — **і на коді до E2** (git stash, 2/2), тема scene-ui |

Фікстура `probe-scene-env-measure` виправлена: мітку `sky` вона чекала в
`timer.ms` після одного `set()`, а headless ANGLE губить більшість запитів таймера —
до E2 проба падала так само. Тепер мітку ловить шпигун на `timer.begin` під час
руху, а рядок у HUD лише звітується; після повернення сонця проба чекає
`!app.env.dirty` замість 300 мс.

### QA-E2-1. Сонце сідає плавно

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Lagoon`; у консолі браузера
`app.env.setState({ elevation: 5 }, { tau: 3 })`.
**qa:inspect:** небо, диск сонця, відблиск сонця на воді, тіні острова й скель.
**qa:expected:** сонце опускається неперервно приблизно 10 с і сповільнюється під
кінець; небо біля горизонту жовтіє поступово, без кадру-стрибка й без
підвисання. Тіні подовжуються кроками двічі на секунду (так задумано), а освітлення
острова й пісок під мілкою водою на передньому плані змінюються плавно разом із
дальньою водою — без різкої зміни ближньої води в кінці (провал першої спроби
E2). Через ~25 с `app.env.dirty` у консолі — `false`,
`app.env.params.elevation` — `5`. Монотонність і відсутність повного перепікання в
русі, IBL кожен 6-й кадр і стрибок ближньої води в мить зупинки (Δ 0.77/255)
покриті `probe-scene-env-smooth`; очима — чи помітні кроки тіні й ривки.

### QA-E2-2. Хмари насуваються, відбиття у воді йде слідом

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Golden hour`; у консолі
`app.env.setState({ cloudCoverage: 0.9, turbidity: 6 }, { tau: 4 })`.
**qa:inspect:** небо і його відбиття у воді на передньому плані.
**qa:expected:** за ~12 с небо поступово затягується хмарами й мутнішає;
відбиття у воді змінюється разом із небом — без шва чи різкої межі між частинами
неба (грані куба перепікаються по черзі) і без миттєвого «стрибка» відбиття. Покрито
`probe-scene-env-smooth` лише числами; шви граней бачить тільки око.

### QA-E2-3. Рельєф змінює розсіяне світло разом із небом

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Aerial`; у консолі
`app.env.setState({ elevation: 4, cloudCoverage: 0.85 }, { tau: 2 })`; дивитися до
зупинки (~20 с).
**qa:inspect:** затінені схили острова й скель (те, що освітлює небо, не сонце).
**qa:expected:** затінені схили поступово теплішають і темнішають разом із небом
усі ~20 с руху; коли рух скінчився, у них нічого не змінюється одним кадром. IBL
перераховується кожен 6-й кадр (~10 разів на секунду) — дрібних кроків освітлення
бути не повинно.

### QA-E2-4. Переходи A9 → A1 і назад через стан неба

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** у консолі `app.env.set({ elevation: 17.16, azimuth: 43, sunIntensity: 9, cloudCoverage: 0.12, turbidity: 1.6 })`,
потім `app.env.setState({ elevation: 60, azimuth: 115, sunIntensity: 7, cloudCoverage: 0.95, turbidity: 5 }, { tau: 6 })`;
через ~40 с — назад тим самим `setState` з числами першої команди.
**qa:inspect:** небо, світло на острові, панель FPS (`?fps` в адресі — за
бажанням).
**qa:expected:** з ясного ранку (A9) небо за ~18 с переходить у похмурий
полудень (A1) і назад; сонце рухається по небу, не перестрибує; FPS не падає
помітно під час руху. Числа — сонце
A9 при t 0.1 і A1 при t 0.5 з `MOOD_MAP_V1`/`SUN_PATH_V1` (як у
`probe-scene-env-smooth`). Море не змінюється — це M2.

### QA-E2-5. Measure sky показує вартість кадру руху

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?fps`
**qa:action:** у панелі FPS натиснути `Measure sky`, дочекатися рядка
`sky change`.
**qa:inspect:** рядок `sky change (ms, 10×)` у панелі.
**qa:expected:** у рядку є `face` між `lut` і `cube`:
`sky change (ms, 10×): lut … face … cube … pmrem … pmrem256 … pmrem64 …`. Кадр руху
неба коштує `lut + face`, кожен 6-й — ще запікання 64² і `pmrem64` (на 890M:
0.5 + 0.5, раз на 6 кадрів ще 0.5 + 0.7–1.0 мс). Критерій спеки §7 п.3 (≤ 33 мс
через небо) — **телефон власника**: Measure sky на Xclipse 540, подвійний дотик по
панелі копіює текст; найважче число — `pmrem64` (256² там коштував 20.4 мс). Покрито
`probe-scene-env-measure`.

### QA-E2-6. Втрата контексту посеред руху

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** у консолі `app.env.setState({ elevation: 10 }, { tau: 3 })`, і одразу
`const x = app.renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 1000)`.
**qa:inspect:** уся сцена після відновлення; консоль.
**qa:expected:** приблизно на секунду канвас порожній, потім сцена повертається
з небом, водою й тінями, а сонце продовжує опускатися до 10°; у консолі лише
`Context Lost` / `Context Restored` від three, без помилок. Покрито
`probe-scene-env-smooth` (відновлення в спокої: 6 граней + PMREM за тік).

### Свідомо не зроблено в E2

- **Анімовані хмари** (`uTime`, `cloudSpeed`) — E2b.
- **Віджет і `app.mood.set` — без плавності:** небо в них досі `env.set()`; τ 6 с
  для неба й 10 с для моря — mood-weather M2.
- **Куб у русі — 1024², а не 512², як у спеці §4:** так вирішено в E0 (DECISIONS).
  Спека ще не поправлена (відкрите питання в HANDOFF).
- **`env.ambient`, `lowerHemisphere`, `output`** зі спеки §5.3 — E3.
- **Рядок `sky` у HUD у headless не перевіряється** — запити таймера там губляться;
  на справжньому GPU він є під час руху.

## E1. Виділення модуля оточення

**Прийнято власником через `handoff:next` 2026-11-23** (QA E1 — pass). Разом із
фазою на прохання власника: лінія рейки станцій проходить через центри кружечків
(`#stationRail .track` top 21 → 16 px; зміщення центрів 0 px на desktop 1280×720 і
mobile 412×860), назва `Gelatin Water` у заголовку вкладки й GUI замінена на
`Edge of the Elements`; `probe-scene-rail`, `probe-scene-mobile` PASS після правки.

Небо, атмосфера й сонце переїхали з `src/scene/` у
модуль `src/environment/` (`index.js` → `createEnvironment`, `atmosphere.js`,
`skyBake.js`, `skyBackground.js`, `sun.js`, `measure.js`, копія `fullscreen.js`);
сонце → `DirectionalLight` і тінь — `src/environment-bindings/hostBinding.js`.
`main.js` створює оточення через `createEnvironment` і передає `env` у воду й
рельєф; у консолі тепер `app.env` (було `app.sky`): `app.env.params`,
`app.env.sun.direction`, `app.env.sun.color`, `app.env.cube`. **На екрані не має
змінитися нічого.**

Guard зелений за 0.24 с (BOUNDARY-2 тепер `environment-portable — 7 файл(ів)`,
OWNER-4 6 — без змін, TYPES-1 21, TEX-1 16). `npm test` 66/66, lint без нових
попереджень, `npm run build` + `verify:dist` OK. Проби (AMD Radeon 890M, Chromium
ANGLE D3D11, `errors=[]`):

| проба | результат |
|---|---|
| нова `probe-scene-env-identity` (еталон знято на коді до перенесення) | PASS 25.1 с: 5 шотів — кадр Δ 0/255, куб Δ 0, `sunDir`/`sunColor` Δ 0 |
| `probe-scene-env-measure` (E0) | PASS 7.5 с; pmrem 30.85, pmrem256 3.07 мс |
| `probe-scene-mobile` | PASS 17 с |
| `probe-scene-rail` | PASS 87 с |
| `probe-scene-ui` | PASS 43 с (у E0 падав на `strip after tap` і без змін — тут не відтворилось) |
| втрата/відновлення контексту (`WEBGL_lose_context`, разовий скрипт) | куб і сонце після відновлення ті самі, `errors=[]` |

Як працює `probe-scene-env-identity`: кожен шот — свіжа сторінка з `?still&desktop`
(цикл кадрів не стартує), `Math.random` засіяний перед `app.still()`;
`app.still({ shot, frames: 45 })` рендерить 45 кадрів із dt = 1/60 і чекає GPU та
зчитування висот води після кожного. Порівнюються RGBA кадру 1280×720, кожен 8-й
тексель шести граней куба й `sunDir`/`sunColor`. Еталон —
`PROBE_MODE=capture`, за замовчуванням у `%TEMP%/scene-env-identity`.
Чутливість перевірено мутаціями: висота хмар `CLOUD_H` 2.5 → 2.52 км — куб Δ 4.9e-3 >
1/255, FAIL; сила сонячного світла ×1.02 у `hostBinding` — `Lagoon`: 9 каналів > 1/255,
FAIL (автоекспозиція гасить більшу частину різниці).

### QA-E1-1. Шоти виглядають так само, як до E1

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls&tiles=story-8-frames-hibrid`
**qa:action:** Controls → `view` → по черзі `Golden hour`, `Lagoon`, `Aerial`, `Tiles`
(для `Tiles` дочекатися, поки поле тайлів з'явиться).
**qa:inspect:** небо, диск сонця, відбиття неба у воді, тіні острова й скель,
освітлення тайлів.
**qa:expected:** кожен шот такий самий, як на E0-драфті
`https://6b043360ba4b5c42bcbf5c10--edge-of-elements.netlify.app/?controls&tiles=story-8-frames-hibrid`:
у `Golden hour` низьке помаранчеве сонце з доріжкою на воді, у `Lagoon` бірюзове
мілководдя під високим сонцем, без чорного неба, без пласкої сірої води, без
темних схилів. Попіксельно покрито `probe-scene-env-identity` (Δ 0/255); очима — те,
що проба не бачить у русі (мерехтіння, стрибки).

### QA-E1-2. Підводний вигляд

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → `view` → `Underwater`.
**qa:inspect:** поверхня води знизу, промені світла, кольори дна.
**qa:expected:** знизу видно світле вікно неба на поверхні, промені світла від
сонця й синьо-зелене дно рифу, як до E1. Сцена не чорна, екран не мерехтить. Покрито
`probe-scene-env-identity` (шот `Underwater`, Δ 0/255).

### QA-E1-3. Сонце з GUI рухає небо, світло й тінь

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?controls`
**qa:action:** Controls → Sun & sky → потягнути `elevation` з ~50 до 5 і
відпустити; потім `cloudCoverage` до 0.9.
**qa:inspect:** небо, острів, тіні, відбиття у воді.
**qa:expected:** при 5° небо біля горизонту жовтіє, острів освітлений теплим
низьким світлом, тіні довгі; при `cloudCoverage` 0.9 небо майже суцільно в хмарах,
і їхнє відбиття видно у воді. Небо, світло й вода змінюються разом, без кадру, де
одне відстає. Частково покрито `probe-scene-env-measure` (зміна сонця дає рядок `sky`).

### QA-E1-4. Відновлення після втрати контексту WebGL

**qa:mode:** browser
**qa:open:** `http://localhost:5199/`
**qa:action:** DevTools → Console:
`window.__lc = app.renderer.getContext().getExtension('WEBGL_lose_context'); __lc.loseContext();`
за 1 с — `__lc.restoreContext();`
**qa:inspect:** сцена; консоль.
**qa:expected:** після `loseContext` картинка застигає або гасне; після
`restoreContext` за 1–3 с повертається те саме небо, сонце, вода й тіні, як до втрати.
У консолі немає червоних помилок (попередження three про втрату контексту — нормально).
Автоматично перевірено разовим скриптом: сума текселів куба й `sunDir` до/після рівні.

### QA-E1-5. Measure sky працює після перенесення

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?fps`
**qa:action:** натиснути **Measure sky** у панелі FPS.
**qa:inspect:** HUD під кнопками.
**qa:expected:** спершу `measuring sky…`, через 5–15 с — `sky change (ms, 10×): lut … cube …
pmrem … pmrem256 …` і `shadow … spectrum … (W×H)`, ті самі шість чисел, що в E0
(на 890M pmrem ~31 мс); після виміру хвилі рухаються знову. Покрито `probe-scene-env-measure`.

### QA-E1-6. Хук `?still` — кадр без часу

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?still&desktop`
**qa:action:** DevTools → Console: `(await app.still({ shot: 'Lagoon', frames: 45 })).shot`
**qa:inspect:** сцена; результат у консолі.
**qa:expected:** до виклику сцена не рухається (цикл кадрів не запущено); виклик
повертає `'Lagoon'` за ~2–5 с (890M — 3.9 с), на екрані застиглий кадр `Lagoon`. Без `?still`
`app.still()` кидає `app.still needs ?still`. Використовує `probe-scene-env-identity`.

### Свідомо не зроблено в E1

- **API спеки §5.3 — не весь:** `setState`, `update(dt)` → `{ sunChanged, cubeChanged }`,
  `on('sun-changed')`, `ambient`, `restoreContext()` не з'явилися. `env.update()`
  поки що, як і раніше, перепікає все синхронно, а відновлення контексту робить
  `main.js` (`sunDirty = true`). Це E2 (стан і τ-згладжування) і E3.
- `state.js`, `mood.js`, `ldr.js`, `ui/moodPad.js`, `seaBinding.js` — не тут
  (E2, mood-weather M1a/M1b, E3).
- **`fullscreen.js` — копія** `engine/fullscreen.js` (спека §5.2): правку одного треба
  повторити в іншому руками. Через копію three на завантаженні створює на одну
  геометрію й камеру більше — вигляд не змінює.
- Писарів сонця досі 6 (OWNER-4); їх зменшує mood-weather M1a.

## E0. Заміри зміни неба

**Прийнято власником через `handoff:next` 2026-11-23.** Драфт: `https://6b043360ba4b5c42bcbf5c10--edge-of-elements.netlify.app/`
(`probe-scene-env-measure` з `PROBE_BASE` — PASS 11.1 с, pmrem 28.3 / pmrem256 2.6 мс на prod-збірці). Guard зелений за 0.29 с (OWNER-4 6 — без змін,
TYPES-1 21, TEX-1 16). `npm test` 66/66 (3 нові — подвійний дотик), lint без нових попереджень. Проби (AMD
Radeon 890M, Chromium ANGLE D3D11, `errors=[]`): нова `probe-scene-env-measure`
PASS 7.3 с; регресія `probe-scene-mobile` PASS 18.9 с. `probe-scene-ui` — FAIL
`?tiles=story-8-frames-hibrid: strip after tap` (три пальці на полі історії не
показують смужку), **так само й без змін E0** (код відкочено через `git stash`,
2 прогони з E0 і 1 без) — незалежна вада, до E0 не належить; решта кроків
проби до неї проходять.

Що змінилося: `sky.update()` розкладено на три кроки (`updateSun`, `bakeLuts`,
`bakeCube`) без зміни поведінки; зміна неба в кадрі тепер іде всередині кадру
GPU-таймера з міткою `sky`. Нове: `app.measureEnvironment({ repeats })` і кнопка
**Measure sky** у панелі FPS — вимірюють кожен крок зміни неба окремо (час між
двома GPU-fence, тож працює й без розширення таймера на телефоні). Під час
виміру сцена стоїть кілька секунд.

Заміри desktop (AMD Radeon 890M, 1280×720, куб 1024², тінь 4096²; три прогони
по 10 і 30 повторів):

| крок | мс |
|---|---|
| LUT атмосфери | 0.5–1.6 |
| 6 граней куба + mip | 3.4–5.0 |
| **PMREM куба** | **33.8–39.0** |
| тінь сонця 4096² | 0.05–0.6 (2 draw calls: рельєф і скелі) |
| `updateSpectrum` | 0.2–0.6 |
| разом на одну зміну неба | 39.5–43.5 |

Висновок для спеки §4 (desktop): ~85 % вартості — PMREM, який three будує з куба 1024²
для `scene.environment`; варіанти A–D зменшують лише куб (≤ 5 мс). PMREM
читають тільки `MeshStandardMaterial` (рельєф, скелі, поплавці, тайли — усі
шорсткі), вода бере куб напряму. Рішення §4 — нижче, за замірами телефона.

Автоматично: `node scripts/probe-scene-env-measure.mjs` — рядок `sky` у HUD
після зміни сонця (`?fps`), п'ять скінченних чисел > 0, тінь перемальовує
casters, сонце після виміру те саме, цикл рендеру відновлюється, кнопка
Measure sky друкує таблицю в HUD. `PROBE_REPEATS=30` — більше повторів.

### QA-E0-1. Зміна сонця дає рядок `sky` у GPU-таймерах

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?debug`
**qa:action:** Controls → Sun → потягнути `elevation` на кілька градусів і відпустити.
**qa:inspect:** панель FPS, блок `GPU timers` під графіком.
**qa:expected:** серед міток (`sim.fft`, `opaque`, `water`, `post`…) з'являється
рядок `sky` з числом мс і лишається там. Покрито `probe-scene-env-measure`.

### QA-E0-2. Measure sky на desktop: таблиця в HUD, сцена жива після виміру

**qa:mode:** browser
**qa:open:** `http://localhost:5199/?fps`
**qa:action:** натиснути кнопку **Measure sky** у панелі FPS (під «Uncap FPS»).
**qa:inspect:** HUD під кнопками; сама сцена.
**qa:expected:** спершу `measuring sky…`, через 5–15 с — два рядки
`sky change (ms, 10×): lut … cube … pmrem …` і `shadow … spectrum … (W×H)`;
pmrem — найбільше число (на 890M ~35 мс). Сцена кілька секунд стоїть, потім
хвилі рухаються знову; небо, світло й тінь острова такі самі, як до виміру
(без спалаху чи темних схилів).

### QA-E0-3. Заміри на телефоні власника

**qa:mode:** browser
**qa:open:** на телефоні власника `https://6b043360ba4b5c42bcbf5c10--edge-of-elements.netlify.app/?fps`
(або `http://<IP ПК>:5199/?fps` зі стендом з `--host`)
**qa:action:** дочекатися, поки сцена оживе (~10 с); натиснути **Measure sky**;
коли з'явиться таблиця, натиснути ще двічі; потім двічі швидко торкнутися тексту
панелі (не кнопки) і вставити буфер обміну в повідомлення агенту.
**qa:inspect:** два рядки `sky change …` у HUD після кожного натискання.
**qa:expected:** три набори з п'яти чисел (lut, cube, pmrem, shadow, spectrum) і
розмір кадру; після подвійного дотику рамка панелі на мить блакитна, у буфері —
рядок GPU, профіль, FPS, рядки `sky change …` і User-Agent. Сторінка не
перезавантажується й не втрачає контекст WebGL. Desktop-проба цього не замінює.

Телефон власника — **Samsung Xclipse 540** (ANGLE on Vulkan 1.3.279, Chrome 157
Android), mobile profile, 2× MSAA; 2026-11-23, три прогони 10× (460×834, 422×764,
384×695), до появи `pmrem256`:

| крок | Xclipse 540, мс | 890M, мс |
|---|---|---|
| lut | 1.28–1.31 | 0.4–1.6 |
| cube | 8.73–9.06 | 1.7–5.0 |
| **pmrem** | **268.6–280.3** | 26.5–39.0 |
| pmrem256 | **20.39** (окремий прогін, 460×834, PMREM 1024² у ньому — 268.3) | 2.1–3.7 |
| shadow | 0.74–1.61 | 0–0.6 |
| spectrum | 0.95–1.01 | 0.2–0.6 |

Одна зміна неба на телефоні — ~280 мс, з них PMREM 96 %: кожен рух сонця зараз —
зупинка картинки на чверть секунди. PMREM із копії куба 256² — у 13 разів дешевше (20.4 мс):
зміна неба з ним ≈ 33 мс (lut 1.4 + cube 9.1 + pmrem256 20.4 + тінь 1.8).

### QA-E0-4. Подвійний дотик по панелі FPS копіює її текст

**qa:mode:** browser
**qa:open:** `https://6b043360ba4b5c42bcbf5c10--edge-of-elements.netlify.app/?fps` на телефоні
**qa:action:** натиснути **Measure sky**, дочекатися таблиці; двічі швидко торкнутися
числа FPS; вставити буфер обміну в будь-яке текстове поле.
**qa:inspect:** рамка панелі FPS; вставлений текст.
**qa:expected:** рамка панелі на ~1 с стає блакитною (червона — копіювання не
вдалося); сторінка не масштабується; вставлено кілька рядків: GPU, розмір кадру й
профіль, FPS, GPU timers (якщо є), `sky change (ms, 10×): …`, `shadow … spectrum …`,
User-Agent. Подвійний дотик по кнопці нічого не копіює. Покрито
`probe-scene-env-measure` (подвійний клік) і ручною перевіркою дотиком у
мобільному профілі Chromium.

### Свідомо не зроблено в E0

- **Пастка, знайдена в E0:** спільний `PMREMGenerator` three (`WebGLEnvironments`)
  перевикористовує кешований target, не перебудовуючи сітки й шейдери під інший
  розмір; після PMREM куба 256² через нього PMREM куба 1024² рахувався за ~1 мс і
  неправильно. `measureEnvironment` бере для 256² власний генератор; проба ловить
  регресію (друге вимірювання PMREM ≥ 0.5 першого).

- **Рішення §4 записане в [DECISIONS.md](../../DECISIONS.md)** («Оточення: оновлення
  неба в часі»): куб 1024² для води, PMREM із копії 256² лише в спокої, у русі —
  грань за кадр. Реалізація — E2; у E0 код не змінює вигляд.
- **GPU-таймер у headless Chromium** не віддає результатів (8 запитів у черзі,
  `opaque` > 1000 мс) — тому заміри йдуть за GPU-fence, а не за таймером.
- Вигляд сцени не змінювався, тож знімків до/після немає — це критерій E1.
