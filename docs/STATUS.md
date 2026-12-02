# Project status

Update this at the end of every session. Keep it short and factual.

## Where we are

- Core library: YouTube, Twitch, Kick, X (manual) and Rumble (manual) adapters, token refresh, daily template, runner. Not yet tested against live APIs. Rumble research and open questions: `docs/RUMBLE.md`.
- Desktop app: Electron + React shell. Template and Tonight (config part) use real saved config. **Accounts** is now a real setup screen: encrypted storage of developer app IDs, secrets and stream keys, with guide steps and Coming-next markers (`docs/adr/0001-config-and-secrets.md`). Calendar, Activity and the status parts of Tonight show sample data under a Coming-next banner.
- First build: unsigned NSIS installer built on a GitHub Windows runner (`.github/workflows/windows-build.yml`, run 46842005875: package, silent install, launch for 15 s, uninstall all succeeded). Nobody has used it on a real Windows 11 PC yet.
- Tooling: ESLint, Prettier, Vitest, CI workflow (`.github/workflows/ci.yml`), role skills and agents imported (`THIRD_PARTY_SKILLS.md`).

## Decisions made

- Electron, not Tauri (background scheduler reliability).
- Windows 11 only.
- Rumble is manual assist (like X) because no create/schedule endpoint was found. Added by request; needs your confirmation after you review `docs/RUMBLE.md`.
- Twitch: your channel is an Affiliate (you stated this). Whether the API requires it is unverified.
- X access is TBD. The X docs list no plan requirement for the Livestream API, so whether Enterprise is needed is unverified.

## Milestones

| #   | Milestone                                                                                                             | State |
| --- | --------------------------------------------------------------------------------------------------------------------- | ----- |
| M1  | YouTube login (loopback + PKCE), token storage with `safeStorage`, background scheduler with wake-from-sleep handling | next  |
| M2  | Twitch login and apply at prep time                                                                                   | todo  |
| M3  | Kick login (PKCE) and apply at prep time                                                                              | todo  |
| M4  | Calendar, Accounts, Activity screens on real data; thumbnails                                                         | todo  |
| M5  | X: manual assist polish; API only if access is granted                                                                | todo  |
| M6  | Windows installer (first unsigned build done), signing, auto-update, clean-VM test                                    | doing |
| M7  | Beta with the client, fixes, v1.0.0                                                                                   | todo  |

## Open questions for the user

- X API access: check your X developer portal for what the Livestream API needs (the docs list no plan requirement; unverified). Until then X is copy-paste.
- Google OAuth app verification and a Twitch/Kick developer app: who creates them?
- EV code-signing certificate: who orders it, and when?

## Risks

- Google verification and X access approval durations are unverified; start early.
- Kick's token refresh requires a `client_secret` (KickDevDocs, "Refresh Token Endpoint"), which conflicts with "never ship secrets in the app". Decision needed.
- Kick has no scheduling API, so the app must be running at prep time.
- Skill and agent files are third-party starting points and have not been tailored yet.

## Last session

- Added skills, agents, pipeline, orchestration playbook and this file.
- Vitest 5 (clears the critical dev advisory), project review (`docs/REVIEW.md`), hardening fixes, `install.bat`, `install.sh`, `hey_dude.md`, Dependabot.
- `install.sh` tested on a clean copy; `install.bat` is NOT yet tested on a real Windows 11 machine.
