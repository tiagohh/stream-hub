import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import Tonight from "./Tonight";
import { makeConfig, renderWithConfig } from "../../../../test/helpers";

afterEach(() => vi.useRealTimers());
const freezeAt = (iso: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(iso) });

describe("Tonight", () => {
  it("shows the countdown and plan details for today's stream", async () => {
    freezeAt("2026-12-03T16:17:50Z");
    await renderWithConfig(<Tonight />);
    expect(screen.getByRole("heading", { name: "Tonight's stream" })).toBeInTheDocument();
    expect(screen.getByText("03:42:10")).toBeInTheDocument();
    expect(screen.getByText("Thursday · 3 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("20:00 – 22:00")).toBeInTheDocument();
    expect(screen.getByText(/Prep runs automatically at 19:55/)).toBeInTheDocument();
    expect(screen.getByLabelText("Stream title")).toHaveValue(
      "Dev Stream – Thursday · Building a stream scheduler",
    );
  });

  it("labels a future-day stream as the next stream", async () => {
    freezeAt("2026-12-05T10:00:00Z");
    await renderWithConfig(<Tonight />);
    expect(screen.getByRole("heading", { name: "Next stream" })).toBeInTheDocument();
    expect(screen.getByText("Monday · 7 Dec 2026")).toBeInTheDocument();
  });

  it("switches to 'live since' after the start time", async () => {
    freezeAt("2026-12-03T20:30:00Z");
    await renderWithConfig(<Tonight />);
    expect(screen.getByText("Live since")).toBeInTheDocument();
    expect(screen.getByText("00:30:00")).toBeInTheDocument();
  });

  it("saves an edited title as an override for that day only", async () => {
    freezeAt("2026-12-03T10:00:00Z");
    const { saveConfig } = await renderWithConfig(<Tonight />);
    const input = screen.getByLabelText("Stream title");
    fireEvent.change(input, { target: { value: "Special episode" } });
    fireEvent.blur(input);
    expect(saveConfig).toHaveBeenCalledTimes(1);
    expect(saveConfig.mock.calls[0][0].overrides).toEqual({ "2026-12-03": { title: "Special episode" } });
  });

  it("does not save when the title is unchanged", async () => {
    freezeAt("2026-12-03T10:00:00Z");
    const { saveConfig } = await renderWithConfig(<Tonight />);
    fireEvent.blur(screen.getByLabelText("Stream title"));
    expect(saveConfig).not.toHaveBeenCalled();
  });

  it("shows an empty state when no days are enabled", async () => {
    freezeAt("2026-12-03T10:00:00Z");
    const base = makeConfig();
    await renderWithConfig(<Tonight />, { ...base, template: { ...base.template, days: [] } });
    expect(screen.getByRole("heading", { name: "No upcoming stream" })).toBeInTheDocument();
  });
});
