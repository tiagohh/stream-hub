import { UPLOAD_PLATFORMS, type VideoFileInfo, type VideoPost } from "@streamhub/core/uploads";

export interface SavedPlan {
  id: string;
  savedAt: string;
  // Only name and size: the file path never leaves the main process.
  file: VideoFileInfo | null;
  post: VideoPost;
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
    if (f !== null && !(isObj(f) && text(f.name, 300) && typeof f.size === "number" && f.size >= 0))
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
