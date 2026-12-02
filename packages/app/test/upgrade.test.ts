import { copyFile, mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JsonStore } from "../src/main/jsonstore";
import { JobScheduler, notBuiltRunner } from "../src/main/scheduler";
import { SecretStore, type Cipher } from "../src/main/secrets";
import { configProblem } from "../src/shared/config";
import { jobsProblem, type JobsFile } from "../src/shared/jobs";
import { SECRET_NAMES } from "../src/shared/secrets";
import { uploadsProblem } from "../src/shared/uploads";

// Files as the 0.4.0 stores write them. There is no migration code: the current code must read them as they are.
const FIXTURES = join(__dirname, "fixtures", "v0.4.0");

async function userData() {
  const dir = await mkdtemp(join(tmpdir(), "upgrade-"));
  for (const f of ["config.json", "uploads.json", "jobs.json", "secrets.json"]) {
    await copyFile(join(FIXTURES, f), join(dir, f));
  }
  return dir;
}
const fixture = async (name: string) => JSON.parse(await readFile(join(FIXTURES, name), "utf8"));

describe("upgrade from 0.4.0 data", () => {
  it("loads config.json, uploads.json and jobs.json unchanged and moves nothing aside", async () => {
    const dir = await userData();
    const cases = [
      ["config.json", configProblem],
      ["uploads.json", uploadsProblem],
      ["jobs.json", jobsProblem],
    ] as const;
    for (const [name, problem] of cases) {
      expect(problem(await fixture(name))).toBeNull();
      expect(await new JsonStore(join(dir, name), problem).load()).toEqual(await fixture(name));
    }
    expect((await readdir(dir)).filter((f) => f.includes(".corrupt-"))).toEqual([]);
  });

  it("starts the scheduler from a 0.4.0 jobs.json: interrupted work goes to the user, the rest is kept", async () => {
    const dir = await userData();
    const store = new JsonStore(join(dir, "jobs.json"), jobsProblem);
    const now = new Date("2026-12-05T18:01:00Z");
    const attention: string[] = [];
    const s = new JobScheduler(
      store,
      notBuiltRunner,
      () => now,
      (j) => attention.push(j.id),
      () => {},
    );
    await s.start();
    s.stop();
    const states = Object.fromEntries(s.list().map((j) => [j.platform, j.state]));
    expect(states).toEqual({
      youtube: "needs_user",
      instagram: "scheduled",
      tiktok: "needs_user",
      x: "published",
    });
    expect(attention).toEqual(["plan-0001:youtube"]);
    const saved = (await store.load()) as JobsFile;
    expect(saved.jobs.find((j) => j.platform === "x")).toMatchObject({ state: "published", remoteId: "r-x" });
  });

  it("reads a 0.4.0 secrets.json and reports which values are saved", async () => {
    const dir = await userData();
    const raw = await fixture("secrets.json");
    // Stand-in for DPAPI: the fixture holds opaque base64, so any bytes decrypt to a placeholder.
    const cipher: Cipher = {
      available: async () => true,
      encrypt: async (p) => Buffer.from(p),
      decrypt: async () => ({ value: "placeholder", stale: false }),
    };
    expect(Object.keys(raw).every((k) => SECRET_NAMES.includes(k))).toBe(true);
    const status = await new SecretStore(join(dir, "secrets.json"), cipher).status();
    expect(Object.keys(status).filter((k) => status[k])).toEqual(Object.keys(raw));
    expect((await readdir(dir)).filter((f) => f.includes(".corrupt-"))).toEqual([]);
  });
});
