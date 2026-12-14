import {ALWAYS,DEFAULT_LANG,LANGS,LANG_COOKIE,OFFER_COOKIE,type Lang} from "./lang";
import {hasWords} from "./strings";
/**
 * The run-time language on the page, before it paints (Qooe Chat Experience 1.10.0). The product's app/layout.tsx puts this in <head>, beside its theme
 * script: `<script dangerouslySetInnerHTML={{__html:LANG_SCRIPT}}/>`, and keeps `suppressHydrationWarning` on <html>. It reads the `qooe-lang` cookie (the
 * person's choice) and `qooe-lang-offer` (the local language Qooe Account found for the visitor's country) and sets `lang`, `dir`, `data-lang` and
 * `data-lang-offer` on <html>, which lib/lang.ts reads. Cookies, not headers, so a static export (Qooe Tunes) works the same as a server.
 * Only languages the chat has words for count; anything else is English.
 */
const words=(Object.keys(LANGS) as Lang[]).filter(hasWords);
const info=Object.fromEntries(words.map(l=>[l,[LANGS[l].html,LANGS[l].dir]]));
export const LANG_SCRIPT="(function(){try{var I="+JSON.stringify(info)+",A="+JSON.stringify(ALWAYS)+",d=document.documentElement,"+
 "c=function(n){var m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?m[1]:null},"+
 "l=c("+JSON.stringify(LANG_COOKIE)+"),o=c("+JSON.stringify(OFFER_COOKIE)+");"+
 "if(!I.hasOwnProperty(l))l="+JSON.stringify(DEFAULT_LANG)+";d.lang=I[l][0];d.dir=I[l][1];d.setAttribute('data-lang',l);"+
 "if(o&&I.hasOwnProperty(o)&&A.indexOf(o)<0)d.setAttribute('data-lang-offer',o);}catch(e){}})();";
