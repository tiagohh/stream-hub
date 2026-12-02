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
export async function renderWithConfig(ui: ReactElement, stored: AppConfig | null = makeConfig()) {
  const saveConfig = vi.fn().mockResolvedValue(undefined);
  window.streamhub = { loadConfig: vi.fn().mockResolvedValue(stored), saveConfig };
  const utils = render(<ConfigProvider>{ui}</ConfigProvider>);
  await utils.findByRole("main");
  return { ...utils, saveConfig };
}
