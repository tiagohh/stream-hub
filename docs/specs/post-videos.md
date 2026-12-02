# Spec: Post videos (v0.3.0)

Owner request (CEO, 2026-12-02): schedule ONE already-edited video, with ONE title/description, across YouTube (video or Short), TikTok, Facebook, Instagram and X (if possible). Reuse fields across platforms. Separate configuration. A new screen like the existing ones.

Evidence: `docs/research/uploads-youtube-facebook-instagram.md`, `docs/research/uploads-tiktok-x.md`. Role reviews (architect, product/UX, security/QA/DevOps, open-source scan) were run on 2026-12-02; their conclusions are folded into the decisions below. Unverified items stay marked unverified.

## PM decision (scope of 0.3.0)

Weighed: value to the owner, effort, risk, outside dependencies.

| Option                                                                           | Value              | Effort  | Risk                                                                                                  | Outside party                          | Decision                                   |
| -------------------------------------------------------------------------------- | ------------------ | ------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------ |
| A. Planner: one form, per-platform copy, preflight, saved plans, separate config | High, usable today | Medium  | Low                                                                                                   | None                                   | **Ship in 0.3.0**                          |
| B. Real uploads (resumable upload, OAuth loopback + PKCE)                        | Highest            | Large   | High: resumable protocol, quotas and approvals are unverified; cannot be tested without real accounts | Google, Meta, TikTok, X developer apps | **Next release**, marked "Coming next"     |
| C. TikTok Direct Post                                                            | Medium             | Medium  | Blocked by audit; reported to reject own-account tools (secondary source)                             | TikTok                                 | **Not planned.** Draft hand-off only, in B |
| D. X video                                                                       | Unknown            | Unknown | Tier, limits and scheduling unverified                                                                | X                                      | **Manual hand-off only** until verified    |
| E. Facebook regular (non-Reel) video                                             | Medium             | Medium  | Scheduling rules unverified                                                                           | Meta                                   | **Reels only** in B                        |

Why A first: it needs no logins, delivers the "one video, one info to rule them all" workflow, and fixes the data model and configuration split that B builds on. B needs developer apps that the owner must create and platform approvals that nobody can promise.

## Scheduling modes (verified in research)

- **Native:** YouTube (`publishAt`, private) and Facebook Reels (`SCHEDULED`).
- **App timer:** Instagram, TikTok, X. StreamHub must be running at the due time.
- **Manual finish:** TikTok inbox draft (no caption, expires in 24 h), X.

## Acceptance criteria (0.3.0)

1. A "Post videos" screen exists in the nav, with its own `uploads.json` (separate from `config.json`) and no secrets in it.
2. The owner picks a video through a native dialog handled in the main process. The renderer receives only name, size and an opaque id, never the path.
3. One shared title, description, tags, thumbnail note, schedule time and destinations. YouTube has a Video/Short choice.
4. Each platform row shows its schedule mode and the copy that will be sent, derived from the shared fields. Nothing is silently truncated. A platform over a verified limit is flagged; limits that are unverified say "limit not verified".
5. Per-platform overrides for title and caption.
6. Preflight lists blockers per platform in plain English. A blocked platform does not block the others.
7. Plans can be saved, listed and deleted. Actual upload is labelled "Coming next" and never claims to have published.
8. `npm run check` passes; the installer builds on Windows CI and is attached to a GitHub Release with SHA256SUMS.

## Out of scope (stays in TODO.md)

OAuth login, upload engine, TikTok audit, Instagram Facebook-Login-for-Business route, X video, Facebook regular videos, code signing.

## Owner questions (answer when convenient; defaults used meanwhile)

1. Is the TikTok inbox draft hand-off acceptable (no caption, 24 h expiry)? Default: yes, shown as "manual finish".
2. Append description and hashtags to captions by default? Default: no, owner confirms per platform.
3. YouTube privacy default? Default: private until the scheduled time (required for `publishAt`).

**Owner decision (CEO, 2026-12-02):** the client creates the Google developer app for YouTube (Google Cloud project and OAuth desktop client) and supplies `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Steps for the client: `docs/CLIENT.md` section 10. Console steps, consent screen, app verification and quotas are unverified. A real test upload follows.

**Owner decision (CEO, 2026-12-02):** the client creates the Meta developer app and the Facebook Page (used for Facebook, later Instagram) and supplies the app ID and app secret in the Accounts screen. Facebook is in progress, not released. Steps for the client: `docs/CLIENT.md` section 11. Console steps, permissions, app review/Advanced Access and token lifetime are unverified. A real test upload follows.

## Unattended scheduling (CEO requirement, non-negotiable, 2026-12-02)

Status: **engine built in 0.4.0** (it did not exist in 0.3.0). Delivered: `jobs.json` job store with restart recovery, tick loop with backoff, grace window and idempotent state writes, start with Windows (`--hidden`), sleep guard only while a job needs the PC, wake after sleep or unlock, Windows notifications, quit warning, Schedule status view and readiness checklist. **Not delivered yet:** platform login and the uploader, so a due job becomes Needs you; the sign-in and file checks; the `SecretStore` temporarily-unavailable state. Not tested on a real Windows 11 PC.

Reviewed by Architect, QA/Security/DevOps and Product/UX. PM decisions:

| #   | Decision                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Release **0.4.0** delivers unattended scheduling together with real upload (P2). It is the release gate: no "scheduling works" claim before it passes the criteria below.                                                                                                                                                                                |
| 2   | Persistent job store `jobs.json` through `JsonStore`, one job per plan and platform, with checkpointed state and idempotency (write intent before a non-repeatable call, check remote state before any retry).                                                                                                                                           |
| 3   | Platforms that schedule natively (YouTube `publishAt`, Facebook Reels `SCHEDULED`) upload early and the platform publishes, so the PC may then be off. Instagram needs StreamHub running at the time. TikTok and X cannot be fully automatic: they become a "Needs you" hand-off with a Windows notification. The CEO must tell the client this plainly. |
| 4   | Start with Windows (`setLoginItemSettings`, `--hidden`), tray keeps running, `powerSaveBlocker` while jobs are pending, catch-up on `powerMonitor` resume. Manual sleep, shutdown, lid close and reboot without sign-in are not covered and are stated in the UI.                                                                                        |
| 5   | A missed Instagram time is never posted silently late: a grace window (default 6 h, configurable), then "missed" plus a notification.                                                                                                                                                                                                                    |
| 6   | Auth failures are not retried blindly: "Needs you" plus a notification. Transient errors use backoff with jitter.                                                                                                                                                                                                                                        |
| 7   | A "Ready to run unattended" checklist screen and a per-platform status view (Waiting, Uploading, Scheduled on platform, Posted, Needs you, Failed).                                                                                                                                                                                                      |
| 8   | `SecretStore.get` must separate "temporarily unavailable" from "gone" so a locked PC is not shown as "not connected".                                                                                                                                                                                                                                    |

Unverified (needs a real Windows PC or real accounts): `safeStorage` while the PC is locked, `powerSaveBlocker` under modern standby, start-before-sign-in, YouTube Short `publishAt`, Facebook minimum lead time, Instagram publish idempotency, token lifetimes, quotas and app review, toast delivery under Focus Assist.

Acceptance criteria: a saved future post goes out with no clicks while the app runs; native platforms show "Scheduled on platform" and publish with StreamHub closed (real-account test); Instagram posts at the due time or shows "Needs you"; TikTok and X are never labelled Posted or Scheduled; state survives restart with no double post; the checklist reflects real state; CI covers the job state machine with an injected clock, a mocked fetch and restart tests; one end-to-end run on a real Windows 11 PC with real accounts before release.

### CEO decision on TikTok and X (2026-12-02)

The CEO decided StreamHub triggers TikTok and X posts itself at the due time, as a user posting, and accepts the risk after review with consultants. The Security role compared two routes (details and sources in the team report summary below); all TikTok and X policy statements are UNVERIFIED because the official docs are not reachable from the build environment.

| Route                                         | Result                                                                                                                                                                                                       | Risk                                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Official API called by the StreamHub timer | X: endpoints confirmed in the research, API tier and pricing UNVERIFIED. TikTok: public posting needs the app audit; unaudited apps are private-only, and the inbox draft has no caption and expires in 24 h | Low fragility; audit may be refused                                                                                                         |
| B. Drive the logged-in web page               | No audit needed                                                                                                                                                                                              | High fragility (captcha, selector changes), a session cookie is a full-account credential, ban risk documented only by third-party projects |

PM decision: build the engine so each platform plugs in as a separate poster. X goes through route A first. TikTok starts with route A (audit) and the draft as the interim; route B for TikTok only if the audit is refused and the CEO confirms, in an isolated encrypted session, with captcha or login failure always ending in Needs you. TikTok and X are never labelled Posted or Scheduled without a platform answer.

### CEO decision on uploader build order (2026-12-02)

Build order: 1. YouTube (code done, unverified against real Google), 2. Facebook, 3. Instagram, 4. X, 5. TikTok (assumed last, confirm: the CEO did not state TikTok's position, only that it comes after X). Nothing beyond the YouTube code is built. The earlier note "X goes through route A first" concerns the route, not the order across platforms.
