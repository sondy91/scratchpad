# Verification

Automated results and build metadata are recorded at delivery in `artifacts/verification.json`.

## Automated coverage

- Workout completion validation, actual reps/RIR, explicit skipping, duplicate taps, and no fabricated initial user data.
- Previous completed performance across templates, correct unit conversion, and immutable historical prescriptions.
- Timestamp-based stopwatch/rest recovery, pause/resume/reset/adjustment, and approximate duration calculations.
- Conservative suggestions, missing RIR, skipped sets, repeated missed ranges, and pain/discomfort suppression.
- Full backup round trips, active timers, future-version rejection, invalid types/references/dates, legacy aliases, and preserved source data.
- Failed writes, queued concurrent actions, atomic restore with recovery, and unreadable storage preservation.
- Browser UI workflows on 390px phone and 1280px desktop viewports, using real IndexedDB and Chromium. Inputs containing HTML stay literal text. Remote requests are blocked during bundled media checks.
- Production TypeScript/Vite build and Android debug compilation; packaged manifest and assets are inspected for privacy and offline completeness.

## Android acceptance before a release

The generated development APK has not been tested on a physical handset. On the intended device:

1. Install the APK, enable airplane mode, and create a profile and A/B templates.
2. Log sets and notes, pause/resume/adjust rest, background the app, then return.
3. Force-stop after seeing **Saved locally**, reopen, and verify sets and timer anchors.
4. Finish, inspect history, and repeat an exercise to check last performance/setup memory.
5. Export via the system picker, cancel another export, import a valid backup, and cancel a restore preview.
6. Import malformed JSON and an unsupported schema; confirm history remains intact.
7. Verify a backdated workout, pain/discomfort feedback, and a custom exercise.
8. Install an update signed with the same key using `adb install -r`; verify data remains.
9. Export a portable backup before uninstalling. Verify a clean reinstall starts empty and can restore the file.

Background notifications and audio alarms are intentionally absent. There is no account setup, synchronization, network permission, or automatic Android cloud backup.
