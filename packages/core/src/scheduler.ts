import type { UploadPlatform } from "./uploads";
import { CAPABILITIES } from "./uploads";

export type JobState =
  | "scheduled"
  | "uploading"
  | "on_platform"
  | "publishing"
  | "published"
  | "needs_user"
  | "missed"
  | "failed"
  | "cancelled";

export interface Job {
  id: string;
  planId: string;
  platform: UploadPlatform;
  mode: "native" | "timer";
  dueAt: string;
  state: JobState;
  attempts: number;
  nextAttemptAt?: string;
  remoteId?: string;
  detail?: string;
  updatedAt: string;
}

// The runner reports these so the scheduler never retries blindly.
export class NeedsUserError extends Error {}
export class AmbiguousError extends Error {}

export interface Runner {
  // Native platforms: upload now and let the platform publish at dueAt.
  uploadScheduled(job: Job): Promise<{ remoteId: string }>;
  // Timer platforms: upload and publish right now.
  publishNow(job: Job): Promise<{ remoteId: string }>;
}

export interface SchedulerOptions {
  graceMs: number;
  nativeMinLeadMs: number;
  maxAttempts: number;
}

// 6 h grace and 10 min lead are product defaults; the 10 min lead mirrors a
// Facebook sample constant that is not confirmed as a platform rule.
export const DEFAULTS: SchedulerOptions = {
  graceMs: 6 * 3600_000,
  nativeMinLeadMs: 10 * 60_000,
  maxAttempts: 6,
};

const BACKOFF_MS = [30_000, 120_000, 600_000, 1_800_000];
// attempt is 1 for the first retry; jitter is 0..1 and spreads the wait by +/-20%.
export function backoffMs(attempt: number, jitter = Math.random()): number {
  const base = BACKOFF_MS[Math.min(Math.max(attempt, 1), BACKOFF_MS.length) - 1]!;
  return Math.round(base * (0.8 + 0.4 * jitter));
}

export function createJobs(planId: string, platforms: UploadPlatform[], dueAt: string, now: Date): Job[] {
  return platforms.map((platform) => ({
    id: `${planId}:${platform}`,
    planId,
    platform,
    mode: CAPABILITIES[platform].schedule === "native" ? "native" : "timer",
    dueAt,
    state: "scheduled",
    attempts: 0,
    updatedAt: now.toISOString(),
  }));
}

const ACTIVE: JobState[] = ["scheduled", "uploading", "publishing"];

// After a crash or reboot a job left mid-call may or may not have reached the
// platform. Retrying could post twice, so it goes to the user instead.
export function recover(jobs: Job[], now: Date): Job[] {
  return jobs.map((j) =>
    j.state === "uploading" || j.state === "publishing"
      ? {
          ...j,
          state: "needs_user",
          detail:
            "StreamHub stopped while sending this. Check the platform to see whether it went out before trying again.",
          updatedAt: now.toISOString(),
        }
      : j,
  );
}

// When the loop should wake next, in ms from now (null = nothing waiting).
export function nextWakeMs(jobs: Job[], now: Date): number | null {
  let best: number | null = null;
  for (const j of jobs) {
    if (j.state !== "scheduled") continue;
    const at = Math.max(
      j.nextAttemptAt ? Date.parse(j.nextAttemptAt) : 0,
      j.mode === "timer" ? Date.parse(j.dueAt) : 0,
    );
    const wait = Math.max(0, at - now.getTime());
    if (best === null || wait < best) best = wait;
  }
  return best;
}

// True while the PC must stay awake. A job a platform already holds (on_platform) no longer needs it.
export const hasPendingWork = (jobs: Job[]) => jobs.some((j) => ACTIVE.includes(j.state));

// Runs every job that is due. `save` is awaited before each non-repeatable call
// (the intent) and after it (the result) so a crash leaves an honest record.
export async function tick(
  jobs: Job[],
  now: () => Date,
  runner: Runner,
  save: (jobs: Job[]) => Promise<void>,
  o: SchedulerOptions = DEFAULTS,
): Promise<Job[]> {
  let cur = jobs.map((j) => ({ ...j }));
  const set = async (id: string, patch: Partial<Job>) => {
    cur = cur.map((j) => (j.id === id ? { ...j, ...patch, updatedAt: now().toISOString() } : j));
    await save(cur);
  };
  for (const j of cur.map((x) => x.id)) {
    const job = cur.find((x) => x.id === j)!;
    if (job.state !== "scheduled") continue;
    const t = now().getTime();
    const due = Date.parse(job.dueAt);
    if (job.nextAttemptAt && Date.parse(job.nextAttemptAt) > t) continue;
    if (job.mode === "timer") {
      if (t < due) continue;
      if (t - due > o.graceMs) {
        await set(j, {
          state: "missed",
          detail: "StreamHub was not running in time, so this was not posted.",
        });
        continue;
      }
    } else if (due - t < o.nativeMinLeadMs) {
      await set(j, {
        state: "missed",
        detail: "Too late to hand this to the platform to schedule. Pick a later time.",
      });
      continue;
    }
    const attempts = job.attempts + 1;
    await set(j, { state: job.mode === "native" ? "uploading" : "publishing", attempts });
    let remoteId: string;
    try {
      const run = job.mode === "native" ? runner.uploadScheduled : runner.publishNow;
      ({ remoteId } = await run.call(
        runner,
        cur.find((x) => x.id === j)!,
      ));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      if (e instanceof NeedsUserError || e instanceof AmbiguousError) {
        await set(j, { state: "needs_user", detail: msg });
      } else if (attempts >= o.maxAttempts) {
        await set(j, { state: "failed", detail: msg });
      } else {
        await set(j, {
          state: "scheduled",
          detail: msg,
          nextAttemptAt: new Date(now().getTime() + backoffMs(attempts)).toISOString(),
        });
      }
      continue;
    }
    // The runner succeeded: a failed save here must never lead to a retry (it would post twice).
    await set(j, {
      state: job.mode === "native" ? "on_platform" : "published",
      remoteId,
      detail: undefined,
      nextAttemptAt: undefined,
    });
  }
  return cur;
}
