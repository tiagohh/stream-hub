# Project status

Update this at the end of every session. Keep it short and factual.

## Where we are

- Core library: YouTube, Twitch, Kick and X (manual) adapters, token refresh, daily template, runner. Not yet tested against live APIs.
- Desktop app: Electron + React shell. Template and Tonight screens use real saved config. Calendar, Accounts and Activity still show mockup data.
- Tooling: ESLint, Prettier, Vitest, CI workflow (`.github/workflows/ci.yml`), role skills and agents imported (`THIRD_PARTY_SKILLS.md`).

## Decisions made

- Electron, not Tauri (background scheduler reliability).
- Windows 11 only.
- Twitch schedule segments need an Affiliate or Partner channel.
- X stays copy-paste until Enterprise API access is confirmed.

## Milestones

| #   | Milestone                                                                                                             | State |
| --- | --------------------------------------------------------------------------------------------------------------------- | ----- |
| M1  | YouTube login (loopback + PKCE), token storage with `safeStorage`, background scheduler with wake-from-sleep handling | next  |
| M2  | Twitch login and apply at prep time                                                                                   | todo  |
| M3  | Kick login (PKCE) and apply at prep time                                                                              | todo  |
| M4  | Calendar, Accounts, Activity screens on real data; thumbnails                                                         | todo  |
| M5  | X: manual assist polish; API only if access is granted                                                                | todo  |
| M6  | Windows installer, signing, auto-update, clean-VM test                                                                | todo  |
| M7  | Beta with the client, fixes, v1.0.0                                                                                   | todo  |

## Open questions for the user

- X Enterprise API access: yes, no or later?
- Google OAuth app verification and a Twitch/Kick developer app: who creates them?
- EV code-signing certificate: who orders it, and when?

## Risks

- Google verification and X Enterprise approval take weeks; start early.
- Kick has no scheduling API, so the app must be running at prep time.
- Skill and agent files are third-party starting points and have not been tailored yet.

## Last session

- Added skills, agents, pipeline, orchestration playbook and this file.
- Vitest 5 (clears the critical dev advisory), project review (`docs/REVIEW.md`), hardening fixes, `install.bat`, `install.sh`, `hey_dude.md`, Dependabot.
- `install.sh` tested on a clean copy; `install.bat` is NOT yet tested on a real Windows 11 machine.
