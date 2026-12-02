export type PlatformId = "youtube" | "twitch" | "kick" | "x" | "rumble";

export interface Thumbnail {
  data: Uint8Array;
  mimeType: "image/png" | "image/jpeg";
}

export interface StreamPlan {
  id: string;
  title: string;
  description: string;
  startAt: Date;
  durationMin: number;
  timezone: string;
  tags: string[];
  thumbnail?: Thumbnail;
  // Platform-specific category ids (YouTube categoryId, Twitch game_id, Kick category_id)
  categories: Partial<Record<PlatformId, string>>;
  platforms: PlatformId[];
  privacy?: "public" | "unlisted" | "private";
}

export type FieldStatus = "ok" | "unsupported" | "deferred" | "manual" | "error";

export interface AdapterResult {
  platform: PlatformId;
  status: "scheduled" | "applied" | "deferred" | "manual" | "error";
  fields: Record<string, FieldStatus>;
  ref?: string;
  streamKey?: string;
  // Ingest server URL when the platform needs one in OBS (only filled for manual platforms).
  serverUrl?: string;
  message?: string;
  clipboard?: string;
}

export interface PlatformAdapter {
  id: PlatformId;
  // Create the event natively where the platform supports it.
  schedule(plan: StreamPlan): Promise<AdapterResult>;
  // Push metadata shortly before the stream starts (Twitch, Kick, manual X).
  apply(plan: StreamPlan): Promise<AdapterResult>;
}
