import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import Composer from "./pages/Composer";
import { renderWithConfig } from "../../../test/helpers";

describe("ConfigProvider", () => {
  it("shows the screen with default settings and an error banner when config:load fails", async () => {
    await renderWithConfig(<Composer />, null, {
      loadConfig: vi.fn().mockRejectedValue(new Error("EACCES")),
    });
    expect(screen.getByRole("alert")).toHaveTextContent("saved settings could not be read");
    expect(screen.getByDisplayValue("Dev Stream – {weekday} · {topic}")).toBeInTheDocument();
  });

  it("shows no banner when loading works", async () => {
    await renderWithConfig(<Composer />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
