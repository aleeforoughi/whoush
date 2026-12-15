// qooe-route 1.0 — Node/TypeScript twin of qooe_route.py (same decisions, same BytePlus twins).
// Owner rule 2026-12-14: claude-* -> Anthropic API directly; every other LLM, image and video model -> ArgoLink;
// BytePlus ModelArk (ARK_API_KEY) only when ArgoLink is out of credit or out of service, logged as a fallback.
//
//   import { provider, fallbackReason, imageToByteplus, videoToByteplus, byteplus } from "qooe-keys/route";
//   provider("claude-sonnet-5-5")                  // "anthropic"
//   fallbackReason({ status: 402 })                // "no_credit" | "down" | null
//   fallbackReason({ error, paid: true })          // a paid media job falls back only when ArgoLink surely did not take it
import { getKey, hasKey } from "./qooe-keys.mjs";

export const VERSION = "qooe-route 1.0";
export const ARGOLINK = process.env.QOOE_ARGOLINK_BASE || "https://argolink.io/v1";
export const ARGOLINK_BETA = process.env.QOOE_ARGOLINK_BETA || "https://argolink.io/v1beta";
export const ANTHROPIC = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2023-06-01";
export const BYTEPLUS = process.env.QOOE_BYTEPLUS_BASE || "https://ark.ap-southeast.bytepluses.com/api/v3";
export const BYTEPLUS_CHAT = process.env.QOOE_BYTEPLUS_CHAT_MODEL || "dola-seed-2-1-turbo-260628";
export const BYTEPLUS_IMAGE = process.env.QOOE_BYTEPLUS_IMAGE_MODEL || "dola-seedream-5-5-261028";
export const VIDEO_MODELS = Object.freeze({
  "seedance-2.5": "dreamina-seedance-2-5-260628",
  "seedance-2.5-flash": "dreamina-seedance-2-5-flash-261115",
  "seedance-2.0": "dreamina-seedance-2-0-260128",
  "seedance-2.0-fast": "dreamina-seedance-2-0-fast-260128",
});

export function provider(model) {
  const m = String(model || "").toLowerCase().split("/").pop();
  return m.startsWith("claude") ? "anthropic" : "argolink";
}

const NO_CREDIT = /insufficient[_ ]balance|insufficient[_ ]credit|out of credit|insufficient[_ ]funds|AccountOverdue|ServiceOverdue|balance is (?:empty|overdue)/i;
const NEVER_CONNECTED = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH"]);

/** "no_credit" | "down" | null. `error`: a thrown fetch error; `paid`: an image/video POST (never paid twice). */
export function fallbackReason({ status, text = "", error, paid = false } = {}) {
  if (error) {
    const code = error?.cause?.code || error?.code;
    if (code && NEVER_CONNECTED.has(code)) return "down";
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError" || /timed? ?out/i.test(String(error?.message));
    if (timeout || error instanceof TypeError) return paid ? null : "down";
    return null;
  }
  if (status === 402 || (status >= 400 && NO_CREDIT.test(text || ""))) return "no_credit";
  if (status === 503 || status === 529) return "down";
  if (status >= 500) return paid ? null : "down";
  return null;
}

export const backupReady = () => process.env.QOOE_ROUTE_BACKUP !== "0" && hasKey("ARK_API_KEY");

function px(aspect, resolution) {
  const side = { "1k": 1024, "2k": 2048, "4k": 4096 }[String(resolution || "2k").toLowerCase()] || 2048;
  const [a, b] = String(aspect || "1:1").split(":").map(Number);
  if (!a || !b) return `${side}x${side}`;
  const r = a / b, w = Math.sqrt(side * side * r), h = w / r;
  return `${Math.round(w / 16) * 16}x${Math.round(h / 16) * 16}`;
}

const url = (x) => (x && typeof x === "object" ? x.url ?? x.image_url?.url ?? x.image_url : x);

/** ArgoLink images body -> BytePlus /images/generations body (Seedream). */
export function imageToByteplus(body) {
  const refs = (body.images || []).map(url).filter(Boolean);
  const req = { model: BYTEPLUS_IMAGE, prompt: body.prompt || "", size: body.size || px(body.aspect_ratio, body.resolution),
    response_format: body.response_format || "url", watermark: false };
  if (refs.length) req.image = refs.length === 1 ? refs[0] : refs;
  return req;
}

/** ArgoLink /videos/generations body -> BytePlus /contents/generations/tasks body. Throws for a model with no twin. */
export function videoToByteplus(body) {
  const model = VIDEO_MODELS[body.model];
  if (!model) throw new Error(`${VERSION}: video model ${body.model} has no BytePlus twin (Seedance only)`);
  const content = [{ type: "text", text: body.prompt || "" }];
  if (body.start_image) content.push({ type: "image_url", image_url: { url: url(body.start_image) }, role: "first_frame" });
  if (body.end_image) content.push({ type: "image_url", image_url: { url: url(body.end_image) }, role: "last_frame" });
  for (const [k, role] of [["image", "reference_image"], ["video", "reference_video"], ["audio", "reference_audio"]])
    for (const x of body[`reference_${k}s`] || []) content.push({ type: `${k}_url`, [`${k}_url`]: { url: url(x) }, role });
  const req = { model, content, watermark: false };
  for (const [a, b] of [["resolution", "resolution"], ["aspect_ratio", "ratio"], ["duration", "duration"],
    ["generate_audio", "generate_audio"], ["omni_reference_task_type", "omni_reference_task_type"], ["seed", "seed"]])
    if (body[a] !== undefined && body[a] !== null) req[b] = body[a];
  return req;
}

const STATUS = { queued: "pending", running: "pending", succeeded: "done", failed: "failed", expired: "expired", cancelled: "expired" };
/** BytePlus task status -> ArgoLink's pending | done | failed | expired. */
export const taskStatus = (s) => STATUS[s] || "pending";

/** One BytePlus ModelArk call (JSON). Throws with the HTTP status; never puts the key in a message. */
export async function byteplus(method, path, body, { signal } = {}) {
  const r = await fetch(BYTEPLUS + path, {
    method, signal,
    headers: { Authorization: `Bearer ${getKey("ARK_API_KEY")}`, "Content-Type": "application/json", "User-Agent": "qooe-route/1.0" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`BytePlus HTTP ${r.status}: ${text.slice(0, 300)}`), { status: r.status });
  return text ? JSON.parse(text) : {};
}

/** The fallback event every service logs: never a key, never a prompt. */
export function fallbackEvent(job, reason, from, to, status) {
  return { t: new Date().toISOString(), route: VERSION, job, from: `argolink:${from}`, to: `byteplus:${to}`, reason, argolink_status: status ?? null };
}
