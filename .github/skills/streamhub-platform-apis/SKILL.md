---
name: streamhub-platform-apis
description: Verified facts, limits and open questions about the YouTube, Twitch, Kick and X APIs as used by StreamHub, plus the adapter contract in packages/core. Use when implementing or changing any platform integration, OAuth flow, token refresh, or scheduling behaviour.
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

- One-off schedule segments need an Affiliate or Partner channel: `POST /schedule/segment` (scope `channel:manage:schedule`).
- `PATCH /channels` sets title, `game_id` and tags (`channel:manage:broadcast`). `GET /streams/key` needs `channel:read:stream_key`.
- No thumbnail or description API. Updating a recurring segment changes all occurrences.
- Confidential-client refresh tokens do not expire; public-client ones last 30 days.

## Kick

- `api.kick.com/public/v1`, OAuth 2.1 with PKCE on `id.kick.com`. `PATCH /channels` accepts `stream_title`, `category_id`, `custom_tags` (scope `channel:write`).
- No scheduling endpoint, no description or thumbnail writes. The app must be running at prep time, so the scheduler and tray behaviour matter.
- The `streamkey:read` scope exists but the endpoint is UNVERIFIED; the key is entered by the user for now.
- Refresh tokens rotate; always persist the new one.
- No maintained official SDK; use plain `fetch`.

## X

- The Livestream API needs an Enterprise plan; the user has not confirmed access. Default mode is `XManualAdapter` (clipboard text plus a stored key).
- When access exists: `/2/broadcasts/scheduled`, scopes `broadcast.read broadcast.write offline.access`, `scheduled_end_ms` is required, and recurrence is reportedly rejected, so create one event per day. `source_id` as a stream key stops being accepted on 1 Jan 2027.
- Do not automate the X web UI with a headless browser by default (terms-of-service and account-ban risk). Only consider it as an explicit opt-in if the user accepts that risk.

## Testing rules

- Unit tests mock `fetch` and assert the exact request (method, URL, body) and the handling of 401, 429 and 5xx.
- A failure in one platform must surface per platform in the UI with what happened, why, and the fix.
