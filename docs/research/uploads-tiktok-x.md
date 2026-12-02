# Research report: TikTok Content Posting API and X API v2 video posting for StreamHub

**Source limitation.** `web_fetch` returned `WebFetchBlockedUrlError` (no DNS) for `developers.tiktok.com` and `docs.x.com`, and `curl` to both hosts returned nothing. I could not read any official documentation page, so every "official docs say" claim below is UNVERIFIED unless a primary-source repo backs it.

Primary sources I could read:
- **X:** official `xdevplatform` repos, which I cloned shallowly and read locally. The most useful is the machine-readable X API OpenAPI spec.
- **TikTok:** TikTok publishes no Content Posting sample repo. The TikTok facts below come from third-party open-source code and docs, graded below.

Commits read:
- `xdevplatform/xdk@b9005f286d6bc4bf9169a766177e9d541987af6c`
- `xdevplatform/xurl@dde13889b1791d8c905747d64d01be26d5abc9d8`
- `xdevplatform/samples@e8e4af30ad7ed8d6bc5ef5913890b61fd7aa1c36`
- `gitroomhq/postiz-app@55e3baa09559e128274357db5310feb42d3f6e52`
- `mckenziearts/cadence@f606296ba36af4b505b617d9505017cf72dcf0e7`
- `Freespirits/social-auto-engine@1a21f2a8c19c4c2d09e5b98b3d2e89ba10e9ec18`
- `marcosmodly/marketing-skill@ef655ef8e32125efabbda23daa4f9ca688d1d5bb`
- `commonpike/fairpost@74dd66fb7bf47c10a6257530ca3885e67a80646f`

Source tiers:
- **Primary-machine:** the X OpenAPI spec and official samples.
- **Secondary:** third-party code or docs that quote TikTok's behaviour.
- **UNVERIFIED:** no source reachable.

## Summary

- **TikTok scheduling:** I found no native scheduling parameter in any TikTok init payload I could read (Direct Post init, inbox init, photo init). That is evidence of absence only and is not confirmed by official docs. The answer is effectively **NO**, flagged UNVERIFIED-officially. TikTok has no server-side "publish at" time in the payloads seen, so StreamHub must hold the timer itself.
- **TikTok Direct Post:** it requires TikTok's app audit. Unaudited apps can only post `SELF_ONLY` to a private account. The error code is `unaudited_client_can_only_post_to_private_accounts` (marketing-skill, secondary).
- **TikTok in this project:** TikTok's audit guidelines reportedly reject tools for uploading to your own or your team's accounts (Cadence README, secondary). Direct Post is therefore a real blocker for an open-source "bring your own developer app" tool. The realistic path is Upload-to-inbox (draft), which has no title or caption.
- **X scheduling:** `POST /2/tweets` in the official spec has no `scheduled_at` field or equivalent, so there is no native scheduling parameter (**NO**). One caveat: a description in the newer spec revision (2.175) says "Posts scheduled through the API that have not yet been published..." (see Gaps).
- **X video upload:** the v2 endpoints `/2/media/upload/initialize`, `/{id}/append` and `/{id}/finalize` exist, with `media_category: tweet_video`. The OAuth 2.0 PKCE user-token scopes `media.write`, `tweet.write` and `users.read` are confirmed in the spec, and `offline.access` in official sample code.
- **X pricing and tier:** not verifiable from GitHub (see Gaps).

## TikTok

| Item | Finding | Source / confidence |
|---|---|---|
| Direct Post init | `POST https://open.tiktokapis.com/v2/post/publish/video/init/` | `commonpike/fairpost:docs/TikTok.md:93`; `postiz-app:libraries/nestjs-libraries/src/integrations/social/tiktok.provider.ts:555-557` (secondary) |
| Inbox/draft init (video) | `POST .../v2/post/publish/inbox/video/init/` | `mckenziearts/cadence:server/networks/tiktok.ts` (`INBOX_URL`); `postiz-app tiktok.provider.ts:557` |
| Photo init | `POST .../v2/post/publish/content/init/`, with `post_mode: DIRECT_POST` and `media_type: PHOTO` | `fairpost:docs/TikTok.md:138-159` |
| Creator info | `POST .../v2/post/publish/creator_info/query/` | `fairpost:docs/TikTok.md:87`; the marketing-skill script notes it is "required before every post" |
| Status | `POST .../v2/post/publish/status/fetch/` with `{publish_id}`. Statuses seen: `SEND_TO_USER_INBOX`, `PUBLISH_COMPLETE`, `FAILED` (`fail_reason`, e.g. `auth_removed`) | `fairpost:docs/TikTok.md:122`; `cadence tiktok.ts` `delivered()` |
| FILE_UPLOAD flow | The init body is `source_info: {source:"FILE_UPLOAD", video_size, chunk_size, total_chunk_count}`. It returns `publish_id` and `upload_url`. You then `PUT` to `upload_url` (`open-upload.tiktokapis.com/video/?upload_id=…&upload_token=…`) with `Content-Range: bytes s-e/total` and `Content-Type: video/mp4`. The access token is not sent to the upload URL. | `fairpost:docs/TikTok.md:105-118`; `cadence tiktok.ts` publish() |
| PULL_FROM_URL | The source domain or URL prefix must be verified in the developer portal. Postiz notes a "TikTok PULL bug" and moved to FILE_UPLOAD; not relevant for a server-less desktop app. | `social-auto-engine:tiktok_api.py:30-32`; `postiz tiktok.provider.ts:629,715` (secondary) |
| Chunk rules | Chunks are 5 to 64 MB, and the last chunk may exceed that, up to 128 MB. A file of 64 MB or less can go in one chunk. Otherwise use about 10 MB chunks with `total_chunk_count = floor(size/chunk_size)`, the remainder going into the last chunk. Retry 5xx; 206 is the expected partial response. | `postiz tiktok.provider.ts:717-722`; `cadence tiktok.ts` (`CHUNK_BYTES` comment, publish() comments); secondary, but two independent implementations agree. |
| Scopes | `video.publish` for Direct Post, `video.upload` for inbox, `user.info.basic` for the login identity. | `postiz tiktok.provider.ts:41-48`; `cadence tiktok.ts` (`SCOPES`); `social-auto-engine:tiktok_api.py:3-21` |
| Native scheduling | **NO** (inferred). No scheduling field appears in any init payload I read. Official docs not read, so UNVERIFIED-officially. TikTok's own scheduling is a TikTok-app/Studio feature, not API. | Absence in `fairpost:docs/TikTok.md:93-159`, `postiz tiktok.provider.ts:564-627` |
| Audit | Unaudited clients can only post `privacy_level: SELF_ONLY` to a private creator account. Anything else is rejected with `unaudited_client_can_only_post_to_private_accounts`, not silently downgraded. | `marketing-skill:scripts/publish_direct.py:288-306,941-945`; `postiz tiktok.provider.ts:232` (error code) |
| Audit scope | TikTok's guidelines reportedly turn down "a utility tool to help upload contents to the account(s) you or your team manages". Sandbox apps send drafts only. Fairpost's setup notes: "wait / get rejected". | `cadence README.md:247-249` and `tiktok.ts` header comment; `fairpost docs/TikTok.md:4,17-18` (secondary, anecdotal) |
| Unaudited cap | Unaudited apps are capped at 5 posting creators per 24 h. | `marketing-skill publish_direct.py:301` (secondary) |
| Sandbox | At most 10 target users. The app is Desktop platform, redirect `http://127.0.0.1:*/oauth/tiktok/callback`. Per Cadence, "TikTok does not say whether a draft from a Sandbox app can be posted publicly: try one first." | `cadence README.md:251-262` (secondary) |
| Caption / title | Video Direct Post `title` is the caption, 2200 chars max, measured in UTF-16 code units (emoji count double). Photo `title` is 90 chars, with `description` as a separate field. | 2200: `marketing-skill publish_direct.py:1006-1010`, `marketing-skill/skills/short-form-video/SKILL.md:566`. 90: `postiz …/providers-settings/tiktok.dto.ts:72-78`; `tiktok.provider.ts:572`. Postiz `maxLength()` returns 2000 (`tiktok.provider.ts:~35`), so UNVERIFIED which is current. |
| Inbox draft caption | In inbox mode TikTok ignores every setting except the title/post content, and keeps those for photo posts only. A video arrives in the inbox without its caption. The user types it in the app. | `postiz tiktok.provider.ts:31-32`; `cadence tiktok.ts` (`fields: {title:null,text:null,visibilities:['draft']}`) |
| Other `post_info` fields (Direct Post) | `title`, `privacy_level`, `disable_duet`, `disable_comment`, `disable_stitch`, `video_cover_timestamp_ms` (thumbnail by frame), `is_aigc`, `brand_content_toggle`, `brand_organic_toggle`. No separate tags field; put hashtags in the title. | `postiz tiktok.provider.ts:564-613`; `fairpost docs/TikTok.md:96-104` |
| `privacy_level` values | `PUBLIC_TO_EVERYONE`, `MUTUAL_FOLLOW_FRIENDS`, `FOLLOWER_OF_CREATOR`, `SELF_ONLY`. The value must be one of `privacy_level_options` returned per creator by `creator_info`. A private creator offers `FOLLOWER_OF_CREATOR` in place of `PUBLIC_TO_EVERYONE`. Mismatch gives `privacy_level_option_mismatch`. | `marketing-skill publish_direct.py:284-290,378-380`; `postiz tiktok.provider.ts:248` |
| creator_info requirement | Must be called before each post. Use it to: show the creator nickname; check `max_video_post_duration_sec` and the privacy options; check interaction toggles; stop if the creator "can not make more posts at this moment". Interaction toggles must not be pre-checked. A content-disclosure setting is required. | `fairpost docs/TikTok.md:74-84,165-180` (quotes the TikTok content-sharing guidelines; secondary) |
| Video specs | MP4 (recommended), WebM, MOV. Codecs H.264 (recommended), H.265, VP8, VP9. 23 to 60 FPS, minimum 360 px and maximum 4096 px per side. Maximum file 4 GB. | `fairpost docs/TikTok.md:23-52` (a paste of TikTok docs, secondary) |
| Duration | 3 min for all creators; some creators get 5 or 10 min. A developer can send up to 10 min via init. Always read `max_video_post_duration_sec`. | `fairpost docs/TikTok.md:48-49`; `cadence README.md:263-264` |
| Rate limits | Inbox init: 6 requests per minute per token. Pending drafts: 5 per rolling 24 h (`spam_risk_too_many_pending_share`). `status/fetch`: 30 calls per minute per token. Daily post cap error `spam_risk_too_many_posts`. | `social-auto-engine:tiktok_api.py:18-20`; `postiz tiktok.provider.ts:189-202`; `cadence tiktok.ts` (`POLL_MS` comment). Direct Post limits UNVERIFIED. |
| Inbox expiry | The draft must be finished in the app within 24 h or it is discarded. | `postiz tiktok.provider.ts:31` |
| Tokens | Access token lasts 24 h (`expires_in` default 86400). Refresh token lasts about 1 year; refresh via `POST /v2/oauth/token/` with `grant_type=refresh_token`. | `cadence tiktok.ts` `token()`; `cadence README.md:258` |
| OAuth endpoints | Authorize: `https://www.tiktok.com/v2/auth/authorize/` (param `client_key`, not `client_id`). Token: `POST https://open.tiktokapis.com/v2/oauth/token/` (form-encoded). | `cadence tiktok.ts` (`AUTHORIZE_URL`, `TOKEN_URL`); `postiz tiktok.provider.ts:343-359` |
| Desktop PKCE | Login Kit for Desktop uses loopback redirect plus PKCE `S256`. **The `code_challenge` must be the hex SHA-256 of the verifier, not RFC 7636 base64url.** The client secret is still sent in the token exchange. | `cadence tiktok.ts` `authorizeUrl()` (comment "TikTok wants the verifier's SHA-256 in hex"); `cadence ARCHITECTURE.md:764-767` |
| Redirect rules | In the portal, register the Desktop redirect. Cadence registers `http://127.0.0.1:*/oauth/tiktok/callback` (wildcard port). Whether the portal accepts wildcard ports or only a fixed port is UNVERIFIED officially. | `cadence README.md:253-255`; `fairpost docs/TikTok.md:13` (`http://localhost:8000/callback`) |

### TikTok blockers for a server-less desktop app

1. Direct Post needs the app audit. Per the Cadence README (secondary), TikTok's guidelines turn down tools for a user's or team's own accounts, so a bring-your-own-app model likely cannot reach public Direct Post.
2. Inbox mode works with a Sandbox app (`video.upload`), but needs no title and has no public post, privacy or scheduling control. The user must open the TikTok app and finish the post. The title and description from StreamHub's one-form flow cannot be applied to a video draft.
3. Inbox limits: 5 pending drafts per 24 h, and drafts expire after 24 h. That conflicts with scheduling posts days ahead. StreamHub would have to hold the timer locally and only upload to TikTok near the due time.
4. The access token lasts 24 h and must be refreshed, so a scheduler needs the app running at the due time.
5. `PULL_FROM_URL` needs a verified domain, which a desktop app lacks. Use `FILE_UPLOAD`.

## X (Twitter) API v2

Spec: `xdevplatform/xdk:latest-openapi.json` (version 2.159), plus `xdevplatform/xdk:specs/openapi.json` (version 2.175). Both at commit b9005f2. Line numbers are not meaningful in these single-line JSON files, so the sources below cite endpoint and operation names.

| Item | Finding | Source / confidence |
|---|---|---|
| v2 chunked upload | `POST /2/media/upload/initialize`, then `POST /2/media/upload/{id}/append`, then `POST /2/media/upload/{id}/finalize`, then `GET /2/media/upload?media_id=…&command=STATUS`. The spec also has a one-shot `POST /2/media/upload` (images/subtitles only: `media_category` enum `tweet_image`, `dm_image`, `subtitles`). | `xdk latest-openapi.json` paths `/2/media/upload*`. Primary-machine. |
| Legacy v1.1 | UNVERIFIED. I did not search for v1.1 in the spec. The official sample is `xdevplatform/samples:python/media/media_upload_v2.py`, which uses the single-endpoint, command-parameter style: `POST https://api.x.com/2/media/upload` with `command=INIT/APPEND`. The samples README also lists the path-style variants. | `samples python/media/media_upload_v2.py:1-110`; `xurl README.md:360-380`. |
| INIT body | `media_type` is one of `video/mp4`, `video/webm`, `video/mp2t`, `video/quicktime`, `image/*` and others. `total_bytes` has maximum 17179869184 (16 GiB, a schema bound, not the video limit). `media_category` enum: `amplify_video`, `tweet_gif`, `tweet_image`, `tweet_video`, `dm_gif`, `dm_image`, `dm_video`, `subtitles`. Optional `shared`, `additional_owners`. | `xdk latest-openapi.json`, schemas `MediaCategory` and the initialize operation. Primary. |
| APPEND | Fields `media` (binary) and `segment_index`, 0 to 999 (max 1000 segments). Content type multipart/form-data. Chunk size: samples use 4 MB, Postiz uses 1 MB. The server chunk limit is UNVERIFIED. | `xdk MediaSegments schema`; `samples python media_upload_v2.py:76-80`; `xurl api/media.go:201-203` (4 MB); `postiz x.provider.ts:579` (1 MB, "larger chunks are documented but..."). |
| FINALIZE and processing | After finalize, poll STATUS. `processing_info` returns `state`, `check_after_secs`, `progress_percent`. Videos and GIFs are processed asynchronously and must finish before `media_id` is usable in a tweet. | `xurl api/media.go:67-75,326-373` |
| Size and duration limits (video) | UNVERIFIED. The spec says `media_category` "is used to enforce use-case specific constraints (e.g. file size, video duration)", but gives no numbers. My recollection (512 MB, 140 s for `tweet_video`) is not sourced from anything I read. | `xdk MediaCategory.description`. Verify at docs.x.com media upload / "media best practices" page. |
| Attaching media | `POST /2/tweets` body `media: {media_ids:[1..4], tagged_user_ids}`. Media is mutually exclusive with `poll`, `quote_tweet_id`, `card_uri`. | `xdk` schema for create-post request. Primary. |
| `POST /2/tweets` fields | `text`, `media`, `reply`, `reply_settings`, `quote_tweet_id`, `poll`, `geo`, `nullcast`, `community_id`, `for_super_followers_only`, `share_with_followers`, `edit_options`, `made_with_ai`, `paid_partnership`, `clip`, `direct_message_deep_link`, `card_uri`. There is no title, description, tags or thumbnail field. | `xdk specs/openapi.json` (2.175), create-post schema. Primary. |
| Text limit | The spec's `TweetText` type has no `maxLength`, so the limit is UNVERIFIED from primary sources. Postiz uses 280 for free and 4000 for Premium accounts, and 100000 for articles. That is Postiz's own policy and not authoritative. | `xdk TweetText schema`; `postiz x.provider.ts:95-106` |
| **Native scheduling** | **NO.** The create-post request schema in both spec revisions has no `scheduled_at`/`publish_at`-style field. The only `schedul*` endpoints are for broadcasts and calls (`/2/broadcasts/scheduled`, `/2/calls/scheduled`), not tweets. | `xdk specs/openapi.json` v2.175 and `latest-openapi.json` v2.159 (programmatic scan of all paths for "schedul"). Caveat: see Gaps. |
| Scopes (user-context OAuth 2.0 PKCE) | The spec's security list for `POST /2/tweets`: `tweet.read`, `tweet.write`, `users.read`. For all `/2/media/upload*`: `media.write`. `offline.access` is not a per-endpoint scope, but the official sample requests `["media.write","users.read","tweet.read","tweet.write","offline.access"]` for video posting. | `xdk latest-openapi.json` security entries; `samples python/media/media_upload_v2.py:33-34`. `xurl auth/auth.go:678-715` lists its full scope set. |
| OAuth PKCE | Sample uses `xdk.oauth2_auth.OAuth2PKCEAuth`. xurl sends `code_challenge` (S256, standard base64url) and `code_challenge_method=S256`, and supports a local callback listener and a headless paste-back flow. A public client (no secret) is supported. | `samples python/media/media_upload_v2.py:26-48`; `xurl auth/auth.go:207-260,288-296,363-382`. The redirect-URI exactness rule is UNVERIFIED. |
| Access tier / pricing | UNVERIFIED. Nothing about tiers, credits or pricing exists in the cloned repos (greps empty). Postiz only maps error `usage-capped` (`x.provider.ts:203`) and its Premium message at line 283. Verify at docs.x.com (pricing / "Getting access"). | not found |
| Rate limits / quotas | UNVERIFIED (no numbers in primary sources read). |  |

### X blockers

1. There is no server-side scheduling, so StreamHub must hold the timer. The app must be running at the due time, or you must pre-upload and then post. Unused uploaded `media_id`s expire; the expiry time is UNVERIFIED.
2. Tier and credit requirements for posting are UNVERIFIED. The user must supply their own developer app, so StreamHub itself cannot guarantee posting access.
3. For OAuth, X supports a public client with PKCE, so no secret needs to be bundled. It needs a loopback or custom-scheme redirect registered in the X portal (redirect rule UNVERIFIED).
4. Video processing is asynchronous. You must poll STATUS before creating the tweet.

## Per-platform comparison table

| | TikTok (inbox/draft) | TikTok (Direct Post) | X |
|---|---|---|---|
| Upload method | `FILE_UPLOAD`: init, chunked `PUT` to `upload_url` | same, via `video/init/` | v2 `initialize`, `append` (segments 0 to 999), `finalize`, STATUS poll |
| Native scheduling | NO (UNVERIFIED officially) | NO (UNVERIFIED officially) | NO (spec) |
| Title / caption | none for video; the user types it in the app | `title` up to 2200 UTF-16 units | `text` (limit UNVERIFIED: 280 per Postiz) |
| Description | none | none for video (photos only) | same as text |
| Tags | in caption only | in `title` | in text only |
| Thumbnail | none | `video_cover_timestamp_ms` | no field found |
| Privacy | chosen in app | `privacy_level` from `creator_info` | `reply_settings`, no private option |
| Limits | 4 GB, up to 10 min (the account's `max_video_post_duration_sec` governs) | same | UNVERIFIED |
| Scopes | `video.upload`, `user.info.basic` | `video.publish`, `user.info.basic` | `media.write`, `tweet.write`, `tweet.read`, `users.read`, `offline.access` |
| Approval | Sandbox app is enough (Cadence) | audit required, else `SELF_ONLY` to a private account only | per-tier access UNVERIFIED |
| Quotas | 6 inits per minute; 5 pending drafts per 24 h | unaudited cap of 5 creators per 24 h; `spam_risk_too_many_posts` | UNVERIFIED |
| Desktop blockers | the post is not completed without the user opening TikTok; drafts expire in 24 h | audit likely denied for own-account tools | tier cost; the app must run at schedule time |

## Gaps and UNVERIFIED items, and what would verify them

1. **All official TikTok pages are UNVERIFIED.** Read:
   - `developers.tiktok.com/doc/content-posting-api-get-started`
   - `.../content-posting-api-reference-direct-post`
   - `.../content-posting-api-reference-upload-video`
   - `.../content-posting-api-media-transfer-guide`
   - `.../content-sharing-guidelines`
   - `.../login-kit-desktop`
2. **TikTok native scheduling is unconfirmed officially.** Confirm there is no scheduling parameter on the Direct Post reference page. Postiz, Cadence and fairpost all schedule on their own side, consistent with none.
3. **TikTok limits are unconfirmed officially:** the 2200-character title limit, the 6 requests per minute inbox limit, the 30 per minute status limit, the 5 pending drafts per 24 h rule, and the 10 target users in Sandbox. These come from third-party code or docs.
4. **TikTok redirect specifics** (wildcard port, `localhost` vs `127.0.0.1`) need the Login Kit Desktop page.
5. **X doc-only facts are UNVERIFIED:** `tweet_video` size and duration caps, the `POST /2/tweets` text limit, tier and pricing, rate limits, and v1.1 status and deprecation. Read `docs.x.com` for the media upload, create-post, pricing and OAuth 2.0 pages.
6. **X scheduling caveat.** The newer spec revision (2.175) describes `DELETE /2/media/library/{media_key}` as cancelling "Posts scheduled through the API that have not yet been published". That implies a scheduling feature exists in some form, yet I found no scheduling field on `POST /2/tweets`. I did not enumerate every path for non-"schedul"-named equivalents. Before concluding "NO" in production, inspect the full 2.175 spec for the media-library and create-post operations, and read the X docs for scheduled posts.