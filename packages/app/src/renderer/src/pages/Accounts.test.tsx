import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Accounts from "./Accounts";
import { renderWithConfig } from "../../../../test/helpers";

describe("Accounts", () => {
  it("saves a typed value through the bridge and clears the input", async () => {
    await renderWithConfig(<Accounts />);
    const input = screen.getByLabelText("Kick client ID");
    await userEvent.type(input, "abc123");
    fireEvent.click(screen.getByRole("button", { name: "Save Kick client ID" }));
    await waitFor(() =>
      expect(window.streamhub!.secretsSet).toHaveBeenCalledWith({ KICK_CLIENT_ID: "abc123" }),
    );
    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("shows Saved with Copy and Clear, and never shows the value", async () => {
    await renderWithConfig(<Accounts />);
    window.streamhub!.secretsStatus = vi.fn().mockResolvedValue({ X_STREAM_KEY: true });
    fireEvent.click(screen.getByRole("button", { name: /Choose file/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Copy X stream key" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Clear X stream key" })).toBeInTheDocument();
    expect(screen.getByLabelText("X stream key")).toHaveValue("");
  });

  it("marks login and not-yet-used fields as coming next", async () => {
    await renderWithConfig(<Accounts />);
    expect(screen.getAllByRole("button", { name: "Connect" })).toHaveLength(5);
    screen.getAllByRole("button", { name: "Connect" }).forEach((b) => expect(b).toBeDisabled());
    expect(screen.getAllByText("Used when login arrives").length).toBeGreaterThan(0);
  });

  it("blocks saving and says why when the PC cannot protect values", async () => {
    await renderWithConfig(<Accounts />);
    window.streamhub!.storageStatus = vi
      .fn()
      .mockResolvedValue({ available: false, weak: true, backend: "os" });
    fireEvent.click(screen.getByRole("button", { name: /Choose file/ }));
    expect(await screen.findByText("This PC cannot protect saved values")).toBeInTheDocument();
  });
});
