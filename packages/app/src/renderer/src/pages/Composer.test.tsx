import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Composer from "./Composer";
import { renderWithConfig } from "../../../../test/helpers";

afterEach(() => vi.useRealTimers());

describe("Composer", () => {
  it("shows the stored template", async () => {
    await renderWithConfig(<Composer />);
    expect(screen.getByDisplayValue("Dev Stream – {weekday} · {topic}")).toBeInTheDocument();
    expect(screen.getByDisplayValue("2 h")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mon" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Sat" })).toHaveAttribute("aria-pressed", "false");
  });

  it("expands variables in the live preview and counts characters", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T10:00:00Z") });
    await renderWithConfig(<Composer />);
    const title = "Dev Stream – Thursday · Building a stream scheduler";
    expect(screen.getAllByText(title)).toHaveLength(4);
    expect(screen.getByText(`Title ${title.length}/100`)).toBeInTheDocument();
  });

  it("flags titles over the YouTube limit", async () => {
    await renderWithConfig(<Composer />);
    fireEvent.change(screen.getByLabelText("Title pattern"), { target: { value: "x".repeat(101) } });
    expect(screen.getByText("Title 101/100")).toHaveClass("err");
    expect(screen.getByText("Title 101/140")).toHaveClass("ok");
  });

  it("disables saving for an invalid time and re-enables when fixed", async () => {
    await renderWithConfig(<Composer />);
    const save = screen.getByRole("button", { name: "Save template" });
    const time = screen.getByLabelText(/^Start/);
    fireEvent.change(time, { target: { value: "25:99" } });
    expect(save).toBeDisabled();
    fireEvent.change(time, { target: { value: "21:30" } });
    expect(save).toBeEnabled();
  });

  it("disables saving when no day is selected", async () => {
    const user = userEvent.setup();
    await renderWithConfig(<Composer />);
    for (const d of ["Mon", "Tue", "Wed", "Thu", "Fri"])
      await user.click(screen.getByRole("button", { name: d }));
    expect(screen.getByRole("button", { name: "Save template" })).toBeDisabled();
  });

  it("saves parsed values", async () => {
    const user = userEvent.setup();
    const { saveConfig } = await renderWithConfig(<Composer />);
    fireEvent.change(screen.getByLabelText(/^Start/), { target: { value: "21:30" } });
    fireEvent.change(screen.getByLabelText("Duration"), { target: { value: "90 min" } });
    await user.click(screen.getByRole("button", { name: "Sat" }));
    await user.click(screen.getByRole("button", { name: "Save template" }));

    expect(saveConfig).toHaveBeenCalledTimes(1);
    const saved = saveConfig.mock.calls[0][0];
    expect(saved.template).toMatchObject({ time: "21:30", durationMin: 90 });
    expect(saved.template.days).toContain(6);
    expect(await screen.findByText("Template saved")).toBeInTheDocument();
  });
});
