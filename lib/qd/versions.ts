/**
 * Every design's versions as one line (studio/lineage.py; the owner, 2026-11-22: "all the chat when there is a revision on designs or pilot needs to get
 * updated with a drop down for previous revision that can be restored, but always all cards get updated with latest version of that pilot type").
 * Each card shows its line's latest version; the earlier ones live only in the card's version menu. A direction's versions read as its own count
 * ("D v4"), never the hub's internal number. Pure; safe in the browser and in tests.
 */
import type {HistoryEntry,Lines,PilotData,PilotRound} from "./api";
import {S} from "./strings";

export const lineKey=(scope:string,kind:string,version:number)=>scope+":"+kind+":"+version;
/** The line a version belongs to, or null when the lines are not known (yet). */
export const lineOf=(lines:Lines|null|undefined,scope:string,kind:string,version:number)=>lines?.of[lineKey(scope,kind,version)]??null;
/** The latest hub version of the line a version belongs to (itself when unknown). */
export function latestVersion(lines:Lines|null|undefined,scope:string,kind:string,version:number):number{
 const id=lineOf(lines,scope,kind,version);return id?lines!.lines[id]?.latest??version:version;
}
/** "v4": a version's own label, from the history entry, the card, or the lines' revision map; the hub number only as a last resort. */
export function versionLabel(x:{label?:string;revision?:number;version:number},lines?:Lines|null,scope?:string,kind?:string):string{
 if(x.label){const m=/v\d+\s*$/.exec(x.label);return m?m[0].trim():x.label;}
 const n=x.revision??(lines&&scope&&kind?lines.revision?.[lineKey(scope,kind,x.version)]:undefined);
 return "v"+(n??x.version);
}
/**
 * Each card at its line's latest version: the set's card of the same kind and letter that the hub lists now (each set lists every direction once, at
 * its latest), when it is newer than the stored one.
 */
export function latestCards<T extends Pick<PilotData,"kind"|"letter"|"version">>(cards:readonly T[],current:readonly T[]|undefined):(T&{updated?:string})[]{
 // The whole card comes from the latest version (its preview, idea, rationale, trade-offs, hook, gate, palette and type), never the stored copy;
 // `updated` says so ("v5") so the card can tell the person quietly rather than swap silently.
 return cards.map(c=>{const n=current?.find(x=>x.kind===c.kind&&x.letter===c.letter);return n&&n.version>c.version?{...n,updated:versionLabel(n as T&{label?:string;revision?:number})}:c;});
}
/** One card per letter: its newest version in the round (a stored round may hold a direction more than once). */
export function onePerLetter<T extends {letter:string;version:number}>(cards:readonly T[]):T[]{
 const out:T[]=[];
 for(const c of cards){const i=out.findIndex(x=>x.letter===c.letter);if(i<0)out.push(c);else if(c.version>out[i].version)out[i]=c;}
 return out;
}
/**
 * The cards a pilots message shows: a revision or a restore shows only that design; a new idea shows only what it added unless the person asked to
 * compare (`showAll`), with the rest of the set a tap away ("Show all N directions"); an older stored round shows its set. Each direction once.
 */
export function roundView<T extends Pick<PilotData,"kind"|"letter"|"version">>(r:Pick<PilotRound,"added"|"showAll"|"revised"|"setSize">&{cards:readonly T[]},set:readonly T[]|undefined,expanded:boolean):{cards:(T&{updated?:string})[];hidden:number}{
 const all=onePerLetter(latestCards(r.cards,set)),added=r.added??[];
 if(r.revised){const only=all.filter(c=>added.includes(c.letter));return {cards:only.length?only:all,hidden:0};}
 if(r.showAll!==false)return {cards:all,hidden:0};
 const mine=all.filter(c=>added.includes(c.letter)),own=mine.length?mine:all;
 const whole=onePerLetter(latestCards([...(set??[]),...all],set));
 const size=Math.max(r.setSize??0,whole.length);
 if(expanded)return {cards:whole.length>own.length?whole:own,hidden:0};
 return {cards:own,hidden:Math.max(0,size-own.length)};
}
/** Which card a set opens on: the only one; else the chosen one; else the one this job added (never simply the first of the set). */
export function initialCard(cards:readonly {id:string;letter:string}[],added:readonly string[]=[],chosen?:string):number{
 if(cards.length<=1)return 0;
 const c=chosen?cards.findIndex(x=>x.id===chosen):-1;if(c>=0)return c;
 const a=cards.findLastIndex(x=>added.includes(x.letter));return a>=0?a:0;
}
/** The version menu's rows: newest first, each with its label, the latest marked, and whether it can be restored (every one but the latest). */
export function historyRows(h:{latest:number;versions:readonly HistoryEntry[]}){
 const label=(n:number)=>{const e=h.versions.find(x=>x.version===n);return e?versionLabel(e):"v"+n;};
 return [...h.versions].sort((a,b)=>b.version-a.version).map(v=>({...v,label:versionLabel(v),latest:v.version===h.latest,restorable:v.version!==h.latest,
  note:cleanNote(v.note,v.restored_from?label(v.restored_from):null)}));
}
/**
 * A version's note as the menu shows it: the person's own words on one line, without the studio's plumbing ("revised:", #tags, "restored vN"); a
 * restore reads "Restored from v6" (in the line's own numbers when known).
 */
export function cleanNote(note:string|null|undefined,restoredFrom?:string|null):string{
 const words=(note??"").replace(/^\s*revised\s*:\s*/i,"").replace(/(^|\s)#[\w./-]+/g," ").replace(/\brestored\s+v\d+\b[.,;:]?/gi," ").replace(/\s+/g," ").trim();
 return restoredFrom?(words?S.lineage.restoredFrom(restoredFrom)+" · "+words:S.lineage.restoredFrom(restoredFrom)):words;
}
/**
 * One choice at a time (the owner, 2026-11-22: "it shows 2 chosen in brand hub"): of every chosen direction, only the latest one (the newest set, then
 * the newest version) is the current choice; any other chosen or retired one reads "Earlier choice".
 */
export function currentChoice(rounds:readonly {kind:string;cards:readonly {id:string;status:string;version:number}[]}[]):string|null{
 const n=(k:string)=>Number(/(\d+)$/.exec(k)?.[1]??0);
 let best:{id:string;r:number;v:number}|null=null;
 for(const r of rounds)for(const c of r.cards)if(c.status==="chosen"){const x={id:c.id,r:n(r.kind),v:c.version};if(!best||x.r>best.r||x.r===best.r&&x.v>best.v)best=x;}
 return best?.id??null;
}
/** The status a card or version shows: "chosen" and "approved" only for the current one; a superseded or retired one is an earlier choice. */
export function shownStatus(status:string,current:boolean):string{
 if(status==="deprecated")return "earlier";
 if((status==="chosen"||status==="approved")&&!current)return "earlier";
 return status;
}
/**
 * Which cards of a set are peers, shown together with a switcher: the directions this message's round made (its `added`), all of them when it asked to
 * show the whole set, and the chosen one; anything else (an earlier round's direction) folds behind "Earlier directions". Indexes into `cards`.
 */
export function peerIndexes(cards:readonly {id:string;letter:string}[],added:readonly string[]=[],showAll?:boolean,chosen?:string):number[]{
 const all=cards.map((_,i)=>i);
 if(showAll||!added.length)return all;
 const peers=all.filter(i=>added.includes(cards[i].letter)||cards[i].id===chosen);
 return peers.length?peers:all;
}
