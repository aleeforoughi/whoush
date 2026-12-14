/**
 * Keeping every view of the hub current (the owner, 2026-11-22: "rationale and tradeoffs details and brand hub always get synced with latest iterations,
 * not outdated"): when a job ends or a hub act lands, the chat announces it to every open Qooler tab (the Brand Hub reads /hub again); and any view reads
 * it again when its window comes back to the front. The studio is always asked with cache: "no-store" (lib/api.ts).
 */
const CHANNEL="qooler-hub";
/** Tells every open tab that this project's hub changed. */
export function announceHub(project:string){
 try{const c=new BroadcastChannel(CHANNEL);c.postMessage({project});c.close();}catch{ /* no BroadcastChannel: the focus refresh still applies */ }
}
/** Calls `refresh` when this project's hub changes elsewhere, and when the window regains focus or becomes visible. Returns the cleanup. */
export function onHubChange(project:string|null,refresh:()=>void):()=>void{
 if(!project||typeof window==="undefined")return()=>{};
 let c:BroadcastChannel|null=null;
 try{c=new BroadcastChannel(CHANNEL);c.onmessage=e=>{if((e.data as {project?:string})?.project===project)refresh();};}catch{c=null;}
 const back=()=>{if(document.visibilityState!=="hidden")refresh();};
 window.addEventListener("focus",back);document.addEventListener("visibilitychange",back);
 return()=>{c?.close();window.removeEventListener("focus",back);document.removeEventListener("visibilitychange",back);};
}
