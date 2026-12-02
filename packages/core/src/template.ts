import type { PlatformId, StreamPlan, Thumbnail } from "./types";

export interface DailyTemplate {
  titlePattern: string; // supports {date}, {weekday} and {topic}
  topic?: string;
  description: string;
  time: string; // HH:MM local time in `timezone`
  timezone: string;
  durationMin: number;
  days: number[]; // 0 = Sunday ... 6 = Saturday
  tags: string[];
  categories: Partial<Record<PlatformId, string>>;
  platforms: PlatformId[];
  thumbnail?: Thumbnail;
  privacy?: StreamPlan["privacy"];
}

export interface DayOverride {
  title?: string;
  topic?: string;
  description?: string;
  thumbnail?: Thumbnail;
  skip?: boolean;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function tzOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

// Converts a wall-clock time in a timezone to the matching UTC instant (DST-safe via a second pass).
export function zonedToUtc(dateISO: string, time: string, timeZone: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - tzOffsetMs(guess, timeZone);
  return new Date(guess - tzOffsetMs(first, timeZone));
}

export function planForDate(
  template: DailyTemplate,
  dateISO: string,
  override: DayOverride = {},
): StreamPlan | null {
  const weekday = new Date(`${dateISO}T00:00:00Z`).getUTCDay();
  if (override.skip || !template.days.includes(weekday)) return null;
  const title = (override.title ?? template.titlePattern)
    .replaceAll("{date}", dateISO)
    .replaceAll("{weekday}", WEEKDAYS[weekday])
    .replaceAll("{topic}", override.topic ?? template.topic ?? "");
  return {
    id: dateISO,
    title,
    description: override.description ?? template.description,
    startAt: zonedToUtc(dateISO, template.time, template.timezone),
    durationMin: template.durationMin,
    timezone: template.timezone,
    tags: template.tags,
    thumbnail: override.thumbnail ?? template.thumbnail,
    categories: template.categories,
    platforms: template.platforms,
    privacy: template.privacy,
  };
}
