"use client";
import {useSyncExternalStore} from "react";

const QUERY="(prefers-reduced-motion: reduce)";
/** Whether the person asked for reduced motion; follows the setting live. False on the server. */
export function useReducedMotion():boolean{
 return useSyncExternalStore(cb=>{const q=window.matchMedia(QUERY);q.addEventListener("change",cb);return()=>q.removeEventListener("change",cb);},()=>window.matchMedia(QUERY).matches,()=>false);
}
/** Whether the tab is visible: the canvas pauses its motion while it is hidden. */
export function usePageVisible():boolean{
 return useSyncExternalStore(cb=>{document.addEventListener("visibilitychange",cb);return()=>document.removeEventListener("visibilitychange",cb);},()=>document.visibilityState!=="hidden",()=>true);
}
