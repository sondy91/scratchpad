# Platform Engineer character lab

[Faceted reference comparison](faceted-comparison.webp) · [Walk comparison](browser-walk.gif) · [Run comparison](browser-run.gif) · [Viewer screenshot](character-lab.webp)

Both Blender models include in-place Idle, Walk, and Run clips. The GIFs are captures of the exported 3D assets playing in Three.js.

| Design | Blender source | Browser asset | Geometry |
| --- | --- | --- | --- |
| Faceted | [faceted.blend](faceted.blend) | [faceted.glb](../../public/characters/faceted.glb) | 1,812 triangles, 244 KiB |
| Vinyl | [vinyl.blend](vinyl.blend) | [vinyl.glb](../../public/characters/vinyl.glb) | 9,904 triangles, 305 KiB |

## Matching Faceted to the artwork

The [original illustration](../../concept-studies/platform-engineer-simple-characters-1-3.webp) supplied the proportions. In its three-quarter view, the top of the hair to the chin is about 31% of the full silhouette height, the vest ends about 39% of the height above the floor, and the boots take up roughly the bottom 11%. These are frame measurements, so the model uses them as guideposts for the pose and geometry.

The first rebuild replaced the stacked brow and hair pieces with a continuous asymmetric cap, placed the whites, irises and smile on the face planes, and reshaped the vest around a V-shaped lavender opening. A second review caught scalp and shirt surfaces showing through, and a narrow silhouette. The final pass shortened the head, widened the shoulder and boot stance, and switched the sleeves and trousers to broad, beveled planes with weighted bends around the 13-bone armature.

The original and refined models in the comparison board share the same Blender camera and lighting. The reference supplies one view, so the side and back are reconstructed. Faceted's face is built from fixed surfaces. Vinyl still uses separate animated pivots. Both sets of locomotion clips run in place so a future controller can move the character through a level.

## Open and rebuild

From `portfolio-concepts/`, run `npm ci` and `npm run dev`, then open `/character-lab/` on the Astro server. Select a clip and drag to orbit both figures. The viewer uses [Three.js GLTFLoader](https://threejs.org/docs/#GLTFLoader) and AnimationMixer. It loads only on this route.

To rebuild just Faceted in Blender 4.3:

```sh
blender --factory-startup --background --python-exit-code 1 --python art/characters/refine_faceted.py
```

Use `art/characters/build_engineers.py` in the same command to rebuild both models. The scripts overwrite the generated assets. Blender opens both source files in Idle. Unmute one other track at a time in the NLA editor to inspect its motion.
