import { describe, expect, it } from "vitest";
import { configProblem, defaultConfig } from "./config";

const ok = () => defaultConfig("America/New_York");
const withTemplate = (t: object) => ({ ...ok(), template: { ...ok().template, ...t } });

describe("configProblem", () => {
  it("accepts the default config", () => expect(configProblem(ok())).toBeNull());

  it.each([
    ["null", null],
    ["unknown top-level key (e.g. a pasted secret)", { ...ok(), KICK_CLIENT_SECRET: "x" }],
    ["bad time", withTemplate({ time: "25:00" })],
    ["bad timezone", withTemplate({ timezone: "Mars/Base" })],
    ["zero duration", withTemplate({ durationMin: 0 })],
    ["day out of range", withTemplate({ days: [7] })],
    ["unknown platform", withTemplate({ platforms: ["myspace"] })],
    ["bad override date", { ...ok(), overrides: { tomorrow: {} } }],
  ])("rejects %s", (_n, cfg) => expect(configProblem(cfg)).not.toBeNull());
});
