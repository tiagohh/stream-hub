import { describe, expect, it } from "vitest";
import { jobsProblem } from "./jobs";

const job = {
  id: "p:x",
  planId: "p",
  platform: "x",
  mode: "timer",
  dueAt: "2026-12-05T18:00:00Z",
  state: "scheduled",
  attempts: 0,
  updatedAt: "2026-12-05T10:00:00Z",
};

describe("jobsProblem", () => {
  it("accepts a valid file and rejects bad platform, mode, state or shape", () => {
    expect(jobsProblem({ version: 1, jobs: [job] })).toBeNull();
    for (const bad of [{ platform: "myspace" }, { mode: "magic" }, { state: "posted" }, { attempts: "1" }]) {
      expect(jobsProblem({ version: 1, jobs: [{ ...job, ...bad }] })).not.toBeNull();
    }
    expect(jobsProblem({ version: 2, jobs: [] })).not.toBeNull();
  });
});
