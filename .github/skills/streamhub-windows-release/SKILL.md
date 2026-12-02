---
name: streamhub-windows-release
description: Windows 11 packaging, signing, auto-update and runtime behaviour checklist for the StreamHub Electron app. Use when working on installers, code signing, autostart, tray, sleep/wake handling, or release builds.
---

# Windows 11 release notes for StreamHub

Gold rule: follow `streamhub-no-guessing`. Windows behaviour that was not tested on a real Windows 11 machine is unverified. Say so and ask the user to run the step.

Target: Windows 11 x64 only (user decision; Electron's docs state Windows 10+ as the minimum, so Windows 11 only is our product scope, not an Electron limit). Add ARM64 only if the client asks.

## Packaging

- Use electron-builder (see the `electron-builder` and `electron-release` skills for config details, but note they assume pnpm; this repo uses npm). Installer: NSIS (electron-builder's default Windows target, and the only Windows target `electron-updater` supports). MSIX is beta in electron-builder (`msix.md`).
- Code signing: a certificate is needed (Electron `code-signing.md`). EV keys are hardware-token bound, so CI needs special handling. The sources disagree on SmartScreen: electron-builder docs say EV no longer earns instant reputation, Electron docs say OV certificates are treated as unsigned. **SmartScreen outcome and vetting time are unverified. Ask the user which certificate type to buy before ordering.** Never commit certificates or passwords; use GitHub Actions secrets and a Windows runner.
- Auto-update with `electron-updater` against GitHub Releases. Test an update from the previous release before each tag.

## First build (verified 2026-12-02)

- Config: `packages/app/electron-builder.yml` (NSIS, x64, per-user, choose install folder, no publish). electron-builder 26.18.0 needs an exact Electron version, so `electron` is pinned to `45.5.0` in `packages/app/package.json`.
- Build on Linux fails without Wine (`spawn wine ENOENT`, tried). Use the `windows-build.yml` workflow on `windows-latest`: it ran package, silent install (`/S /D=`), launch for 15 s and uninstall successfully (run 46842005875). Signing was skipped (no certificate); the installer is about 116 MB.
- Not verified: behaviour on a real Windows 11 PC, SmartScreen, the userData folder location, tray icon rendering, auto-update.
- Icon: `packages/app/build/icon.ico` (copied to `resources/icon.ico` via extraResources; the tray and window read it from there).

## Runtime behaviour to implement and test

- Autostart through the login-item setting (`app.setLoginItemSettings`), opt-in during first run.
- Close to tray: the window hides and the scheduler (not built yet) keeps running; implemented in `packages/app/src/main/index.ts`. The tray now loads `icon.ico` (the empty image was not usable on Windows). How it renders on Windows 11 is unverified.
- Sleep and wake: when the PC wakes (`powerMonitor` `resume`), recompute what is due. A missed prep window must trigger the prep immediately and tell the user, not fail silently.
- Single instance lock is already in place; a second launch focuses the existing window.
- Windows shutdown: `before-quit` is not emitted on Windows shutdown, restart or logout (Electron `app.md`). Handle `session-end` on the BrowserWindow (`browser-window.md`).
- Show a Windows notification before the prep job and on any platform failure.
- Tokens: `safeStorage` uses DPAPI on Windows, which protects from other users but not from other apps in the same user session (`safe-storage.md`). Use the async API (`encryptStringAsync`, `decryptStringAsync`); the sync one is deprecated and removed in Electron 46. Do not log tokens.

## Release checklist

1. `npm run check` and `npm run build` green on CI.
2. Version bump and changelog (Conventional Commits).
3. Tag `vX.Y.Z`; the release workflow builds, signs and publishes.
4. Install on a clean Windows 11 VM; verify first run, autostart, tray, update path, uninstall.
5. Record results in `docs/STATUS.md`.
6. **Docs gate (PM rule, every release, no exceptions):** update ALL docs before you call the release done: `README.md` (version, latest-release link), `docs/STATUS.md`, `TODO.md`, `hey_dude.md`, `docs/GUIDE.md`, `docs/TUTORIAL.md`, `design/README.md` and the screenshots and `streamhub-mockups.zip` if the UI changed, specs and research notes touched by the change, and the skills. Then check that every release link points at the new version.
7. **Release gate rule (no exceptions):** run `npm run release:check -- --tag vX.Y.Z` (Windows: `run-release-check.bat` for a local pass). It runs gates G1 to G10 (`tools/release-check.mjs`; list and meaning in `docs/TESTING.md`). **Never tag with a gate skipped, failing or unverified, and report the failing gate by name.** G6 (packaged smoke + self-check) only runs on Windows; the tag build runs with `--require-smoke`, so a skipped G6 fails it. G8 fails on any pinned release link or installer name that is not the new version.
8. **Docs every release:** the docs gate in step 6 also covers `docs/CLIENT.md` and `docs/TESTING.md`. G8 and G10 check part of it (pinned links, STATUS mentions the version); the rest is on you.
9. Before a release the client relies on, the manual Windows 11 checklist in `docs/TESTING.md` is run by a person and recorded in `docs/STATUS.md`; items not run stay marked unverified.
