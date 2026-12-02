export type Status = "PASS" | "WARN" | "FAIL";
export interface CheckResult {
  name: string;
  status: Status;
  detail: string;
}

export interface HeadResult {
  status: number;
  date?: string;
}

// Everything the checks touch is injected, so the logic runs in tests without Electron or a network.
export interface SelfCheckDeps {
  versions: { app: string; electron: string; chrome: string; node: string; os: string };
  now(): Date;
  userDataWritable(): Promise<void>;
  atomicWriteRoundTrip(): Promise<void>;
  logWritable(): Promise<void>;
  safeStorageAvailable(): Promise<boolean>;
  notificationSupported(): boolean;
  head(url: string, timeoutMs: number): Promise<HeadResult>;
  // File text, or null when the file does not exist. Never called for secrets.json.
  readJsonText(file: "config.json" | "uploads.json" | "jobs.json"): Promise<string | null>;
  secretsFile(): Promise<{ exists: boolean; size: number }>;
  loginItemEnabled(): boolean;
  powerBlockRoundTrip(): boolean;
}

export const NETWORK_TARGETS = [
  "youtube.com",
  "twitch.tv",
  "kick.com",
  "x.com",
  "tiktok.com",
  "facebook.com",
  "instagram.com",
  "rumble.com",
] as const;

const NETWORK_TIMEOUT_MS = 5000;
const CLOCK_SKEW_WARN_MS = 120_000;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 120);

async function guard(name: string, fn: () => Promise<Omit<CheckResult, "name">>): Promise<CheckResult> {
  try {
    return { name, ...(await fn()) };
  } catch (e) {
    return { name, status: "FAIL", detail: msg(e) };
  }
}

// Counts only: top-level keys and the length of the one list each file holds. Never values.
function summarize(file: string, text: string): Omit<CheckResult, "name"> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { status: "FAIL", detail: "exists but is not valid JSON" };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { status: "FAIL", detail: "exists but is not a JSON object" };
  }
  const obj = data as Record<string, unknown>;
  const list = file === "uploads.json" ? "plans" : file === "jobs.json" ? "jobs" : null;
  const extra = list && Array.isArray(obj[list]) ? `, ${(obj[list] as unknown[]).length} ${list}` : "";
  return { status: "PASS", detail: `valid JSON, ${Object.keys(obj).length} top-level keys${extra}` };
}

export async function runSelfCheck(d: SelfCheckDeps): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  const add = async (name: string, fn: () => Promise<Omit<CheckResult, "name">>) =>
    void out.push(await guard(name, fn));

  const v = d.versions;
  out.push({
    name: "Versions",
    status: "PASS",
    detail: `StreamHub ${v.app}, Electron ${v.electron}, Chromium ${v.chrome}, Node ${v.node}, ${v.os}`,
  });

  await add("User data folder writable", async () => {
    await d.userDataWritable();
    return { status: "PASS", detail: "a test file could be created and removed" };
  });
  await add("Safe file write (temp file, flush, rename)", async () => {
    await d.atomicWriteRoundTrip();
    return { status: "PASS", detail: "write and rename worked" };
  });
  await add("Log file writable", async () => {
    await d.logWritable();
    return { status: "PASS", detail: "a line could be appended" };
  });
  await add("Secure storage (Windows DPAPI)", async () => {
    const ok = await d.safeStorageAvailable();
    return ok
      ? { status: "PASS", detail: "available (only the availability flag was read)" }
      : { status: "FAIL", detail: "not available: StreamHub refuses to store keys without it" };
  });
  await add("Notifications", async () => {
    return d.notificationSupported()
      ? { status: "PASS", detail: "supported" }
      : { status: "WARN", detail: "not supported: StreamHub cannot tell you when a post needs you" };
  });
  await add("Start with Windows", async () => ({
    status: "PASS",
    detail: d.loginItemEnabled() ? "on" : "off (turn it on in the app so scheduled posts survive a reboot)",
  }));
  await add("Keep PC awake while posts wait", async () => {
    return d.powerBlockRoundTrip()
      ? { status: "PASS", detail: "sleep block started and stopped" }
      : { status: "WARN", detail: "the sleep block did not start" };
  });

  for (const file of ["config.json", "uploads.json", "jobs.json"] as const) {
    await add(file, async () => {
      const text = await d.readJsonText(file);
      if (text === null) return { status: "PASS", detail: "not created yet (normal on a new install)" };
      return summarize(file, text);
    });
  }
  await add("secrets.json", async () => {
    const s = await d.secretsFile();
    return {
      status: "PASS",
      detail: s.exists ? `exists, ${s.size} bytes (contents are never read here)` : "not created yet",
    };
  });

  // Network and clock problems depend on the PC's connection, so they warn and never fail.
  const dates: number[] = [];
  const net = await Promise.all(
    NETWORK_TARGETS.map(async (host) => {
      const started = Date.now();
      try {
        const r = await d.head(`https://${host}/`, NETWORK_TIMEOUT_MS);
        if (r.date) {
          const t = Date.parse(r.date);
          if (!Number.isNaN(t)) dates.push(t);
        }
        return {
          name: `Network: ${host}`,
          status: "PASS",
          detail: `reachable (HTTP ${r.status}, ${Date.now() - started} ms)`,
        } satisfies CheckResult;
      } catch (e) {
        return {
          name: `Network: ${host}`,
          status: "WARN",
          detail: `not reachable: ${msg(e)}`,
        } satisfies CheckResult;
      }
    }),
  );
  await add("Clock", async () => {
    if (!dates.length) return { status: "WARN", detail: "no server time was available to compare" };
    const skew = Math.abs(d.now().getTime() - dates[0]!);
    return skew > CLOCK_SKEW_WARN_MS
      ? { status: "WARN", detail: `PC clock differs from server time by about ${Math.round(skew / 1000)} s` }
      : { status: "PASS", detail: `within ${Math.max(1, Math.round(skew / 1000))} s of server time` };
  });
  out.push(...net);
  return out;
}

export const summaryOf = (results: CheckResult[]) => ({
  pass: results.filter((r) => r.status === "PASS").length,
  warn: results.filter((r) => r.status === "WARN").length,
  fail: results.filter((r) => r.status === "FAIL").length,
});

// Replaces expanded paths with placeholders (longest first, either slash style, any case).
export function redactPaths(text: string, places: Array<[path: string, placeholder: string]>): string {
  let out = text;
  for (const [path, placeholder] of [...places].sort((a, b) => b[0].length - a[0].length)) {
    if (!path) continue;
    for (const variant of new Set([path, path.replace(/\\/g, "/"), path.replace(/\//g, "\\")])) {
      out = out.replace(new RegExp(variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), placeholder);
    }
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const reportFileName = (d: Date) =>
  `StreamHub-selfcheck-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.txt`;

export function formatReport(
  results: CheckResult[],
  d: Pick<SelfCheckDeps, "versions" | "now">,
  places: Array<[string, string]>,
): string {
  const s = summaryOf(results);
  const lines = [
    "StreamHub self-check report",
    `Created: ${d.now().toISOString()}`,
    `StreamHub ${d.versions.app} | Electron ${d.versions.electron} | ${d.versions.os}`,
    "",
    ...results.map((r) => `[${r.status}] ${r.name}: ${r.detail}`),
    "",
    `Summary: ${s.pass} passed, ${s.warn} warnings, ${s.fail} failed`,
    "No secrets included: no keys, tokens, file contents, titles or video paths.",
    "",
  ];
  return redactPaths(lines.join("\n"), places);
}
