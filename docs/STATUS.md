# Project status

Update this at the end of every session. Keep it short and factual.

## Where we are

- User docs (v0.5.0): [`docs/GUIDE.md`](GUIDE.md) (every screen, real versus sample data, job statuses, unattended checklist) and [`docs/TUTORIAL.md`](TUTORIAL.md) (walkthroughs). Every unverified claim in them is marked.

- **v0.5.0 (2026-12-02), feature release, code only, not verified against real platforms, no UI test on Windows yet:** YouTube and Facebook uploader slices added. YouTube uploader code exists (`packages/core/src/youtube-upload.ts`, `oauth.ts`; `packages/app/src/main/youtube.ts`, `oauth-loopback.ts`, `videofile.ts`): resumable upload, always private with `publishAt`, refresh token stored in its own file `youtube-secrets.json`. **UI:** Accounts has a YouTube **Connect YouTube** / **Disconnect YouTube** button with a status chip: Not connected, Connected, Secret store unavailable, or Client ID missing (Connect is disabled in the last two). **Disconnect is local only**: it removes StreamHub's saved sign-in on this PC; revoking the token at Google is **not implemented** (unverified/TODO). Not tested against real Google. Post videos shows a warning "YouTube needs a Google client ID" or "YouTube is not connected" (or a secure-storage message) with an **Open Accounts** button when YouTube is selected. The upload itself still has no screen; the new code is covered by unit tests with a fake `fetch` only. **Nothing is verified against real Google**: categoryId, `publishAt` format, Content-Length streaming, Shorts with `publishAt` are all unverified. A custom uninstall prompt is in `packages/app/build/installer.nsh` (default: keep data); not run on Windows. Security notes for 13 findings (12 fixed or partly fixed, 1 not fixed): [`docs/SECURITY-NOTES.md`](SECURITY-NOTES.md). Decision: [`docs/adr/0004-separate-youtube-token-store.md`](adr/0004-separate-youtube-token-store.md). Facebook Reels uploader code also added (mocked-network tests only, every Meta detail unverified); see `docs/research/uploads-youtube-facebook-instagram.md`.
- Core library: YouTube, Twitch, Kick, X (manual) and Rumble (manual) adapters, token refresh, daily template, runner. Not yet tested against live APIs. Rumble research and open questions: `docs/RUMBLE.md`.
- Client and testing docs (2026-12-02): [`docs/CLIENT.md`](CLIENT.md) (install, hash check, update, data and log, self-check, safe problem report; for non-developers) and [`docs/TESTING.md`](TESTING.md) (test layers, release gates G1 to G10, how to run, manual Windows 11 checklist). Hardening for v0.4.1 is pending (see `TODO.md`): the gates, `--selftest`, `StreamHub-SelfCheck.bat`, `run-tests.bat` and `run-release-check.bat` exist in the working tree but none of the `.bat` files or `tools/smoke-installed.ps1` has run on Windows yet (unverified).
- Version: 0.5.0 (`packages/*/package.json`). Latest release: https://github.com/tiagohh/stream-hub/releases/latest (v0.4.0 is the latest published GitHub Release with the installer and SHA256SUMS; v0.3.0 is also published; v0.4.1 was tagged but its release gates failed, so it has no GitHub Release; v0.5.0 has not been tagged or released yet).
- Desktop app: Electron + React shell. Template and Tonight (config part) use real saved config. **Accounts** is now a real setup screen: encrypted storage of developer app IDs, secrets and stream keys, with guide steps and Coming-next markers (`docs/adr/0001-config-and-secrets.md`). Calendar, Activity and the status parts of Tonight show sample data under a Coming-next banner.
- **Post videos** screen (v0.3.0, `packages/app/src/renderer/src/pages/PostVideos.tsx`): a planner for one video with shared title, description, tags and time; YouTube Video or Short; destinations YouTube, TikTok, Facebook, Instagram, X. Per-platform copy and checks come from `packages/core/src/uploads.ts`. Plans are saved in `uploads.json` (validated by `packages/app/src/shared/uploads.ts`; `docs/adr/0003-uploads-config-separation.md`). No OAuth and no upload yet in the released build: shown as Coming next, nothing is sent to any platform. (v0.5.0: Accounts has Connect YouTube and Connect Facebook, and the scheduler routes YouTube and Facebook jobs to uploaders; Facebook Reels are scheduled via Meta, mocked-network tests only, all Meta details unverified; the Page is chosen by typing its Page ID.) Spec: `docs/specs/post-videos.md`; research: `docs/research/uploads-*.md`. Schedule modes: native (YouTube, Facebook Reels), StreamHub timer (Instagram, TikTok, X; CEO decision 2026-12-02). **0.4.0 adds the unattended scheduler** (`packages/core/src/scheduler.ts`, `packages/app/src/main/scheduler.ts`, `jobs.json`): saved plans become jobs that survive restarts, with start with Windows (tray), sleep guard, wake after sleep or unlock, notifications, and a Schedule status view. Until the uploader exists, a job that comes due becomes **Needs you** with the reason; nothing is ever shown as Posted without a platform answer. TikTok stays private or draft until its app audit; X API access is unverified. Not tested on a real Windows 11 PC. All platform limits are reported, not confirmed.
- Security and robustness pass (done): corrupt `secrets.json` is renamed aside, undecryptable values count as not saved, config validated by `configProblem` (`packages/app/src/shared/config.ts`), serialized atomic saves (`packages/app/src/main/jsonstore.ts`), IPC sender check `trusted()`, `will-redirect` guard, `webviewTag: false`, tightened CSP, Electron fuses in `packages/app/electron-builder.yml`, clipboard cleared on quit. Not yet run on a real Windows 11 PC.
- First build: unsigned NSIS installer built on a GitHub Windows runner (`.github/workflows/windows-build.yml`, run 46842005875: package, silent install, launch for 15 s, uninstall all succeeded). Nobody has used it on a real Windows 11 PC yet.
- Tooling: ESLint, Prettier, Vitest, CI workflow (`.github/workflows/ci.yml`), role skills and agents imported (`THIRD_PARTY_SKILLS.md`).

## Decisions made

- Electron, not Tauri (background scheduler reliability).
- Windows 11 only.
- X and Rumble live-stream support is out of scope for now (owner decision). X video posting is a manual hand-off until verified.
- Rumble is manual assist (like X) because no create/schedule endpoint was found. Added by request; needs your confirmation after you review `docs/RUMBLE.md`.
- Twitch: your channel is an Affiliate (you stated this). Whether the API requires it is unverified.
- X access is TBD. The X docs list no plan requirement for the Livestream API, so whether Enterprise is needed is unverified.
- **CEO decision (2026-12-02), uploader build order:** YouTube (code done, unverified against real Google), then Facebook, then Instagram, then X; TikTok after X (assumed last, confirm: the CEO did not state TikTok's position). None of Instagram, X or TikTok upload is built. Facebook Reels uploader code now exists (shipped in v0.5.0, mocked-network tests only, every Meta detail unverified; see `docs/research/uploads-youtube-facebook-instagram.md`).

## Milestones

| #   | Milestone                                                                                                                                               | State             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| M1  | YouTube login (loopback + PKCE), token storage with `safeStorage`, background scheduler with wake-from-sleep handling                                   | next              |
| M2  | Twitch login and apply at prep time                                                                                                                     | todo              |
| M3  | Kick login (PKCE) and apply at prep time                                                                                                                | todo              |
| M4  | Calendar, Accounts, Activity screens on real data; thumbnails                                                                                           | todo              |
| M5  | X: manual assist polish; API only if access is granted                                                                                                  | todo              |
| M6  | Windows installer (first unsigned build done), signing, auto-update, clean-VM test                                                                      | doing             |
| M7  | Beta with the client, fixes, v1.0.0                                                                                                                     | todo              |
| P1  | Post videos planner, v0.3.0 (screen, `uploads.json`, per-platform copy and checks)                                                                      | released (v0.3.0) |
| P2  | Post videos: platform login (OAuth) and upload engine                                                                                                   | in progress       |
| P3  | Uploader build order (CEO, 2026-12-02): YouTube (code done, unverified), Facebook (code done, unverified), Instagram, X, TikTok (assumed last, confirm) | in progress       |
| P4  | v0.5.0: YouTube and Facebook uploader code slices added (code only, not verified against real platforms, no UI test on Windows yet)                     | released (v0.5.0) |

M4 note: Accounts is already a real setup screen; Calendar, Activity and the status parts of Tonight still show sample data.

## Open questions for the user

- X API access: check your X developer portal for what the Livestream API needs (the docs list no plan requirement; unverified). Until then X is copy-paste.
- Google OAuth app verification and a Twitch/Kick developer app: who creates them?
- Post videos, question 1: is the TikTok inbox draft hand-off acceptable (no caption, 24 h expiry)? Default: yes, shown as manual finish.
- Post videos, question 2: append description and hashtags to captions by default? Default: no, owner confirms per platform.
- Post videos, question 3: YouTube privacy default? Default: private until the scheduled time (required for `publishAt`).
- EV code-signing certificate: who orders it, and when?

## Risks

- GitHub reported 18 Dependabot alerts on push (15 high, 3 moderate). Classification (dev-only or shipped) is unverified: `npm audit` failed with ENOLOCK in the agent sandbox. Partly verified 2026-12-02 with a lockfile: local `npm audit` finds 7 (1 high `tar`, 6 moderate electron-builder/minimatch chain), and `npm audit --omit=dev` finds 0, so these are build tooling and not shipped in the app. The count differs from GitHub's 18, which is unreconciled; read the Security tab.
- Release: the owner wants the installer and SHA256SUMS in a GitHub Release tagged v0.3.0. Release assets: https://github.com/tiagohh/stream-hub/releases/latest. The installer is unsigned.
- Google verification and X access approval durations are unverified; start early.
- Kick's token refresh requires a `client_secret` (KickDevDocs, "Refresh Token Endpoint"), which conflicts with "never ship secrets in the app". Decision needed.
- Kick has no scheduling API, so the app must be running at prep time.
- Skill and agent files are third-party starting points and have not been tailored yet.

## Last session

- Added skills, agents, pipeline, orchestration playbook and this file.
- Vitest 5 (clears the critical dev advisory), project review (`docs/REVIEW.md`), hardening fixes, `install.bat`, `install.sh`, `hey_dude.md`, Dependabot.
- `install.sh` tested on a clean copy; `install.bat` and `start.bat` are developer tools and have NOT been run on a real Windows 11 machine (unverified). Clients use the installer, not these scripts.
- 2026-12-02: added the Post videos planner, upload research, spec, ADR 0003, the security and robustness pass, and refreshed the docs for 0.3.0.
- 2026-12-02: bumped to v0.5.0 (feature release: YouTube and Facebook uploader code slices, code only, not verified against real platforms, no UI test on Windows yet) and refreshed the docs, lockfile, and pinned asset names.
