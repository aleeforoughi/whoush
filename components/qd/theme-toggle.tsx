"use client";
import {useSyncExternalStore} from "react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {Moon,Sun} from "lucide-react";
import {LanguageMenu} from "@/components/qd/language-menu";
import {S} from "@/lib/qd/strings";

/** Whoush's theme toggle (components/theme-toggle.tsx there); only the storage key and the label are Qooler's. */
export const THEME_STORAGE_KEY="qooler-theme";
type ThemeMode="dark"|"light";

/** The DOM is the store: the `dark` class on <html> (set before paint by the inline script in app/layout.tsx). */
function subscribe(onChange:()=>void){
 const observer=new MutationObserver(onChange);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
 return()=>observer.disconnect();
}
const getSnapshot=():ThemeMode=>document.documentElement.classList.contains("dark")?"dark":"light";
const getServerSnapshot=():ThemeMode=>"dark";

function setTheme(next:ThemeMode){
 document.documentElement.classList.toggle("dark",next==="dark");
 try{window.localStorage.setItem(THEME_STORAGE_KEY,next);}catch{/* private mode: the choice lasts for this page only */}
}

export function ThemeToggle({showLabel=false,labelClassName="",className}:{showLabel?:boolean;labelClassName?:string;className?:string}){
 const mode=useSyncExternalStore(subscribe,getSnapshot,getServerSnapshot);
 const dark=mode==="dark";
 // The language menu sits beside the theme (1.10.0): here, not in the rail, so no product's slot of the rail has to change.
 return <>
  <LanguageMenu showLabel={showLabel} labelClassName={labelClassName} className={className}/>
  <Button type="button" variant="ghost" size={showLabel?"default":"icon"} className={className} aria-label={S.theme.dark} aria-pressed={dark} onClick={()=>setTheme(dark?"light":"dark")}>
   <Icon icon={dark?Moon:Sun} aria-hidden="true"/>
   {showLabel&&<span className={labelClassName}>{S.theme.dark}</span>}
  </Button>
 </>;
}
