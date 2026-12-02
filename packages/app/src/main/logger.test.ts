import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createLogger, redact } from "./logger";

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

  it("redacts tokens, codes, state, client secrets and bearer headers", () => {
    const text = redact(
      [
        "GET /cb?code=4/abc&state=xyz HTTP/1.1",
        '{"access_token":"ya29.a","refresh_token":"1//r","client_secret":"s3"}',
        "Authorization: Bearer ya29.zzz",
        "refresh_token=1//r2&client_secret=s4",
      ].join("\n"),
    );
    for (const leak of ["4/abc", "xyz", "ya29", "1//r", "s3", "s4"]) expect(text).not.toContain(leak);
    expect(text).toContain("redacted");
  });

  it("never throws when the file cannot be written", async () => {
    const log = createLogger(join(tmpdir(), "no-such-dir-streamhub", "x.log"));
    await expect(log("hello")).resolves.toBeUndefined();
  });
});
