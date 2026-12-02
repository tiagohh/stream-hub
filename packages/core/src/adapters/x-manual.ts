import type { AdapterResult, PlatformAdapter, StreamPlan } from "../types";

// X access is TBD (the plan requirement for the Livestream API is unverified), so this adapter assists a manual flow:
// the persistent stream key is stored once and the title/description are handed over as clipboard text.
export class XManualAdapter implements PlatformAdapter {
  id = "x" as const;
  constructor(private streamKey?: string) {}

  private result(plan: StreamPlan): AdapterResult {
    return {
      platform: "x",
      status: "manual",
      fields: { title: "manual", description: "manual", startTime: "manual", thumbnail: "manual" },
      streamKey: this.streamKey,
      clipboard: `${plan.title}\n\n${plan.description}`,
      message: "Schedule on X manually; title and description are ready to paste",
    };
  }

  async schedule(plan: StreamPlan) {
    return this.result(plan);
  }

  async apply(plan: StreamPlan) {
    return this.result(plan);
  }
}
