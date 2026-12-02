import { describe, expect, it } from "vitest";
import { defaultUploads, emptyPost, uploadsProblem, type SavedPlan } from "./uploads";

const plan = (patch: object = {}): SavedPlan =>
  ({
    id: "1",
    savedAt: "2026-12-02T10:00:00Z",
    file: { name: "a.mp4", size: 5 },
    post: emptyPost(),
    ...patch,
  }) as SavedPlan;

describe("uploadsProblem", () => {
  it("accepts the default and a normal plan", () => {
    expect(uploadsProblem(defaultUploads())).toBeNull();
    expect(uploadsProblem({ version: 1, plans: [plan()] })).toBeNull();
  });
  it.each([
    ["extra key such as a token", { version: 1, plans: [], TIKTOK_TOKEN: "x" }],
    ["wrong version", { version: 2, plans: [] }],
    ["unknown platform", { version: 1, plans: [plan({ post: { ...emptyPost(), platforms: ["myspace"] } })] }],
    ["bad Short type", { version: 1, plans: [plan({ post: { ...emptyPost(), youtubeKind: "reel" } })] }],
    ["file path smuggled in", { version: 1, plans: [plan({ file: { name: "a", size: "big" } })] }],
    [
      "override with unknown field",
      { version: 1, plans: [plan({ post: { ...emptyPost(), overrides: { x: { path: "C:\\" } } } })] },
    ],
  ])("rejects %s", (_n, cfg) => expect(uploadsProblem(cfg)).not.toBeNull());
});
