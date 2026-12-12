# LiftLog development conventions

## Git checkpoints

- Configured backup remote: `https://github.com/sondy91/scratchpad.git`, branch `liftlog`. On 2026-12-12 the user explicitly approved publishing LiftLog's source code and Git history publicly here. Routine commits and pushes for this project are authorized; do not ask again for that same approval. This branch contains LiftLog's independent project history; do not merge into or push to Scratchpad's `main` branch without a new user request.

- The user explicitly wants frequent commits and pushes. Commit each coherent, verified milestone during development, and push it to the configured origin branch. Do not leave an entire development session uncommitted.
- Use the verified GitHub no-reply commit email `6412733+sondy91@users.noreply.github.com` for this repository. GitHub rejects publication of the user's private email; keep that privacy protection enabled.
- Push completed checkpoints before ending a work session unless the user asks otherwise. Verify that the remote branch matches the local commit before describing the work as backed up.
- Preserve existing user edits. Do not force-push, rewrite published history, or change repository visibility without explicit authorization.
- Commit source, tests, migrations, documentation, and build configuration. Keep workout exports, local databases, environment secrets, signing keys, dependencies, and build caches out of Git.
- Application data stays local. A source-code backup on GitHub is separate from the app's explicit JSON backup/restore feature.
- Versioned APKs in `downloads/` are intentional distributable artifacts: the user needs working HTTPS installation links. Keep other build outputs ignored. Never include a keystore, private key, or signing password in a download commit; `.signing/` is private and ignored.

## Personal Android distribution

- Keep application ID `app.liftlog.local` and the signing certificate pinned in `downloads/releases.json` for compatible updates. Use `scripts/build-personal-android.py` and an increasing version code when distributing updates.
- Never regenerate or replace a missing signing key silently. The existing private key is retained in ignored `.signing/`; a private off-workspace backup is still required. Keep every signing secret out of Git and APK download commits.
- Personal sideloading is the intended distribution method. Do not introduce App Store publishing, accounts, cloud sync, or automatic update downloads.

## Implementation and checks

- Preserve the plain TypeScript/DOM architecture and existing visual style. Keep workout, timing, progression, and migration rules independently testable.
- Use schema migrations; never silently reset unreadable local data.
- Run the checks relevant to each change. Core behavior uses `npm test`; production compilation uses `npm run build`; interface workflows use `npm run test:e2e`; formatting uses `npm run format:check`.
- For Android changes, build the APK and run Android lint. Follow README.md for the SDK and Java requirements.
- Keep device-testing limitations explicit. Do not report a compiled APK as tested on a handset unless it was.

## Exercise media

- User prefers male demonstrators only. Inspect both frames before adding a photo pair; do not infer this from exercise metadata. Match the actual variation and explain equipment differences. Keep illustrations where suitable photos are unavailable.
- Bundle demonstrations for offline use, with source revision, license, and asset hashes. Do not require external video services.
