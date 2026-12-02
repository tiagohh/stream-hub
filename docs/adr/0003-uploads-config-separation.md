# ADR 0003: Separate configuration for video uploads

Status: accepted (2026-12-02). Builds on ADR 0001.

## Context

Streams and video posts have different lifecycles and different fields. `config.json` holds the daily stream template and is validated by `configProblem`. Video plans are one-off, may be many, and later need their own platform credentials.

## Decision

- `uploads.json` in `userData`: non-secret. Holds upload defaults and saved video plans. Validated by `uploadsProblem` (unknown keys rejected, sizes capped), saved through a serialized atomic write, corrupt files quarantined, same as `config.json`.
- Credentials for uploads (added when OAuth lands) go to a separate encrypted file, `upload-secrets.json`, with their own name list. Stream secrets are not reused, so one can be cleared without touching the other.
- The video file is chosen in the main process. The renderer gets `{ id, name, size }`; the path stays in the main process and is looked up by id.
- Shared field mapping and limits live in `@streamhub/core/uploads` (pure functions, unit-tested). Limits are data with a `verified` flag and a source; unverified limits never block, they warn.
- New IPC channels validate the sender with `trusted(e)`.

## Consequences

Two config files to back up. Upload credentials can be rotated independently. The engine in the next release plugs into `PlatformCapability` without changing stored plans.
