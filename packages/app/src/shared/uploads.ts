import { UPLOAD_PLATFORMS, type VideoFileInfo, type VideoPost } from "@streamhub/core/uploads";

// pickId is an opaque UUID made by the main process when the owner picks a video. The real path is kept in
// the main process (video-paths.json) under that id and never reaches the renderer or uploads.json.
export interface SavedVideo extends VideoFileInfo {
  pickId?: string;
}

export interface SavedPlan {
  id: string;
  savedAt: string;
  file: SavedVideo | null;
  post: VideoPost;
}

// What the main process remembers per pick. mtimeMs and size are compared again at upload time.
export interface PickedVideo {
  path: string;
  name: string;
  size: number;
  mtimeMs: number;
}
export interface VideoPaths {
  version: 1;
  picks: Record<string, PickedVideo>;
}
export const defaultVideoPaths = (): VideoPaths => ({ version: 1, picks: {} });
export const PICK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function videoPathsProblem(c: unknown): string | null {
  if (!isObj(c) || c.version !== 1 || !isObj(c.picks)) return "The video paths file is invalid";
  const entries = Object.entries(c.picks);
  if (entries.length > 1000) return "Too many remembered videos";
  for (const [id, p] of entries) {
    if (!PICK_ID.test(id) || !isObj(p)) return "A remembered video is invalid";
    if (!text(p.path, 4096) || !text(p.name, 300)) return "A remembered video is invalid";
    if (typeof p.size !== "number" || p.size < 0 || typeof p.mtimeMs !== "number")
      return "A remembered video is invalid";
  }
  return null;
}

// Keeps only the picks that saved plans (or this session) still use, so old file paths do not pile up.
export function prunePicks(paths: VideoPaths, plans: SavedPlan[], keep: Iterable<string> = []): VideoPaths {
  const used = new Set<string>(keep);
  for (const p of plans) if (p.file?.pickId) used.add(p.file.pickId);
  return {
    version: 1,
    picks: Object.fromEntries(Object.entries(paths.picks).filter(([id]) => used.has(id))),
  };
}

// Every plan that names a picked video must name one this app really picked, with the same name and size,
// so a saved plan cannot point the uploader at an arbitrary remembered file.
export function bindProblem(plans: SavedPlan[], paths: VideoPaths): string | null {
  for (const p of plans) {
    const f = p.file;
    if (!f?.pickId) continue;
    const pick = Object.hasOwn(paths.picks, f.pickId) ? paths.picks[f.pickId] : undefined;
    if (!pick) return "A plan refers to a video this app did not pick. Choose the video again.";
    if (pick.name !== f.name || pick.size !== f.size)
      return "A plan's video details do not match the picked file. Choose the video again.";
  }
  return null;
}

export interface UploadsConfig {
  version: 1;
  plans: SavedPlan[];
}

export const defaultUploads = (): UploadsConfig => ({ version: 1, plans: [] });

export const emptyPost = (): VideoPost => ({
  title: "",
  description: "",
  tags: [],
  scheduledAt: "",
  youtubeKind: "video",
  platforms: ["youtube"],
  overrides: {},
});

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => typeof v === "string" && v.length <= max;

// Returns a plain-English problem, or null. Unknown keys are rejected so credentials cannot be saved here.
export function uploadsProblem(c: unknown): string | null {
  if (!isObj(c)) return "The uploads file is not an object";
  const extra = Object.keys(c).filter((k) => !["version", "plans"].includes(k));
  if (extra.length) return `Unknown setting: ${extra[0]}`;
  if (c.version !== 1) return "Unsupported uploads file version";
  if (!Array.isArray(c.plans) || c.plans.length > 500) return "Plans are invalid";
  for (const p of c.plans) {
    if (!isObj(p) || !text(p.id, 100) || !text(p.savedAt, 40)) return "A plan is invalid";
    const f = p.file;
    if (
      f !== null &&
      !(
        isObj(f) &&
        Object.keys(f).every((k) => ["name", "size", "pickId"].includes(k)) &&
        text(f.name, 300) &&
        typeof f.size === "number" &&
        f.size >= 0 &&
        (f.pickId === undefined || (typeof f.pickId === "string" && PICK_ID.test(f.pickId)))
      )
    )
      return "A plan's video is invalid";
    const post = p.post;
    if (!isObj(post)) return "A plan has no post";
    if (!text(post.title, 500) || !text(post.description, 10000) || !text(post.scheduledAt, 40))
      return "A plan's text is invalid";
    if (post.youtubeKind !== "video" && post.youtubeKind !== "short")
      return "A plan's YouTube type is invalid";
    if (!Array.isArray(post.tags) || post.tags.length > 100 || !post.tags.every((t) => text(t, 100)))
      return "A plan's tags are invalid";
    if (
      !Array.isArray(post.platforms) ||
      !post.platforms.every((x) => (UPLOAD_PLATFORMS as string[]).includes(x as string))
    )
      return "A plan's platforms are invalid";
    if (!isObj(post.overrides)) return "A plan's overrides are invalid";
    for (const [k, o] of Object.entries(post.overrides)) {
      if (!(UPLOAD_PLATFORMS as string[]).includes(k) || !isObj(o)) return "A plan's overrides are invalid";
      if (Object.keys(o).some((x) => x !== "title" && x !== "caption"))
        return "A plan's overrides are invalid";
      if (
        !(o.title === undefined || text(o.title, 500)) ||
        !(o.caption === undefined || text(o.caption, 10000))
      )
        return "A plan's overrides are invalid";
    }
  }
  return null;
}
