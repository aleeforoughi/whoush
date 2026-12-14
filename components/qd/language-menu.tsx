"use client";
import {Languages} from "lucide-react";
import {Button,DropdownMenu,DropdownMenuContent,DropdownMenuRadioGroup,DropdownMenuRadioItem,DropdownMenuTrigger,Icon} from "@aleeforoughi/feather-react";
import {LANG,LANGS,MENU,chooseLang,isLang} from "@/lib/qd/lang";
import {S} from "@/lib/qd/strings";

/**
 * The language menu (Qooe Chat Experience 1.10.0; owner 2026-12-14): English, پارسی and Finglish always, then the visitor's local language when Qooe
 * Account offered one. Each language is shown by its own name, in its own script and direction, never by a code or an initial; the button shows the
 * current language's full name. Choosing sets the `qooe-lang` cookie for all of qooe.ai and reloads (lib/lang.ts).
 */
export function LanguageMenu({showLabel=false,labelClassName="",className}:{showLabel?:boolean;labelClassName?:string;className?:string}){
 const cur=LANGS[LANG];
 return <DropdownMenu>
  <DropdownMenuTrigger render={<Button type="button" variant="ghost" size={showLabel?"default":"icon"} className={className} aria-label={S.language.current(cur.name)}/>}>
   <Icon icon={Languages} aria-hidden="true"/>
   {showLabel&&<span className={labelClassName} lang={cur.html} dir={cur.dir}>{cur.name}</span>}
  </DropdownMenuTrigger>
  <DropdownMenuContent side="top" align="start" aria-label={S.language.menu}>
   <DropdownMenuRadioGroup value={LANG} onValueChange={v=>{if(isLang(v))chooseLang(v);}}>
    {MENU.map(l=><DropdownMenuRadioItem key={l} value={l}><span lang={LANGS[l].html} dir={LANGS[l].dir}>{LANGS[l].name}</span></DropdownMenuRadioItem>)}
   </DropdownMenuRadioGroup>
  </DropdownMenuContent>
 </DropdownMenu>;
}
