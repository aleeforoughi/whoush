/**
 * "Do you mean #…?" (owner, 2026-11-08): when a message is about earlier work without a # or a new file («عکسی که فرستادم»، «اون عکسی که ساختی»),
 * Whoush reads the chat (lib/ref-resolver.ts), then confirms what it found before going on: one line when it is sure, a checklist of the #s it thinks
 * of, with their pictures, when it is not. The obvious case is not asked: the result Whoush just made, when the message clearly continues it.
 * Pure: safe in the browser and on the server.
 */
export type RefsFound={tags:readonly string[];sure:boolean;options:readonly string[]};
/** What the confirm card keeps: Whoush's picks (checked at first) and the other items offered. */
export type RefsAsk={sure:boolean;picked:string[];options:string[]};

const list=(items:readonly string[])=>items.length<2?items.join(""):items.slice(0,-1).join("، ")+" و "+items[items.length-1];

/** Whether to ask before going on; `latestWork`: the tag of the last result in the chat. */
export function needsRefConfirm(found:RefsFound,latestWork?:string):boolean{
 if(!found.tags.length)return false;
 return !(found.sure&&found.tags.length===1&&found.tags[0]===latestWork);
}
/** The card's state: Whoush's picks first, then the other items it might mean; six at most. */
export function refsAsk(found:RefsFound):RefsAsk{
 const picked=[...new Set(found.tags)].slice(0,4);
 return {sure:found.sure,picked,options:[...new Set(found.options)].filter(t=>!picked.includes(t)).slice(0,Math.max(0,6-picked.length))};
}
/** The question, with the #s as Persian tags (`fa`). */
export function refsQuestionFa(ask:RefsAsk,fa:(tag:string)=>string):string{
 return ask.sure&&!ask.options.length?"منظورت "+list(ask.picked.map(fa))+" هست؟":"مطمئن نیستم منظورت کدومه؛ هر کدوم منظورته تیک بزن.";
}
/** Whoush's confirmation once chosen («هیچ‌کدوم»: an empty choice). */
export function refsConfirmFa(chosen:readonly string[],fa:(tag:string)=>string):string{
 return chosen.length?"باشه، با "+list(chosen.map(fa))+" ادامه می‌دم.":"باشه، کارهای قبلی رو کنار می‌ذارم و از نو شروع می‌کنم.";
}
export const REFS_TITLE_FA="منظورت کدومه؟";
export const REFS_YES_FA="آره، همینه";
export const REFS_OK_FA="تأیید";
export const REFS_NONE_FA="هیچ‌کدوم";
/** A saved card's state, checked (lib/projects.ts). */
export function isRefsAsk(v:unknown):v is RefsAsk{
 if(typeof v!=="object"||v===null)return false;const o=v as Record<string,unknown>;
 const tags=(x:unknown)=>Array.isArray(x)&&x.length<=6&&x.every(t=>typeof t==="string"&&t.length>0&&t.length<=40);
 return typeof o.sure==="boolean"&&tags(o.picked)&&tags(o.options);
}
