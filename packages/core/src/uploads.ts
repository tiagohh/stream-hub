export type UploadPlatform = "youtube" | "tiktok" | "facebook" | "instagram" | "x";
export const UPLOAD_PLATFORMS: UploadPlatform[] = ["youtube", "tiktok", "facebook", "instagram", "x"];

// native: the platform publishes at the time; timer: StreamHub must be running at that time;
// manual: the owner finishes the post in the platform's own app.
export type ScheduleMode = "native" | "timer" | "manual";

export interface Limit {
  field: "title" | "description" | "caption" | "hashtags";
  max: number;
  unit: "chars" | "bytes" | "count";
  source: string;
}

export interface Capability {
  label: string;
  schedule: ScheduleMode;
  // Where the shared title goes: its own field, or the first line of the caption.
  titleGoesTo: "title" | "caption";
  hasDescription: boolean;
  hasTags: boolean;
  note: string;
  limits: Limit[];
}

// Every limit below comes from docs/research/*.md and none is confirmed against an official page yet,
// so the preflight only warns about them ("reported limit"), it never blocks.
export const CAPABILITIES: Record<UploadPlatform, Capability> = {
  youtube: {
    label: "YouTube",
    schedule: "native",
    titleGoesTo: "title",
    hasDescription: true,
    hasTags: true,
    note: "Published by YouTube at the scheduled time; the video is uploaded as private until then.",
    limits: [
      { field: "title", max: 100, unit: "chars", source: "uploads-youtube-facebook-instagram.md, YouTube" },
      {
        field: "description",
        max: 5000,
        unit: "bytes",
        source: "uploads-youtube-facebook-instagram.md, YouTube",
      },
    ],
  },
  facebook: {
    label: "Facebook",
    schedule: "native",
    titleGoesTo: "title",
    hasDescription: true,
    hasTags: false,
    note: "Reels can be scheduled by Facebook. Regular Page videos are not covered yet.",
    limits: [],
  },
  instagram: {
    label: "Instagram",
    schedule: "timer",
    titleGoesTo: "caption",
    hasDescription: false,
    hasTags: false,
    note: "Instagram has no scheduling in its API, so StreamHub must be running at the scheduled time.",
    limits: [
      {
        field: "caption",
        max: 2200,
        unit: "chars",
        source: "uploads-youtube-facebook-instagram.md, Instagram",
      },
      {
        field: "hashtags",
        max: 30,
        unit: "count",
        source: "uploads-youtube-facebook-instagram.md, Instagram",
      },
    ],
  },
  tiktok: {
    label: "TikTok",
    schedule: "timer",
    titleGoesTo: "caption",
    hasDescription: false,
    hasTags: false,
    note: "StreamHub posts it at the scheduled time while it is running. Until TikTok approves the app (audit), posts can only be private or arrive as a draft you finish in TikTok.",
    limits: [{ field: "caption", max: 2200, unit: "chars", source: "uploads-tiktok-x.md, TikTok" }],
  },
  x: {
    label: "X",
    schedule: "timer",
    titleGoesTo: "caption",
    hasDescription: false,
    hasTags: false,
    note: "X has no scheduling in its API, so StreamHub posts at the scheduled time while it is running. X API access and video limits are not verified.",
    limits: [
      {
        field: "caption",
        max: 280,
        unit: "chars",
        source: "uploads-tiktok-x.md, X (a third-party app's value)",
      },
    ],
  },
};

export interface PlatformOverride {
  title?: string;
  caption?: string;
}

export interface VideoPost {
  title: string;
  description: string;
  tags: string[];
  scheduledAt: string; // ISO 8601 with offset or Z
  youtubeKind: "video" | "short";
  platforms: UploadPlatform[];
  overrides: Partial<Record<UploadPlatform, PlatformOverride>>;
}

export interface VideoFileInfo {
  name: string;
  size: number;
}

export function toHashtags(tags: string[]): string[] {
  const seen = new Set<string>();
  for (const t of tags) {
    const clean = t.replace(/^#+/, "").replace(/[\s#]+/g, "");
    if (clean) seen.add(`#${clean}`);
  }
  return [...seen];
}

// Only used when the owner clicks "Fill from title, description and tags": nothing is appended silently.
export function suggestCaption(post: Pick<VideoPost, "title" | "description" | "tags">): string {
  const parts = [post.title.trim(), post.description.trim(), toHashtags(post.tags).join(" ")];
  return parts.filter(Boolean).join("\n\n");
}

export interface PlatformCopy {
  title?: string;
  description?: string;
  tags?: string[];
  caption?: string;
}

export function buildCopy(post: VideoPost, platform: UploadPlatform): PlatformCopy {
  const cap = CAPABILITIES[platform];
  const o = post.overrides[platform] ?? {};
  if (cap.titleGoesTo === "caption") return { caption: o.caption ?? post.title.trim() };
  return {
    title: o.title ?? post.title.trim(),
    description: post.description,
    ...(cap.hasTags ? { tags: post.tags } : {}),
  };
}

export type IssueLevel = "block" | "warn" | "info";
export interface Issue {
  level: IssueLevel;
  text: string;
}

const measure = (text: string, unit: Limit["unit"]) =>
  unit === "bytes" ? new TextEncoder().encode(text).length : text.length;

function limitIssues(platform: UploadPlatform, copy: PlatformCopy): Issue[] {
  const out: Issue[] = [];
  for (const l of CAPABILITIES[platform].limits) {
    const value =
      l.field === "hashtags"
        ? undefined
        : l.field === "caption"
          ? copy.caption
          : l.field === "title"
            ? copy.title
            : copy.description;
    const used =
      l.field === "hashtags" ? (copy.caption?.match(/#\S+/g) ?? []).length : measure(value ?? "", l.unit);
    if (used > l.max) {
      out.push({
        level: "warn",
        text: `${l.field} is ${used} ${l.unit} but the reported limit is ${l.max} (not confirmed against official docs yet). StreamHub will not shorten it for you.`,
      });
    }
  }
  return out;
}

// Plain-English problems for one platform. A "block" only stops that platform.
export function checkPlatform(
  post: VideoPost,
  platform: UploadPlatform,
  file: VideoFileInfo | null,
  now: Date,
): Issue[] {
  const cap = CAPABILITIES[platform];
  const issues: Issue[] = [];
  if (!file) issues.push({ level: "block", text: "Choose a video first." });
  const copy = buildCopy(post, platform);
  if (!(copy.title ?? copy.caption ?? "").trim()) issues.push({ level: "block", text: "Add a title." });
  const when = Date.parse(post.scheduledAt);
  if (Number.isNaN(when)) issues.push({ level: "block", text: "Pick a date and time." });
  else if (when <= now.getTime()) issues.push({ level: "block", text: "The scheduled time is in the past." });
  issues.push(...limitIssues(platform, copy));
  if (platform === "youtube" && post.youtubeKind === "short") {
    issues.push({
      level: "warn",
      text: "Short rules (vertical or square, up to 3 minutes) are from secondary sources and scheduling a Short is not verified.",
    });
  }
  if (platform === "tiktok") {
    issues.push({
      level: "warn",
      text: "Until TikTok approves StreamHub (app audit), posts are private-only or arrive as a draft without a caption.",
    });
  }
  if (cap.schedule === "timer") {
    issues.push({ level: "info", text: "StreamHub must be running at the scheduled time." });
  }
  issues.push({ level: "info", text: "Video length, size and shape are not checked yet." });
  return issues;
}

export function checkPost(post: VideoPost, file: VideoFileInfo | null, now: Date) {
  return Object.fromEntries(post.platforms.map((p) => [p, checkPlatform(post, p, file, now)])) as Partial<
    Record<UploadPlatform, Issue[]>
  >;
}
