import { render } from "@testing-library/react";
import { vi } from "vitest";
import type { ReactElement } from "react";
import { ConfigProvider } from "../src/renderer/src/config";
import { defaultConfig, type AppConfig } from "../src/shared/config";

export const TZ = "Europe/Lisbon";

export function makeConfig(patch: Partial<AppConfig> = {}): AppConfig {
  return { ...defaultConfig(TZ), ...patch };
}

// Installs the preload bridge the renderer expects and renders inside the config provider.
export async function renderWithConfig(
  ui: ReactElement,
  stored: AppConfig | null = makeConfig(),
  bridge: Partial<NonNullable<Window["streamhub"]>> = {},
) {
  const saveConfig = vi.fn().mockResolvedValue(undefined);
  window.streamhub = {
    loadConfig: vi.fn().mockResolvedValue(stored),
    saveConfig,
    storageStatus: vi.fn().mockResolvedValue({ available: true, weak: false, backend: "os" }),
    loadUploads: vi.fn().mockResolvedValue(null),
    saveUploads: vi.fn().mockResolvedValue(undefined),
    listJobs: vi.fn().mockResolvedValue([]),
    getStartup: vi.fn().mockResolvedValue({ openAtLogin: false, executableWillLaunchAtLogin: false }),
    setStartup: vi.fn().mockResolvedValue({ openAtLogin: true, executableWillLaunchAtLogin: true }),
    youtubeStatus: vi.fn().mockResolvedValue({ state: "not_connected", connecting: false }),
    youtubeConnect: vi.fn().mockResolvedValue({ state: "connected", connecting: false }),
    youtubeDisconnect: vi.fn().mockResolvedValue({ state: "not_connected", connecting: false }),
    facebookStatus: vi.fn().mockResolvedValue({ state: "not_connected", connecting: false }),
    facebookConnect: vi.fn().mockResolvedValue({ state: "connected", connecting: false }),
    facebookDisconnect: vi.fn().mockResolvedValue({ state: "not_connected", connecting: false }),
    pickVideo: vi.fn().mockResolvedValue(null),
    secretsStatus: vi.fn().mockResolvedValue({}),
    secretsSet: vi.fn().mockResolvedValue(undefined),
    secretsClear: vi.fn().mockResolvedValue(undefined),
    secretsCopy: vi.fn().mockResolvedValue(true),
    secretsImportEnv: vi.fn().mockResolvedValue({ canceled: true, imported: [] }),
    ...bridge,
  };
  const utils = render(<ConfigProvider>{ui}</ConfigProvider>);
  await utils.findByRole("main");
  return { ...utils, saveConfig };
}
