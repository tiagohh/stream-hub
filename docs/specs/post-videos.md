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
