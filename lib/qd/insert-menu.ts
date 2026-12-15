/**
 * The «+» insert menu as pure data (Whoush's lib/insert-menu.ts), with Qooler's entries: what each picks and the file types it opens. Whoush's media roles
 * (character, outfit, lip sync…) have no meaning for a design studio, so the groups are media and documents. Safe in the browser and on the server.
 */
import {S} from "./strings";

export type InsertIconKey="audio"|"image"|"brand"|"video"|"document";
export type InsertItem={id:string;title:string;hint:string;icon:InsertIconKey;/** The file picker's `accept`. */accept:string};
export type MenuSection={id:string;label?:string;heading?:boolean;items:readonly InsertItem[]};

export const INSERT_MENU:readonly MenuSection[]=[
 {id:"media",label:S.insert.groups.media,items:[
  {id:"image",title:S.insert.image.title,hint:S.insert.image.hint,icon:"image",accept:"image/*"},
  {id:"brand",title:S.insert.brand.title,hint:S.insert.brand.hint,icon:"brand",accept:"image/*,application/pdf,.svg"},
  {id:"video",title:S.insert.video.title,hint:S.insert.video.hint,icon:"video",accept:"video/*"}]},
 {id:"documents",label:S.insert.groups.documents,items:[
  {id:"document",title:S.insert.document.title,hint:S.insert.document.hint,icon:"document",accept:"application/pdf,application/json,.md,.markdown,.txt,.json"}]}
];
export const visibleInsertMenu=():MenuSection[]=>INSERT_MENU.map(s=>({...s}));

/** Search folding: lower case, accents removed, spaces collapsed. */
export const foldSearch=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\s+/g," ").trim();
/**
 * Filters the menu as the user types: an entry stays when every word of the query appears in its title, hint or group label. Entries whose title matches
 * come first, and the sections that have one. An empty query returns the menu unchanged.
 */
export function filterInsertMenu(sections:readonly MenuSection[],query:string):MenuSection[]{
 const words=foldSearch(query).split(" ").filter(Boolean);
 if(!words.length)return sections.map(s=>({...s}));
 const has=(text:string)=>{const hay=foldSearch(text);return words.every(w=>hay.includes(w));};
 const out=sections.map(s=>{const items=s.items.filter(i=>has([i.title,i.hint,s.label??""].join(" ")));const byTitle=items.filter(i=>has(i.title));
  return {...s,items:[...byTitle,...items.filter(i=>!byTitle.includes(i))],titled:byTitle.length>0};}).filter(s=>s.items.length>0);
 return [...out.filter(s=>s.titled),...out.filter(s=>!s.titled)].map(({titled:_t,...s})=>s);
}
