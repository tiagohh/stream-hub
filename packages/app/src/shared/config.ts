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
