# Platform Engineer character lab

[Reference and Blender in four views](faceted-traced-turnaround.webp) · [Front and profile with guides](faceted-landmark-grid.webp) · [Walk](browser-walk.gif) · [Run](browser-run.gif) · [Three.js screenshot](character-lab.webp)

Both Blender files include in-place Idle, Walk, and Run clips. The GIFs capture the exported GLBs playing in Three.js.

| Design | Blender source | Browser asset | Geometry |
| --- | --- | --- | --- |
| Faceted | [faceted.blend](faceted.blend) | [faceted.glb](../../public/characters/faceted.glb) | 1,798 triangles, 242 KiB |
| Vinyl | [vinyl.blend](vinyl.blend) | [vinyl.glb](../../public/characters/vinyl.glb) | 9,904 triangles, 305 KiB |

## Faceted reference fit

The current head is built from the [front and profile reference sheet](faceted-reference-head.webp). Its traced positions are in [faceted_reference_head.py](faceted_reference_head.py). The front trace uses x=235 as the center and y=602 as the chin. The side trace uses x=610 as the depth origin. Each source pixel corresponds to 0.00136 Blender units.

The new geometry has a broad, flat chin, a jaw that rises toward the ears, wider forward-facing ear plates, and a wedge-shaped swept cap. The eye whites and irises share a border, and the pupils converge slightly toward the center as they do in the front reference. The face uses fixed surfaces and the body uses the existing 13-bone armature.

The [four-view comparison](faceted-traced-turnaround.webp) puts the supplied reference above actual Blender renders. Both rows use the same pixel scale and landmark alignment. The renderer writes front, left, back, right, and three-quarter views. Comparing the rear view exposed an overlap in the first hair shell, which was repaired before export.

The source illustration has its own lighting and small differences between views. The trace sets geometry and feature placement. Surface highlights, ear bevels, and how the eye looks from a pure side view remain useful points to compare. The Blender models and browser exports contain actual geometry.

The older [three-quarter concept](../../concept-studies/platform-engineer-simple-characters-1-3.webp), [A-pose sheet](faceted-reference-turnaround.webp), [early proportion comparison](faceted-head-comparison.webp), and [first full-body comparison](faceted-comparison.webp) remain available.

## Run the browser lab

From `portfolio-concepts/`:

```sh
npm ci
npm run dev
```

Open `/character-lab/` on the Astro server. Use Idle, Walk, and Run to compare the two figures. Drag to orbit, scroll or pinch to zoom, and use Reset view to return to the initial camera. The viewer loads Three.js on this route and uses GLTFLoader and AnimationMixer.

## Rebuild the models

Blender 4.3 can regenerate Faceted from the measured head and body scripts:

```sh
blender --factory-startup --background --python-exit-code 1 --python art/characters/refine_faceted.py
```

Use `art/characters/build_engineers.py` in the same command to regenerate both Faceted and Vinyl. The scripts overwrite their generated assets. Blender opens both files in Idle. Select one other track at a time in the NLA editor to inspect the motion.

## Repeat the visual comparison

From `portfolio-concepts/`, render the current Faceted file:

```sh
blender -b art/characters/faceted.blend --python art/characters/render_faceted_review.py -- /tmp/faceted-review
```

Then use Python with Pillow to assemble the comparison sheets:

```sh
python3 art/characters/compare_faceted_views.py /tmp/faceted-review
```

The comparison script reads the checked-in reference and generated renders. It uses a fixed projection, so errors stay visible instead of being hidden by rescaling each view independently.
