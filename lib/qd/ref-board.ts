/**
 * A research board (Qooe Research, research/qooe_research.py in qooechat): what the engine found on the web for a request, shown as one
 * card in the chat. Image references come cropped to the wanted thing, each with its page, licence and how well it fits; facts come with
 * the sources the search really returned. Every engine sends the same shape (a `refs` job event, and `refs` on the stored message).
 */
export type RefKind="character"|"environment"|"wardrobe"|"prop"|"logo"|"vehicle"|"product"|"other";
export type RefPick={id:string;
 /** The cropped picture and the whole picture, as the engine serves them. */crop:string;image:string;w?:number;h?:number;
 /** Where it came from: the page, the source (commons, openverse, web), its licence and author when the source states them. */page?:string;source?:string;licence?:string;author?:string;
 /** What it shows (the vision check) and how well it fits, 0-10. */note?:string;relevance?:number;
 /** "look-only": a real person's face is in it; it guides a look, never a character's face. */use?:"reference"|"look-only"};
export type RefFinding={claim:string;sources:{url:string;live?:number}[]};
export type RefBoard={id:string;what:string;kind:RefKind|string;
 /** working while the engine looks, then done (or stopped: the cap was reached). */state?:"working"|"done"|"stopped"|"failed";
 picks?:RefPick[];answer?:string;findings?:RefFinding[];
 /** What it cost, in USD. */spent?:number;
 /** The pick ids kept in the project, and where (in words). */saved?:string[];savedTo?:string;error?:string};

/** A board replaces the one with its id, or the one it names in `replaces` (the "working" board becomes its result); a new one goes last. */
export function upsertBoard(list:readonly RefBoard[]|undefined,b:RefBoard&{replaces?:string}):RefBoard[]{
 const {type:_t,replaces,...board}=b as RefBoard&{type?:string;replaces?:string};
 const l=list??[],i=l.findIndex(x=>x.id===board.id||(replaces!==undefined&&x.id===replaces));
 return i<0?[...l,board]:l.map((x,j)=>j===i?{...x,...board}:x);
}

/** A link's host for a source line ("commons.wikimedia.org" → "wikimedia.org"). */
export function hostOf(url?:string):string{
 try{const h=new URL(url??"").hostname.replace(/^www\./,"");const p=h.split(".");return p.length>2&&/^(commons|upload|en|m)$/.test(p[0])?p.slice(1).join("."):h;}catch{return "";}
}

/** The research boards kept with a stored message (`refs`, written by the engine; read here so StoredMessage stays as each product slots it). */
export function boardsOf(m:unknown):RefBoard[]{const r=(m as {refs?:unknown}).refs;return Array.isArray(r)?r as RefBoard[]:[];}
