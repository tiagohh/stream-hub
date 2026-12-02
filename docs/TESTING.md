# Testing StreamHub

What is tested, how to run it, which gates stop a release, and what only a person on a real Windows 11 PC can check. Written from the files named below. Windows behaviour of the `.bat` and `.ps1` scripts is **unverified** until a Windows run proves it.

## Rule for every release

**Never tag a release with a gate skipped, failing or unverified. Report the failing gate by name** (for example "G6 packaged smoke + self-check failed"). `tools/release-check.mjs` says the same in its header and ends with `RELEASE CHECK: FAIL (do not tag)` when a gate fails. On a tag, `windows-build.yml` runs it with `--require-smoke`, so a skipped G6 fails the run.

## Test layers

| Layer                             | What it proves                                                                                            | What exists today                                                                                                                                                                                                                                         |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                              | Pure logic: validation, scheduling rules, copy per platform, report formatting                            | `packages/core/test/*.test.ts` (`core`, `scheduler`, `uploads`); `packages/app/src/shared/*.test.ts`; `packages/app/src/main/{selfcheck,logger}.test.ts`; `packages/app/src/renderer/src/lib/plan.test.ts`                                                |
| Integration (fake clock/fs/fetch) | Modules together with time, disk and network replaced                                                     | Fake timers in `packages/app/src/main/scheduler.test.ts`; fake file operations in `atomicfile.test.ts`; mocked `fetch` in `packages/core/test/core.test.ts`; injected dependencies in `selfcheck.test.ts`. Platform APIs are always mocked (README, Tech) |
| Recovery                          | Corrupt or locked files, crash mid-send, undecryptable secrets                                            | Tests whose name contains `recovery` in `jsonstore.test.ts`, `secrets.test.ts`, `atomicfile.test.ts`, `packages/app/src/main/scheduler.test.ts` and `packages/core/test/scheduler.test.ts`; run on their own with `npm run test:recovery` (gate G2)       |
| Renderer                          | Screens render and behave with Testing Library                                                            | `packages/app/src/renderer/src/pages/{Tonight,Composer,Accounts,PostVideos}.test.tsx`, `renderer/src/config.test.tsx`                                                                                                                                     |
| Upgrade fixtures                  | The current code reads data files written by the previous release                                         | `packages/app/test/upgrade.test.ts` with `packages/app/test/fixtures/v0.4.0` (`npm run test:upgrade`, gate G3). It covers 0.4.0 data only                                                                                                                 |
| Packaged smoke                    | The built installer installs silently, starts, writes its config and runs the self-check, then uninstalls | `tools/smoke-installed.ps1` (gate G6, Windows only), called from `.github/workflows/windows-build.yml`. Modes `--smoke` and `--selftest` are in `packages/app/src/main/index.ts`. **Unverified until a CI run of the new script passes**                  |
| Security regression               | The renderer cannot reach what it must not                                                                | `trust.test.ts` (trusted URLs), `errorpage.test.ts` (escaping), `secrets.test.ts` (encryption, no plaintext), `appid.test.ts`; selfcheck tests check that reports hold no secrets                                                                         |
| Doc and version checks            | Versions, pinned links, STATUS and the mockups zip agree                                                  | Gates G7 to G10 in `tools/release-check.mjs`, logic in `tools/release-check-lib.mjs`, tested by `tools/release-check.test.mjs`; `tools/preflight.test.mjs` tests the checks `start.bat` runs                                                              |

Not covered by automated tests: real platform APIs (nothing uploads yet), a real Windows 11 desktop (section "Manual Windows 11 checklist"), and the visual look (the mockups in `design/` are the reference).

## Release gates (`tools/release-check.mjs`)

| Gate | What it checks                                                                                                                                                | Runs on                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| G1   | `npm run check` (lint, format check, typecheck, tests)                                                                                                        | everywhere                      |
| G2   | `npm run test:recovery`                                                                                                                                       | everywhere                      |
| G3   | `npm run test:upgrade`                                                                                                                                        | everywhere                      |
| G4   | `npm run build`                                                                                                                                               | everywhere                      |
| G5   | Tag matches the app version (`--tag vX.Y.Z`, or `GITHUB_REF_NAME` on a tag run)                                                                               | skipped when no tag is given    |
| G6   | Packaged smoke + self-check (`tools/smoke-installed.ps1`)                                                                                                     | Windows only; skipped elsewhere |
| G7   | Versions equal in the three `package.json` files, the lockfile entries and the README                                                                         | everywhere                      |
| G8   | Pinned release links and installer names in README, hey_dude, GUIDE, TUTORIAL, STATUS and CLIENT equal the current version (`releases/latest` is always fine) | everywhere                      |
| G9   | `streamhub-mockups.zip` matches `design/`                                                                                                                     | everywhere                      |
| G10  | `docs/STATUS.md` mentions the version, and the git tree is clean (unless `--allow-dirty`)                                                                     | everywhere                      |

The script prints a table of PASS, FAIL or SKIPPED per gate and exits 1 on any FAIL. A SKIPPED gate is **not verified by that run**. `--require-smoke` turns a skipped G6 into a failure. `--docs` runs only G7, G8 and G9.

## How to run

| You want to                                    | Run                                             | Notes                                                                                                                                                                                             |
| ---------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Everything CI runs, on Windows by double-click | `run-tests.bat`                                 | Steps: lint, format:check, typecheck, test, build. Writes `test-results.txt`. `quick` = tests only, `all` = do not stop at first failure, `/nopause`. Exit 0 pass, 1 step failed, 2 setup problem |
| The release gates, locally                     | `run-release-check.bat`                         | Runs `npm run release:check -- --allow-dirty`, output in `release-check-results.txt`. G6 is skipped off CI                                                                                        |
| The same, any OS                               | `npm run release:check`                         | Add `-- --tag vX.Y.Z` and `--require-smoke` for a real release                                                                                                                                    |
| Only the doc and version gates                 | `npm run release:docs`                          | G7, G8, G9 (CI runs this)                                                                                                                                                                         |
| All checks                                     | `npm run check`                                 | Lint, format check, typecheck, tests                                                                                                                                                              |
| Only tests                                     | `npm test`                                      | Workspaces plus `vitest run --root tools`                                                                                                                                                         |
| Recovery or upgrade only                       | `npm run test:recovery`, `npm run test:upgrade` | Gates G2 and G3                                                                                                                                                                                   |
| Build                                          | `npm run build`                                 | Output in `packages/app/out`                                                                                                                                                                      |
| Installer                                      | `npm run package`                               | Output in `packages/app/release/` (Windows)                                                                                                                                                       |

`run-tests.bat` and `run-release-check.bat` need Node.js 22.13 or newer and `node_modules` (they say so and exit 2 otherwise). CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, tests, `test:upgrade`, `release:docs` and build. The Windows workflow additionally runs packaging and the full gate list.

## Client self-check

`StreamHub-SelfCheck.bat` in the project root runs the installed `StreamHub.exe --selftest` (code: `packages/app/src/main/selfcheck.ts` and `runSelfTest` in `index.ts`). It checks versions, writable data folder, safe write, log file, secure storage, notifications, start with Windows, sleep block, the three JSON files (counts only), `secrets.json` (existence and size only) and reachability of eight platform sites with a clock comparison. WARN is allowed in CI, FAIL is not. The `.bat` itself was never run on a real PC (**unverified**). Client steps: [CLIENT.md](CLIENT.md).

## Manual Windows 11 checklist

Run on a real Windows 11 PC before a release that the client will rely on, and write the result per item in `docs/STATUS.md`. Nothing here has been run yet (**unverified**). Each item says why a machine cannot do it for us.

| #   | Check                                                                                | Why it cannot be automated                                                                                         |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| 1   | SmartScreen and Defender prompt on the unsigned installer                            | It is an operating-system reputation UI with no automation API. `windows-latest` is Windows Server, not Windows 11 |
| 2   | A real toast notification with the StreamHub name and icon                           | Depends on the AUMID and Start Menu shortcut, and on Focus Assist, whose UI a runner cannot see                    |
| 3   | Double-click install, Start Menu shortcut, taskbar icon                              | CI installs silently with `/S`, so the wizard, shortcut and taskbar are never exercised                            |
| 4   | Sleep or hibernate with a job due, then wake                                         | CI runners cannot suspend                                                                                          |
| 5   | A real antivirus locking `jobs.json`                                                 | Unit tests only simulate `EPERM` and `EBUSY`; a real scanner's timing cannot be reproduced                         |
| 6   | Real OAuth login per platform                                                        | Needs real accounts and two-factor prompts, and must never live in CI. Not built yet, so planned                   |
| 7   | A real post at the scheduled time on a throwaway channel                             | Time zone, daylight saving and duplicate risks need real platforms. Not built yet, so planned                      |
| 8   | 125% and 150% display scaling, and more than one monitor                             | Needs real displays and Windows scaling settings                                                                   |
| 9   | Upgrade over the previous installed release with real data; uninstall data retention | The upgrade test only reads fixture files; the installer's real behaviour over an existing install needs a real PC |
| 10  | Unplug the network in the middle of a post                                           | The fetch timeout and retry behaviour need a real network stack. Not built yet (nothing uploads), so planned       |

### Added for the unreleased YouTube uploader and uninstall prompt (not run, unverified)

| #   | Check                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11  | Uninstall, answer **No**, reinstall: settings, saved logins, plans and jobs are still there                                                                                                               |
| 12  | Uninstall, answer **Yes**: `%APPDATA%\StreamHub` is gone                                                                                                                                                  |
| 13  | Silent uninstall with `/S`: data is kept                                                                                                                                                                  |
| 14  | YouTube connect, then a test upload that is **private and scheduled** (`publishAt`); check in YouTube Studio. The connect button exists (unreleased); the upload screen does not                          |
| 16  | Accounts YouTube card, no client ID saved: chip **Client ID missing**, Connect disabled                                                                                                                   |
| 17  | Save a Google client ID: chip **Not connected**, Connect enabled; Connect opens the browser sign-in and the chip becomes **Connected**                                                                    |
| 18  | Secret store unavailable: chip **Secret store unavailable**, Connect disabled                                                                                                                             |
| 19  | Connected, press **Disconnect YouTube**: chip returns to **Not connected**. Then check your Google account permissions: the app is **still listed** (expected, Google revoke not implemented; unverified) |
| 20  | Post videos with YouTube ticked: warning says "needs a Google client ID" or "is not connected"; **Open Accounts** goes to Accounts by mouse and keyboard; no warning when Connected                       |
| 15  | Point a plan at a video, then move or delete the file: the job becomes **Needs you** (code: `packages/app/src/main/videofile.ts`)                                                                         |

## Planned, not built

- A schema version in the data files and migrations (see `TODO.md`).
- Upgrade fixtures for versions older than 0.4.0 (none exist).
- Automated GUI tests of the packaged app (Playwright is not used for the smoke test; decision recorded in `TODO.md`).
- Checklist items 6, 7 and 10 until platform login and the uploader exist.

### Added for the unreleased Facebook Reels uploader (not run, unverified; tests are mocked-network only)

| #   | Check                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 21  | Accounts Facebook card, no Meta App ID saved: chip **App ID missing**, Connect disabled. Save an App ID but no Page ID: chip **Page not chosen**, Connect disabled                                                           |
| 22  | Type your **Facebook Page ID** into the box on the card and save it (there is no Page list): chip **Not connected**, Connect enabled                                                                                         |
| 23  | Connect Facebook: the browser opens Meta's sign-in; after approving, the chip becomes **Connected**. Meta may refuse the loopback redirect (unverified); note any error text                                                 |
| 24  | Plan a Facebook Reel at least 10 minutes ahead (the 10 minutes is unverified). In **Meta Business Suite / Page tools** (name unverified), check the Reel is listed as **scheduled** and publishes at the due time, once only |
| 25  | Connected, press **Disconnect Facebook**: chip returns to **Not connected**. Then check your Facebook settings: the app is **still listed** (expected; Meta revoke not implemented; unverified)                              |
| 26  | Connect, then move or delete the video file before the job is due: the job becomes **Needs you**, nothing is sent                                                                                                            |
| 27  | Post videos with Facebook ticked and not connected: warning appears with **Open Accounts**; none when Connected                                                                                                              |
