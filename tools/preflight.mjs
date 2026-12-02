#!/usr/bin/env node
// Preflight for start.bat / install.bat. Prints [OK]/[WARN]/[FAIL] lines; exit 1 on any FAIL.
// Never prints .env or environment variables.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { devScriptProblem, formatLine, lockProblems, nodeVersionOk, pathWarnings } from "./preflight-lib.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (s) => process.stdout.write(`${s}\n`);
let failed = false;
const ok = (what) => out(formatLine("OK", what));
const warn = (what, why, fix) => out(formatLine("WARN", what, why, fix));
const fail = (what, why, fix) => {
  failed = true;
  out(formatLine("FAIL", what, why, fix));
};
const exe = process.platform === "win32" ? "electron.exe" : "electron";
if (nodeVersionOk(process.version)) ok(`Node.js ${process.version}`);
else
  fail(
    `Node.js ${process.version}`,
    "22.13 or newer is needed.",
    "Run install.bat to install the right version.",
  );
const electronPath = join(root, "node_modules", "electron", "dist", exe);

const pkgPath = join(root, "package.json");
let pkg = null;
if (!existsSync(pkgPath)) {
  fail(
    "Project folder",
    "package.json was not found next to this script.",
    "Run start.bat from inside the StreamHub folder (do not copy the file elsewhere).",
  );
} else {
  pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  ok("Project folder (package.json found)");
}

if (!existsSync(join(root, "node_modules"))) {
  fail("Packages", "the node_modules folder is missing.", "Double-click install.bat (or run: npm ci).");
} else {
  const lockPath = join(root, "package-lock.json");
  if (!existsSync(lockPath)) {
    warn("Packages in sync", "package-lock.json is missing, so sync cannot be checked.", "Run install.bat.");
  } else {
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    const problems = lockProblems(lock, (name) => {
      const p = join(root, "node_modules", name, "package.json");
      if (!existsSync(p)) return null;
      try {
        return JSON.parse(readFileSync(p, "utf8")).version ?? "unknown";
      } catch {
        return "unreadable";
      }
    });
    if (problems.length) {
      fail(
        "Packages in sync with package-lock.json",
        `${problems.length} differ, for example: ${problems.slice(0, 3).join("; ")}.`,
        "Double-click install.bat (or run: npm ci).",
      );
    } else ok("Packages in sync with package-lock.json");
  }
}

if (!existsSync(electronPath)) {
  out("[..] Electron runtime missing, trying: node node_modules/electron/install.js");
  const installJs = join(root, "node_modules", "electron", "install.js");
  if (existsSync(installJs)) spawnSync(process.execPath, [installJs], { cwd: root, stdio: "inherit" });
}
if (existsSync(electronPath)) ok("Electron runtime present");
else {
  fail(
    "Electron runtime",
    `node_modules/electron/dist/${exe} is missing (the download may have been blocked).`,
    "Check your internet connection, then run install.bat again.",
  );
}

for (const w of ["packages/core", "packages/app"]) {
  if (!existsSync(join(root, w, "package.json")))
    fail(`Workspace ${w}`, "folder is missing.", "Re-download the project.");
}
for (const l of ["@streamhub/core", "@streamhub/app"]) {
  if (!existsSync(join(root, "node_modules", l))) {
    fail(
      `Workspace link ${l}`,
      "node_modules link is missing.",
      "Double-click install.bat (or run: npm ci).",
    );
  }
}
if (!failed) ok("Workspace links present");

const devProblem = pkg ? devScriptProblem(pkg) : null;
if (devProblem) fail("Dev script", devProblem, "Re-download the project.");
else if (pkg) ok('"dev" script present');

const pw = pathWarnings(root);
if (pw.length)
  for (const w of pw)
    warn("Folder path", w, "Move the StreamHub folder to a simple path such as C:\\StreamHub.");
else ok("Folder path has no special characters");

const probe = join(tmpdir(), `streamhub-preflight-${process.pid}.tmp`);
try {
  writeFileSync(probe, "ok");
  rmSync(probe, { force: true });
  ok("Temp folder is writable");
} catch (e) {
  fail(
    "Temp folder",
    `cannot write a test file (${e instanceof Error ? e.message : e}).`,
    "Free some disk space or check folder permissions.",
  );
}

process.exit(failed ? 1 : 0);
