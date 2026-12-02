import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatClock,
  formatCountdown,
  formatDateLine,
  formatDuration,
  nextPlan,
  parseDuration,
  prepClock,
} from "./plan";
import { makeConfig } from "../../../../test/helpers";

// 2026-12-03 is a Thursday; Lisbon is UTC+0 in winter, so 20:00 local = 20:00Z.
const at = (iso: string) => new Date(iso);

afterEach(() => vi.useRealTimers());

describe("nextPlan", () => {
  it("returns today's stream before it starts", () => {
    const plan = nextPlan(makeConfig(), at("2026-12-03T10:00:00Z"));
    expect(plan?.id).toBe("2026-12-03");
    expect(plan?.startAt.toISOString()).toBe("2026-12-03T20:00:00.000Z");
  });

  it("still returns today's stream while it is live", () => {
    expect(nextPlan(makeConfig(), at("2026-12-03T21:00:00Z"))?.id).toBe("2026-12-03");
  });

  it("moves to the next day once the stream has ended", () => {
    expect(nextPlan(makeConfig(), at("2026-12-03T22:00:01Z"))?.id).toBe("2026-12-04");
  });

  it("skips weekends and lands on Monday", () => {
    expect(nextPlan(makeConfig(), at("2026-12-04T23:00:00Z"))?.id).toBe("2026-12-07");
  });

  it("honours a skipped day override", () => {
    const config = makeConfig({ overrides: { "2026-12-03": { skip: true } } });
    expect(nextPlan(config, at("2026-12-03T10:00:00Z"))?.id).toBe("2026-12-04");
  });

  it("applies a title override only to its date", () => {
    const config = makeConfig({ overrides: { "2026-12-03": { title: "Special" } } });
    expect(nextPlan(config, at("2026-12-03T10:00:00Z"))?.title).toBe("Special");
    expect(nextPlan(config, at("2026-12-04T10:00:00Z"))?.title).toContain("Friday");
  });

  it("returns null when no days are selected", () => {
    const base = makeConfig();
    const config = { ...base, template: { ...base.template, days: [] } };
    expect(nextPlan(config, at("2026-12-03T10:00:00Z"))).toBeNull();
  });

  it("uses the template timezone to decide what 'today' is", () => {
    const base = makeConfig();
    const config = { ...base, template: { ...base.template, timezone: "Pacific/Auckland" } };
    // 22:00Z Thursday is already Friday morning in Auckland.
    expect(nextPlan(config, at("2026-12-03T22:00:00Z"))?.id).toBe("2026-12-04");
  });
});

describe("formatCountdown", () => {
  it("pads hours, minutes and seconds", () => {
    expect(formatCountdown(3 * 3_600_000 + 42 * 60_000 + 10_000)).toBe("03:42:10");
  });
  it("never goes negative", () => {
    expect(formatCountdown(-5)).toBe("00:00:00");
  });
  it("drops sub-second remainders", () => {
    expect(formatCountdown(1_999)).toBe("00:00:01");
  });
});

describe("parseDuration / formatDuration", () => {
  it.each([
    ["2 h", 120],
    ["2h", 120],
    ["1.5 hours", 90],
    ["90 min", 90],
    ["45", 45],
    ["1 h 30 min", 90],
    ["1h30m", 90],
  ])("parses %s", (text, min) => expect(parseDuration(text)).toBe(min));

  it.each(["", "abc", "0", "-5", "2 days"])("rejects %j", (text) => expect(parseDuration(text)).toBeNull());

  it.each([
    [120, "2 h"],
    [90, "1 h 30 min"],
    [45, "45 min"],
  ])("formats %i minutes", (min, text) => expect(formatDuration(min)).toBe(text));

  it("round-trips", () => {
    for (const min of [30, 45, 60, 90, 120, 150]) expect(parseDuration(formatDuration(min))).toBe(min);
  });
});

describe("clock formatting", () => {
  const plan = nextPlan(makeConfig(), at("2026-12-03T10:00:00Z"))!;
  it("shows the start–end window in the plan's timezone", () => {
    expect(formatClock(plan)).toBe("20:00 – 22:00");
  });
  it("subtracts the prep lead time", () => {
    expect(prepClock(plan, 5)).toBe("19:55");
  });
  it("formats the date line", () => {
    expect(formatDateLine(plan)).toBe("Thursday · 3 Dec 2026");
  });
});
