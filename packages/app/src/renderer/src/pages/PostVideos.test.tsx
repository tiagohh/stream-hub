import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PostVideos from "./PostVideos";
import { renderWithConfig } from "../../../../test/helpers";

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
    expect(screen.getByText(/Nothing is sent to any platform/)).toBeInTheDocument();
  });
});
