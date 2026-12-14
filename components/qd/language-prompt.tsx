"use client";
import {useEffect,useState} from "react";
import {Button,Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from "@aleeforoughi/feather-react";
import {ALWAYS,DEFAULT_LANG,LANGS,OFFER,OFFER_URL,chooseLang,hasChosen,isLang,offerAsked,type Lang} from "@/lib/qd/lang";
import {hasWords} from "@/lib/qd/strings";

/**
 * The first-visit question (Qooe Chat Experience 1.10.1; owner 2026-12-14: "first time ever an ip opens the qooe, it asks with a modal, if they want
 * to continue in english or their native location language"). On a browser that has never chosen, it asks Qooe Account once for the visitor's local
 * language (OFFER_URL: from their country; the account sets the offer cookie, so the menu lists it from the next page on). When there is one and the
 * chat has its words, it asks in both languages, each by its own name. Either answer sets the cookie, so it is asked once per browser, across every
 * Qooe product. The product's app/layout.tsx mounts it once, inside <LangReady>.
 */
const usable=(l:unknown):l is Lang=>isLang(l)&&!ALWAYS.includes(l)&&hasWords(l);
export function LanguagePrompt(){
 const [local,setLocal]=useState<Lang|null>(null);
 useEffect(()=>{
  if(hasChosen())return;
  if(OFFER){if(usable(OFFER))setLocal(OFFER);return;}
  if(offerAsked())return;
  let live=true;
  fetch(OFFER_URL,{credentials:"same-origin"}).then(r=>r.ok?r.json():null).then((j:{offer?:unknown}|null)=>{if(live&&usable(j?.offer))setLocal(j.offer);}).catch(()=>{/* no account here (a Mac): nothing to offer */});
  return()=>{live=false;};
 },[]);
 if(!local)return null;
 const en=LANGS[DEFAULT_LANG],l=LANGS[local];
 return <Dialog open onOpenChange={o=>{if(!o)chooseLang(DEFAULT_LANG);}}>
  <DialogContent showCloseButton={false} className="max-w-sm">
   <DialogHeader>
    <DialogTitle className="flex flex-col gap-1">
     <span lang={l.html} dir={l.dir}>{l.ask}</span>
     <span lang={en.html} dir={en.dir}>{en.ask}</span>
    </DialogTitle>
    <DialogDescription className="sr-only">{en.name} · {l.name}</DialogDescription>
   </DialogHeader>
   <div className="flex flex-col gap-2">
    <Button type="button" onClick={()=>chooseLang(local)} lang={l.html} dir={l.dir}>{l.cont}</Button>
    <Button type="button" variant="outline" onClick={()=>chooseLang(DEFAULT_LANG)} lang={en.html} dir={en.dir}>{en.cont}</Button>
   </div>
  </DialogContent>
 </Dialog>;
}
