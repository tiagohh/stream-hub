import type { AdapterResult, PlatformAdapter, PlatformId, StreamPlan } from "./types";

export type Phase = "schedule" | "apply";

// Runs every selected platform independently so one failure never blocks the others.
export async function runPlan(
  adapters: Partial<Record<PlatformId, PlatformAdapter>>,
  plan: StreamPlan,
  phase: Phase,
): Promise<AdapterResult[]> {
  return Promise.all(
    plan.platforms.map(async (platform): Promise<AdapterResult> => {
      const adapter = adapters[platform];
      if (!adapter) return { platform, status: "error", fields: {}, message: "Platform not connected" };
      try {
        return await adapter[phase](plan);
      } catch (e) {
        return { platform, status: "error", fields: {}, message: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
}
