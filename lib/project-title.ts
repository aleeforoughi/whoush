/**
 * Short project names (owner, 2026-11-08: "the projects in the sidebar have long titles, cut with dots; choose a nice title of two words at most, always
 * matching"). A private model names the chat (lib/title-maker.ts, POST /api/agent/title); this file checks its answer and, when no model is available,
 * makes two words from the request itself. Pure: safe in the browser and on the server.
 */
import {splitMentions} from "./attachments";
import {evaluatePlanTextSafety} from "./safety";

export const TITLE_MAX_WORDS=2,TITLE_MAX_CHARS=28;
const words=(t:string)=>t.split(/\s+/).filter(Boolean);
/** Already a short name: two words at most, not cut. */
export const isShortTitle=(title:string)=>words(title).length<=TITLE_MAX_WORDS&&!title.includes("…")&&Array.from(title).length<=TITLE_MAX_CHARS;

/** A model's name for the chat, cleaned, or "" when it is not a short, plain, safe name in the right script. */
export function cleanShortTitle(raw:string,finglish=false):string{
 const t=raw.replace(/[«»"'“”‘’`*#_|<>{}\[\]()]/g," ").replace(/[.,،؛;:!?؟…]+/g," ").replace(/\s+/g," ").trim();
 const w=words(t);if(!w.length||w.length>TITLE_MAX_WORDS)return "";
 const s=w.join(" ");if(Array.from(s).length>TITLE_MAX_CHARS||/https?:|www\./i.test(s))return "";
 const fa=(s.match(/[؀-ۿ]/g)??[]).length,la=(s.match(/[A-Za-z]/g)??[]).length;
 if(finglish?la<fa:fa<la)return "";
 return evaluatePlanTextSafety(s).decision==="allow"?s:"";
}

// Words that say how to ask, not what: left out of a name made from the request itself.
const FILLER=new Set(["رو","را","یه","یک","از","با","به","و","در","برای","برام","واسم","لطفا","لطفاً","کن","بکن","کنید","بساز","بسازی","بسازید","بسازم","درست",
 "می‌تونی","میتونی","میشه","می‌شه","کنی","کنم","این","اون","آن","که","هم","منو","من","مرا","تو","یک‌","باشه","بشه","خب","خوب","سلام","هووش","قو","لطف","عکسی","چیزی",
 "make","me","a","an","the","of","with","please","for","to","and","can","you","create","generate","this","that","my","i","want"]);
/** Two words from the request itself (no model): its first words that say what, without #s and filler. */
export function wordsTitle(text:string,fallback:string):string{
 const plain=splitMentions(text).map(p=>"text" in p?p.text:" ").join(" ").replace(/[.,،؛;:!?؟…«»"'()\[\]]+/g," ");
 const kept=words(plain).filter(w=>!FILLER.has(w.toLowerCase())&&!/^\d+$/.test(w));
 const s=kept.slice(0,TITLE_MAX_WORDS).join(" ");
 return s&&Array.from(s).length<=TITLE_MAX_CHARS?s:kept[0]&&Array.from(kept[0]).length<=TITLE_MAX_CHARS?kept[0]:fallback;
}
