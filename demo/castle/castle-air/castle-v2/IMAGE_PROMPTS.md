# Castle V2.0 — ImageGen reference prompts

Використовувати `current-castle.webp` як reference існуючої моделі, SVG для відповідної композиції, `original-concept.png` лише як atmosphere reference. Згенеровані зображення — художні гіпотези, не джерело точних розмірів і не доказ прохідності. Перед кожною генерацією додати Design Lock. Не генерувати з нуля новий замок; не дозволяти рендеру перезаписувати core layout. Генерувати окремі кадри зі сталою палітрою та узгодженими модулями. Уточнити ракурси після discovery.

## Shared Design Lock (append to every prompt)

Edit the supplied existing stylized real-time 3D island castle, not a replacement building. Preserve the existing four cylindrical tower bases, rectangular inhabited core, actual floor elevations, courtyard opening, shoreline position, entry ramp, existing rooms, furnishings and usable paths. Add distinct, asymmetric habitable architectural volumes above and around the core; local openings into existing circulation are allowed only outside protected furnished spaces. Rivendell-inspired airy fantasy architecture with original forms, Pena-inspired warm ochre and terracotta, Neuschwanstein-inspired vertical composition. Warm limestone, slate blue roofs, restrained wood and foliage. Open arcades, balustrades, real walkable bridges, connected terraces, distinct levels and silhouettes. No military bunker feeling, no repetitive corridor-game layout, no mirror-symmetric wings, no cloned tower caps, no floating disconnected platforms, no fake doors, no new massive footprint covering courtyard, no photorealistic redesign. Achievable stylized mid-poly Three.js architecture; believable visible circulation, realistic player scale, same island atmosphere. Every public pavilion or landing should visually imply two or three different usable paths; private rooms unchanged. Do not depict all four sides as variations of the same facade.

## 01 Overall exterior — aerial 3/4 view
Reference: current castle contact sheet + `diagrams/spatial-plan.svg` + `diagrams/levels.svg`.

Show a legible existing castle core with four distinct corner towers and irregularly attached upper volumes. North: tall great hall with offset roof and a shadowed portico. East: translucent polygonal orangery and garden bridge. South: broad open sea loggia above a lower round pavilion. West: shaded broken-axis cloister and lower garden gazebo. Highest open belvedere at southeast; northeast narrow faceted lantern tower; northwest partly sheltered open lookout; southwest low domed rotunda tower. Cascading terraces and at least two visible different bridges. Use a single 3/4 angle from the sea and daylight; show preserved courtyard and entrance ramp. The ensemble must read as a lived-in palace grown over time, not a rectangular fort with ornamental roofs.

## 02 North — great hall and portico
Reference: plan + `diagrams/four-sides.svg`, north panel.

At avatar eye height, stand at the shaded portico N1, with a diagonal stair leading up half a storey toward a tall double-height Great Hall N2. Irregular opening arrangement, tall arched windows and offset apse, visible route toward northeast lantern tower and separate skybridge to orangery. Visible actual light and opening through arches. No duplicated corridors. Warm stone, a generous vertical volume, human scale. Preserve occupied rooms behind existing walls.

## 03 East — orangery and garden bridge
Reference: plan + four-sides east panel.

Eye-level perspective entering E1 through a slanted transparent roof structure, asymmetrically planted edges and a real view of sky and coastline. Reveal E2 as a diagonal or bent bridge with a distinct landing half a level below, an independent path to the tall sea tower and a third connection to the existing circulation. Thin columns, visible bridge deck, parapets and believable supports. Make east distinctly lighter and more transparent than north.

## 04 South — sea loggia and rotunda
Reference: plan + four-sides south panel.

Look from lower rotunda S2, an open round pavilion at the roof datum, up an offset stair toward broad sea loggia S1 one storey higher. Large open arches frame actual ocean horizon; balustrades, small quiet seat, varied columns, the southeast belvedere above and a different return route toward southwest domed tower. Preserve existing entrance/ramp below; do not obstruct it. Horizontal coastal vista contrasting tall north hall.

## 05 West — garden pavilion and cloister
Reference: plan + four-sides west panel.

From the shaded crooked cloister W2 look down a short stair toward a lower sheltered garden pavilion W1, small open pergola, foliage, cool limestone, angled openings into courtyard. A distinct stair path toward southwest tower and a second path back toward northwest lookout. Lower intimate scale, partial shadow, close green views rather than broad sea panorama. No symmetrical colonnade around all four wings.

## 06 Tower A northwest — quiet lookout
Reference: plan + levels.

An existing round open lookout with an asymmetric crescent-shaped light canopy on one edge, leaving the original sky and view open. Low stone balustrades, quiet bench clear of stairs, one descending path to the north portico and another toward the crooked cloister. Modest height and sheltered perspective over island vegetation, no tall cone.

## 07 Tower C northeast — lantern tower
Reference: plan + levels.

Preserve existing ochre cylindrical base, add a narrow offset faceted upper level with an airy open lantern loggia, steep slate roof and fine finial. Show high-level stair/bridge connections to Great Hall and Orangery, real openings, no fake doors. Vertical accent different from open lookout A and low domed D.

## 08 Tower B southeast — highest belvedere
Reference: plan + levels.

Preserve existing open observation level; add a higher offset belvedere with a partial canopy and open ocean panorama. Show the old observation terrace below, distinct stair approaches from garden bridge and sea loggia, not a single spiral dead end. Thin arcade, guarded landings and clear sight to horizon. Highest walkable point, not just highest decorative spire.

## 09 Tower D southwest — dome and sheltered pavilion
Reference: plan + levels.

Preserve terracotta tower base; new lower offset round pavilion with asymmetrical partial dome and open arcade. Connect two visibly different terrace levels, rotunda and lower garden. Intimate scale, warm colored stone, no steep cone like tower C, no duplicated open tower A.

## 10 Great Hall interior
Reference: north panel + graph.

Eye-level interior of a double-height romantic great hall with tall true openings, asymmetric apse, broad airy volume and three distinct access directions: lower portico, upper tower connection, skybridge toward orangery. Not a throne room or a corridor, restrained furnishings only in new space, visible actual surroundings and sky. Do not alter existing furnished core.

## 11 Bridge contrast — two separate images
Reference: plan. Generate one image of N2–E1 skybridge (light, slightly elevated, partial roof or open arch, level bridge deck with visible stair approaches) and one of E2 garden bridge (lower, exposed, slanted axis, wider planted landing). They must not be copies. Show walkable ends, guardrails, plausible supports and independent next destinations.

## 12 Graybox axonometric (technical reference, not exact CAD)
Reference: all SVG + actual measured layout if available. Use a neutral grey existing core and ochre new volumes, teal walkable connections, reveal original rooms below without changing furniture. Show a multilevel composition with different open/covered areas, bridges and stairs; no uniform full extra storey. Keep labels minimal (A, C, B, D, N1–W2). Prioritize connectivity and form over decoration. Agent must compare against actual graph and measurements, not trust image labels.
