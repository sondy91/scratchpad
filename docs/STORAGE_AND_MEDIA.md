# Storage growth and offline exercise assets

## Storage size

SQLite's database capacity is not the practical limit here. Version 0.1.0 serializes all app state into one SQLite TEXT cell, and Android reads that cell through a CursorWindow. AOSP's default cursor window size is 2048 KiB; device configuration and Android versions can differ. A sufficiently large single value may fail to load even though the database has plenty of space.

Source: [AOSP config_cursorWindowSize](https://github.com/aosp-mirror/platform_frameworks_base/blob/master/core/res/res/values/config.xml). The native adapter currently reads whole snapshot rows in `LocalStorePlugin.read()`.

A synthetic measurement using the actual current domain model, five exercises, fifteen sets, UUIDs, saved prescriptions/instructions, setup notes, and RIR produced:

| Scenario        | Compact JSON per workout | One year, 156 workouts | Five years, 780 workouts |
| --------------- | -----------------------: | ---------------------: | -----------------------: |
| Typical notes   |              7,171 bytes |               1.08 MiB |                 5.35 MiB |
| Extensive notes |             11,606 bytes |               1.74 MiB |                 8.65 MiB |

The extensive-note case uses 2,000 workout-note characters, 200 per exercise, and 100 per set. The starting profile/library/templates add about 14.5 KiB. These are serialized payload estimates, not a physical Android benchmark or SQLite file-size measurement. Database journals, recovery snapshots, page overhead, and formatted exports use extra space.

At three workouts per week, a 2 MiB example row limit is reached in roughly 1.9 years in the typical scenario or 1.2 years with extensive notes. This is not an immediate first-workout problem, but it is worth correcting before a long-lived log accumulates.

The next storage change should migrate to bounded records (such as one workout per row plus separate app metadata) and query/persist only changed records. Chunking snapshots is a smaller interim option if needed. Keep transactions, prior recovery, and all version 1 data. Merely increasing a cursor buffer would not fix the growing cost of rewriting all history for each keystroke.

Media should remain bundled files referenced by ID/path. Photographs then increase APK size, not the size of every historical workout record.

## Candidate exercise assets

Recommended starting dataset: [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), revision `c8b21064cd8f2f36263125e21edb98eab00286b6`.

- Inspected 880 exercise records. Entries include equipment, muscles, instructions, and paired JPEG start/end images.
- Its [LICENSE.md](https://github.com/yuhonas/free-exercise-db/blob/c8b21064cd8f2f36263125e21edb98eab00286b6/LICENSE.md) declares the Unlicense/public-domain dedication. The upstream dataset, [wrkout/exercises.json](https://github.com/wrkout/exercises.json), also declares the Unlicense.
- The README explicitly supports checking out images and JSON for local use. LiftLog can bundle a curated subset without a runtime API key, image CDN, or Internet dependency.
- Preserve the upstream license, exact revision, image paths, and source credit in an attribution manifest when incorporating assets. Use the exercise images, not the separate site's favicon or third-party site branding.

Verified candidate IDs include `Goblet_Squat`, `Dumbbell_Bench_Press`, `Dead_Bug`, `Seated_Cable_Rows`, `One-Arm_Dumbbell_Row`, `Farmers_Walk`, `Pallof_Press`, `Leg_Press`, and `Dumbbell_Shoulder_Press`. The Leg Press start/end pair was downloaded for visual inspection; it depicts an actual leg-press machine rather than a generic squat/seated figure.

Match exact movement and equipment before bundling. For example, the dataset's `Romanian_Deadlift` is not automatically the dumbbell variation, `Box_Squat` uses a barbell, and band-assisted pull-ups are not machine-assisted pull-ups. Leave an existing illustration/text fallback when no suitable matching pair is approved. Do not bulk-import all 880 exercises into the beginner interface.

An alternative is [wger](https://github.com/wger-project/wger): its exercise/media entries have individual Creative Commons licenses, while the application code is AGPL. Inspect and preserve each asset's own license/attribution rather than treating the entire collection as one uniform media license.

## Personal updates

No App Store publishing is required. Distribute a versioned APK and install it over the existing app. Android requires application ID `app.liftlog.local`, the same signing certificate, and an increased integer version code. Schema migrations must preserve the existing local database.

The current APK is debug-signed. Its certificate fingerprint is public metadata; the signing keystore is not. Keep a private off-workspace backup of that keystore before relying on long-term updates. Repository backups contain source and APKs, not private signing keys or personal workout data.
