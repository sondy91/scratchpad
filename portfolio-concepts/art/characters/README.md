# Platform Engineer character lab

[Walk comparison](browser-walk.gif) · [Run comparison](browser-run.gif) · [Viewer screenshot](character-lab.webp)

These are Blender models built with separate, editable parts. Both use the same joint hierarchy and in-place Idle, Walk, and Run clips. The GIFs are captures of the exported 3D assets playing in Three.js.

| Design | Blender source | Browser asset | Geometry |
| --- | --- | --- | --- |
| Faceted | [faceted.blend](faceted.blend) | [faceted.glb](../../public/characters/faceted.glb) | 3,300 triangles, 205 KiB |
| Vinyl | [vinyl.blend](vinyl.blend) | [vinyl.glb](../../public/characters/vinyl.glb) | 9,904 triangles, 305 KiB |

Faceted uses flat faces, beveled blocks, and boots built from cross-sections. Vinyl uses rounded volumes and more geometry to smooth the silhouette. The joints are animated pivots, which suit these figures with separate moving parts. The rig has no hand or facial animation. The clips run in place for a future controller to move through the level.

From `portfolio-concepts/`, run `npm ci` and `npm run dev`, then open `/character-lab/` on the Astro server. Select a clip and drag to orbit both figures. The viewer uses [Three.js GLTFLoader](https://threejs.org/docs/#GLTFLoader) and AnimationMixer. It loads only on this route.

From the same directory, rebuild both Blender files and their browser exports with Blender 4.3:

```sh
blender --factory-startup --background --python-exit-code 1 --python art/characters/build_engineers.py
```

This overwrites the generated assets. To edit one model in Blender, open its `.blend` file, pose or edit the separate parts, and unmute the desired tracks in the NLA editor. The source files open with Idle enabled.
