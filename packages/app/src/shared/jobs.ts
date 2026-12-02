import type { Job } from "@streamhub/core/scheduler";
import { UPLOAD_PLATFORMS } from "@streamhub/core/uploads";

export interface JobsFile {
  version: 1;
  jobs: Job[];
}

const STATES = [
  "scheduled",
  "uploading",
  "on_platform",
  "publishing",
  "published",
  "needs_user",
  "missed",
  "failed",
  "cancelled",
];
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// Returns a plain-English problem, or null. Jobs hold no secrets and no file paths.
export function jobsProblem(c: unknown): string | null {
  if (!isObj(c) || c.version !== 1 || !Array.isArray(c.jobs) || c.jobs.length > 2000)
    return "The jobs file is invalid";
  for (const j of c.jobs) {
    if (!isObj(j) || typeof j.id !== "string" || typeof j.planId !== "string") return "A job is invalid";
    if (!STATES.includes(String(j.state)) || Number.isNaN(Date.parse(String(j.dueAt))))
      return "A job is invalid";
    if (!UPLOAD_PLATFORMS.includes(j.platform as never) || !["native", "timer"].includes(String(j.mode)))
      return "A job is invalid";
    if (typeof j.attempts !== "number" || typeof j.updatedAt !== "string") return "A job is invalid";
  }
  return null;
}
