# Platform Engineer art direction

[Choose your engineer](platform-engineer-character-select.webp) · [Cloudworks world map](platform-engineer-cloudworks-map.webp)

**Cloudworks** is a tabletop world of little service districts connected by patch cables and dotted walking paths. The pieces should feel like painted, molded toys: thick bevels, simple silhouettes, visible seams on interactive props, cream enamel signs, and oversized buttons. Keep the periwinkle backdrop and warm daylight. Let mint and orange status lamps help players read what changed, with an icon and text for the same information.

## Playable engineers

Milo and Tess are working names for two selectable human engineers. Milo has a teal utility vest, an orange shoulder radio, and cobalt boots. Tess has a cobalt coverall, rolled sleeves, a mustard belt, and a compact curl puff. Clothing and hair distinguish their silhouettes from the game camera. K9 stays the yellow robot terrier and gives either engineer the same optional hints.

Both engineers use the same jump, movement speed, and tools. In Blender, start them from the same body proportions and a shared humanoid skeleton. Give each distinct heads, hair, clothes, and poses for the selection screen. Export both with matching scale, bone names, and a shared set of locomotion clips so the second character does not require a separate animation pass. Check both figures at the game's actual on-screen size.

## Simplified character studies

[Snap-fit, Vinyl, and Faceted](platform-engineer-simple-characters-1-3.webp) · [Clay, Enamel, and Paper](platform-engineer-simple-characters-4-6.webp)

Six ways to style the same human field engineer. Each uses a large sculpted hair shape, color blocks for the uniform, chunky boots, and one orange shoulder radio. Either playable engineer can use the chosen direction. Snap-fit is the most direct blockout for a first model because its visible seams can double as joint pivots. Vinyl is a softer reference for the face and silhouette.

[Compare all six running](run-cycles/all-six.gif) · [Snap-fit](run-cycles/01-snap-fit.gif) · [Vinyl](run-cycles/02-vinyl.gif) · [Faceted](run-cycles/03-faceted.gif) · [Clay](run-cycles/04-clay.gif) · [Enamel](run-cycles/05-enamel.gif) · [Paper](run-cycles/06-paper.gif)

Each run loop uses eight illustrated poses at the same timing.

[Faceted and Vinyl in the Blender and Three.js character lab](../art/characters/)

## Place names and missions

| Map label | What it is |
| --- | --- |
| **Cloudworks** | The world name in the map header. **Patchwork Isles** is an alternative if the setting becomes more island-like. |
| **Pod Bay** | The first destination. **Rollout Rumble** is the incident inside it, so the map can say where you are and the mission card can say what happened. |
| **Backlog Junction** | The conveyor district where requests pile up. **Buffer Bend** is a shorter alternative if the layout gets a distinctive curved belt. |
| **Canary Crossing** | The fork where a small share of traffic tries a new release. |
| **Git Depot** | The oversized mailbox landmark where a pushed change triggers the simulated sync. |

The character screen sits between the title screen and the map. For the first playable loop, choose an engineer, enter Pod Bay, and finish Rollout Rumble. The other landmarks can establish the world before they have playable levels.
