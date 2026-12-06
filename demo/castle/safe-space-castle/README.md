# Safe Space Castle

1. Відкрити `index.html` у браузері — всі SVG та тексти вбудовано, сервер не потрібен.
2. Передати агенту `SPECIFICATION.md`, `diagrams/`, `concept-reference.png`, `IMAGE_PROMPTS.md`.
3. Виконувати фази у порядку Discovery → Graybox → Architecture → Interior → QA.

## 3D-прев’ю C2

З кореня Ultra-Water: `npm run dev -- --port 5199 --strictPort`. Відкрити [огляд](http://localhost:5199/?map=lagoon&castle-preview) або [одразу ввійти в аватара](http://localhost:5199/?map=lagoon&castle-preview&walk). `WASD` — ходьба, миша — погляд. Сценарії і результати — [QA.md](QA.md).

Код: `src/main.js` монтує `src/scene/objects/castle/index.js` лише за `castle-preview` на `lagoon`. План і меші використовують `layout.js`; чинний walker одержує опційний resolver лише в цьому прев’ю.

Плани фактичної геометрії: [P0](diagrams/C2-P0.svg), [P1](diagrams/C2-P1.svg), [P2](diagrams/C2-P2.svg), [P3](diagrams/C2-P3.svg), [P4](diagrams/C2-P4.svg). Відтворення: `node demo/castle/safe-space-castle/draw-c2-plans.mjs`. SVG без `C2-` — первинні концептуальні схеми. У ревізії C2 ширини плану подвоєні: корпус 48 × 36 м, двері й марші 2,6 м, вхідний пандус 6 м. Висоти й масштаб аватара не змінені. Архітектурний декор ще не додано.
