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

## Runtime behaviour to implement and test

- Autostart through the login-item setting (`app.setLoginItemSettings`), opt-in during first run.
- Close to tray: the window hides and the scheduler (not built yet) keeps running; implemented in `packages/app/src/main/index.ts`. The tray currently uses an empty image, which Electron's source shows is not a usable icon on Windows (`native_image.cc`, `notify_icon.cc`). It needs a real icon; Electron's `tray.md` recommends ICO on Windows. How a missing icon looks on Windows 11 is unverified.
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
