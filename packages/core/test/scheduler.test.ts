import { describe, expect, it } from "vitest";
import {
  AmbiguousError,
  NeedsUserError,
  createJobs,
  backoffMs,
  hasPendingWork,
  nextWakeMs,
  recover,
  tick,
  type Job,
  type Runner,
} from "../src/scheduler";

const T0 = Date.parse("2026-12-05T18:00:00Z");
const at = (ms: number) => () => new Date(ms);
const okRunner = (calls: string[] = []): Runner => ({
  uploadScheduled: async (j) => (calls.push(`up:${j.platform}`), { remoteId: `r-${j.platform}` }),
  publishNow: async (j) => (calls.push(`pub:${j.platform}`), { remoteId: `r-${j.platform}` }),
});
const jobs = (platforms: Parameters<typeof createJobs>[1], dueAt = new Date(T0).toISOString()) =>
  createJobs("p1", platforms, dueAt, new Date(T0 - 86400_000));
const noSave = async () => {};

describe("scheduler", () => {
  it("hands native platforms over early and posts timer platforms only when due", async () => {
    const calls: string[] = [];
    const early = await tick(
      jobs(["youtube", "instagram", "tiktok", "x"]),
      at(T0 - 3600_000),
      okRunner(calls),
      noSave,
    );
    expect(calls).toEqual(["up:youtube"]);
    expect(early.map((j) => j.state)).toEqual(["on_platform", "scheduled", "scheduled", "scheduled"]);
    const due = await tick(early, at(T0 + 1000), okRunner(calls), noSave);
    expect(calls).toEqual(["up:youtube", "pub:instagram", "pub:tiktok", "pub:x"]);
    expect(due.map((j) => j.state)).toEqual(["on_platform", "published", "published", "published"]);
  });

  it("recovery: never retries after the runner succeeded, even if saving the result fails", async () => {
    const calls: string[] = [];
    let saves = 0;
    const failingSave = async () => {
      if (++saves === 2) throw new Error("disk full");
    };
    await expect(tick(jobs(["instagram"]), at(T0 + 1), okRunner(calls), failingSave)).rejects.toThrow(
      "disk full",
    );
    expect(calls).toEqual(["pub:instagram"]);
    expect(saves).toBe(2);
  });

  it("never posts twice: finished jobs are skipped on later ticks", async () => {
    const calls: string[] = [];
    const a = await tick(jobs(["instagram"]), at(T0 + 1), okRunner(calls), noSave);
    await tick(a, at(T0 + 2), okRunner(calls), noSave);
    expect(calls).toEqual(["pub:instagram"]);
  });

  it("marks a timer job missed after the grace window instead of posting late", async () => {
    const calls: string[] = [];
    const out = await tick(jobs(["instagram"]), at(T0 + 7 * 3600_000), okRunner(calls), noSave);
    expect(calls).toEqual([]);
    expect(out[0]).toMatchObject({ state: "missed" });
  });

  it("posts a slightly late timer job", async () => {
    const out = await tick(jobs(["instagram"]), at(T0 + 3600_000), okRunner(), noSave);
    expect(out[0]!.state).toBe("published");
  });

  it("refuses to hand a native platform a time that is too close", async () => {
    const out = await tick(jobs(["youtube"]), at(T0 - 60_000), okRunner(), noSave);
    expect(out[0]!.state).toBe("missed");
  });

  it("retries transient errors with backoff, then fails after the attempt limit", async () => {
    const bad: Runner = {
      uploadScheduled: async () => Promise.reject(new Error("network")),
      publishNow: async () => Promise.reject(new Error("network")),
    };
    let now = T0 + 1;
    let cur = jobs(["x"]);
    cur = await tick(cur, at(now), bad, noSave);
    expect(cur[0]).toMatchObject({ state: "scheduled", attempts: 1 });
    expect(Date.parse(cur[0]!.nextAttemptAt!)).toBeGreaterThan(now);
    cur = await tick(cur, at(now + 1000), bad, noSave);
    expect(cur[0]!.attempts).toBe(1);
    for (let i = 0; i < 6; i++) {
      now += 2_500_000; // longer than the largest jittered backoff (2.16M ms)
      cur = await tick(cur, at(now), bad, noSave);
    }
    expect(cur[0]!.state).toBe("failed");
  });

  it("sends auth and ambiguous errors to the user without retrying", async () => {
    const mk = (e: Error): Runner => ({
      uploadScheduled: async () => Promise.reject(e),
      publishNow: async () => Promise.reject(e),
    });
    const a = await tick(jobs(["x"]), at(T0 + 1), mk(new NeedsUserError("Sign in again")), noSave);
    expect(a[0]).toMatchObject({ state: "needs_user", detail: "Sign in again", attempts: 1 });
    const b = await tick(jobs(["x"]), at(T0 + 1), mk(new AmbiguousError("unclear")), noSave);
    expect(b[0]!.state).toBe("needs_user");
  });

  it("recovery: saves the intent before the call so a crash leaves a record", async () => {
    const saved: string[] = [];
    let duringCall = "";
    const runner: Runner = {
      uploadScheduled: async () => ({ remoteId: "r" }),
      publishNow: async () => {
        duringCall = saved[saved.length - 1]!;
        return { remoteId: "r" };
      },
    };
    await tick(jobs(["x"]), at(T0 + 1), runner, async (j) => void saved.push(j[0]!.state));
    expect(duringCall).toBe("publishing");
  });

  it("recovery: moves jobs interrupted by a crash to needs_user instead of resending", () => {
    const j: Job[] = jobs(["instagram", "x"]).map((x, i) => ({
      ...x,
      state: i ? "scheduled" : "publishing",
    }));
    const out = recover(j, new Date(T0));
    expect(out.map((x) => x.state)).toEqual(["needs_user", "scheduled"]);
  });

  it("reports when to wake next", () => {
    const j = jobs(["instagram"]);
    expect(nextWakeMs(j, new Date(T0 - 5000))).toBe(5000);
    expect(nextWakeMs(j, new Date(T0 + 5000))).toBe(0);
    expect(nextWakeMs([], new Date(T0))).toBeNull();
  });

  it("does not keep the PC awake for a job a platform already holds", () => {
    const j = jobs(["youtube", "instagram"]);
    expect(hasPendingWork(j)).toBe(true);
    expect(hasPendingWork(j.map((x) => ({ ...x, state: "on_platform" as const })))).toBe(false);
  });

  it("backs off 30 s first and caps at 30 min", () => {
    expect(backoffMs(1, 0.5)).toBe(30_000);
    expect(backoffMs(9, 0.5)).toBe(1_800_000);
  });
});
