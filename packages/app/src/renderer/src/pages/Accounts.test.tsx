import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Accounts from "./Accounts";
import { renderWithConfig } from "../../../../test/helpers";

describe("Accounts YouTube", () => {
  const status = (state: string) => vi.fn().mockResolvedValue({ state, connecting: false });
  const withClient = vi.fn().mockResolvedValue({ GOOGLE_CLIENT_ID: true });

  it("says Not connected and connects through the bridge", async () => {
    const youtubeConnect = status("connected");
    await renderWithConfig(<Accounts />, undefined, {
      youtubeStatus: status("not_connected"),
      youtubeConnect,
      secretsStatus: withClient,
    });
    expect(await screen.findByText("Not connected")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Connect YouTube" }));
    expect(youtubeConnect).toHaveBeenCalledTimes(1);
  });

  it("says Connected and disconnects locally, noting Google is not revoked", async () => {
    const youtubeDisconnect = status("not_connected");
    await renderWithConfig(<Accounts />, undefined, {
      youtubeStatus: status("connected"),
      youtubeDisconnect,
    });
    expect(await screen.findByText("Connected")).toBeInTheDocument();
    expect(screen.getByText(/not revoked at Google/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Disconnect YouTube" }));
    expect(youtubeDisconnect).toHaveBeenCalledTimes(1);
  });

  it("says Secret store unavailable and blocks connecting", async () => {
    await renderWithConfig(<Accounts />, undefined, { youtubeStatus: status("unavailable") });
    expect(await screen.findByText("Secret store unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect YouTube" })).toBeDisabled();
  });

  it("says Client ID missing and blocks connecting", async () => {
    await renderWithConfig(<Accounts />, undefined, { youtubeStatus: status("not_connected") });
    expect(await screen.findByText("Client ID missing")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect YouTube" })).toBeDisabled();
  });

  it("adds a next step when the error text is vague", async () => {
    const youtubeConnect = vi
      .fn()
      .mockRejectedValue(new Error("Error invoking remote method 'youtube:connect': Error: Failed"));
    await renderWithConfig(<Accounts />, undefined, {
      youtubeStatus: status("not_connected"),
      youtubeConnect,
      secretsStatus: withClient,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Connect YouTube" }));
    expect(
      await screen.findByText(/Check your internet connection and your Google client ID/),
    ).toBeInTheDocument();
  });

  it("shows a failed connect in plain words without the IPC prefix", async () => {
    const youtubeConnect = vi
      .fn()
      .mockRejectedValue(
        new Error("Error invoking remote method 'youtube:connect': Error: Sign-in timed out."),
      );
    await renderWithConfig(<Accounts />, undefined, {
      youtubeStatus: status("not_connected"),
      youtubeConnect,
      secretsStatus: withClient,
    });
    await userEvent.click(await screen.findByRole("button", { name: "Connect YouTube" }));
    expect(await screen.findByText("Sign-in timed out.")).toBeInTheDocument();
  });
});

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
    expect(screen.getAllByRole("button", { name: "Connect" })).toHaveLength(4);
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
