import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PostVideos from "./PostVideos";
import { renderWithConfig } from "../../../../test/helpers";

describe("PostVideos YouTube warning", () => {
  const status = (state: string) => vi.fn().mockResolvedValue({ state, connecting: false });

  it("tells the user to add the client ID when it is missing, not just 'not connected'", async () => {
    await renderWithConfig(<PostVideos />, undefined, { youtubeStatus: status("not_connected") });
    expect(await screen.findByText("YouTube needs a Google client ID")).toBeInTheDocument();
    expect(screen.getByText(/Add your Google client ID on the Accounts page/)).toBeInTheDocument();
    expect(screen.queryByText("YouTube is not connected")).not.toBeInTheDocument();
  });

  it("offers a real Open Accounts button that works from the keyboard", async () => {
    const onOpenAccounts = vi.fn();
    await renderWithConfig(<PostVideos onOpenAccounts={onOpenAccounts} />, undefined, {
      youtubeStatus: status("not_connected"),
    });
    const btn = await screen.findByRole("button", { name: "Open Accounts" });
    btn.focus();
    await userEvent.keyboard("{Enter}");
    expect(onOpenAccounts).toHaveBeenCalledTimes(1);
  });

  it("warns when YouTube is selected but not connected", async () => {
    await renderWithConfig(<PostVideos />, undefined, {
      youtubeStatus: status("not_connected"),
      secretsStatus: vi.fn().mockResolvedValue({ GOOGLE_CLIENT_ID: true }),
    });
    expect(await screen.findByText("YouTube is not connected")).toBeInTheDocument();
  });

  it("explains when the secret store is unavailable", async () => {
    await renderWithConfig(<PostVideos />, undefined, { youtubeStatus: status("unavailable") });
    expect(await screen.findByText(/secure storage is unavailable/)).toBeInTheDocument();
  });

  it("does not warn when connected", async () => {
    await renderWithConfig(<PostVideos />, undefined, { youtubeStatus: status("connected") });
    await waitFor(() => expect(window.streamhub!.youtubeStatus).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("YouTube is not connected")).not.toBeInTheDocument();
  });
});

describe("PostVideos", () => {
  it("reuses the shared title for each chosen platform and keeps path out of the UI", async () => {
    const pickVideo = vi.fn().mockResolvedValue({ id: "1", name: "clip.mp4", size: 5 * 1024 * 1024 });
    await renderWithConfig(<PostVideos />, undefined, { pickVideo });
    await userEvent.click(screen.getByRole("button", { name: "Choose video" }));
    expect(await screen.findByText(/clip\.mp4 · 5\.0 MB/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Shared title"), "Hello");
    await userEvent.click(screen.getByLabelText(/Instagram/));
    expect(screen.getByLabelText("Caption")).toHaveValue("Hello");
    expect(screen.getAllByText(/Platform schedules it/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/must be running/).length).toBeGreaterThan(0);
  });

  it("blocks a platform with no video or time but still allows saving the plan", async () => {
    const saveUploads = vi.fn().mockResolvedValue(undefined);
    await renderWithConfig(<PostVideos />, undefined, { saveUploads });
    await userEvent.type(screen.getByLabelText("Shared title"), "Plan A");
    expect(screen.getByText("Choose a video first.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save plan" }));
    await waitFor(() => expect(saveUploads).toHaveBeenCalledTimes(1));
    expect(saveUploads.mock.calls[0][0].plans[0].post.title).toBe("Plan A");
    expect(await screen.findByText("Plan saved on this PC")).toBeInTheDocument();
  });

  it("says nothing is sent to platforms yet", async () => {
    await renderWithConfig(<PostVideos />);
    expect(screen.getByText(/Nothing is sent to any\s+platform/)).toBeInTheDocument();
  });

  it("shows job status in words and never Posted for a job that needs the user", async () => {
    const job = (platform: string, state: string, detail?: string) => ({
      id: `p:${platform}`,
      planId: "p",
      platform,
      mode: "timer",
      dueAt: "2026-12-05T18:00:00Z",
      state,
      attempts: 1,
      detail,
      updatedAt: "2026-12-05T10:00:00Z",
    });
    const listJobs = vi
      .fn()
      .mockResolvedValue([job("tiktok", "needs_user", "Could not send"), job("instagram", "scheduled")]);
    const setStartup = vi.fn().mockResolvedValue({ openAtLogin: true, executableWillLaunchAtLogin: true });
    await renderWithConfig(<PostVideos />, undefined, { listJobs, setStartup });
    expect(await screen.findByText(/Needs you/)).toBeInTheDocument();
    expect(screen.getByText(/Waiting/)).toBeInTheDocument();
    expect(screen.queryByText(/Posted/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Turn on" }));
    expect(setStartup).toHaveBeenCalledWith(true);
  });
});

describe("PostVideos Facebook warning", () => {
  const status = (state: string) => vi.fn().mockResolvedValue({ state, connecting: false });
  const pickFacebook = async () => userEvent.click(await screen.findByRole("checkbox", { name: /Facebook/ }));

  it("is silent until Facebook is chosen, then says what is missing in plain words", async () => {
    await renderWithConfig(<PostVideos />, undefined, { facebookStatus: status("not_connected") });
    await waitFor(() => expect(window.streamhub!.facebookStatus).toHaveBeenCalled());
    expect(screen.queryByText("Facebook needs a Meta App ID")).not.toBeInTheDocument();
    await pickFacebook();
    expect(await screen.findByText("Facebook needs a Meta App ID")).toBeInTheDocument();
  });

  it("says Facebook is not connected when the IDs are saved", async () => {
    await renderWithConfig(<PostVideos />, undefined, {
      facebookStatus: status("not_connected"),
      secretsStatus: vi.fn().mockResolvedValue({ META_APP_ID: true, META_PAGE_ID: true }),
    });
    await pickFacebook();
    expect(await screen.findByText("Facebook is not connected")).toBeInTheDocument();
  });

  it("explains an unavailable secret store", async () => {
    await renderWithConfig(<PostVideos />, undefined, { facebookStatus: status("unavailable") });
    await pickFacebook();
    expect(await screen.findByText(/cannot check Facebook/)).toBeInTheDocument();
  });

  it("does not warn when connected", async () => {
    await renderWithConfig(<PostVideos />, undefined, { facebookStatus: status("connected") });
    await pickFacebook();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Facebook is not connected")).not.toBeInTheDocument();
  });
});

describe("PostVideos Facebook check failure", () => {
  it("says StreamHub couldn't check, shows a redacted error and offers Retry and Open Accounts", async () => {
    await renderWithConfig(<PostVideos />, undefined, {
      facebookStatus: vi.fn().mockRejectedValue(new Error("down access_token=SECRET123")),
    });
    await userEvent.click(await screen.findByRole("checkbox", { name: /Facebook/ }));
    expect(await screen.findByText("StreamHub couldn't check Facebook")).toBeInTheDocument();
    for (const a of screen.getAllByRole("alert")) expect(a).not.toHaveTextContent("SECRET123");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Open Accounts" }).length).toBeGreaterThan(0);
  });
});
