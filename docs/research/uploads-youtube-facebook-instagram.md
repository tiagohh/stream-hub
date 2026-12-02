# Research: scheduled video upload on YouTube, Facebook and Instagram (2026-12-02)

Condensed from a research agent's report. The official Google and Meta pages were unreachable (DNS blocked), so every fact comes from GitHub-hosted files. Anything not confirmed is marked UNVERIFIED with what would verify it.

## YouTube (video and Short)

Sources: `googleapis/google-api-go-client:youtube/v3/youtube-api.json@cfd6a94` (discovery document, revision 20261124, primary); `spacesdrive/twiligent:docs/platform-v2/research/youtube.md@2898f7c` (secondary).

Verified (discovery document):

- `videos.insert` accepts `video/*`, max 256 GiB. Resumable path `/resumable/upload/youtube/v3/videos`.
- Scopes that allow `videos.insert` and `thumbnails.set`: `youtube`, `youtube.force-ssl`, `youtube.upload`, `youtubepartner`.
- `thumbnails.set`: jpeg or png, max 50 MB.
- `status.publishAt`: "can be set only if the privacy status of the video is private".
- `privacyStatus` defaults to `public` on insert. The text says uploads from unverified API projects are not restricted to private.
- Snippet fields: `title`, `description`, `tags`, `categoryId`. The thumbnails resource has `shortsAspectRatio` (9:16).
- No Shorts flag exists in `Video`, `VideoSnippet` or `VideoStatus`.

UNVERIFIED (verify at https://developers.google.com/youtube/v3/docs/videos, `/determine_quota_cost`, `/revision_history`):

- Title 100 characters, description 5000 bytes, tags 500 characters total.
- `videos.insert` quota (secondary says 1 unit, 100 calls per day since 2026-06-01).
- Reversal of the 2020 private lock for unverified projects (secondary says 2026-11-02; design defensively by reading `privacyStatus` back from the insert response).
- Short = square or vertical, up to 3 minutes, for uploads from 2024-10-15; no `#Shorts` tag needed. Source: help page https://support.google.com/youtube/answer/15424877 (not read). The older 60-second rule conflicts.
- Whether `publishAt` works on a Short (no source says so). Needs a test upload.
- Consent-screen limits (Testing status 7-day refresh tokens, 100-user cap).

## Facebook Page video and Reels

Sources: `fbsamples/reels_publishing_apis@7bf98f9` (`fb_reels_publishing_api_sample/index.js`, `utils.js`); `facebook/facebook-python-business-sdk@1145e73` (`adobjects/advideo.py`).

Verified:

- Reels flow: `POST /{page-id}/video_reels?upload_phase=start`, binary `POST https://rupload.facebook.com/video-upload/v14.0/{video-id}` with `offset` and `file_size` headers, then `upload_phase=finish` with `title`, `description`.
- Native scheduling for Reels: `video_state=SCHEDULED` plus `scheduled_publish_time` (unix). The sample enforces at least 600 seconds ahead (sample constant, not a confirmed API rule).
- Permissions in the sample: `pages_read_engagement`, `pages_show_list`, `pages_manage_posts`.
- Regular Page video fields exist in the SDK: `title`, `description`, `published`, `scheduled_publish_time`, `upload_phase`, `upload_session_id`, `file_size`.

UNVERIFIED (verify at https://developers.facebook.com/docs/video-api/guides/reels-publishing and `/docs/graph-api/reference/page/videos`): title and description limits, Reels specs, App Review and Advanced Access requirement, rate limits, exact rules for `published=false` plus `scheduled_publish_time` on regular video.

## Instagram Reels

Source: `RAVINDRA8008/META-INSTAGRAM-DOCUMENTATION@05adbae` (mirror of Meta docs retrieved 2025-12-14, `data/markdown/instagram-platform/`).

Verified in the mirror:

- Native scheduling: NO. `content-publishing.md` line 85 tells apps that offer scheduling to enforce the publishing rate limit themselves, so scheduling is the app's job.
- Flow: `POST /<IG_ID>/media` with `media_type=REELS` and a public `video_url`, then `POST /<IG_ID>/media_publish` with `creation_id`.
- Local file: `upload_type=resumable`, then `POST https://rupload.facebook.com/ig-api-upload/<API_VERSION>/<CONTAINER_ID>` with `Authorization: OAuth <token>`, `offset`, `file_size`. Marked "Only for apps that have implemented Facebook Login for Business" (line 62).
- Container status values: `EXPIRED` (24 h), `ERROR`, `FINISHED`, `IN_PROGRESS`, `PUBLISHED`. Poll about once a minute for at most 5 minutes.
- Publishing limit: the mirror contradicts itself (100 per 24 h on line 85, 50 on lines 42 and 126). Read the live `content_publishing_limit` endpoint at runtime. Containers: 400 per rolling 24 h.
- Permissions: Instagram Login `instagram_business_basic` and `instagram_business_content_publish`; Facebook Login `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`.
- Account must be a professional account. A linked Page needing Page Publishing Authorization blocks publishing until PPA is done.
- Caption: 2200 characters, 30 hashtags, 20 @-tags. Reel specs: H.264 or HEVC, AAC, 23-60 fps, 3 s to 15 min, 300 MB, aspect ratio 0.01:1 to 10:1 (9:16 recommended), cover JPEG up to 8 MB.

UNVERIFIED: whether App Review (Advanced Access) is required for non-tester users (read `instagram-platform/app-review.md` in the mirror or the live docs), whether the 15-minute and 300 MB limits are current, the real daily post limit (50 or 100).

## Summary for design

|                   | YouTube                    | Facebook                    | Instagram                      |
| ----------------- | -------------------------- | --------------------------- | ------------------------------ |
| Native scheduling | Yes (`publishAt`, private) | Yes for Reels (`SCHEDULED`) | No (app timer)                 |
| Local file upload | Resumable                  | `rupload`                   | `rupload`, Facebook Login only |
| Title             | yes                        | yes                         | no (caption)                   |
| Description       | yes                        | yes                         | caption                        |
| Tags              | yes                        | no field                    | hashtags in caption            |
| Thumbnail         | `thumbnails.set`           | UNVERIFIED                  | `cover_url` or `thumb_offset`  |

## Unverified items in the unreleased YouTube uploader (2026-12-02)

Code: `packages/core/src/youtube-upload.ts`. None of this has run against real Google; the tests use a fake `fetch`.

- `snippet.categoryId` is optional and only sent when set. Valid values per region: unverified.
- `status.publishAt` is sent as `Date.toISOString()` (ISO 8601 UTC) with `privacyStatus: "private"`. Whether Google accepts this format exactly is unverified.
- Streaming the file with a `Content-Length` header and `X-Upload-Content-Length`: unverified.
- Shorts together with `publishAt`: unverified.
- Resume after interruption: not implemented.
- Whether disconnect needs a token revoke call at Google: unverified; not implemented.
- Temp file permissions: unverified.

## Unverified items in the unreleased Facebook Reels uploader (2026-12-02)

Code: `packages/core/src/facebook-oauth.ts`, `packages/core/src/facebook-reels.ts`, `packages/app/src/main/facebook.ts`. None of this has run against real Meta; the tests use a mocked network. Only the three-phase flow, the rupload path shape, `video_state=SCHEDULED` with a Unix `scheduled_publish_time` and the three permission names come from the sample above.

- Sign-in dialog and token endpoint addresses, and the Graph version (v14.0 is the sample's rupload version): unverified.
- Whether Meta accepts a loopback redirect (`http://127.0.0.1:<port>/oauth/callback`) for this app: unverified.
- No PKCE is used; whether Meta supports it is unknown. Only the `state` check protects the redirect.
- Whether the code exchange needs the app secret, and its answer shape: unverified.
- `GET /me/accounts` giving a Page token usable for Reels; how long that token lives and how it is renewed: unknown. Nothing is refreshed; a rejected token means connecting again.
- Whether the three permissions are enough, and whether App Review or Advanced Access is needed: unverified.
- Whether `video_state` and `scheduled_publish_time` belong to the finish call; the finish call's form encoding; `video_id` in the start answer: unverified.
- Authorization schemes: `Bearer` for Graph, `OAuth` for rupload (research states `OAuth` only for Instagram's rupload): unverified.
- Content-Type of the binary body, and that rupload and finish answers are 2xx with `{ success: true }`: unverified.
- The 10-minute minimum lead is a sample constant, not a confirmed rule. Title and description limits, Reels specs, rate limits and the id format: unverified.
- Page chosen by typing the Page ID: a Page picker needs Meta's page-list answer (unverified).
- Whether disconnect needs a revoke call at Meta: unverified; not implemented (local removal only).
