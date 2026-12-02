#!/usr/bin/env node
// Release gate runner. Usage: node tools/release-check.mjs [--tag vX.Y.Z] [--require-smoke] [--allow-dirty] [--docs]
// Exits 1 when any gate fails. Never tag a release with a gate skipped, failing or unverified.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  exitCode,
  formatTable,
  linkProblems,
  readZip,
  sha256,
  statusProblem,
  tagProblem,
  versionProblems,
  zipProblems,
} from "./release-check-lib.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const option = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const out = (s) => process.stdout.write(`${s}\n`);
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
function run(cmd, cmdArgs, label) {
  out(`\n--- ${label}: ${cmd} ${cmdArgs.join(" ")}`);
  const r = spawnSync(cmd, cmdArgs, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  return r.status === 0 ? null : `exit code ${r.status ?? r.signal}`;
}
const npmGate = (script, label) => () => run(npm, ["run", script], label);

const appVersion = () => json("packages/app/package.json").version;

function walk(dir) {
  const files = new Map();
  const visit = (d) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) visit(full);
      else files.set(relative(dir, full).split(sep).join("/"), sha256(readFileSync(full)));
    }
  };
  visit(dir);
  return files;
}

const LINK_FILES = [
  "README.md",
  "hey_dude.md",
  "docs/GUIDE.md",
  "docs/TUTORIAL.md",
  "docs/STATUS.md",
  "docs/CLIENT.md",
];

// Each gate returns null (pass), a string (fail), or { skipped: "why" }.
const gates = [
  { id: "G1", name: "npm run check", run: npmGate("check", "G1") },
  { id: "G2", name: "recovery tests", run: npmGate("test:recovery", "G2") },
  { id: "G3", name: "upgrade tests", run: npmGate("test:upgrade", "G3") },
  { id: "G4", name: "build", run: npmGate("build", "G4") },
  {
    id: "G5",
    name: "tag matches version",
    run: () => {
      const tag =
        option("--tag") ?? (process.env.GITHUB_REF_TYPE === "tag" ? process.env.GITHUB_REF_NAME : undefined);
      if (!tag) return { skipped: "no tag given" };
      return tagProblem(tag, appVersion());
    },
  },
  {
    id: "G6",
    name: "packaged smoke + self-check",
    run: () => {
      if (process.platform !== "win32") return { skipped: "Windows only (needs the installer)" };
      return run("pwsh", ["-NoProfile", "-File", "tools/smoke-installed.ps1"], "G6");
    },
  },
  {
    id: "G7",
    name: "versions equal",
    run: () => {
      const lock = json("package-lock.json").packages;
      const files = ["package.json", "packages/app/package.json", "packages/core/package.json"];
      const problems = versionProblems({
        packages: Object.fromEntries(files.map((f) => [f, json(f)])),
        lockPackages: { "packages/app": lock["packages/app"], "packages/core": lock["packages/core"] },
        readme: read("README.md"),
      });
      return problems.length ? problems.join("; ") : null;
    },
  },
  {
    id: "G8",
    name: "pinned links match version",
    run: () => {
      const present = LINK_FILES.filter((f) => existsSync(join(root, f)));
      const files = Object.fromEntries(present.map((f) => [f, read(f)]));
      const missing = LINK_FILES.filter((f) => !present.includes(f));
      const problems = [...missing.map((f) => `${f} is missing`), ...linkProblems(files, appVersion())];
      return problems.length ? problems.join("; ") : null;
    },
  },
  {
    id: "G9",
    name: "mockups zip matches design/",
    run: () => {
      const zip = readZip(readFileSync(join(root, "streamhub-mockups.zip")));
      const problems = zipProblems(zip, walk(join(root, "design")));
      return problems.length ? `${problems.join("; ")} (rebuild the zip from design/)` : null;
    },
  },
  {
    id: "G10",
    name: "clean tree + STATUS mentions version",
    run: () => {
      const problems = [];
      const status = statusProblem(read("docs/STATUS.md"), appVersion());
      if (status) problems.push(status);
      if (!flag("--allow-dirty")) {
        const g = spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" });
        if (g.status !== 0) problems.push("git status failed");
        else if (g.stdout.trim()) {
          problems.push(`working tree is not clean (${g.stdout.trim().split("\n").length} paths)`);
        }
      }
      return problems.length ? problems.join("; ") : null;
    },
  },
];

const only = flag("--docs") ? ["G7", "G8", "G9"] : null;
const results = [];
for (const g of gates) {
  if (only && !only.includes(g.id)) continue;
  let res;
  try {
    res = g.run();
  } catch (e) {
    res = `crashed: ${e instanceof Error ? e.message : e}`;
  }
  const row =
    res === null
      ? { status: "PASS", detail: g.name }
      : typeof res === "string"
        ? { status: "FAIL", detail: `${g.name}: ${res}` }
        : { status: "SKIPPED", detail: `${g.name}: ${res.skipped}` };
  results.push({ id: g.id, ...row });
}

out(`\n${formatTable(results)}`);
const skipped = results.filter((r) => r.status === "SKIPPED");
if (skipped.length) out(`\nSKIPPED: ${skipped.map((r) => r.id).join(", ")} (not verified by this run)`);
const code = exitCode(results, { requireSmoke: flag("--require-smoke") });
out(code === 0 ? "\nRELEASE CHECK: PASS" : "\nRELEASE CHECK: FAIL (do not tag)");
process.exit(code);
