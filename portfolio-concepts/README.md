# Austin Sonderman — portfolio concepts

Three interactive homepage studies in one Astro project. Use the switcher to compare them. Links to the individual views use the `#hud`, `#glass`, and `#terminal` fragments.

To try all three without installing Astro, download [preview.html](preview.html) and open it in a browser.

[Cutting Room and Platform Engineer concept studies](concept-studies/)

[Blender and Three.js character lab](art/characters/)

| Concept | Desktop | Mobile |
| --- | --- | --- |
| HUD | [Screenshot](screenshots/HUD.png) | [Screenshot](screenshots/HUD-mobile.png) |
| Glass | [Screenshot](screenshots/Glass.png) | [Screenshot](screenshots/Glass-mobile.png) |
| CRT | [Screenshot](screenshots/CRT.png) | [Screenshot](screenshots/CRT-mobile.png) |

```sh
npm ci
npm run dev
npm run build
```

- **HUD:** A centered generated stand-in portrait, light instrument markings, and four floating section controls. CSS perspective and parallax stand in for actual head rotation. A later prototype could use a multi-angle face capture or short capture video, a cleaned and textured mesh, and a GLB with a small range of yaw and pitch. Blender can refine and export the asset. A narrow range of motion is a good first target for preserving the likeness. Capturing front, three-quarter, and profile angles helps build a likeness, but three stills alone leave substantial detail to reconstruct.
- **Glass:** A canvas renders four forms from one point field. Selecting a section morphs between the ring, wave, sphere, and helix. Position, size, and opacity approximate lens depth. With reduced motion, each shape is static.
- **CRT:** A conversation mock with a short local lookup, a couple of suggested prompts, and scripted replies. For a first usable version, link public work samples and answer from a curated profile. A hosted version can retrieve those entries and call a model using a server-side credential, a spending cap, and rate limits. A model downloaded to the browser would add weight, and visitors could inspect anything shipped with it, including the model and profile data.

The portrait is generated from the reference as a concept asset. The descriptive copy is provisional. Anthropic's [frontend-design guidance](https://github.com/anthropics/skills/tree/main/skills/frontend-design) informed the treatment of focal points, type, and motion. The original skill lives upstream.
