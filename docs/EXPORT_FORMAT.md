# LiftLog export format, version 1

Exports are UTF-8 JSON. They are not encrypted. Their contents are visible to anyone with access to the exported file; the app does not transmit them.

```json
{
  "app": "liftlog",
  "schemaVersion": 1,
  "exportedAt": "2026-12-12T12:00:00.000Z",
  "data": {
    "schemaVersion": 1,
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

Exercise media is nullable or a descriptor `{kind: "illustration", asset: "/media/example.svg", alt: "..."}`. Built-in SVG references ship with the app and source archive. Version 1 does not import arbitrary URLs, SVG content, or uploaded media. Exercise instructions remain available independently of media.

## Restore and compatibility

- Only the supported schema version is accepted; unknown future versions fail before replacement.
- Invalid types, impossible dates, numeric limits, duplicate IDs, broken exercise references, and inconsistent completed sets fail validation.
- Files are limited to 20 MB on import. The export schema is portable; that UI limit can be increased alongside appropriate performance checks in a future release.
- Restore replaces the full dataset, including preferences and active workout. It does not merge or deduplicate workouts.
- The pre-restore state becomes the local recovery snapshot in the same transaction. A failed transaction leaves current data unchanged.
- Explicit Strength Log `_v: 4` files migrate through `importLegacy`. Exact source data remains in `legacy`. Known aliases merge exercise identity; unknown IDs remain separate custom exercises. Missing duration/distance data and RIR are not invented.
- Valid raw internal version 1 snapshots can also be imported for recovery. Malformed raw files are diagnostic artifacts, not valid backups.

Future schema revisions must implement explicit migrations and retain existing migration tests.
