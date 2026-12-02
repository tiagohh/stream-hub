import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { defaultConfig, type AppConfig } from "../../shared/config";

interface YouTubeBridgeStatus {
  state: "connected" | "not_connected" | "unavailable";
  connecting: boolean;
}

declare global {
  interface Window {
    streamhub?: {
      loadConfig(): Promise<unknown | null>;
      saveConfig(config: unknown): Promise<void>;
      storageStatus(): Promise<{ available: boolean; weak: boolean; backend: string }>;
      loadUploads(): Promise<unknown | null>;
      saveUploads(value: unknown): Promise<void>;
      listJobs(): Promise<unknown[]>;
      youtubeStatus(): Promise<YouTubeBridgeStatus>;
      youtubeConnect(): Promise<YouTubeBridgeStatus>;
      youtubeDisconnect(): Promise<YouTubeBridgeStatus>;
      facebookStatus(): Promise<YouTubeBridgeStatus>;
      facebookConnect(): Promise<YouTubeBridgeStatus>;
      facebookDisconnect(): Promise<YouTubeBridgeStatus>;
      getStartup(): Promise<{ openAtLogin: boolean; executableWillLaunchAtLogin: boolean }>;
      setStartup(on: boolean): Promise<{ openAtLogin: boolean; executableWillLaunchAtLogin: boolean }>;
      pickVideo(): Promise<{ id: string; name: string; size: number } | null>;
      secretsStatus(): Promise<Record<string, boolean>>;
      secretsSet(values: Record<string, string>): Promise<void>;
      secretsClear(name: string): Promise<void>;
      secretsCopy(name: string): Promise<boolean>;
      secretsImportEnv(): Promise<{ canceled: boolean; imported: string[] }>;
    };
  }
}

const systemTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

interface Ctx {
  config: AppConfig;
  save(next: AppConfig): Promise<void>;
}
const ConfigCtx = createContext<Ctx | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);

  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    (async () => {
      const base = defaultConfig(systemTz());
      try {
        const stored = (await window.streamhub?.loadConfig()) as Partial<AppConfig> | null;
        // Merge so configs saved by older versions still get new default fields.
        setConfig(stored ? { ...base, ...stored, template: { ...base.template, ...stored.template } } : base);
      } catch {
        setLoadError(true);
        setConfig(base);
      }
    })();
  }, []);

  if (!config) return null;
  const save = async (next: AppConfig) => {
    setConfig(next);
    await window.streamhub?.saveConfig(next);
  };
  return (
    <ConfigCtx.Provider value={{ config, save }}>
      {children}
      {loadError && (
        <div
          className="callout err"
          role="alert"
          style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 50 }}
        >
          <b>Your saved settings could not be read.</b>
          StreamHub started with default settings. Saving will replace the unreadable file.
        </div>
      )}
    </ConfigCtx.Provider>
  );
}

export const useConfig = () => useContext(ConfigCtx)!;
