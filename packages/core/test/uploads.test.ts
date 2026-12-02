import { describe, expect, it } from "vitest";
import { buildCopy, checkPlatform, suggestCaption, toHashtags, type VideoPost } from "../src/uploads";

const now = new Date("2026-12-02T10:00:00Z");
const post = (p: Partial<VideoPost> = {}): VideoPost => ({
  title: "My video",
  description: "About it",
  tags: ["dev tips", "#oss", "oss"],
  scheduledAt: "2026-12-03T10:00:00Z",
  youtubeKind: "video",
  platforms: ["youtube", "instagram"],
  overrides: {},
  ...p,
});
const file = { name: "a.mp4", size: 1000 };
const levels = (i: { level: string }[]) => i.map((x) => x.level);

describe("uploads", () => {
  it("turns tags into unique hashtags", () => {
    expect(toHashtags(["dev tips", "#oss", "oss", " "])).toEqual(["#devtips", "#oss"]);
  });

  it("reuses the shared fields per platform without appending anything silently", () => {
    expect(buildCopy(post(), "youtube")).toMatchObject({ title: "My video", description: "About it" });
    expect(buildCopy(post(), "instagram")).toEqual({ caption: "My video" });
    expect(suggestCaption(post())).toBe("My video\n\nAbout it\n\n#devtips #oss");
    expect(buildCopy(post({ overrides: { instagram: { caption: "own" } } }), "instagram").caption).toBe(
      "own",
    );
  });

  it("blocks only the platform that has the problem", () => {
    expect(levels(checkPlatform(post({ title: " " }), "youtube", file, now))).toContain("block");
    expect(checkPlatform(post(), "youtube", null, now).some((i) => i.text === "Choose a video first.")).toBe(
      true,
    );
    const past = post({ scheduledAt: "2026-12-01T00:00:00Z" });
    expect(checkPlatform(past, "instagram", file, now).some((i) => i.text.includes("past"))).toBe(true);
    expect(levels(checkPlatform(post(), "youtube", file, now))).not.toContain("block");
  });

  it("warns, never truncates or blocks, over a reported limit", () => {
    const long = post({ title: "x".repeat(101) });
    const issues = checkPlatform(long, "youtube", file, now);
    expect(issues.some((i) => i.level === "warn" && i.text.includes("reported limit is 100"))).toBe(true);
    expect(levels(issues)).not.toContain("block");
    expect(buildCopy(long, "youtube").title).toHaveLength(101);
  });

  it("counts description limit in bytes and hashtags in the caption", () => {
    const bytes = post({ description: "é".repeat(2600) });
    expect(checkPlatform(bytes, "youtube", file, now).some((i) => i.text.includes("description"))).toBe(true);
    const tags = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ");
    const ig = post({ overrides: { instagram: { caption: tags } } });
    expect(checkPlatform(ig, "instagram", file, now).some((i) => i.text.includes("hashtags is 31"))).toBe(
      true,
    );
  });

  it("explains the scheduling mode honestly", () => {
    expect(
      checkPlatform(post(), "instagram", file, now).some((i) => i.text.includes("must be running")),
    ).toBe(true);
    expect(checkPlatform(post(), "tiktok", file, now).some((i) => i.text.includes("private-only"))).toBe(
      true,
    );
  });
});
