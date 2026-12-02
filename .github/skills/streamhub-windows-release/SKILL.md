---
name: streamhub-windows-release
description: Windows 11 packaging, signing, auto-update and runtime behaviour checklist for the StreamHub Electron app. Use when working on installers, code signing, autostart, tray, sleep/wake handling, or release builds.
---

# Windows 11 release notes for StreamHub

Gold rule: follow `streamhub-no-guessing`. Windows behaviour that was not tested on a real Windows 11 machine is unverified. Say so and ask the user to run the step.

Target: Windows 11 x64 only. Windows 10 is unsupported. Add ARM64 only if the client asks.

## Packaging

- Use electron-builder (see the `electron-builder` and `electron-release` skills for config details). Installer: NSIS by default; MSIX if the client deploys centrally.
- Sign with an EV code-signing certificate to avoid SmartScreen warnings. Certificate vetting takes weeks, so order it before the first public release. Never commit certificates or passwords; use GitHub Actions secrets and a Windows runner.
- Auto-update with `electron-updater` against GitHub Releases. Test an update from the previous release before each tag.

## Runtime behaviour to implement and test

- Autostart through the login-item setting (`app.setLoginItemSettings`), opt-in during first run.
- Close to tray: the window hides and the scheduler keeps running (already implemented in `packages/app/src/main/index.ts`). Provide a real tray icon.
- Sleep and wake: when the PC wakes (`powerMonitor` `resume`), recompute what is due. A missed prep window must trigger the prep immediately and tell the user, not fail silently.
- Single instance lock is already in place; a second launch focuses the existing window.
- Show a Windows notification before the prep job and on any platform failure.
- Tokens: `safeStorage` uses DPAPI on Windows. Do not log tokens.

## Release checklist

1. `npm run check` and `npm run build` green on CI.
2. Version bump and changelog (Conventional Commits).
3. Tag `vX.Y.Z`; the release workflow builds, signs and publishes.
4. Install on a clean Windows 11 VM; verify first run, autostart, tray, update path, uninstall.
5. Record results in `docs/STATUS.md`.
