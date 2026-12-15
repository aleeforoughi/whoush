import {BASE} from "@/lib/qd/base";

/**
 * Qooe One is served under "/one" on qooe.ai (QOOE_ONE_BASE_PATH at build time; "" for `next dev`). Next prefixes its own links, routing and
 * `/_next` files, but not a path the page writes itself: `fetch("/api/…")`, a stored media URL such as "/api/generation/media/<id>" in an
 * <img>, or the on-device models under "/models". These are this app's own top-level paths; anything else (other Qooe apps on the same site,
 * such as "/account/…", other sites, data: and blob: URLs, a path already under the base) is left as it is.
 */
const OWN=/^\/(api|fonts|models|sounds|visuals)(\/|\?|#|$)/;

/** `path` under the base path when it is one of this app's own; otherwise unchanged. */
export function at(path:string,base:string=BASE):string{
 return base&&typeof path==="string"&&OWN.test(path)?base+path:path;
}
