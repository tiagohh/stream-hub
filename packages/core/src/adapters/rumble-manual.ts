import type { AdapterResult, PlatformAdapter, StreamPlan } from "../types";

// Rumble is manual assist. The only Rumble API we found evidence for is a read-only Live Stream API (a per-user key URL);
// no endpoint to create or schedule a stream was found, and the official docs could not be opened from our build
// environment (see docs/PLATFORMS.md). The ingest protocol is also unverified, so the server URL is whatever the user
// pastes from their Rumble dashboard.
export class RumbleManualAdapter implements PlatformAdapter {
  id = "rumble" as const;
  constructor(
    private streamKey?: string,
    private serverUrl?: string,
  ) {}

  private result(plan: StreamPlan): AdapterResult {
    return {
      platform: "rumble",
      status: "manual",
      fields: { title: "manual", description: "manual", startTime: "manual", thumbnail: "manual" },
      streamKey: this.streamKey,
      serverUrl: this.serverUrl,
      clipboard: `${plan.title}\n\n${plan.description}`,
      message: "Schedule on Rumble manually; title and description are ready to paste",
    };
  }

  async schedule(plan: StreamPlan) {
    return this.result(plan);
  }

  async apply(plan: StreamPlan) {
    return this.result(plan);
  }
}
