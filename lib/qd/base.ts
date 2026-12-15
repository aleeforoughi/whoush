/**
 * Where the app is served on its site: "" on the Mac, "/design" on qooe.ai (Qooe Design behind the Qooe account, owner 2026-11-23). Next prefixes its
 * own links and routing; this prefixes the studio's paths the browser loads directly: API calls, job streams, and every "/p/…" page, image and file
 * the studio names in its JSON and events. Set at build time (NEXT_PUBLIC_BASE_PATH, from QOOLER_BASE_PATH in next.config.ts).
 */
export const BASE=(process.env.NEXT_PUBLIC_BASE_PATH??"").replace(/\/+$/,"");

const STUDIO_PATH=/^\/(api|p)(\/|$|\?)/;

/** A studio path ("/api/…", "/p/…") under the base; anything else (other sites, data: URLs, already prefixed) unchanged. */
export function withBase(url:string,base:string=BASE):string{
 return base&&typeof url==="string"&&STUDIO_PATH.test(url)?base+url:url;
}

/** The same for every string in a JSON value (a response, a job event): studio paths gain the base, nothing else changes. */
export function rebase<T>(value:T,base:string=BASE):T{
 if(!base)return value;
 const walk=(v:unknown):unknown=>typeof v==="string"?withBase(v,base):Array.isArray(v)?v.map(walk)
  :v&&typeof v==="object"?Object.fromEntries(Object.entries(v as Record<string,unknown>).map(([k,x])=>[k,walk(x)])):v;
 return walk(value) as T;
}
