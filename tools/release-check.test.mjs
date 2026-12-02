import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  exitCode,
  formatTable,
  linkProblems,
  readZip,
  sha256,
  statusProblem,
  tagProblem,
  versionProblems,
  zipProblems,
} from "./release-check-lib.mjs";

const pkgs = (app = "0.4.0", core = "0.4.0") => ({
  "package.json": {},
  "packages/app/package.json": { version: app },
  "packages/core/package.json": { version: core },
});
const lock = (v = "0.4.0") => ({ "packages/app": { version: v }, "packages/core": { version: v } });

describe("tagProblem", () => {
  it("accepts the matching tag and no tag", () => {
    expect(tagProblem("v0.4.0", "0.4.0")).toBeNull();
    expect(tagProblem(undefined, "0.4.0")).toBeNull();
  });
  it("rejects a different or malformed tag", () => {
    expect(tagProblem("v0.5.0", "0.4.0")).toMatch(/does not match/);
    expect(tagProblem("0.4.0", "0.4.0")).toMatch(/not vX.Y.Z/);
  });
});

describe("versionProblems", () => {
  const readme = "> Status: early build, version 0.4.0 (x)";
  it("passes when everything agrees (a package.json without a version is fine)", () => {
    expect(versionProblems({ packages: pkgs(), lockPackages: lock(), readme })).toEqual([]);
  });
  it("reports a package, lockfile and README mismatch", () => {
    const p = versionProblems({
      packages: pkgs("0.4.0", "0.3.0"),
      lockPackages: lock("0.3.9"),
      readme: "version 0.3.0",
    });
    expect(p.join("|")).toMatch(/packages\/core\/package.json is 0.3.0/);
    expect(p.join("|")).toMatch(/package-lock.json packages\/app is 0.3.9/);
    expect(p.join("|")).toMatch(/README.md says version 0.3.0/);
  });
  it("requires version text in the README", () => {
    expect(versionProblems({ packages: pkgs(), lockPackages: lock(), readme: "nothing" })).toHaveLength(1);
  });
});

describe("linkProblems", () => {
  it("allows releases/latest and current pinned names, flags stale ones", () => {
    const files = {
      "a.md":
        "https://github.com/x/y/releases/latest and StreamHub.Setup.0.4.0.exe and StreamHub Setup 0.4.0.exe",
      "b.md": "https://github.com/x/y/releases/tag/v0.3.0 and StreamHub.Setup.0.3.0.exe",
    };
    const p = linkProblems(files, "0.4.0");
    expect(p).toHaveLength(2);
    expect(p.every((x) => x.startsWith("b.md"))).toBe(true);
  });
  it("ignores plain version prose", () => {
    expect(linkProblems({ "a.md": "v0.3.0 was the first release" }, "0.4.0")).toEqual([]);
  });
});

describe("zipProblems", () => {
  const design = new Map([
    ["a.html", "h1"],
    ["assets/app.css", "h2"],
  ]);
  const entries = [
    { name: "streamhub-mockups/", sha256: "" },
    { name: "streamhub-mockups/a.html", sha256: "h1" },
    { name: "streamhub-mockups/assets/app.css", sha256: "h2" },
  ];
  it("passes when names and hashes match", () => {
    expect(zipProblems(entries, design)).toEqual([]);
  });
  it("reports changed, missing and extra files", () => {
    const p = zipProblems(
      [
        { name: "streamhub-mockups/a.html", sha256: "other" },
        { name: "streamhub-mockups/old.html", sha256: "x" },
      ],
      design,
    );
    expect(p).toEqual([
      "differs from design/: a.html",
      "missing from zip: assets/app.css",
      "in zip but not in design/: old.html",
    ]);
  });
});

describe("readZip", () => {
  // Builds a tiny zip (one stored, one deflated file, one folder) to prove the reader without a dependency.
  function makeZip(files) {
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [name, data, method] of files) {
      const nameBuf = Buffer.from(name);
      const body = method === 8 ? deflateRawSync(data) : data;
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(method, 8);
      local.writeUInt32LE(body.length, 18);
      local.writeUInt32LE(data.length, 22);
      local.writeUInt16LE(nameBuf.length, 26);
      parts.push(local, nameBuf, body);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0);
      c.writeUInt16LE(method, 10);
      c.writeUInt32LE(body.length, 20);
      c.writeUInt32LE(data.length, 24);
      c.writeUInt16LE(nameBuf.length, 28);
      c.writeUInt32LE(offset, 42);
      central.push(c, nameBuf);
      offset += 30 + nameBuf.length + body.length;
    }
    const cd = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(cd.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, cd, end]);
  }
  it("reads names and hashes of stored and deflated entries", () => {
    const text = Buffer.from("hello hello hello hello");
    const zip = makeZip([
      ["r/", Buffer.alloc(0), 0],
      ["r/a.txt", text, 8],
      ["r/b.txt", Buffer.from("b"), 0],
    ]);
    expect(readZip(zip)).toEqual([
      { name: "r/", sha256: "" },
      { name: "r/a.txt", sha256: sha256(text) },
      { name: "r/b.txt", sha256: sha256(Buffer.from("b")) },
    ]);
  });
  it("rejects a non-zip", () => {
    expect(() => readZip(Buffer.from("nope"))).toThrow(/not a zip/);
  });
});

describe("statusProblem and exit code", () => {
  it("requires the version in STATUS.md", () => {
    expect(statusProblem("Version: 0.4.0", "0.4.0")).toBeNull();
    expect(statusProblem("Version: 0.3.0", "0.4.0")).toMatch(/does not mention 0.4.0/);
  });
  it("fails on FAIL, and on a skipped smoke gate only with --require-smoke", () => {
    const skipped = [{ id: "G6", status: "SKIPPED", detail: "" }];
    expect(exitCode(skipped)).toBe(0);
    expect(exitCode(skipped, { requireSmoke: true })).toBe(1);
    expect(exitCode([{ id: "G1", status: "FAIL", detail: "" }])).toBe(1);
    expect(formatTable([{ id: "G1", status: "PASS", detail: "x" }])).toContain("G1");
  });
});
