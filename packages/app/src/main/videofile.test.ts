// @vitest-environment node
import { mkdtemp, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stat } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { NeedsUserError } from "@streamhub/core/scheduler";
import { openPickedVideo, pathProblem } from "./videofile";
import type { PickedVideo } from "../shared/uploads";

async function sample(name = "clip.mp4") {
  const dir = await mkdtemp(join(tmpdir(), "vf-"));
  const path = join(dir, name);
  await writeFile(path, "hello video");
  const s = await stat(path);
  const pick: PickedVideo = { path, name, size: s.size, mtimeMs: s.mtimeMs };
  return { dir, path, pick };
}
const text = async (b: BodyInit) => new Response(b).text();

describe("pathProblem", () => {
  it.each([
    ["\\\\server\\share\\a.mp4"],
    ["//server/share/a.mp4"],
    ["\\\\?\\C:\\a.mp4"],
    ["\\\\.\\PhysicalDrive0"],
    ["C:\\videos\\a.mp4:stream"],
    ["C:\\videos\\NUL.mp4"],
    ["relative\\a.mp4"],
    ["C:\\a\0.mp4"],
    [""],
  ])("rejects %j", (p) => expect(pathProblem(p)).not.toBeNull());
  it.each([["C:\\Users\\me\\Videos\\a.mp4"], ["C:/Users/me/a.mp4"], ["/home/me/a.mp4"]])("accepts %j", (p) =>
    expect(pathProblem(p)).toBeNull(),
  );
});

describe("openPickedVideo", () => {
  it("opens the remembered file once and streams exactly its bytes (file resolution after restart)", async () => {
    const { pick } = await sample();
    const v = await openPickedVideo(pick);
    expect(v).toMatchObject({ size: 11, mimeType: "video/mp4" });
    expect(await text(v.body)).toBe("hello video");
    await v.close();
  });

  it("asks the owner when nothing is remembered, the file is gone, or it changed", async () => {
    await expect(openPickedVideo(undefined)).rejects.toBeInstanceOf(NeedsUserError);
    const { pick, path } = await sample();
    await expect(openPickedVideo({ ...pick, path: path + ".gone" })).rejects.toThrow(/missing/);
    await expect(openPickedVideo({ ...pick, size: pick.size + 1 })).rejects.toThrow(/changed/);
    await utimes(path, new Date(1_000_000), new Date(1_000_000));
    await expect(openPickedVideo(pick)).rejects.toThrow(/changed/);
  });

  it("rejects a wrong extension, a directory, and a link that leads somewhere unsupported", async () => {
    const txt = await sample("notes.txt");
    await expect(openPickedVideo(txt.pick)).rejects.toThrow(/not a supported video/);
    const { dir, path, pick } = await sample();
    await expect(openPickedVideo({ ...pick, path: dir })).rejects.toBeInstanceOf(NeedsUserError);
    const link = join(dir, "link.mp4");
    await symlink(txt.path, link).catch(() => undefined);
    const s = await stat(txt.path);
    await expect(
      openPickedVideo({ path: link, name: "link.mp4", size: s.size, mtimeMs: s.mtimeMs }),
    ).rejects.toThrow(/not a supported video/);
    void path;
  });
});
