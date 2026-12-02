import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JsonStore } from "./jsonstore";

const okIfN = (v: unknown) => (typeof (v as { n?: unknown })?.n === "number" ? null : "bad");
async function setup() {
  const dir = await mkdtemp(join(tmpdir(), "js-"));
  return { dir, file: join(dir, "a.json"), make: (f: string) => new JsonStore(f, okIfN) };
}

describe("JsonStore", () => {
  it("returns null when the file does not exist", async () => {
    const { file, make } = await setup();
    expect(await make(file).load()).toBeNull();
  });

  it("saves and loads, even with many concurrent saves", async () => {
    const { file, make } = await setup();
    const s = make(file);
    await Promise.all([1, 2, 3, 4, 5].map((n) => s.save({ n })));
    expect(await s.load()).toEqual({ n: 5 });
  });

  it("a load issued while a save is pending sees the saved value", async () => {
    const { file, make } = await setup();
    const s = make(file);
    const saving = s.save({ n: 7 });
    expect(await s.load()).toEqual({ n: 7 });
    await saving;
  });

  it("rejects invalid data without touching the file", async () => {
    const { file, make } = await setup();
    const s = make(file);
    await s.save({ n: 1 });
    await expect(s.save({ n: "x" })).rejects.toThrow("bad");
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ n: 1 });
  });

  it("recovery: moves a corrupt or invalid file aside and starts empty", async () => {
    const { dir, file, make } = await setup();
    await writeFile(file, "{oops");
    expect(await make(file).load()).toBeNull();
    expect((await readdir(dir)).some((f) => f.includes(".corrupt-"))).toBe(true);
    await writeFile(file, JSON.stringify({ n: "x" }));
    expect(await make(file).load()).toBeNull();
  });
});
