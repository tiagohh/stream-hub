import { describe, expect, it } from "vitest";
import { writeFileAtomic, type AtomicOps } from "./atomicfile";

const errno = (code: string) => Object.assign(new Error(code), { code });

function fakeOps(renameFailures: string[]) {
  const log: string[] = [];
  const sleeps: number[] = [];
  const ops: AtomicOps = {
    writeSynced: async (f) => void log.push(`write ${f.endsWith(".tmp")}`),
    rename: async () => {
      const code = renameFailures.shift();
      log.push("rename");
      if (code) throw errno(code);
    },
    unlink: async () => void log.push("unlink"),
    sleep: async (ms) => void sleeps.push(ms),
  };
  return { ops, log, sleeps };
}

describe("writeFileAtomic", () => {
  it("recovery: retries a rename blocked by EPERM/EBUSY/EACCES with growing backoff", async () => {
    const { ops, log, sleeps } = fakeOps(["EPERM", "EBUSY", "EACCES"]);
    await writeFileAtomic("a.json", "{}", ops);
    expect(log.filter((l) => l === "rename")).toHaveLength(4);
    expect(log).not.toContain("unlink");
    expect(sleeps).toEqual([20, 40, 80]);
  });

  it("recovery: gives up after 8 tries and removes the temp file", async () => {
    const { ops, log } = fakeOps(Array(20).fill("EBUSY"));
    await expect(writeFileAtomic("a.json", "{}", ops)).rejects.toThrow("EBUSY");
    expect(log.filter((l) => l === "rename")).toHaveLength(8);
    expect(log.at(-1)).toBe("unlink");
  });

  it("recovery: does not retry other errors and still cleans up", async () => {
    const { ops, log } = fakeOps(["ENOSPC"]);
    await expect(writeFileAtomic("a.json", "{}", ops)).rejects.toThrow("ENOSPC");
    expect(log.filter((l) => l === "rename")).toHaveLength(1);
    expect(log.at(-1)).toBe("unlink");
  });

  it("recovery: removes the temp file when the write itself fails", async () => {
    const { ops, log } = fakeOps([]);
    ops.writeSynced = async () => {
      throw errno("ENOSPC");
    };
    await expect(writeFileAtomic("a.json", "{}", ops)).rejects.toThrow("ENOSPC");
    expect(log).toEqual(["unlink"]);
  });
});
