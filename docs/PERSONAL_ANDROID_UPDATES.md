# Personal Android updates

LiftLog can remain a sideloaded app indefinitely. A Google Play account or App Store release is unnecessary. Download a versioned APK and install it over the previous version; the app's database stays local.

## Required identity

All compatible updates must use:

- Application ID: `app.liftlog.local`.
- The original signing certificate, pinned in `downloads/releases.json`.
- A higher integer version code than every previously published LiftLog APK.
- Non-destructive database and export-schema migrations when their structure changes.

Version 0.1.0 has version code 1. Android checks the signing certificate and version code, not just the displayed version name. A new keystore cannot replace the original signing identity for an installed app. Do not solve an identity mismatch by uninstalling and losing the database; restore the proper private key or export/restore your data deliberately.

## Private key backup

The current workspace retains the original key in `.signing/liftlog.keystore` (ignored, directory mode 0700, file mode 0600). **This is a local copy, not an off-workspace backup.** Before this environment is deleted, retain a private copy of the keystore, alias, and passwords on your own computer or another private backup location. Public source/APK downloads do not include them. A certificate fingerprint is public metadata and cannot recreate the private key.

The current installation key is the original Android debug key. Keep it for compatibility with existing installs. A separate stronger personal release key can be introduced before the first real installation, or under a separate application ID followed by explicit JSON migration; silently changing keys after installation prevents normal updates.

## Build an update

Install Node, Java 21, and Android SDK 36 as described in README.md. Set the following environment variables locally; obtain passwords from your private key backup, not from a tracked file:

```sh
export JAVA_HOME=/path/to/jdk-21
export ANDROID_HOME=/path/to/android-sdk
export LIFTLOG_KEYSTORE=/private/path/liftlog.keystore
export LIFTLOG_KEY_ALIAS=androiddebugkey
# Set LIFTLOG_STORE_PASSWORD in your shell or secret manager.
# Set LIFTLOG_KEY_PASSWORD only if it differs from the store password.

python scripts/build-personal-android.py --version-name 0.1.2 --version-code 3 --check-only
python scripts/build-personal-android.py --version-name 0.1.2 --version-code 3
```

Choose the next unpublished name/code after checking `downloads/releases.json`; the example above is illustrative and may already be used later. The script refuses missing or incorrect signing keys, reused version names, and non-increasing version codes. It builds the app, runs Android lint, and verifies the resulting APK's application ID, version, signing certificate, and checksum. Output goes to ignored `artifacts/apk/`.

Ordinary `npm run android:debug` remains a development command. A fresh machine may generate a new default debug key. Use the verified personal-update script for APKs distributed as updates.

## Distribute and install

After tests and device checks, copy the verified APK and checksum to `downloads/`, add its version/identity/checksum entry to `downloads/releases.json`, update `downloads/README.md`, commit, and push the `liftlog` branch. Never overwrite an older version's APK or include private signing material. Publish only the installation package and checksum.

On the phone, export a JSON backup, download the new APK, and install it over LiftLog. Confirm that the history, active workout, setup notes, and preferences remain. Do not uninstall first. A device may ask permission for the browser/file manager to install unknown apps; this is part of normal sideloading.

This is a manual download-and-install workflow. The app does not gain a network permission or automatically download updates.
