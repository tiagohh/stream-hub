import { authedFetch, isHttpsHost, readJson, ApiError, type Fetch, type TokenProvider } from "./http";
import { AmbiguousError, NeedsUserError } from "./scheduler";
import { FACEBOOK_GRAPH_VERSION, FACEBOOK_OAUTH } from "./facebook-oauth";
import { InvalidGrantError, NotConnectedError } from "./tokens";
import type { UploadFile } from "./youtube-upload";

// VERIFIED (docs/research/uploads-youtube-facebook-instagram.md, fbsamples/reels_publishing_apis sample):
// the three phases POST /{page-id}/video_reels?upload_phase=start, a binary POST to
// https://rupload.facebook.com/video-upload/v14.0/{video-id} with `offset` and `file_size` headers, then
// upload_phase=finish with title and description; native scheduling uses video_state=SCHEDULED plus a Unix
// scheduled_publish_time.
// UNVERIFIED (Meta docs unreadable here): the graph.facebook.com host and Graph version for the Reels calls,
// that `scheduled_publish_time` and `video_state` belong to the finish call, form encoding of the finish call,
// that the start answer carries `video_id`, the Authorization scheme for Graph (Bearer) and for rupload
// (`OAuth`, which the research only states for Instagram's rupload), Content-Type of the binary body, that the
// rupload and finish answers are 2xx (finish: JSON { success: true }), the 600 s minimum lead (a sample
// constant, not a confirmed rule), title and description limits, Reels specs, rate limits, and the id format.
export const FACEBOOK_MIN_LEAD_SECONDS = 600;

export const facebookReelsUrl = (pageId: string) =>
  `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/${encodeURIComponent(pageId)}/video_reels`;
export const facebookUploadUrl = (videoId: string) =>
  `https://rupload.facebook.com/video-upload/${FACEBOOK_GRAPH_VERSION}/${encodeURIComponent(videoId)}`;

// Only a plain token-like id may become part of a URL path (the format Meta uses is unverified).
const SAFE_ID = /^[A-Za-z0-9._-]{1,100}$/;

export interface FacebookReelInput {
  pageId: string;
  title: string;
  description: string;
  publishAt: string;
  file: UploadFile;
  // When given, a time closer than the minimum lead is refused before anything is sent.
  nowMs?: number;
}

export interface FacebookReelDeps {
  fetch: Fetch;
  tokens: TokenProvider;
  startTimeoutMs?: number;
  uploadTimeoutMs?: number;
  finishTimeoutMs?: number;
}

const RECONNECT = "Facebook needs you. Reconnect your account before this post can be sent.";
const status = (e: unknown) => (e instanceof ApiError ? e.status : undefined);

// Messages never contain response bodies: they end up in jobs.json and in notifications.
function tokenProblem(e: unknown): Error {
  if (e instanceof InvalidGrantError || e instanceof NotConnectedError) return new NeedsUserError(RECONNECT);
  return e instanceof Error ? e : new Error("Could not get a Facebook login");
}

function beforeAnyVideo(e: unknown, tokenError: unknown): Error {
  if (e === tokenError) return tokenProblem(e);
  const s = status(e);
  if (s === 401) return new NeedsUserError(RECONNECT);
  if (s === 400 || s === 403 || s === 404)
    return new NeedsUserError(
      `Facebook refused the upload (HTTP ${s}). If your Page login expired, connect Facebook again.`,
    );
  if (s === 408 || s === 429 || (s !== undefined && s >= 500))
    return new Error(`Facebook is busy (HTTP ${s}).`);
  if (s !== undefined) return new NeedsUserError(`Facebook refused the upload (HTTP ${s}).`);
  // Nothing was sent that could create a Reel, so a plain retry is safe.
  return new Error("Could not reach Facebook to start the upload.");
}

// Rules out blind retries: once the Reel may exist, only the owner decides what next.
const unsure = (what: string) =>
  new AmbiguousError(
    `${what} StreamHub did not retry, because that could post the Reel twice. Open your Facebook Page, check whether the Reel is there, then decide.`,
  );

export async function uploadFacebookReel(
  deps: FacebookReelDeps,
  input: FacebookReelInput,
): Promise<{ remoteId: string }> {
  const at = new Date(input.publishAt).getTime();
  if (Number.isNaN(at)) throw new NeedsUserError("The scheduled time is not valid.");
  if (input.nowMs !== undefined && at - input.nowMs < FACEBOOK_MIN_LEAD_SECONDS * 1000)
    throw new NeedsUserError("Facebook needs a Reel scheduled at least 10 minutes ahead (unverified rule).");
  if (!(input.file.size > 0)) throw new NeedsUserError("The video file is empty.");
  if (!SAFE_ID.test(input.pageId)) throw new NeedsUserError("The Facebook Page ID is not valid.");

  let tokenError: unknown;
  const tokens: TokenProvider = {
    get: async (force) => {
      try {
        return await deps.tokens.get(force);
      } catch (e) {
        tokenError = e;
        throw e;
      }
    },
  };
  const hosts = FACEBOOK_OAUTH.apiHosts;
  const reels = facebookReelsUrl(input.pageId);
  if (!isHttpsHost(reels, hosts)) throw new NeedsUserError("The Facebook address is not trusted.");

  // Phase 1: start. No Reel exists yet, so every failure here is safe to retry or report.
  let videoId = "";
  try {
    const res = await authedFetch(
      deps.fetch,
      tokens,
      `${reels}?upload_phase=start`,
      { method: "POST" },
      {},
      deps.startTimeoutMs,
      hosts,
    );
    const data = await readJson<{ video_id?: unknown }>(res).catch(() => undefined);
    if (typeof data?.video_id === "string") videoId = data.video_id;
  } catch (e) {
    throw beforeAnyVideo(e, tokenError);
  }
  if (!videoId) throw new Error("Facebook did not return an upload id.");
  if (!SAFE_ID.test(videoId))
    throw new NeedsUserError("Facebook returned an upload id StreamHub does not trust, so nothing was sent.");
  const uploadUrl = facebookUploadUrl(videoId);
  if (!isHttpsHost(uploadUrl, hosts)) throw new NeedsUserError("The Facebook address is not trusted.");

  // Phase 2: send the file once. A stream cannot be replayed, so there is no in-place retry.
  let up: Response;
  try {
    const token = await tokens.get();
    up = await deps.fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${token}`,
        offset: "0",
        file_size: String(input.file.size),
        "Content-Type": "application/octet-stream",
      },
      body: input.file.body,
      duplex: "half",
      signal: AbortSignal.timeout(deps.uploadTimeoutMs ?? 4 * 3600_000),
    } as RequestInit);
  } catch (e) {
    if (e === tokenError) throw tokenProblem(e);
    throw unsure("The connection to Facebook broke while the video was being sent.");
  }
  if (!up.ok) {
    const s = up.status;
    await up.text().catch(() => "");
    if (s === 401) throw new Error("Facebook rejected the login while sending the video.");
    if (s >= 400 && s < 500 && s !== 408 && s !== 429)
      throw new NeedsUserError(`Facebook refused the video (HTTP ${s}).`);
    throw unsure(`Facebook answered HTTP ${s} while the video was being sent.`);
  }
  await up.text().catch(() => "");

  // Phase 3: finish and schedule. Not retried: an unclear answer may still mean the Reel is scheduled.
  let fin: Response;
  try {
    const token = await tokens.get();
    fin = await deps.fetch(reels, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        upload_phase: "finish",
        video_id: videoId,
        title: input.title,
        description: input.description,
        video_state: "SCHEDULED",
        scheduled_publish_time: String(Math.floor(at / 1000)),
      }),
      signal: AbortSignal.timeout(deps.finishTimeoutMs ?? 60_000),
    });
  } catch (e) {
    if (e === tokenError) throw tokenProblem(e);
    throw unsure("The connection to Facebook broke while the Reel was being scheduled.");
  }
  if (!fin.ok) {
    const s = fin.status;
    await fin.text().catch(() => "");
    if (s === 400 || s === 401 || s === 403)
      throw new NeedsUserError(
        `Facebook refused to schedule the Reel (HTTP ${s}). The video was sent but not scheduled; if your Page login expired, connect Facebook again.`,
      );
    throw unsure(`Facebook answered HTTP ${s} while the Reel was being scheduled.`);
  }
  const answer = await readJson<{ success?: unknown }>(fin).catch(() => undefined);
  if (answer?.success !== true)
    throw unsure("Facebook accepted the video but did not confirm the Reel is scheduled.");
  return { remoteId: videoId };
}
