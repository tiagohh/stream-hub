import { describe, expect, it } from "vitest";
import {
  bindProblem,
  defaultUploads,
  defaultVideoPaths,
  emptyPost,
  prunePicks,
  uploadsProblem,
  videoPathsProblem,
  type SavedPlan,
  type VideoPaths,
} from "./uploads";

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

  it("allows only an opaque pickId next to name and size, never a path", () => {
    const id = "11111111-2222-4333-8444-555555555555";
    expect(
      uploadsProblem({ version: 1, plans: [plan({ file: { name: "a.mp4", size: 5, pickId: id } })] }),
    ).toBeNull();
    for (const file of [
      { name: "a.mp4", size: 5, path: "C:\\a.mp4" },
      { name: "a.mp4", size: 5, pickId: "C:\\a.mp4" },
    ])
      expect(uploadsProblem({ version: 1, plans: [plan({ file })] })).not.toBeNull();
  });
});

describe("video picks", () => {
  const id = "11111111-2222-4333-8444-555555555555";
  const other = "99999999-2222-4333-8444-555555555555";
  const paths: VideoPaths = {
    version: 1,
    picks: { [id]: { path: "C:\\v\\a.mp4", name: "a.mp4", size: 5, mtimeMs: 1 } },
  };
  const withFile = (file: SavedPlan["file"]) => [plan({ file })];

  it("binds a plan to a pick this app made, with the same name and size", () => {
    expect(bindProblem(withFile({ name: "a.mp4", size: 5, pickId: id }), paths)).toBeNull();
    expect(bindProblem(withFile({ name: "a.mp4", size: 5 }), paths)).toBeNull();
    expect(bindProblem(withFile({ name: "a.mp4", size: 5, pickId: other }), paths)).toMatch(/did not pick/);
    expect(bindProblem(withFile({ name: "b.mp4", size: 5, pickId: id }), paths)).toMatch(/do not match/);
    expect(bindProblem(withFile({ name: "a.mp4", size: 6, pickId: id }), paths)).toMatch(/do not match/);
    expect(bindProblem(withFile({ name: "a.mp4", size: 5, pickId: "__proto__" }), paths)).not.toBeNull();
  });

  it("prunes picks that no plan or session uses", () => {
    const kept = prunePicks(paths, [], [id]);
    expect(Object.keys(kept.picks)).toEqual([id]);
    expect(Object.keys(prunePicks(paths, []).picks)).toEqual([]);
    expect(Object.keys(prunePicks(paths, withFile({ name: "a.mp4", size: 5, pickId: id })).picks)).toEqual([
      id,
    ]);
  });

  it("validates the private paths file", () => {
    expect(videoPathsProblem(paths)).toBeNull();
    expect(videoPathsProblem(defaultVideoPaths())).toBeNull();
    expect(videoPathsProblem({ version: 1, picks: { "not-a-uuid": paths.picks[id] } })).not.toBeNull();
    expect(videoPathsProblem({ version: 1, picks: { [id]: { path: 5 } } })).not.toBeNull();
  });
});
