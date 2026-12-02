// Pure checks behind start.bat / install.bat preflight (tools/preflight.mjs). No secrets, no env dumps.

export const MIN_NODE = { major: 22, minor: 13 };

export function nodeVersionOk(version, min = MIN_NODE) {
  const m = /^v?(\d+)\.(\d+)/.exec(String(version).trim());
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major > min.major || (major === min.major && minor >= min.minor);
}

// Compares the top-level installed packages against package-lock.json.
// readInstalled(name) returns the installed version, "link" for a workspace link, or null when absent.
export function lockProblems(lock, readInstalled) {
  const problems = [];
  for (const [key, entry] of Object.entries(lock.packages ?? {})) {
    const m = /^node_modules\/((?:@[^/]+\/)?[^/]+)$/.exec(key);
    if (!m) continue;
    if (entry.optional || entry.os || entry.cpu) continue;
    const name = m[1];
    const got = readInstalled(name);
    if (got === null) problems.push(`${name} is not installed`);
    else if (entry.link) continue;
    else if (got !== entry.version) problems.push(`${name} is ${got}, lock expects ${entry.version}`);
  }
  return problems;
}

export function pathWarnings(dir) {
  const out = [];
  if (dir.includes("!")) out.push('the folder path contains "!", which breaks .bat scripts');
  if (/[&^%]/.test(dir)) out.push("the folder path contains & ^ or %, which can break .bat scripts");
  return out;
}

export function devScriptProblem(pkg) {
  return pkg?.scripts?.dev ? null : 'package.json has no "dev" script';
}

export function formatLine(status, what, why, fix) {
  const base = `[${status}] ${what}`;
  if (status === "OK") return base;
  return [base, why ? `     Why: ${why}` : null, fix ? `     Fix: ${fix}` : null].filter(Boolean).join("\n");
}
