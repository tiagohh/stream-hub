import { describe, expect, it } from "vitest";
import { devScriptProblem, formatLine, lockProblems, nodeVersionOk, pathWarnings } from "./preflight-lib.mjs";

describe("preflight", () => {
  it("accepts Node 22.13 and newer only", () => {
    for (const v of ["v22.13.0", "v22.20.1", "v24.0.0", "23.1.0"]) expect(nodeVersionOk(v)).toBe(true);
    for (const v of ["v22.12.9", "v20.19.0", "v18.0.0", "garbage", ""]) expect(nodeVersionOk(v)).toBe(false);
  });

  it("finds missing, outdated, and skips optional or platform packages", () => {
    const lock = {
      packages: {
        "": {},
        "node_modules/a": { version: "1.0.0" },
        "node_modules/@s/b": { version: "2.0.0" },
        "node_modules/c": { version: "3.0.0" },
        "node_modules/fsevents": { version: "2.0.0", optional: true, os: ["darwin"] },
        "node_modules/a/node_modules/nested": { version: "9.9.9" },
        "node_modules/@streamhub/core": { resolved: "packages/core", link: true },
      },
    };
    const installed = { a: "1.0.0", "@s/b": "2.1.0", "@streamhub/core": "link" };
    const p = lockProblems(lock, (n) => installed[n] ?? null);
    expect(p).toEqual(["@s/b is 2.1.0, lock expects 2.0.0", "c is not installed"]);
  });

  it("warns about characters that break .bat files", () => {
    expect(pathWarnings("C:\\Users\\me\\Stream!Hub")).toHaveLength(1);
    expect(pathWarnings("C:\\StreamHub")).toEqual([]);
  });

  it("requires a dev script and formats fail lines with why and fix", () => {
    expect(devScriptProblem({ scripts: {} })).not.toBeNull();
    expect(devScriptProblem({ scripts: { dev: "x" } })).toBeNull();
    expect(formatLine("FAIL", "What", "Because", "Do this")).toBe(
      "[FAIL] What\n     Why: Because\n     Fix: Do this",
    );
    expect(formatLine("OK", "Fine")).toBe("[OK] Fine");
  });
});
