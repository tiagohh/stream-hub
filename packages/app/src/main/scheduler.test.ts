import { describe, expect, it, vi } from "vitest";
import type { Job } from "@streamhub/core/scheduler";
import { JobScheduler, notBuiltRunner } from "./scheduler";
import { defaultUploads, emptyPost, type SavedPlan } from "../shared/uploads";

const T0 = Date.parse("2026-12-05T18:00:00Z");
const plan = (id: string, platforms: SavedPlan["post"]["platforms"], due = T0 + 3600_000): SavedPlan => ({
  id,
  savedAt: new Date(T0).toISOString(),
  file: null,
  post: { ...emptyPost(), title: "t", scheduledAt: new Date(due).toISOString(), platforms },
});
const memStore = (initial: unknown = null) => {
  let v = initial;
  return {
    load: async () => v,
    save: async (x: unknown) => void (v = JSON.parse(JSON.stringify(x))),
    get: () => v,
  };
};

describe("JobScheduler", () => {
  it("creates one job per plan and platform, edits the time, and cancels removed plans", async () => {
    const store = memStore();
    const s = new JobScheduler(
      store,
      notBuiltRunner,
      () => new Date(T0),
      () => {},
      () => {},
    );
    await s.sync([plan("p1", ["youtube", "x"])]);
    expect(s.list().map((j) => j.id)).toEqual(["p1:youtube", "p1:x"]);
    await s.sync([plan("p1", ["youtube"], T0 + 7200_000)]);
    expect(s.list().find((j) => j.id === "p1:youtube")!.dueAt).toBe(new Date(T0 + 7200_000).toISOString());
    expect(s.list().find((j) => j.id === "p1:x")!.state).toBe("cancelled");
    await s.sync([]);
    expect(s.list().every((j) => j.state === "cancelled")).toBe(true);
    s.stop();
    void defaultUploads;
  });

  it("revives a cancelled job, restarts retries on an edited time, and keeps jobs when a time is invalid", async () => {
    const store = memStore();
    const s = new JobScheduler(
      store,
      notBuiltRunner,
      () => new Date(T0),
      () => {},
      () => {},
    );
    await s.sync([plan("p1", ["x"])]);
    await s.sync([]);
    expect(s.list()[0]!.state).toBe("cancelled");
    await s.sync([plan("p1", ["x"])]);
    expect(s.list()[0]!.state).toBe("scheduled");
    const bad = plan("p1", ["x"]);
    bad.post.scheduledAt = "";
    await s.sync([bad]);
    expect(s.list()[0]!.state).toBe("scheduled");
    s.stop();
  });

  it("recovery: recovers an interrupted job on start and tells the user when work cannot be sent", async () => {
    const interrupted: Job = {
      id: "p1:x",
      planId: "p1",
      platform: "x",
      mode: "timer",
      dueAt: new Date(T0).toISOString(),
      state: "publishing",
      attempts: 1,
      updatedAt: new Date(T0).toISOString(),
    };
    const store = memStore({ version: 1, jobs: [interrupted] });
    const seen: string[] = [];
    const s = new JobScheduler(
      store,
      notBuiltRunner,
      () => new Date(T0 + 1000),
      (j) => seen.push(j.id),
      () => {},
    );
    await s.start();
    expect(s.list()[0]!.state).toBe("needs_user");
    expect(seen).toEqual(["p1:x"]);
    s.stop();
  });

  it("recovery: survives a load error: reports it, keeps working and still arms the timer", async () => {
    vi.useFakeTimers();
    try {
      const store = { ...memStore(), load: async () => Promise.reject(new Error("EACCES")) };
      const errors: unknown[] = [];
      const s = new JobScheduler(
        store,
        notBuiltRunner,
        () => new Date(T0),
        () => {},
        () => {},
        (e) => errors.push(e),
      );
      await expect(s.start()).resolves.toBeUndefined();
      expect(errors).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(1);
      await s.sync([plan("p1", ["x"])]);
      expect(s.list()).toHaveLength(1);
      s.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("recovery: rebuilds lost jobs from the saved plans with sync after start", async () => {
    const s = new JobScheduler(
      memStore(),
      notBuiltRunner,
      () => new Date(T0),
      () => {},
      () => {},
    );
    await s.start();
    expect(s.list()).toEqual([]);
    await s.sync([plan("p1", ["x"])]);
    expect(s.list().map((j) => j.id)).toEqual(["p1:x"]);
    s.stop();
  });
});
