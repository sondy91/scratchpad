# LiftLog

A private, local-first strength-training log, adapted from the supplied Strength Log HTML prototype. The familiar dark interface and exercise accordions remain; workout logic, storage, and rendering are now separate TypeScript modules. New installs have an exercise library but **no fabricated profile, bodyweight, templates, or workouts**.

## What works

- Profile, equipment, goals, dated bodyweight entries, and optional body measurements.
- Searchable exercise library, custom exercises, written setup/form instructions, personal setup memory, ten offline male photo guides with position captions, and SVG references for other exercises.
- Editable full-body A/B examples and the prototype's Foundation A–D sessions. Templates support ordered exercises, sets, rep ranges, rest, optional loads, and setup/instruction overrides.
- Template or blank workouts, plus retrospective logging with a chosen date/duration. Exercises and sets can be added, reordered, or removed during a workout.
- Actual load/reps, optional RIR with plain-language help, completion/skipping, set/exercise feedback, and notes. Number fields support direct keyboard entry; Enter saves the focused set.
- Immediate local saves, prior exercise performance across templates, automatic rest with pause/resume/reset/skip/±15 seconds, and timer recovery after reopening.
- Completed history with editing, exercise history, feedback discovery, limited external-load volume, weekly frequency, bodyweight trends, estimated rep-max trends, and conservative progression suggestions. Suggestions do not change targets.
- Versioned JSON export/restore including active workouts. Validated legacy v4 import, local recovery snapshots, and explicit save failures.
- Android APK with private SQLite persistence and Android's document picker for JSON files. No Internet/storage permissions, accounts, tracking, or automatic cloud backup.

## Personal Android downloads and updates

[Download the current APK](https://raw.githubusercontent.com/sondy91/scratchpad/liftlog/downloads/liftlog-0.1.2.apk). This is a normal HTTPS link for Android; chat-local workspace links may not work on mobile.

LiftLog is intended for personal sideloading. See [verified update builds and key custody](docs/PERSONAL_ANDROID_UPDATES.md) and [measured storage growth / offline image sources](docs/STORAGE_AND_MEDIA.md). No App Store account or runtime cloud service is required.

## Develop

Use Node 22.12+ (Node 24 was used here).

```sh
npm ci
npm run dev
npm test
npm run build
```

The browser development build stores data in IndexedDB. Its data belongs to that browser and origin; use export/restore to move it to Android. Only one browser tab may write at a time. The APK bundles all assets and does not require a web server or an Internet connection. The development web build is not a service-worker-based PWA.

```sh
# Set CHROMIUM_PATH if Chromium is not at /usr/bin/chromium.
CHROMIUM_PATH=/path/to/chromium npm run test:e2e
npm run format:check
```

Browser tests cover phone and desktop layouts. They exercise the actual interface and IndexedDB, including reload recovery, historical editing, backups, input safety, and blocked remote requests.

## Build Android

The checked-in Android project uses Capacitor 8, Java 21, Android SDK 36, and the Gradle wrapper. Install the SDK using Android Studio or the Android command-line tools; set `JAVA_HOME` and `ANDROID_HOME` (or set `sdk.dir` in the ignored `android/local.properties`).

```sh
npm ci
npm run android:debug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on Android 7.0+ with a current Android System WebView (Chrome/WebView 109+). This is a **development APK**, not a Play Store release. Future updates must retain the same application ID and signing key to install over existing app data.

```sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Do not uninstall to update unless you have exported your data: uninstalling removes app-private data. Release signing is intentionally not configured with a shared or embedded key.

## Architecture

- `src/model.ts`: typed profile, exercise, prescription, workout snapshot, set result, feedback, and timer records.
- `src/domain.ts`: workout transitions, previous performance, timing, duration estimates, comparable volume, and non-mutating progression suggestions.
- `src/media-library.ts` / `src/exercise-guide.ts`: curated offline photo descriptors and shared beginner guides.
- `src/catalog.ts`: neutral exercise instructions and optional editable example routines. Examples are data, not program-specific routing.
- `src/backup.ts`: schema validation, versioned serialization, reference checks, version 1 → 2 migration, and legacy v4 import.
- `src/storage.ts`: serialized commits and platform adapters. UI state changes are published only after a successful durable write.
- `src/view.ts` / `src/main.ts`: escaped DOM views, interaction handling, and transient navigation/editor state.
- Android `LocalStorePlugin`: private SQLite snapshots and user-selected JSON documents; independent of workout rules.

Storage uses a versioned document snapshot rather than normalized SQL tables in this release. SQLite transactions commit the current snapshot and optional prior recovery snapshot together. Browser IndexedDB uses the same atomic pattern. This keeps native and browser behavior consistent, but write cost grows with total history; normalization is a future scalability change, not a destructive reset.

State/export schema changes require explicit migration functions and fixtures. Never silently replace unreadable state with an empty profile. Persistence errors leave the previous committed state intact and are shown in the interface.

## Data ownership and recovery

Use **Data → Export backup** for a portable UTF-8 JSON file. Android confirms export only after the selected document is written. A browser reports that a download was requested because it cannot confirm the destination was saved.

**Data → Choose backup to restore** validates all records and references, shows a preview, then replaces the dataset in one transaction. Current state becomes the local recovery snapshot. Finishing a workout and destructive deletions also checkpoint the prior state. These internal snapshots are not off-device backups and disappear on uninstall.

The original HTML's `slv4` localStorage is isolated from the new Android app. Export JSON from the original HTML and import that file. Known exercise aliases are mapped to stable IDs; source records and the original schedule remain under `legacy`. The old UI recorded prescribed reps rather than measured reps, so imported sets are labeled `legacy-target` and excluded from progression/record calculations. Missing timed/carry measurements remain unknown. Ambiguous `painNote` text stays visible as feedback without assuming it represents pain.

See [the export format](docs/EXPORT_FORMAT.md) and [verification notes](docs/VERIFICATION.md).

## Deliberate limits

- No background notifications, audio alarms, cloud synchronization, or subscriptions. Timers use timestamps and recover accurately on return.
- Exercise visuals are two-position photo guides or schematic illustrations, rather than full motion demonstrations. Custom image/video uploads are deferred; the media descriptor is separate from exercise logic so assets can be replaced later.
- Duration and rep-max estimates are approximate. Volume compares only the same exercise/load basis, and excludes bodyweight, assisted, timed, distance-based, skipped, and legacy-target sets.
- No injury diagnosis or promises that a particular exercise fixes pain.
- Physical Android device testing, including manufacturer-specific file providers and app-upgrade behavior, remains part of release acceptance.

The implementation uses system fonts and bundled JPEG/SVG files, with no font CDN or YouTube dependency. See [exercise sources and selection](docs/EXERCISE_MEDIA.md). Regenerate the original SVG references with `python scripts/generate-media.py` if their source changes.

## Source backup and Git workflow

The source backup destination is [sondy91/scratchpad, branch `liftlog`](https://github.com/sondy91/scratchpad/tree/liftlog). The user explicitly approved public publication of LiftLog's source and Git history on 2026-12-12. LiftLog has its own independent branch history; Scratchpad's `main` branch is separate. Commit and push each coherent, verified development milestone to `origin/liftlog`, and verify that the remote branch matches the local commit before reporting a successful backup. See `AGENTS.md` for the standing development instructions.

Source backup does not upload workout data. JSON exports, local databases, signing keys, environment secrets, dependencies, and build caches are excluded from Git. The initial milestone verification record is preserved in `docs/verification-0.1.0.json`.
