import {
  NeedsUserError,
  createJobs,
  hasPendingWork,
  nextWakeMs,
  recover,
  tick,
  type Job,
  type Runner,
} from "@streamhub/core/scheduler";
import type { UploadPlatform } from "@streamhub/core/uploads";
import type { SavedPlan } from "../shared/uploads";
import type { JobsFile } from "../shared/jobs";

interface Store {
  load(): Promise<unknown | null>;
  save(v: unknown): Promise<void>;
}

// Until platform login and the uploader exist, a job that comes due is handed to the user, never faked.
export const notBuiltRunner: Runner = {
  uploadScheduled: () => Promise.reject(new NeedsUserError(NOT_BUILT)),
  publishNow: () => Promise.reject(new NeedsUserError(NOT_BUILT)),
};
const NOT_BUILT = "Platform login and the uploader are not built yet, so StreamHub could not send this post.";

// Routes each job to its platform's runner; platforms without one keep the honest "not built" answer.
export function routedRunner(runners: Partial<Record<UploadPlatform, Runner>>): Runner {
  const pick = (job: Job) => runners[job.platform] ?? notBuiltRunner;
  return {
    uploadScheduled: (job) => pick(job).uploadScheduled(job),
    publishNow: (job) => pick(job).publishNow(job),
  };
}

export class JobScheduler {
  private jobs: Job[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(
    private store: Store,
    private runner: Runner,
    private now: () => Date,
    private onAttention: (job: Job) => void,
    private onPending: (pending: boolean) => void,
    private onError: (err: unknown) => void = () => {},
  ) {}

  list = () => this.jobs;

  // A load or save error must not leave the scheduler dead: report it and keep the timer armed.
  async start() {
    try {
      const f = (await this.store.load()) as JobsFile | null;
      const loaded = f?.jobs ?? [];
      this.jobs = recover(loaded, this.now());
      await this.persist(this.jobs);
      // Jobs the crash left unfinished need the owner's attention, so tell them.
      for (const j of this.jobs) {
        if (j.state === "needs_user" && loaded.find((l) => l.id === j.id)?.state !== "needs_user")
          this.onAttention(j);
      }
    } catch (err) {
      this.onError(err);
    }
    this.wake(0);
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }

  // Keeps jobs in step with the saved plans: new plans get jobs, edits move the time, removals cancel.
  async sync(plans: SavedPlan[]) {
    await this.exclusive(async () => {
      const now = this.now();
      let next = this.jobs.map((j) => ({ ...j }));
      const keep = new Set<string>();
      for (const p of plans) {
        const due = Date.parse(p.post.scheduledAt);
        for (const platform of p.post.platforms) {
          const id = `${p.id}:${platform}`;
          keep.add(id);
          if (Number.isNaN(due)) continue;
          const i = next.findIndex((j) => j.id === id);
          const fresh = () => createJobs(p.id, [platform], p.post.scheduledAt, now)[0]!;
          if (i < 0) {
            if (due > now.getTime()) next.push(fresh());
          } else if (next[i]!.state === "cancelled" && due > now.getTime()) {
            next[i] = fresh();
          } else if (next[i]!.state === "scheduled" && next[i]!.dueAt !== p.post.scheduledAt) {
            next[i] = { ...fresh(), id };
          }
        }
      }
      next = next.map((j) =>
        !keep.has(j.id) && j.state === "scheduled"
          ? {
              ...j,
              state: "cancelled",
              detail: "The plan was changed or deleted.",
              updatedAt: now.toISOString(),
            }
          : j,
      );
      await this.persist(next);
    });
    this.wake(0);
  }

  private async persist(jobs: Job[]) {
    this.jobs = jobs;
    await this.store.save({ version: 1, jobs } satisfies JobsFile);
    this.onPending(hasPendingWork(jobs));
  }

  private exclusive(fn: () => Promise<void>) {
    const run = this.running.then(fn);
    this.running = run.catch(() => undefined);
    return run;
  }

  // Re-checks after sleep, unlock or a clock change.
  wake(delayMs: number) {
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), delayMs);
  }

  private async run() {
    try {
      await this.exclusive(async () => {
        const before = new Map(this.jobs.map((j) => [j.id, j.state]));
        const after = await tick(this.jobs, this.now, this.runner, (j) => this.persist(j));
        for (const j of after) {
          const was = before.get(j.id);
          if (was !== j.state && ["needs_user", "missed", "failed"].includes(j.state)) this.onAttention(j);
        }
      });
    } catch (err) {
      // A failed save must not stop the loop; the next tick tries again.
      this.onError(err);
    } finally {
      const ms = nextWakeMs(this.jobs, this.now());
      // Capped so a clock change or sleep is noticed within 30 s.
      this.wake(Math.min(ms ?? 30_000, 30_000));
    }
  }
}
