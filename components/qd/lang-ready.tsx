"use client";
import {useSyncExternalStore,type ReactNode} from "react";

/**
 * The page in the person's language (Qooe Chat Experience 1.10.0). The language is known only in the browser (lib/lang-script.ts sets it on <html>
 * before paint, lib/lang.ts reads it), so the chat renders after mount: it never shows English first or mismatches the server's HTML. The product's
 * app/layout.tsx wraps its body: `<LangReady>{children}</LangReady>`.
 */
const noop=()=>()=>{};
export function LangReady({children}:{children:ReactNode}){
 return useSyncExternalStore(noop,()=>true,()=>false)?children:null;
}
