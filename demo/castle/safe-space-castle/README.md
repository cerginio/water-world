# Safe Space Castle

1. Відкрити `index.html` у браузері — всі SVG та тексти вбудовано, сервер не потрібен.
2. Передати агенту `SPECIFICATION.md`, `diagrams/`, `concept-reference.png`, `IMAGE_PROMPTS.md`.
3. Фази: Discovery → Graybox → Architecture → Interior → Optimization & integration.

## 3D-прев’ю

З кореня Ultra-Water: `npm run dev -- --port 5199 --strictPort`. Відкрити [огляд](http://localhost:5199/?map=lagoon&castle-preview) або [одразу ввійти в аватара](http://localhost:5199/?map=lagoon&castle-preview&walk). `WASD` — ходьба, миша — погляд. Сценарії і результати — [QA.md](QA.md).

Код: `src/main.js` монтує `src/scene/objects/castle/index.js` лише за `castle-preview` на `lagoon`. План і меші використовують `layout.js`; чинний walker одержує опційний resolver лише в цьому прев’ю.

Без `castle-preview` [та сама лагуна відкривається без замку](http://localhost:5199/?map=lagoon). Замок не підміняє [сховище страхів](http://localhost:5199/?map=lagoon&vault-preview) й не вмикається за замовчуванням. Після `dispose()` замок від’єднаний від сцени, його меші та світло звільнені, а збережений callback опори більше не впливає на хід.

### Кадри та обмеження

- Натисни **Castle flyover** над головними воротами у [локальному прев’ю](http://localhost:5199/?map=lagoon&castle-preview). Камера робить два оберти приблизно за 24 с: біля середини стін і над вежами. Наприкінці вона повертається до початкового ракурсу. Достроково зупинити — кнопкою × або Escape.
- З кореня Ultra-Water запусти `CASTLE_CHROME_CHANNEL=chrome node demo/castle/safe-space-castle/capture-tour.mjs`. Стенд натискає ту саму кнопку й зберігає 16 PNG (чотири фасади та чотири діагоналі на кожному колі), `exterior.webm` і `report.json` в окремий каталог `D:/temp/castle-tour-*`. `CASTLE_TOUR_OUT` задає іншу папку, `CASTLE_TOUR_URL` — адресу стенду.
- Для іншого прольоту зареєструй `addRoute({ id, duration, marks, sample })` у `createCastleTours`, а кнопку — `addTrigger({ id, route, label, anchor, front?, range? })`. `sample(seconds, pose)` заповнює `pose.position` і `pose.target`; точки маршруту й кнопки задані в локальних координатах замку. Позначки `marks` — `{ id, at }` у секундах, у зростаючому порядку. Для маршруту, що проходить нижче зовнішнього рельєфу, можна задати `clamp: false` і перевірити проходження між стінами вручну.
- `probe-c5.mjs` зберігає однакові ракурси з/без замку (`island-*.png`, `castle-*.png`) і `report.json`; `probe-c2.mjs --interior` — кадри пройденого P0–P4 та панорам. Точні команди і протокол — [QA.md](QA.md#c5-optimization--integration--закрито).
- Desktop-виміри стосуються зафіксованих ракурсів і налаштувань. FPS на Galaxy A56 виміряли окремо на QA-драфті Story Quest; новий обліт доступний лише локально. Для телефона використовувати погоджений драфт, не локальний Vite по мережі.

Актуальні плани: [P0](diagrams/C3-P0.svg), [P1](diagrams/C3-P1.svg), [P2](diagrams/C3-P2.svg), [P3](diagrams/C3-P3.svg), [P4](diagrams/C2-P4.svg). Відтворення: `node demo/castle/safe-space-castle/draw-c2-plans.mjs`. SVG без префікса фази — первинні концептуальні схеми. Від C2: корпус 48 × 36 м, двері й марші 2,6 м, пандус 6 м. C3 додала аркади двору, віконні прорізи та окремі дахи T-C/T-D без змін висот поверхів і масштабу аватара.
