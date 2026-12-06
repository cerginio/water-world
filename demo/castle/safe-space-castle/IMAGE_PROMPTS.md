# ImageGen — референси замку

Передавати `concept-reference.png` для стилю і відповідний SVG (або його PNG-растр) для композиції. Генерувати кожен ракурс окремо, бажано 16:9. Усі промпти англійською для зручності використання в різних генераторах; не вимагати написів на рендерах. SVG і SPECIFICATION.md залишаються джерелом геометрії. Зображення не є 3D-моделями.

## Спільний design lock — додавати до кожного промпту

A walkable stylized romantic castle on a Mediterranean-like island above a calm sea, a personal sanctuary rather than a military fortress. Inspired by the warm eclectic colors and arches of Pena Palace in Sintra and the romantic vertical silhouette of Neuschwanstein, but an original compact design. Main rectangular block 24 by 18 meters, central open-air courtyard 8 by 6 meters, four round corner towers 6.6 meters in diameter. Northwest and southeast towers have open crenellated observation platforms; northeast tower is ochre with a dark conical roof, southwest tower terracotta with a slate-blue conical roof. Cream limestone main block, two habitable above-ground levels, open rooftop terrace, taller observation towers. South entrance facing the sea. Warm materials, legible geometry, restrained ornament, handcrafted stylized real-time game environment, believable human scale. Preserve architecture and tower identities across shots. No combat, weapons, moat, prison imagery, extra wings, excessive fantasy spires, floating stairs, disconnected balconies or inaccessible decorative pathways. No typography or UI.

## R01 — Загальний вигляд з острова (P1–P4)

Attach south-elevation.svg and concept-reference.png.

Three-quarter aerial architectural concept render from the southeast, camera above the main entry. Show the complete castle, the winding footpath from the island, the south arched entrance, terracotta southwest tower on the left of the south facade and tall cream southeast lookout on the right, the ochre northeast tower behind, and the cream northwest lookout. Clearly reveal the open rooftop terrace and central courtyard opening without covering it with a roof. Blue sea and green island slopes, mild golden-hour sunlight, coherent shadows, 16:9 composition. No monumental scale exaggeration.

## R02 — Вхід з рівня людини (P1)

Attach south-elevation.svg.

Human-eye-height camera standing on a stone approach path directly south of the entrance. A welcoming large round-arched wooden doorway standing open, warm limestone with simple cornices and chamfered masonry, framed by the terracotta southwest tower and limestone southeast observation tower. Visible continuation through the entrance passage toward the sunlit inner garden. Broad walkable threshold, no obstacles or threatening portcullis. Soft daylight, plants, warm welcoming color palette. Show real openings, plausible scale and accessible route.

## R03 — Внутрішній двір (P1)

Attach P1.svg and P2.svg.

Human-eye-height view from the south opening into an 8 by 6 meter open courtyard with stone paving, a small optional fountain and planters. Two-storey arcades surround the courtyard, visible upper gallery with continuous protective balustrades, open sky above and no roof over the courtyard. Warm stone, a few seats and soft shadows. Preserve a clear circulation loop around the courtyard. Cozy, intimate proportions, not a cathedral or giant palace hall.

## R04 — Сходова вежа (T-A / T-B)

Attach P2.svg and section.svg.

Interior cutaway-style perspective of a round limestone stair tower, diameter 6.6 meters. Two straight switchback stair flights, approximately 1.3 meters clear width, intermediate landing, continuous handrails, visible upper and lower floor doorways, warm wall lamps, daylight from a tall arched window. Show believable connected steps and floor openings, not a spiral or floating staircase. Compact human-scale architecture, legible route both upward and downward. Render as a clean game-environment reference, no labels.

## R05 — Верхня галерея (P2)

Attach P2.svg.

Eye-level perspective along a second-floor gallery surrounding the courtyard, 2.2 meters nominal width. Continuous stone balustrade on the courtyard side, real arches and open sightlines toward the garden below, door openings to quiet reading and art rooms on the opposite side. Show one corner and the route toward a round stair tower. Gentle afternoon sunlight, light cream stone, wood details. No corridor furniture blocking walking.

## R06 — Особиста кімната (P1)

Attach P1.svg.

An intimate private room in a romantic island castle, with one generous arched window looking toward nature, a comfortable chair or bench, modest writing desk, warm wood, woven textile and simple shelves. Quiet warm daylight, realistic room proportions (roughly 5.8 by 6 meters if using the east side room), doorway clearly visible, minimal decoration. No luxury clutter, no institutional or clinical feeling.

## R07 — Дахова тераса (P3)

Attach P3.svg.

Third-person or human-eye-height view along a broad open rooftop terrace around the central courtyard. Warm limestone parapets, views over the sea and island, the taller accessible southeast observation tower ahead, colored conical roofs of the other towers in the background. Clearly show an open walking route and safe continuous protective parapets around the courtyard opening and the exterior edge. A quiet bench and a small planter away from circulation. Late-afternoon clear light, relaxed mood.

## R08 — Панорама з оглядової вежі (P4)

Attach P4.svg.

Eye-level view from the open southeast round observation tower, approximately 10.8 meters above the ground floor. Foreground continuous stone crenellated parapet, with the crenels kept safely guarded; the visible stair arrival is behind or to one side. Looking out across the island coastline, distant sea horizon and the castle roof terraces below. Serene feeling of perspective and voluntary distance, not danger or vertigo. Do not depict an inaccessible balcony or bridge between towers.

## R09 — Нижній рівень (P0)

Attach P0.svg.

A quiet underground stone gallery within a personal sanctuary castle, warm wall sconces, arches, a small archival room doorway, legible corridors and a visible stair exit leading back toward daylight. No fear vault, no steel safe door, no dungeon, chains or prison bars. Comfortable illumination, simple materials, compact human scale, functional circulation.

## R10 — Аксонометрія для 3D-агента

Attach all five plans and section.svg. Generate only after the exterior identity is established.

Clean architectural exploded axonometric illustration on a neutral background, showing the same compact castle separated into exactly five height layers: basement ring with inaccessible central core, ground-level garden and circulation ring, second-level gallery with open courtyard void, open roof terrace ring, and two independent observation platforms in northwest and southeast towers. All four tower centers must align vertically; only two diagonal towers contain connected stairs. No new rooms outside the supplied layout. Use simplified colored masses, cutaway walls and visible openings, no text. Illustration is a visual aid only; if generated geometry contradicts the supplied vector plans, discard that part rather than modifying the plan.
