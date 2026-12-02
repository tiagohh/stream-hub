import { open, realpath, type FileHandle } from "node:fs/promises";
import { Readable } from "node:stream";
import { NeedsUserError } from "@streamhub/core/scheduler";
import { videoMimeType, type UploadFile } from "@streamhub/core/youtube-upload";
import type { PickedVideo } from "../shared/uploads";

const RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i;

// Windows rules, applied on every OS and UNVERIFIED on a real Windows 11 PC: only a plain local absolute path
// is accepted. UNC shares, \\?\ and \\.\ device paths, alternate data streams (a ":" after the drive) and
// reserved device names are refused, so a saved path cannot point the uploader at a network share or a device.
export function pathProblem(p: string): string | null {
  if (!p || p.includes("\0")) return "The video path is not valid.";
  if (/^[\\/]{2}/.test(p)) return "Videos on network shares or device paths are not supported.";
  const drive = /^[A-Za-z]:[\\/]/.test(p);
  if (!drive && !p.startsWith("/")) return "The video path is not a full local path.";
  if ((drive ? p.slice(2) : p).includes(":")) return "That video path is not supported.";
  for (const seg of p.split(/[\\/]/)) if (RESERVED.test(seg)) return "That video path is not supported.";
  return null;
}

export interface OpenedVideo extends UploadFile {
  close(): Promise<void>;
}

// Re-checks everything about the remembered file at upload time (the owner may have moved, replaced or
// swapped it for a link since they picked it), then opens it ONCE and streams from that handle.
export async function openPickedVideo(pick: PickedVideo | undefined): Promise<OpenedVideo> {
  const choose = "Choose the video again in Post videos.";
  if (!pick) throw new NeedsUserError(`StreamHub no longer knows which file this plan used. ${choose}`);
  const bad = pathProblem(pick.path);
  if (bad) throw new NeedsUserError(`${bad} ${choose}`);
  let real: string;
  try {
    real = await realpath(pick.path);
  } catch {
    throw new NeedsUserError(`The video file is missing or was moved. ${choose}`);
  }
  const badReal = pathProblem(real);
  if (badReal) throw new NeedsUserError(`${badReal} ${choose}`);
  const mimeType = videoMimeType(real);
  if (!mimeType) throw new NeedsUserError(`That file type is not a supported video. ${choose}`);
  let handle: FileHandle;
  try {
    handle = await open(real, "r");
  } catch {
    throw new NeedsUserError(`The video file cannot be opened (in use, or no permission). ${choose}`);
  }
  try {
    const st = await handle.stat();
    if (!st.isFile()) throw new NeedsUserError(`That is not a regular file. ${choose}`);
    if (st.size !== pick.size || st.mtimeMs !== pick.mtimeMs)
      throw new NeedsUserError(`The video file changed after you chose it. ${choose}`);
    const stream = handle.createReadStream({ start: 0, end: st.size - 1, autoClose: true });
    return {
      size: st.size,
      mimeType,
      body: Readable.toWeb(stream) as unknown as ReadableStream,
      close: () => handle.close().catch(() => undefined),
    };
  } catch (e) {
    await handle.close().catch(() => undefined);
    throw e;
  }
}
