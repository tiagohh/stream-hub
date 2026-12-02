import type { DailyTemplate, DayOverride } from "@streamhub/core/template";

export interface AppConfig {
  template: DailyTemplate;
  prepLeadMin: number;
  overrides: Record<string, DayOverride>;
}

export const defaultConfig = (timezone: string): AppConfig => ({
  template: {
    titlePattern: "Dev Stream – {weekday} · {topic}",
    topic: "Building a stream scheduler",
    description: "Daily dev stream. Questions welcome in chat.",
    time: "20:00",
    timezone,
    durationMin: 120,
    days: [1, 2, 3, 4, 5],
    tags: ["dev", "opensource"],
    categories: {},
    platforms: ["youtube", "twitch", "kick", "x", "rumble"],
  },
  prepLeadMin: 5,
  overrides: {},
});

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const KNOWN_PLATFORMS = ["youtube", "twitch", "kick", "x", "rumble"];

function validTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Returns a plain-English problem, or null when the config is safe to store.
// Unknown keys are rejected so a secret pasted into the wrong place cannot end up in config.json.
export function configProblem(c: unknown): string | null {
  if (!isObj(c)) return "The settings are not an object";
  const extra = Object.keys(c).filter((k) => !["template", "prepLeadMin", "overrides"].includes(k));
  if (extra.length) return `Unknown setting: ${extra[0]}`;
  const t = c.template;
  if (!isObj(t)) return "Template is missing";
  const str = (k: string, max: number) => typeof t[k] === "string" && (t[k] as string).length <= max;
  if (!str("titlePattern", 200) || !(t.titlePattern as string).trim()) return "Title pattern is invalid";
  if (!str("description", 5000)) return "Description is invalid";
  if (t.topic !== undefined && !str("topic", 200)) return "Topic is invalid";
  if (!str("time", 5) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time as string)) return "Time must be HH:MM";
  if (!str("timezone", 100) || !validTimezone(t.timezone as string)) return "Timezone is not valid";
  const d = t.durationMin;
  if (typeof d !== "number" || !Number.isFinite(d) || d < 1 || d > 1440)
    return "Duration must be 1–1440 minutes";
  if (
    !Array.isArray(t.days) ||
    t.days.length > 7 ||
    !t.days.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)
  )
    return "Days are invalid";
  if (
    !Array.isArray(t.tags) ||
    t.tags.length > 50 ||
    !t.tags.every((x) => typeof x === "string" && x.length <= 100)
  )
    return "Tags are invalid";
  if (!Array.isArray(t.platforms) || !t.platforms.every((p) => KNOWN_PLATFORMS.includes(p as string)))
    return "Platforms are invalid";
  if (!isObj(t.categories)) return "Categories are invalid";
  const p = c.prepLeadMin;
  if (typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1440) return "Prep lead time is invalid";
  if (!isObj(c.overrides) || Object.keys(c.overrides).length > 1000) return "Overrides are invalid";
  for (const [date, o] of Object.entries(c.overrides)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isObj(o)) return `Override ${date} is invalid`;
  }
  return null;
}
