# LiftLog export format, version 2

Exports are UTF-8 JSON. They are not encrypted. Their contents are visible to anyone with access to the exported file; the app does not transmit them.

```json
{
  "app": "liftlog",
  "schemaVersion": 2,
  "exportedAt": "2026-12-12T12:00:00.000Z",
  "data": {
    "schemaVersion": 2,
    "profile": {},
    "bodyweight": [],
    "measurements": [],
    "preferences": {},
    "exercises": [],
    "templates": [],
    "workouts": [],
    "active": null,
    "legacy": null
  }
}
```

The snippet illustrates the envelope, not a valid empty dataset: required profile/preferences fields are defined in `src/model.ts` and validated in `src/backup.ts`. `emptyState()` provides a complete valid dataset.

## Records and units

- IDs are stable strings. Templates and workout exercises reference exercise IDs. Template prescriptions and workout exercises/sets also have their own IDs.
- Bodyweight entries carry a date, value, and `lb`/`kg` unit. Height and optional body measurements use centimeters.
- Template target loads use the preferred unit. Changing preferred units converts template target values without altering the physical load. Workout exercises keep their own recorded unit and load basis.
- A workout stores exercise names, metric/load types, prescriptions, personal setup at the time, actual set results, and notes as snapshots. Later template edits do not rewrite history.
- Loads may be unknown (`null`), external, bodyweight, or assisted. Zero is distinct from unknown. Assistance is not treated as external-load volume or rep-max evidence.
- Set results have actual `reps`, `durationSec`, or `distanceM` as appropriate; optional `rir` is an integer from 0–10. Unknown RIR stays `null`.
- Set status is `pending`, `completed`, or `skipped`. `source` is `entered` for new logs or `legacy-target` for imported v4 prescribed values.
- Feedback records separate pain/discomfort flags, qualitative labels, and free text. Neither notes nor flags diagnose a condition.
- Workout `entryMode` distinguishes live logging from retrospective entry. Date strings are local calendar dates (`YYYY-MM-DD`); timestamps are epoch milliseconds. A retrospective start time is a nominal local noon, not an assertion of the actual workout time.

## Timers

The workout clock stores accumulated `elapsedMs` and nullable `runningSince`. Rest stores the configured duration, remaining milliseconds at its anchor, nullable `runningSince`, and exercise label. UI intervals display these records; they do not decrement the source of truth. Running clocks include time spent in the background. Paused clocks remain paused.

## Media

Exercise media is nullable, an illustration descriptor `{kind: "illustration", asset: "/media/example.svg", alt: "..."}`, or a photo descriptor `{kind: "photos", frames: [{asset, alt, label, caption}, ...], attribution: {name, url, license, revision}}`. Photo guides currently contain exactly two frames. Images and licenses are bundled with the app; exports include descriptors, not image bytes. Photo paths are restricted to `/media/photos/<id>/start.jpg` or `finish.jpg`; illustrations use flat `/media/<id>.svg` paths. Remote assets, path traversal, arbitrary SVG content, and uploads are not supported. Instructions remain independent of media.

Version 1 → 2 migration validates the complete old state, then updates its schema and replaces only known built-ins' exact default illustrations with curated photo descriptors. All other fields, custom exercises, absent media, modified illustration choices, notes, history, and timer anchors are preserved. On application startup, the old snapshot is retained in a checkpoint transaction before publishing the upgraded state. A failed write leaves the old data intact. Older APKs do not accept version 2 backups; keep a version 1 export if a downgrade is needed.

## Restore and compatibility

- Versions 1 and 2 are accepted; version 1 migrates to version 2. Envelope and data versions must agree. Unknown future versions fail before replacement.
- Invalid types, impossible dates, numeric limits, duplicate IDs, broken exercise references, and inconsistent completed sets fail validation.
- Files are limited to 20 MB on import. The export schema is portable; that UI limit can be increased alongside appropriate performance checks in a future release.
- Restore replaces the full dataset, including preferences and active workout. It does not merge or deduplicate workouts.
- The pre-restore state becomes the local recovery snapshot in the same transaction. A failed transaction leaves current data unchanged.
- Explicit Strength Log `_v: 4` files migrate through `importLegacy`. Exact source data remains in `legacy`. Known aliases merge exercise identity; unknown IDs remain separate custom exercises. Missing duration/distance data and RIR are not invented.
- Valid raw internal version 1 and 2 snapshots can also be imported for recovery. Malformed raw files are diagnostic artifacts, not valid backups.

Future schema revisions must implement explicit migrations and retain existing migration tests.
