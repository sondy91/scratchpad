# Platform Engineer character lab

[Reference and Blender in four views](faceted-traced-turnaround.webp) · [Latest before/after](faceted-polish-comparison.webp) · [Front and profile with guides](faceted-landmark-grid.webp) · [Walk](browser-walk.gif) · [Run](browser-run.gif) · [Three.js screenshot](character-lab.webp)

Both Blender files include in-place Idle, Walk, and Run clips. The GIFs capture the exported GLBs playing in Three.js.

| Design | Blender source | Browser asset | Geometry |
| --- | --- | --- | --- |
| Faceted | [faceted.blend](faceted.blend) | [faceted.glb](../../public/characters/faceted.glb) | 1,838 triangles, 247 KiB |
| Vinyl | [vinyl.blend](vinyl.blend) | [vinyl.glb](../../public/characters/vinyl.glb) | 9,904 triangles, 305 KiB |

## Faceted reference fit

The current head is built from the [front and profile reference sheet](faceted-reference-head.webp). Its traced positions are in [faceted_reference_head.py](faceted_reference_head.py). The front trace uses x=235 as the center and y=602 as the chin. The side trace uses x=610 as the depth origin. Each source pixel corresponds to 0.00136 Blender units.

The geometry has a flat center panel across the face and chin, flanked by panels that turn toward the temples. This removes the center seam while preserving the readable eye profile. Facial features use the actual skin depth at each height. The eye surface sits 0.002 units forward of the skin, with a shallow 0.004-unit dome. Brows and smile also sit closer to the face. The eye whites and irises share a border. The face uses fixed surfaces and the body uses the existing 13-bone armature.

The hair has 25 vertices, broad planar side panels, and flat-bottomed temple tabs with a small notch above each ear. Its hidden underside uses explicit triangles above the forehead. The skin beneath the tabs is inset so it cannot protrude through them, and the upper head meets the overhang. This avoids the folded side panel and exposed skin from the intermediate models.

The ears remain simple seven-sided plates. Their front outline is narrower, their profile is taller and wider, and their rim is thinner. The neck is wider and the shirt extends farther back to cover its base. The orange radio retains its smaller size, lower collar placement, and front-view tilt.

The [four-view comparison](faceted-traced-turnaround.webp) puts the supplied reference above actual Blender renders. Both rows use the same pixel scale and landmark alignment. The renderer writes front, left, back, right, and three-quarter views. Left and right are true 90° profiles. The [latest before/after](faceted-polish-comparison.webp) uses identical cameras and lighting for both versions.

The source illustration has its own lighting and differences between views. The trace sets geometry and feature placement; cheek shading and the nose underside still differ from the illustration. The Blender models and browser exports contain actual geometry. The head, hair and ear meshes were checked for open edges and zero-area faces. Ray checks verify clearance between the face and its features; 2,652 samples across the right temple tab remain outside the skin. The exported GLB retains 13 joints and all three clips. The browser check covers clip playback, orbit/reset, and mobile reduced motion.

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

To include a before/after sheet, keep the earlier studio renders and pass `--before /tmp/faceted-before` to the comparison command.
