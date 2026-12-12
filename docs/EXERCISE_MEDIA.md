# Offline exercise photo guides

LiftLog 0.1.2 bundles 20 original JPEGs: two positions each for Goblet Squat, DB Bench Press, Seated Cable Row, Lat Pulldown, Single-Arm DB Row, Farmer Carry, Glute Bridge, Deadlift, Dumbbell Overhead Press, and Leg Press. They work in the exercise library and active workout without Internet access or an API key.

Both frames were visually reviewed for a male demonstrator and an appropriate exercise variation. The photos show a kettlebell goblet squat, seated dumbbell overhead press, and carry handles; captions explicitly explain these equipment/position differences. Images are position references, not continuous demonstrations or a prescription to copy the demonstrator's load or depth.

The source is [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), pinned at `c8b21064cd8f2f36263125e21edb98eab00286b6`. The source's Unlicense/public-domain dedication is bundled unchanged in `public/media/photos/LICENSE.txt`. `public/media/photos/attribution.json` records exact upstream IDs, image paths, revision, and SHA-256 hashes. Photos are unmodified. Captions and the numbered setup/movement/form explanations are LiftLog's own teaching layer; upstream claims about injuries or rehabilitation are not imported.

Excluded examples include the female Dead Bug and Pallof Press pairs and the dataset's “Split Squats” jumping-lunge variation. Other unmatched exercises retain the original offline schematic illustrations and written instructions. No female photo demonstrations are bundled. Do not guess a demonstrator's gender from the dataset: there is no gender field.

## Adding or replacing media

1. Review both source images and the exact exercise variation. Preserve the user's preference for male examples.
2. Keep the source license and revision, download the original files into `public/media/photos/<exercise-id>/start.jpg` and `finish.jpg`, and record their SHA-256 hashes in the attribution manifest.
3. Add the descriptor in `src/media-library.ts` with useful alt text, labels, position captions, and attribution. The exercise model distinguishes illustration and photo descriptors; workout records refer to the library instead of duplicating image bytes.
4. Decide explicitly how existing installations receive the new media. The version 1 → 2 migration replaces only exact default illustrations for known built-ins, preserving custom and absent media, notes, prescriptions, set history, and clocks.
5. Run media/migration tests and browser checks, then rebuild and inspect the APK. Do not introduce runtime image fetches.

The first focused encounter opens the guide by default. Users can collapse it; collapse and selected-position preferences survive workout rerenders within the current app session. The guide switches between stills with large buttons and does not autoplay. These view preferences do not modify workout results.
