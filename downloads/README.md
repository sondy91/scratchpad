# LiftLog Android downloads

[Download LiftLog 0.1.2 APK](https://raw.githubusercontent.com/sondy91/scratchpad/liftlog/downloads/liftlog-0.1.2.apk)

[Previous 0.1.1 build](https://raw.githubusercontent.com/sondy91/scratchpad/liftlog/downloads/liftlog-0.1.1.apk) · [Original 0.1.0 build](https://raw.githubusercontent.com/sondy91/scratchpad/liftlog/downloads/liftlog-0.1.0-debug.apk)

Open the link on Android, download the APK, then open the downloaded file. Android may ask you to allow installation from your browser or file manager. This is a personal sideloaded development app, with no Play Store listing or account setup.

- Requires Android 7.0+ and Android System WebView 109+.
- The APK contains the application and bundled exercise visuals. It contains no personal workout data or signing keys.
- Workouts stay in the app's private local database. Installing an update over the existing app preserves that data when the app ID and signing key match. Export a JSON backup before updating; do not uninstall first.
- This build has not been tested on a physical Android handset. Known review issues include failed-edit retry handling, historical setup-memory isolation, and weighted-bodyweight input.
- Check the adjacent `.sha256` file to verify the download.

Versioned APKs are stored here because the connected GitHub credentials can push Git content but cannot upload binary release assets to `uploads.github.com`. These small, explicitly distributed files are an exception to the repository's build-output exclusion. Private signing material remains excluded.

Version 0.1.2 adds ten male exercise photo guides with start/finish controls, beginner setup/movement/form explanations, and a non-destructive upgrade to export schema 2. Photo pairs are bundled for offline use; unmatched movements keep schematic guides. It retains the original app ID and signing certificate and increases version code to 3. Export a backup in your current version, then install this APK over it without uninstalling. Version 1 backups remain importable; older APKs cannot read schema 2 backups. See [personal update instructions](../docs/PERSONAL_ANDROID_UPDATES.md) and [exercise sources](../docs/EXERCISE_MEDIA.md).
