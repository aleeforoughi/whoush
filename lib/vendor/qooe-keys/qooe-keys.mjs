// qooe-keys 2.0 — Node/TypeScript twin of qooe_keys.py (same rules, same sources, same names).
// Owner rule 2026-12-14: ARGOLINK_API_KEY (image, video, non-Anthropic LLMs), ANTHROPIC_API_KEY (Claude, direct),
// ARK_API_KEY (BytePlus ModelArk backup when ArgoLink is down or out of credit; BYTEPLUS_API_KEY read as its old name),
// ELEVENLABS_API_KEY (voice, sound). Routing: qooe-route.mjs.
// Sources in order, never a .env file: process.env → macOS Keychain service "qooe.ai" → AWS SSM /qooe/shared/<NAME>
// (SSM when QOOE_KEYS_SSM=1, or on Linux with the aws CLI). Values are never logged.
//
//   import { guard, getKey } from "qooe-keys";
//   guard();                                  // at server start: throws if any other provider key is set
//   const k = getKey("ARGOLINK_API_KEY");
import { execFileSync } from "node:child_process";

export const VERSION = "qooe-keys 2.0";
export const ALLOWED = Object.freeze(["ARGOLINK_API_KEY", "ANTHROPIC_API_KEY", "ARK_API_KEY", "ELEVENLABS_API_KEY"]);
export const REQUIRED = Object.freeze(["ARGOLINK_API_KEY", "ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY"]);
export const ALIASES = Object.freeze({ ARK_API_KEY: Object.freeze(["BYTEPLUS_API_KEY"]) });
const ALIAS_NAMES = new Set(Object.values(ALIASES).flat());
export const SERVICE = "qooe.ai";
const SSM_PREFIX = process.env.QOOE_KEYS_SSM_PREFIX || "/qooe/shared";
const SSM_REGION = process.env.QOOE_KEYS_REGION || "us-east-2";

export const FORBIDDEN = Object.freeze([
  "CLAUDE_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY",
  "GOOGLE_GENAI_API_KEY", "VERTEX_API_KEY", "BYTEPLUS_ACCESS_KEY_ID", "BYTEPLUS_SECRET_ACCESS_KEY",
  "VOLC_ACCESSKEY", "VOLC_SECRETKEY", "RUNWAYML_API_SECRET", "RUNWAY_API_KEY", "HIGGSFIELD_API_KEY",
  "KLING_API_KEY", "KLING_ACCESS_KEY", "KLING_SECRET_KEY", "DECART_API_KEY", "FAL_KEY", "FAL_API_KEY",
  "REPLICATE_API_TOKEN", "STABILITY_API_KEY", "MIDJOURNEY_API_KEY", "LUMA_API_KEY", "PIKA_API_KEY", "MINIMAX_API_KEY",
  "SUNO_API_KEY", "UDIO_API_KEY", "MISTRAL_API_KEY", "COHERE_API_KEY", "GROQ_API_KEY", "TOGETHER_API_KEY",
  "DEEPSEEK_API_KEY", "XAI_API_KEY", "PERPLEXITY_API_KEY", "OPENROUTER_API_KEY", "HF_TOKEN", "HUGGINGFACE_API_KEY",
  "AZURE_OPENAI_API_KEY", "DEEPGRAM_API_KEY", "ASSEMBLYAI_API_KEY", "CARTESIA_API_KEY", "PLAYHT_API_KEY",
]);
// Not CLAUDE_*: Claude Code sets its own CLAUDE_CODE_* tokens, which are not provider keys.
const PROVIDERS = "OPENAI|GEMINI|GOOGLE_GENAI|VERTEX|BYTEPLUS|VOLC|RUNWAY|HIGGSFIELD|KLING|DECART|FAL|" +
  "REPLICATE|STABILITY|MIDJOURNEY|LUMA|PIKA|MINIMAX|SUNO|UDIO|MISTRAL|COHERE|GROQ|TOGETHER|DEEPSEEK|XAI|" +
  "PERPLEXITY|OPENROUTER|AZURE_OPENAI|DEEPGRAM|ASSEMBLYAI|CARTESIA|PLAYHT";
const PATTERN = new RegExp(`^(${PROVIDERS})_[A-Z0-9_]*(KEY|SECRET|TOKEN)[A-Z0-9_]*$`);

const cache = new Map();

export class KeyMissing extends Error {}
export class ForbiddenKeys extends Error {
  constructor(names) {
    super(`${VERSION}: other provider keys are set (${names.join(", ")}). qooe.ai uses only ` +
      "ARGOLINK_API_KEY, ANTHROPIC_API_KEY, ARK_API_KEY and ELEVENLABS_API_KEY: remove these from the environment.");
    this.names = names;
  }
}

export function isForbidden(name) {
  return !ALLOWED.includes(name) && !ALIAS_NAMES.has(name) && (FORBIDDEN.includes(name) || PATTERN.test(name));
}

export function forbiddenIn(env = process.env) {
  return Object.keys(env).filter((n) => env[n] && isForbidden(n)).sort();
}

export function guard(env = process.env) {
  const bad = forbiddenIn(env);
  if (bad.length) throw new ForbiddenKeys(bad);
}

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30000 }).trim() || null;
  } catch {
    return null;
  }
}

function keychain(name) {
  if (process.platform !== "darwin" || process.env.QOOE_KEYS_NO_KEYCHAIN === "1") return null;
  return run("security", ["find-generic-password", "-s", SERVICE, "-a", name, "-w"]);
}

function ssmEnabled() {
  const f = process.env.QOOE_KEYS_SSM;
  if (f !== undefined) return f === "1";
  return process.platform === "linux";
}

function ssm(name) {
  if (!ssmEnabled()) return null;
  return run("aws", ["ssm", "get-parameter", "--region", SSM_REGION, "--name", `${SSM_PREFIX}/${name}`,
    "--with-decryption", "--query", "Parameter.Value", "--output", "text"]);
}

function checkName(name) {
  if (!ALLOWED.includes(name)) throw new Error(`${VERSION}: ${name} is not a qooe.ai key (only ${ALLOWED.join(", ")})`);
}

function fromEnv(name) {
  for (const n of [name, ...(ALIASES[name] || [])]) if (process.env[n]) return process.env[n];
  return null;
}

/** Where `name` would come from: "env" | "keychain" | "ssm" | null. Never the value. */
export function keySource(name) {
  checkName(name);
  if (fromEnv(name)) return "env";
  if (keychain(name)) return "keychain";
  if (ssm(name)) return "ssm";
  return null;
}

export function getKey(name) {
  checkName(name);
  const e = fromEnv(name);
  if (e) return e;
  if (cache.has(name)) return cache.get(name);
  const v = keychain(name) || ssm(name);
  if (!v) throw new KeyMissing(`${VERSION}: ${name} not found (env, Keychain service '${SERVICE}', SSM ${SSM_PREFIX}/). ` +
    "On this Mac run qooe-keys/bin/store-local.sh.");
  cache.set(name, v);
  return v;
}

/** True when `name` can be read; never throws for a missing key, never returns the value. */
export function hasKey(name) {
  try {
    getKey(name);
    return true;
  } catch (e) {
    if (e instanceof KeyMissing) return false;
    throw e;
  }
}

/** guard() + the required keys present (ARK_API_KEY, the backup, is optional). */
export function requireKeys(names = REQUIRED) {
  guard();
  return Object.fromEntries(names.map((n) => [n, getKey(n)]));
}
