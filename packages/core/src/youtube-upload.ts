import { authedFetch, isHttpsHost, readJson, ApiError, type Fetch, type TokenProvider } from "./http";
import { AmbiguousError, NeedsUserError } from "./scheduler";
import { GOOGLE_OAUTH } from "./oauth";
import { InvalidGrantError, NotConnectedError } from "./tokens";

// VERIFIED (discovery document, docs/research/uploads-youtube-facebook-instagram.md): videos.insert accepts
// video/*, resumable path /resumable/upload/youtube/v3/videos, status.publishAt only works with private,
// privacyStatus defaults to public, snippet fields title/description/tags/categoryId.
// UNVERIFIED (Google docs unreadable here): the host www.googleapis.com for that path, the query parameters
// uploadType=resumable&part=snippet,status, the X-Upload-Content-* request headers, the session address being
// returned in a Location header, a single PUT of the whole file to it, that the session address stays on
// googleapis.com, the ISO 8601 UTC format for publishAt, that categoryId is optional, and that the insert
// response echoes status.privacyStatus and status.publishAt.
export const YOUTUBE_INIT_URL =
  "https://www.googleapis.com/resumable/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";

const MIME: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
};
export const VIDEO_EXTENSIONS = Object.keys(MIME);

export function videoMimeType(name: string): string | undefined {
  const ext = /\.([A-Za-z0-9]+)$/.exec(name)?.[1]?.toLowerCase();
  return ext ? MIME[ext] : undefined;
}

export interface UploadFile {
  size: number;
  mimeType: string;
  // A stream (or Blob) over a file the caller already opened and checked. It is read exactly once.
  body: BodyInit;
}

export interface YouTubeUploadInput {
  title: string;
  description: string;
  tags: string[];
  publishAt: string;
  categoryId?: string;
  file: UploadFile;
}

export interface YouTubeUploadDeps {
  fetch: Fetch;
  tokens: TokenProvider;
  initTimeoutMs?: number;
  putTimeoutMs?: number;
}

const RECONNECT = "YouTube login is no longer valid. Connect YouTube again, then post again.";
const status = (e: unknown) => (e instanceof ApiError ? e.status : undefined);

// Messages never contain response bodies: they end up in jobs.json and in notifications.
function beforeAnyVideo(e: unknown, tokenError: unknown): Error {
  if (e === tokenError) {
    if (e instanceof InvalidGrantError || e instanceof NotConnectedError)
      return new NeedsUserError(RECONNECT);
    if (e instanceof ApiError && (e.status === 400 || e.status === 401 || e.status === 403))
      return new NeedsUserError(RECONNECT);
    return e instanceof Error ? e : new Error("Could not get a YouTube login");
  }
  const s = status(e);
  if (s === 401) return new NeedsUserError(RECONNECT);
  if (s === 403)
    return new NeedsUserError("YouTube refused the upload (HTTP 403: permission or daily quota).");
  if (s === 400 || s === 404) return new NeedsUserError(`YouTube refused the upload details (HTTP ${s}).`);
  if (s === 408 || s === 429 || (s !== undefined && s >= 500))
    return new Error(`YouTube is busy (HTTP ${s}).`);
  if (s !== undefined) return new NeedsUserError(`YouTube refused the upload (HTTP ${s}).`);
  // Nothing was sent that could create a video, so a plain retry is safe.
  return new Error("Could not reach YouTube to start the upload.");
}

// Rules out blind retries: once the video bytes may have reached YouTube, only the owner decides what next.
const unsure = (what: string) =>
  new AmbiguousError(
    `${what} StreamHub did not retry, because that could post the video twice. Open YouTube Studio, check whether the video is there, then decide.`,
  );

export async function uploadYouTubeVideo(
  deps: YouTubeUploadDeps,
  input: YouTubeUploadInput,
): Promise<{ remoteId: string }> {
  const publishAt = new Date(input.publishAt);
  if (Number.isNaN(publishAt.getTime())) throw new NeedsUserError("The scheduled time is not valid.");
  if (!(input.file.size > 0)) throw new NeedsUserError("The video file is empty.");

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

  // Step 1: ask for an upload session. No video exists yet, so every failure here is safe to retry or report.
  let session: string;
  try {
    const snippet: Record<string, unknown> = { title: input.title, description: input.description };
    if (input.tags.length) snippet.tags = input.tags;
    if (input.categoryId) snippet.categoryId = input.categoryId;
    const res = await authedFetch(
      deps.fetch,
      tokens,
      YOUTUBE_INIT_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Length": String(input.file.size),
          "X-Upload-Content-Type": input.file.mimeType,
        },
        // Always private, with publishAt: YouTube makes it public at that time.
        body: JSON.stringify({
          snippet,
          status: { privacyStatus: "private", publishAt: publishAt.toISOString() },
        }),
      },
      {},
      deps.initTimeoutMs,
      GOOGLE_OAUTH.apiHosts,
    );
    session = res.headers.get("Location") ?? "";
  } catch (e) {
    throw beforeAnyVideo(e, tokenError);
  }
  if (!session) throw new Error("YouTube did not return an upload address.");
  // The bearer token only goes to https on a Google host, whatever the server says.
  if (!isHttpsHost(session, GOOGLE_OAUTH.apiHosts))
    throw new NeedsUserError(
      "YouTube returned an upload address StreamHub does not trust, so nothing was sent.",
    );

  // Step 2: send the file once. A stream cannot be replayed, so there is no in-place retry.
  let res: Response;
  try {
    const token = await tokens.get();
    res = await deps.fetch(session, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": input.file.mimeType,
        "Content-Length": String(input.file.size),
      },
      body: input.file.body,
      duplex: "half",
      signal: AbortSignal.timeout(deps.putTimeoutMs ?? 4 * 3600_000),
    } as RequestInit);
  } catch (e) {
    if (e === tokenError) throw beforeAnyVideo(e, tokenError);
    throw unsure("The connection to YouTube broke while the video was being sent.");
  }
  if (!res.ok) {
    const s = res.status;
    await res.text().catch(() => "");
    if (s === 401) throw new Error("YouTube rejected the login while sending the video.");
    if (s === 403)
      throw new NeedsUserError("YouTube refused the video (HTTP 403: permission or daily quota).");
    if (s >= 400 && s < 500 && s !== 408 && s !== 429)
      throw new NeedsUserError(`YouTube refused the video (HTTP ${s}).`);
    throw unsure(`YouTube answered HTTP ${s} while the video was being sent.`);
  }

  // Step 3: never trust the upload blindly. A public video must not slip out.
  let video: { id?: unknown; status?: { privacyStatus?: unknown; publishAt?: unknown } } | undefined;
  try {
    video = await readJson(res);
  } catch {
    video = undefined;
  }
  const id = typeof video?.id === "string" && video.id ? video.id : undefined;
  if (!id) throw unsure("YouTube accepted the video but did not say which video it is.");
  const privacy = video?.status?.privacyStatus;
  if (privacy !== "private")
    throw new AmbiguousError(
      `Video ${id} reached YouTube but YouTube does not report it as private (${typeof privacy === "string" ? privacy : "unknown"}). Open YouTube Studio now and make it private or delete it.`,
    );
  const at = typeof video?.status?.publishAt === "string" ? Date.parse(video.status.publishAt) : NaN;
  if (at !== publishAt.getTime())
    throw new AmbiguousError(
      `Video ${id} is on YouTube but YouTube did not confirm the scheduled time. Open YouTube Studio and check it.`,
    );
  return { remoteId: id };
}
