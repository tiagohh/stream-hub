import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createLogger } from "./logger";

describe("createLogger", () => {
  it("appends timestamped lines with the error stack", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "log-")), "streamhub.log");
    const log = createLogger(file, () => new Date("2026-12-05T18:00:00Z"));
    await log("first");
    await log("second", new Error("boom"));
    const text = await readFile(file, "utf8");
    expect(text).toContain("2026-12-05T18:00:00.000Z first\n");
    expect(text).toMatch(/second\nError: boom/);
  });

  it("never throws when the file cannot be written", async () => {
    const log = createLogger(join(tmpdir(), "no-such-dir-streamhub", "x.log"));
    await expect(log("hello")).resolves.toBeUndefined();
  });
});
