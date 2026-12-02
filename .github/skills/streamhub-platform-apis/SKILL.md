---
name: streamhub-platform-apis
description: Verified facts, limits and open questions about the YouTube, Twitch, Kick, X and Rumble APIs as used by StreamHub, plus the adapter contract in packages/core. Use when implementing or changing any platform integration, OAuth flow, token refresh, or scheduling behaviour.
---

# Platform API notes for StreamHub

Gold rule: follow `streamhub-no-guessing`. Anything below that has no cited source is unverified; check it before relying on it, and ask the user if it cannot be checked.

Facts come from the project research (Dec 2026). Items marked UNVERIFIED must be checked against live docs before building on them. Never put real tokens in tests; mock `fetch`.

## Adapter contract (`packages/core/src/types.ts`)

- `PlatformAdapter.schedule(plan)` creates a native event where the platform supports it. `apply(plan)` pushes metadata shortly before start (the prep job, default 5 minutes before).
- `runPlan` runs all adapters in parallel and isolates failures; one platform failing must never block the others.
- Tokens go through `refreshingTokens` (refresh grant, writes back a rotated refresh token). `EnvFileTokenStore` is for development; production storage is Electron `safeStorage` (DPAPI on Windows).

## YouTube (Data API v3)

- Native scheduling: `liveBroadcasts.insert` with title, description, `scheduledStartTime`, privacy, auto start/stop. Create one reusable stream with `liveStreams.insert` (`isReusable`) and bind with `liveBroadcasts.bind`.
- `thumbnails.set` needs a verified channel. `liveBroadcasts.update` is a PUT and can wipe fields you omit, so send full resources.
- Quota unit costs: UNVERIFIED (sources disagree). Check the quota calculator before relying on daily volume.
- Google OAuth for sensitive scopes needs app verification; start that early. Use the installed-app (loopback + PKCE) flow.

## Twitch (Helix)

- One-off schedule segments: `POST /schedule/segment` (scope `channel:manage:schedule`). The user's channel is an Affiliate (user-stated). Whether the API itself requires Affiliate or Partner is **unverified**: no source read lists that requirement.
- `PATCH /channels` sets title, `game_id` and tags (`channel:manage:broadcast`). `GET /streams/key` needs `channel:read:stream_key`.
- No thumbnail or description API. Updating a recurring segment changes all occurrences.
- Confidential-client refresh tokens do not expire; public-client ones last 30 days.

## Kick

- `api.kick.com/public/v1`, OAuth 2.1 with PKCE on `id.kick.com`. `PATCH /channels` accepts `stream_title`, `category_id`, `custom_tags` (scope `channel:write`).
- No scheduling endpoint, no description or thumbnail writes. The app must be running at prep time, so the scheduler and tray behaviour matter.
- The `streamkey:read` scope exists but the endpoint is UNVERIFIED; the key is entered by the user for now.
- Refresh tokens rotate; always persist the new one.
- OAuth endpoints (stated by the PM for 0.3.0; only the token URL is in this repo, `packages/core/test/core.test.ts`; the rest is unverified here: re-read KickDevDocs): authorize `https://id.kick.com/oauth/authorize`, token `https://id.kick.com/oauth/token`, PKCE S256 required, `state` required, `client_secret` listed as required (see `docs/STATUS.md` risks; `packages/core/src/tokens.ts` sends it when configured).
- No maintained official SDK; use plain `fetch`.

## X

- Whether the Livestream API needs an Enterprise plan is **unverified**: the X docs repo (`xdevplatform/docs`, `livestream-api/getting-started.mdx`) lists a developer app, OAuth 2.0 PKCE or OAuth 1.0a, permission to go live and an RTMP encoder, and no plan requirement. X access is TBD (user decision), so the default mode is `XManualAdapter` (clipboard text plus a stored key).
- When access exists: `POST/GET /2/broadcasts/scheduled`, scopes `broadcast.read broadcast.write offline.access`. `source_id` and `scheduled_start_ms` are required; `scheduled_end_ms` is optional. A request with `recurrence` returns 400, so create one broadcast per day (`create-scheduled-broadcast.mdx`). A stream key as `source_id` stops being accepted on 1 Jan 2027; use the 19-digit id from `/2/sources`, and the `/2/users/:user_id/*` routes return 404 after that date (`migration-guide.mdx`).
- Do not automate the X web UI with a headless browser by default (terms-of-service and account-ban risk). Only consider it as an explicit opt-in if the user accepts that risk.

## Rumble

Full evidence table: `docs/RUMBLE.md`. Official Rumble pages could not be opened; facts come from open-source integrations (`thelabcat/cocorum`, `TechDaddyKB/cuebot`, `rainmanjam/polyemesis`).

- The only API evidence is the read-only Live Stream API: a per-user key URL `https://rumble.com/-livestream-api/get-data?key=...` (key from `rumble.com/account/livestream-api`). Treat the URL as a secret like a token.
- No create or schedule endpoint was found. The adapter is `RumbleManualAdapter` (`packages/core/src/adapters/rumble-manual.ts`): clipboard text plus the user's pasted server URL and key.
- Unverified: the ingest protocol (RTMP is assumed by nobody in our sources), how scheduling works in the Rumble UI, thumbnail/description support, terms of service on automation. Ask the user for the Rumble pages before changing any of this.
- Do not automate the Rumble website; a third party reports the terms prohibit it without written permission (unverified).

## Video upload (Post videos, planner in 0.3.0; no upload code yet)

Source reports: `docs/research/uploads-youtube-facebook-instagram.md`, `docs/research/uploads-tiktok-x.md`. Official Google, Meta, TikTok and X pages were unreachable when researched, so UNVERIFIED items must be read live before building. In code, limits are data with a `verified` flag (`packages/core/src/uploads.ts`, `CAPABILITIES`); unverified limits warn, never block. Decision record: `docs/adr/0003-uploads-config-separation.md`; spec: `docs/specs/post-videos.md`.

| Platform  | Schedule mode                            | Verified (source in the research file)                                                                                                    | UNVERIFIED                                                                                                          |
| --------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| YouTube   | Native                                   | `videos.insert` resumable; `publishAt` only if private; `thumbnails.set` jpeg/png max 50 MB; no Shorts flag in the API                    | Title 100, description 5000 bytes, tags 500; insert quota; Short rules (3 min); `publishAt` on a Short; private lock |
| Facebook  | Native for Reels                         | Reels: `video_reels` start, `rupload` upload, finish; `video_state=SCHEDULED` plus `scheduled_publish_time` (sample enforces 600 s ahead) | Limits, Reels specs, App Review, rate limits, regular video `published=false` rules                                 |
| Instagram | App timer (no native scheduling)         | `/media` (`REELS`, `video_url`) then `/media_publish`; resumable local upload only for Facebook Login for Business apps                   | App Review need; 15 min and 300 MB limits current; daily limit (mirror says 50 and 100): read `content_publishing_limit` |
| TikTok    | Manual finish (inbox draft, 24 h expiry) | No scheduling field in any payload read; Direct Post needs audit; inbox draft has no caption, 5 pending per 24 h                          | Everything official; wildcard loopback ports; own-account tools rejected by audit (secondary source)               |
| X         | Manual finish                            | `POST /2/tweets` has no schedule field; v2 media upload `initialize`, `append`, `finalize`; scopes `media.write tweet.write users.read`   | Video size and duration, text limit, tier and pricing, rate limits, media_id expiry                                 |

## Testing rules

- Unit tests mock `fetch` and assert the exact request (method, URL, body) and the handling of 401, 429 and 5xx.
- A failure in one platform must surface per platform in the UI with what happened, why, and the fix.
