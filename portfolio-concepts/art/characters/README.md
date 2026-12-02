# Platform Engineer character lab

[Latest face landmark grid](faceted-landmark-grid.webp) · [Face from three views](faceted-feature-views.webp) · [Earlier head proportion comparison](faceted-head-comparison.webp) · [Earlier full-body comparison](faceted-comparison.webp) · [Walk comparison](browser-walk.gif) · [Run comparison](browser-run.gif) · [Viewer screenshot](character-lab.webp)

Both Blender models include in-place Idle, Walk, and Run clips. The GIFs are captures of the exported 3D assets playing in Three.js.

| Design | Blender source | Browser asset | Geometry |
| --- | --- | --- | --- |
| Faceted | [faceted.blend](faceted.blend) | [faceted.glb](../../public/characters/faceted.glb) | 1,970 triangles, 266 KiB |
| Vinyl | [vinyl.blend](vinyl.blend) | [vinyl.glb](../../public/characters/vinyl.glb) | 9,904 triangles, 305 KiB |

## Matching Faceted to the artwork

The [original illustration](../../concept-studies/platform-engineer-simple-characters-1-3.webp) supplied the proportions. In its three-quarter view, the top of the hair to the chin is about 31% of the full silhouette height, the vest ends about 39% of the height above the floor, and the boots take up roughly the bottom 11%. These are frame measurements, so the model uses them as guideposts for the pose and geometry.

The first rebuild replaced the stacked brow and hair pieces with a continuous asymmetric cap, placed the whites, irises and smile on the face planes, and reshaped the vest around a V-shaped lavender opening. A second review caught scalp and shirt surfaces showing through, and a narrow silhouette. The final pass shortened the head, widened the shoulder and boot stance, and switched the sleeves and trousers to broad, beveled planes with weighted bends around the 13-bone armature.

The earlier comparison board shows the original artwork and the first two model versions. The model renders share the same Blender camera and lighting.

## Orthographic head study

[Full-body A-pose turnaround](faceted-reference-turnaround.webp) · [Close-up head turnaround](faceted-reference-head.webp) · [Actual Blender renders before and after](faceted-head-comparison.webp)

The new reference sheets extrapolate straight-on front, left, right and back views from the original artwork. They give a direction for proportion and silhouette. Use the close-up sheet for the head and the relaxed A-pose for shoulder, sleeve and leg placement. A T-pose is helpful during skinning if the shoulders and armpits need more clearance.

On the Blender meshes, we measured across the outer ears, from the front face to the back of the hair (excluding the nose), and from the top of the hair to the chin. The width-to-height ratio dropped from **1.39** to **0.91**. The head is **28% narrower, 12% taller, and 4% deeper**. Width is independent of the body now. The ears moved back, and the rear hairline wraps down to the nape. The body and rig layout stayed the same.

Faceted's face is built from fixed surfaces. Vinyl still uses separate animated pivots. Both sets of locomotion clips run in place so a future controller can move the character through a level.

## Fitting the facial features

The [landmark grid](faceted-landmark-grid.webp) registers the original three-quarter artwork and two Blender renders by crown and chin height. The guide rows are hand marked on the original image. Both Blender renders use the same camera and lighting. The camera angle of the illustration is approximate, so the grid is for visual alignment. The [front and profile comparison](faceted-feature-views.webp) checks volume and silhouette that are hidden in three-quarter view.

The latest geometry uses thin six-sided ears, each with a planar outer face. The nose is one wedge with four exposed planes and a hidden face where it joins the head. The hair uses a single hairline loop, a crown loop, and two planar crown faces. This reduces the hair from 38 polygons to 15 in Blender. The eyes use shallow curved surfaces and an upper lid, with the brows beveled and the cheeks shaped as broad angular planes. The grid led to a lower ear, a raised hairline, and a steeper drop at the temple.

For further hand modeling, Blender can show an [orthographic image reference](https://docs.blender.org/manual/en/latest/modeling/empties.html) in the viewport. [Meshy's multi-view generation](https://docs.meshy.ai/en/webapp/image-to-3d) is another way to get an initial mesh to compare. It is an option for a future comparison mesh.

## Open and rebuild

From `portfolio-concepts/`, run `npm ci` and `npm run dev`, then open `/character-lab/` on the Astro server. Select a clip and drag to orbit both figures. The viewer uses [Three.js GLTFLoader](https://threejs.org/docs/#GLTFLoader) and AnimationMixer. It loads only on this route.

To rebuild just Faceted in Blender 4.3:

```sh
blender --factory-startup --background --python-exit-code 1 --python art/characters/refine_faceted.py
```

Use `art/characters/build_engineers.py` in the same command to rebuild both models. The scripts overwrite the generated assets. Blender opens both source files in Idle. Unmute one other track at a time in the NLA editor to inspect its motion.
