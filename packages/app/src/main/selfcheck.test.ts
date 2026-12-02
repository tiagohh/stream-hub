import { describe, expect, it } from "vitest";
import {
  NETWORK_TARGETS,
  formatReport,
  redactPaths,
  reportFileName,
  runSelfCheck,
  summaryOf,
  type SelfCheckDeps,
} from "./selfcheck";

const NOW = new Date("2026-12-05T18:00:00Z");
const SECRET_TITLE = "My private episode title";
const SECRET_TOKEN = "ya29.A0AfH6SMBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
const USER_DATA = "C:\\Users\\jane.doe\\AppData\\Roaming\\StreamHub";

function deps(patch: Partial<SelfCheckDeps> = {}): SelfCheckDeps {
  return {
    versions: { app: "0.4.0", electron: "45.5.0", chrome: "140", node: "24", os: "Windows 11 10.0.26100" },
    now: () => NOW,
    userDataWritable: async () => {},
    atomicWriteRoundTrip: async () => {},
    logWritable: async () => {},
    safeStorageAvailable: async () => true,
    notificationSupported: () => true,
    head: async () => ({ status: 200, date: NOW.toUTCString() }),
    readJsonText: async (f) =>
      f === "config.json"
        ? JSON.stringify({ template: { titlePattern: SECRET_TITLE }, prepLeadMin: 5, overrides: {} })
        : f === "uploads.json"
          ? JSON.stringify({
              version: 1,
              plans: [{ post: { title: SECRET_TITLE }, file: { name: "C:\\v\\a.mp4" } }],
            })
          : JSON.stringify({ version: 1, jobs: [{ remoteId: SECRET_TOKEN }, { detail: SECRET_TOKEN }] }),
    secretsFile: async () => ({ exists: true, size: 321 }),
    loginItemEnabled: () => false,
    powerBlockRoundTrip: () => true,
    ...patch,
  };
}
const find = (r: Awaited<ReturnType<typeof runSelfCheck>>, name: string) => r.find((x) => x.name === name)!;

describe("runSelfCheck", () => {
  it("passes on a healthy PC and reports counts only", async () => {
    const r = await runSelfCheck(deps());
    expect(summaryOf(r)).toEqual({ pass: r.length, warn: 0, fail: 0 });
    expect(find(r, "uploads.json").detail).toContain("1 plans");
    expect(find(r, "jobs.json").detail).toContain("2 jobs");
    expect(r.filter((x) => x.name.startsWith("Network:"))).toHaveLength(NETWORK_TARGETS.length);
  });

  it("fails on local problems", async () => {
    const r = await runSelfCheck(
      deps({
        userDataWritable: async () => Promise.reject(new Error("EACCES")),
        safeStorageAvailable: async () => false,
        readJsonText: async () => "{broken",
      }),
    );
    expect(find(r, "User data folder writable").status).toBe("FAIL");
    expect(find(r, "Secure storage (Windows DPAPI)").status).toBe("FAIL");
    expect(find(r, "config.json").status).toBe("FAIL");
  });

  it("only warns when the network is down, and never touches secrets.json contents", async () => {
    const r = await runSelfCheck(deps({ head: async () => Promise.reject(new Error("timeout")) }));
    expect(r.filter((x) => x.name.startsWith("Network:")).every((x) => x.status === "WARN")).toBe(true);
    expect(find(r, "Clock").status).toBe("WARN");
    expect(summaryOf(r).fail).toBe(0);
  });

  it("warns when the PC clock is far from server time", async () => {
    const r = await runSelfCheck(deps({ now: () => new Date(NOW.getTime() + 600_000) }));
    expect(find(r, "Clock").status).toBe("WARN");
  });

  it("treats a missing file as normal on a new install", async () => {
    const r = await runSelfCheck(
      deps({ readJsonText: async () => null, secretsFile: async () => ({ exists: false, size: 0 }) }),
    );
    expect(find(r, "config.json").status).toBe("PASS");
    expect(find(r, "secrets.json").detail).toContain("not created");
  });
});

describe("report", () => {
  // Patterns that would mean a secret, a title or an expanded user path leaked into the report.
  const DENY: Array<[string, RegExp]> = [
    ["bearer token", /bearer\s+[a-z0-9._-]{10,}/i],
    ["google token", /ya29\.[\w-]+/],
    ["google api key", /AIza[\w-]{20,}/],
    ["jwt", /eyJ[\w-]{10,}\.[\w-]{10,}/],
    ["long base64", /[A-Za-z0-9+/]{40,}={0,2}/],
    ["client secret", /client_secret|stream[_ ]?key\s*[:=]/i],
    ["expanded user path", /[A-Z]:\\Users\\[^\\\s]+/i],
    ["video path", /\.(mp4|mov|mkv|webm|avi)\b/i],
    ["planted title", new RegExp(SECRET_TITLE, "i")],
    ["planted token", new RegExp(SECRET_TOKEN.slice(0, 12))],
  ];

  async function report(patch: Partial<SelfCheckDeps> = {}) {
    const d = deps(patch);
    const places: Array<[string, string]> = [
      [USER_DATA, "%APPDATA%\\StreamHub"],
      ["C:\\Users\\jane.doe", "%USERPROFILE%"],
    ];
    return formatReport(await runSelfCheck(d), d, places);
  }

  it("contains no secret-like content even when the data files are full of it", async () => {
    const text = await report();
    for (const [name, re] of DENY) expect(text, name).not.toMatch(re);
    expect(text).toContain("No secrets included");
    expect(text).toMatch(/Summary: \d+ passed, 0 warnings, 0 failed/);
  });

  it("stays clean when a failure message carries a path", async () => {
    const text = await report({
      userDataWritable: async () => Promise.reject(new Error(`EACCES: ${USER_DATA}\\x.tmp`)),
    });
    expect(text).toContain("%APPDATA%\\StreamHub");
    expect(text).not.toMatch(/jane\.doe/i);
  });

  it("replaces expanded paths with placeholders, longest match first, either slash style", () => {
    const places: Array<[string, string]> = [
      ["C:\\Users\\jane", "%USERPROFILE%"],
      ["C:\\Users\\jane\\AppData\\Roaming", "%APPDATA%"],
    ];
    expect(redactPaths("C:/Users/jane/AppData/Roaming/StreamHub and c:\\users\\JANE\\x", places)).toBe(
      "%APPDATA%/StreamHub and %USERPROFILE%\\x",
    );
  });

  it("names the file with local date and time", () => {
    expect(reportFileName(new Date(2026, 11, 5, 8, 7))).toBe("StreamHub-selfcheck-20261205-0807.txt");
  });
});
