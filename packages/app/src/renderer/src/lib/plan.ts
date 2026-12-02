import { planForDate } from "@streamhub/core/template";
import type { StreamPlan } from "@streamhub/core/types";
import type { AppConfig } from "../../../shared/config";

export const isoInZone = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Next stream that has not ended yet, looking at most a week ahead.
export function nextPlan(config: AppConfig, now: Date): StreamPlan | null {
  const today = isoInZone(now, config.template.timezone);
  for (let i = 0; i < 8; i++) {
    const iso = addDays(today, i);
    const plan = planForDate(config.template, iso, config.overrides[iso]);
    if (plan && plan.startAt.getTime() + plan.durationMin * 60_000 > now.getTime()) return plan;
  }
  return null;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const s = Math.floor(ms / 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase();
  const compound = s.match(/^(\d+)\s*h(?:ours?|rs?)?\s*(\d+)\s*m(?:in(?:ute)?s?)?$/);
  if (compound) return Number(compound[1]) * 60 + Number(compound[2]) || null;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const min = m[2]?.startsWith("h") ? n * 60 : n;
  return Number.isFinite(min) && min > 0 ? Math.round(min) : null;
}

export function formatDuration(min: number): string {
  if (min % 60 === 0) return `${min / 60} h`;
  return min > 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

const clock = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);

export const formatClock = (plan: StreamPlan) =>
  `${clock(plan.startAt, plan.timezone)} – ${clock(new Date(plan.startAt.getTime() + plan.durationMin * 60_000), plan.timezone)}`;

export const prepClock = (plan: StreamPlan, leadMin: number) =>
  clock(new Date(plan.startAt.getTime() - leadMin * 60_000), plan.timezone);

export const formatDateLine = (plan: StreamPlan) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: plan.timezone,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
    .format(plan.startAt)
    .replace(/^(\w+),?\s*/, "$1 · ");
