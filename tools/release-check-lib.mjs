import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

const SEMVER = /^\d+\.\d+\.\d+$/;

// G5: the pushed tag must be v + the app version.
export function tagProblem(tag, version) {
  if (!tag) return null;
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) return `tag "${tag}" is not vX.Y.Z`;
  return tag.slice(1) === version ? null : `tag ${tag} does not match packages/app version ${version}`;
}

// G7: every package.json version, every lockfile workspace entry and the README "version X.Y.Z" text.
export function versionProblems({ packages, lockPackages, readme }) {
  const problems = [];
  const app = packages["packages/app/package.json"]?.version;
  if (!app || !SEMVER.test(app)) return ["packages/app/package.json has no valid version"];
  for (const [file, pkg] of Object.entries(packages)) {
    if (pkg.version !== undefined && pkg.version !== app) {
      problems.push(`${file} is ${pkg.version}, expected ${app}`);
    }
  }
  for (const [dir, entry] of Object.entries(lockPackages)) {
    if (entry?.version !== app)
      problems.push(`package-lock.json ${dir} is ${entry?.version}, expected ${app}`);
  }
  const mentions = [...readme.matchAll(/\bversion (\d+\.\d+\.\d+)/gi)].map((m) => m[1]);
  if (!mentions.length) problems.push('README.md has no "version X.Y.Z" text');
  for (const m of mentions) if (m !== app) problems.push(`README.md says version ${m}, expected ${app}`);
  return problems;
}

// G8: pinned release links and installer names must be the current version. releases/latest is always fine.
const PINNED = [
  /releases\/(?:tag|download)\/v(\d+\.\d+\.\d+)/g,
  /Setup[ .](\d+\.\d+\.\d+)\.exe/g,
  /Setup[ .-](\d+\.\d+\.\d+)-/g,
];
export function linkProblems(files, version) {
  const problems = [];
  for (const [name, text] of Object.entries(files)) {
    for (const re of PINNED) {
      for (const m of text.matchAll(re)) {
        if (m[1] !== version) problems.push(`${name}: "${m[0]}" is not ${version}`);
      }
    }
  }
  return problems;
}

// G9: the zip holds design/ under one root folder; compare names and SHA-256.
export function zipProblems(zipEntries, designFiles, root = "streamhub-mockups/") {
  const problems = [];
  const zip = new Map();
  for (const e of zipEntries) {
    if (!e.name.endsWith("/")) zip.set(e.name, e.sha256);
  }
  for (const name of zip.keys()) {
    if (!name.startsWith(root)) problems.push(`zip entry outside ${root}: ${name}`);
  }
  for (const [rel, hash] of designFiles) {
    const entry = `${root}${rel}`;
    if (!zip.has(entry)) problems.push(`missing from zip: ${rel}`);
    else if (zip.get(entry) !== hash) problems.push(`differs from design/: ${rel}`);
  }
  for (const name of zip.keys()) {
    if (name.startsWith(root) && !designFiles.has(name.slice(root.length))) {
      problems.push(`in zip but not in design/: ${name.slice(root.length)}`);
    }
  }
  return problems;
}

// Minimal zip reader (central directory; stored and deflate entries only) so no dependency is needed.
export function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip central directory");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) {
      entries.push({ name, sha256: "" });
      continue;
    }
    const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(dataStart, dataStart + compSize);
    if (method !== 0 && method !== 8) throw new Error(`unsupported zip method ${method} for ${name}`);
    entries.push({ name, sha256: sha256(method === 0 ? raw : inflateRawSync(raw)) });
  }
  return entries;
}

// G10: STATUS.md must mention the current version.
export const statusProblem = (status, version) =>
  new RegExp(`\\b${version.replace(/\./g, "\\.")}\\b`).test(status)
    ? null
    : `docs/STATUS.md does not mention ${version}`;

// Exit code: 1 on any FAIL; SKIPPED only counts as a failure for the smoke gate when it is required.
export function exitCode(results, { requireSmoke = false } = {}) {
  if (results.some((r) => r.status === "FAIL")) return 1;
  if (requireSmoke && results.some((r) => r.id === "G6" && r.status === "SKIPPED")) return 1;
  return 0;
}

export function formatTable(results) {
  const rows = [["Gate", "Result", "Detail"], ...results.map((r) => [r.id, r.status, r.detail])];
  const w = [0, 1].map((i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => `${r[0].padEnd(w[0])}  ${r[1].padEnd(w[1])}  ${r[2]}`).join("\n");
}
