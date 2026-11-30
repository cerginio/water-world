# ES-WA-1 — карта англійських ключів Water

Аудит 2026-11-30. Власник погодив 160 ключів і шляхи 11 каталогів. [План із diff і scope](../../../../../js-games/localize/plans/es/water/L10N-water-PLAN.md).

Сканер Node 24.19.0 виміряв у Water 11 власних дескрипторів, 0 спільних, 0 ES-дескрипторів. У кожному namespace множини явних en та uk збігаються, разом 160 ключів на мову. Усі 11 джерел оголошені як `en`. Знахідки Water — 10 `unregistered-executable`, покриття всього продукту лишається невідомим. Стан checkout на початку аудиту — Water `9328a67b5e2ca5f8acbd8162e2c561572e94fbdb` з фазуванням у робочій копії `HANDOFF.md`, js-games `30163aed840444aa33327f3fb689f72f0e0532dd` з чистим деревом.

## Каталоги

Шляхи каталогів прилягають до споживачів. Так `products/**` не імпортує `src/**` (BOUNDARY-5), а `moodPad.js` імпортує каталог усередині `src/environment/**` (BOUNDARY-2). Ідентичність namespace і порядок дескрипторів збережено в diff плану.

| Джерело та споживач | ES-файл | Явні ключі en | Перевірка в UI або експорті |
| --- | --- | --- | --- |
| `products/quest-demo-qa/main.js` → `TEXT.en` | `products/quest-demo-qa/i18n/es/main.js` | 13 — `bad`, `controls`, `covers`, `done`, `expect`, `failed`, `fps`, `load`, `rate`, `run`, `running`, `story`, `wait` | Стани виконання, `title` картки, `rate(n)` із `null`, `story(id)`, техпанель |
| `products/shared/packZone.js` → `TEXT.en` | `products/shared/i18n/es/packZone.js` | 9 — `empty`, `frame`, `free`, `hands`, `none`, `note`, `pack`, `stow`, `unpack` | Стан рук і рюкзака, дії, `frame(n)` |
| `products/shared/questZones.js` → `TEXT.en` | `products/shared/i18n/es/questZones.js` | 27 — `add`, `back`, `bind`, `byFact`, `byHand`, `cancel`, `card`, `defer`, `deferred`, `del`, `edit`, `here`, `json`, `later`, `md`, `memory`, `noPrompt`, `none`, `offer`, `prompt`, `remove`, `removed`, `save`, `sure`, `text`, `wait`, `write` | Зони квестів і карток, підказки `title`, редактор, підтвердження, `removed(n)` |
| `products/shared/quests.js` → `BIND_WORDS.en` | `products/shared/i18n/es/questBinding.js` | 4 — `frame`, `none`, `place`, `task` | `place(x,z)`, `frame(i)`, `task(t)` у редакторі й експорті |
| `products/shared/quests.js` → `MD.en` | `products/shared/i18n/es/questMarkdown.js` | 7 — `card`, `cards`, `exported`, `none`, `off`, `put`, `tasks` | Заголовки, статуси й порожній стан Markdown-експорту |
| `products/shared/shell.js` → `TEXT.en` | `products/shared/i18n/es/shell.js` | 6 — `close`, `language`, `layout`, `open`, `overlay`, `slide` | `aria-label` відкриття/закриття, назви полів і режими панелі |
| `products/shared/storyZones.js` → `TEXT.en` | `products/shared/i18n/es/storyZones.js` | 7 — `by`, `day`, `failed`, `fallback`, `folderDown`, `frames`, `loading` | `by(credit)`, `frames(n)`, `folderDown(folder,code)`, стан каталогу й підпис часу |
| `products/story-quest/main.js` → `TEXT.en` | `products/story-quest/i18n/es/main.js` | 13 — `calm`, `failed.{http,invalid,network,not-found,unknown,unknown-story}`, `fallback`, `none`, `others`, `pending`, `quiet`, `shore` | `pending(id)`, шість станів помилки, доступна назва панелі заспокоєння та кнопки |
| `src/environment/ui/moodPad.js` → `LOCALES.en` | `src/environment/ui/i18n/es/moodPad.js` | 43 — `aText`, `arc`, `button`, `day`, `dayText`, `flow`, `invite`, `pad`, `quiet`, `sliderA`, `sliderV`, `vText`; `edges.{clear,cloudy,quiet,wind}`; `names.{breeze,calm,fog,overcast,quiet-cloudy,storm,sun-through-clouds,torn-clouds,warm-sun}`; `words.{balance,calm,contentment,distant,energy,excitement,focus,gratitude,heaviness,joy,muted,ordinary,peace,pensiveness,sadness,tension,tiredness,too-much}` | Зберегти порядок масивів `day`, `dayText`, `vText`, `aText`, `invite`; перевірити динамічні імена, live text, `title`, `aria-label`, `aria-valuetext` |
| `src/ui/stationRail.js` → `LABELS.en` | `src/ui/i18n/es/stationRail.js` | 6 — `frame`, `island`, `noStory`, `rail`, `shore`, `story` | `frameLabel()` з номером кадру, `title` та `aria-label` неактивної станції |
| `src/walker/stick.js` → `LABELS.en` | `src/walker/i18n/es/stick.js` | 25 — `break`, `call`, `dive`, `enter`, `fly`, `frameN`, `gather`, `inHands`, `inPack`, `keep`, `keepNote`, `kite`, `land`, `leave`, `lift`, `menu`, `put`, `raise`, `release`, `rise`, `sink`, `stick`, `take`, `unkite`, `water` | `frameN` зберігає `{n}`; меню, дії, `aria-label` і `title` слотів; контекстні клавіші також беруть частину цих підписів |

## Канали до ввімкнення ES

| Канал | Що потрібно звірити в ES-WA-2 |
| --- | --- |
| `src/walker/desktopHints.js` → `TEXT.en` | 12 нових для цього плану ключів — `help`, `actions`, `move`, `run`, `turn`, `look`, `drag`, `mouseLook`, `space`, `kite`, `pack`, `unpack`. `TEXT[locale]` читається без fallback, тому для `es` тут потрібні слова до ввімкнення. Окремі тексти заголовків і ARIA беруться з того самого об’єкта. |
| `products/story-quest/ui-map.json`, `products/quest-demo-qa/ui-map.json`; `placeOf()` та `zonesOf()` | Назви й порожні стани зон, назва та примітка вибору місця, назви мап. `t()` підставляє en/uk, якщо `es` відсутня. |
| `products/shared/storyZones.js` → `WEATHER[].title` | Дев’ять двомовних назв у продуктовій погоді поза `TEXT`; звірити терміни з `moodPad.js`. |
| `products/shared/quests.json` і функції `words()`, `tasksView()`, `promptText()` | Назви задач, факти й підказки, включно з `placeholder` картки й експортом. Для погоджених plural messages зберегти підстановки та перевірити `one`, `many`, `other` у `Intl.PluralRules('es')`. |
| `products/quest-demo-qa/states.json`, `main.js` | Назви груп і карток через `t()`, зібрані `title` і технічні статуси з кодами, повідомленнями та JSON. Визначити, які поля є інтерфейсом, а які — діагностичними даними. |
| `products/shared/shell.js`, продуктові `index.html`, кореневий `index.html` і `env-demo.html` | Назви мов, `iframe.title`, назви вкладок, scene perf labels/`title` й dev demo `aria-label`. Визначити межу технічних поверхонь та зберегти назви продуктів як власні назви, якщо це погоджено. |
| R2 / Tilecraft, заголовки та credits історій, тексти карток користувача | Звірити, де є перекладне English source, а де мають відображатися дані як введено. Повнота віддалених історій невиміряна. |

Результат ES-WA-1 — 160 ключів, 11 нових каталогів, 22 refs після застосування diff. Канали з таблиці вище потребують звірки меж ES-WA-2 та оновлення `scope` і числового приймання до активації. Прототип `docs/story-quest/c-kite-redesign.html` поза runtime-прийманням. Тест перевіряє `pickLocale` для `es` з явним списком доступних мов. Обидві оболонки поки використовують список en/uk.
