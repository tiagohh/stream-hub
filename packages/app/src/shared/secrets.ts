export type SecretKind = "id" | "secret" | "key" | "url";

export interface SecretField {
  name: string;
  label: string;
  kind: SecretKind;
  platform: "google" | "meta" | "twitch" | "kick" | "x" | "rumble";
  // false = stored now, but nothing reads it until the milestone that adds the feature
  usedNow: boolean;
}

// Names double as the .env variable names (see .env.example); the allowlist is enforced in the main process.
export const SECRET_FIELDS: readonly SecretField[] = [
  { name: "GOOGLE_CLIENT_ID", label: "Google client ID", kind: "id", platform: "google", usedNow: true },
  {
    name: "GOOGLE_CLIENT_SECRET",
    label: "Google client secret",
    kind: "secret",
    platform: "google",
    usedNow: true,
  },
  { name: "META_APP_ID", label: "Meta App ID", kind: "id", platform: "meta", usedNow: true },
  { name: "META_APP_SECRET", label: "Meta App secret", kind: "secret", platform: "meta", usedNow: true },
  { name: "META_PAGE_ID", label: "Facebook Page ID", kind: "id", platform: "meta", usedNow: true },
  { name: "TWITCH_CLIENT_ID", label: "Twitch client ID", kind: "id", platform: "twitch", usedNow: false },
  {
    name: "TWITCH_CLIENT_SECRET",
    label: "Twitch client secret",
    kind: "secret",
    platform: "twitch",
    usedNow: false,
  },
  { name: "KICK_CLIENT_ID", label: "Kick client ID", kind: "id", platform: "kick", usedNow: false },
  {
    name: "KICK_CLIENT_SECRET",
    label: "Kick client secret",
    kind: "secret",
    platform: "kick",
    usedNow: false,
  },
  { name: "X_STREAM_KEY", label: "X stream key", kind: "key", platform: "x", usedNow: true },
  { name: "RUMBLE_SERVER_URL", label: "Rumble server URL", kind: "url", platform: "rumble", usedNow: true },
  { name: "RUMBLE_STREAM_KEY", label: "Rumble stream key", kind: "key", platform: "rumble", usedNow: true },
];

export const SECRET_NAMES: readonly string[] = SECRET_FIELDS.map((f) => f.name);

// Stored and replaceable through the Accounts screen, but never leaves the encrypted store again: not copyable
// to the clipboard and not accepted from a .env file (a plain-text file would defeat the encryption).
export const WRITE_ONLY_NAMES: readonly string[] = ["META_APP_SECRET"];

// Separate namespace and file for OAuth tokens. These names are deliberately NOT in SECRET_FIELDS/SECRET_NAMES,
// so the .env import, secrets:set/clear/copy and the Accounts screen can never read, write or show them.
export const YOUTUBE_REFRESH_TOKEN = "YOUTUBE_REFRESH_TOKEN";
export const YOUTUBE_SECRET_NAMES: readonly string[] = [YOUTUBE_REFRESH_TOKEN];
// Facebook: the Page token (how it is obtained and renewed is unverified) and the Page it belongs to, in a third
// file of their own. The Page ID is stored with the token so a later change of the setting cannot mismatch them.
export const FACEBOOK_PAGE_TOKEN = "FACEBOOK_PAGE_TOKEN";
export const FACEBOOK_PAGE_ID = "FACEBOOK_PAGE_ID";
export const FACEBOOK_SECRET_NAMES: readonly string[] = [FACEBOOK_PAGE_TOKEN, FACEBOOK_PAGE_ID];

export type SecretStatus = Record<string, boolean>;

export const MAX_SECRET_LENGTH = 4096;

// IPC input is untrusted: only a plain object of allowlisted names with string values gets through.
export function parseSecretValues(v: unknown): Record<string, string> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("Invalid values");
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(v)) {
    if (!SECRET_NAMES.includes(name)) throw new Error(`Unknown setting: ${name}`);
    if (typeof value !== "string" || !value.trim() || value.length > MAX_SECRET_LENGTH)
      throw new Error(`Invalid value for ${name}`);
    out[name] = value;
  }
  return out;
}

export function secretNameArg(v: unknown): string {
  if (typeof v !== "string" || !SECRET_NAMES.includes(v)) throw new Error("Unknown setting");
  return v;
}

export function secretCopyArg(v: unknown): string {
  const name = secretNameArg(v);
  if (WRITE_ONLY_NAMES.includes(name))
    throw new Error("That value cannot be copied. Paste a new one to replace it.");
  return name;
}

// Parses KEY=value lines. Only allowlisted names are returned; empty values and comments are skipped.
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const name = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (/^(".*"|'.*')$/.test(value)) value = value.slice(1, -1);
    if (
      SECRET_NAMES.includes(name) &&
      !WRITE_ONLY_NAMES.includes(name) &&
      value &&
      value.length <= MAX_SECRET_LENGTH
    )
      out[name] = value;
  }
  return out;
}
