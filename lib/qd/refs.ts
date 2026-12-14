/**
 * # references (the owner, 2026-11-22: "add # list in input so user can select and refer to #s; design versions all have #s to refer, as well as other
 * items, like references, like pieces, layers, but we sort them latest to oldest"). The studio lists what can be referred to (GET /refs) and resolves a
 * message's "#D-v9/title" to that exact design, piece or file, so the chat only sends plain text with tags. Here: finding the "#query" at the caret, the
 * list's order and groups, inserting a tag, and splitting text into tokens for the chip styling. Pure; safe in the browser and in tests.
 */
export type RefKind="design"|"piece"|"reference"|"image";
export type RefItem={tag:string;label:string;kind:RefKind|string;/** Seconds since the epoch. */at?:number|null;preview?:string|null;url?:string|null;latest?:boolean};

/** A colour ("#fff", "#2438FF", "#2438FF80") is text, not a reference. */
export const isHexColour=(s:string)=>/^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s);
const TAG_CHARS=/^[\w.-]+(?:\/[\w.-]+)*$/;
/** Whether the characters after a "#" make a tag: letters, digits, dots, dashes and "/" for a piece, and not a colour. */
export const isTag=(s:string)=>s.length>0&&TAG_CHARS.test(s)&&!isHexColour(s);

/**
 * The "#query" the caret is in, or null: a "#" at the start or after a space or bracket, then no space up to the caret. "#" alone opens the list (query
 * ""); "# " is just text, and so is a colour once it is complete.
 */
export function hashQuery(text:string,caret:number):{start:number;query:string}|null{
 const before=text.slice(0,caret),m=/(^|[\s([{])#([\w./-]*)$/.exec(before);
 if(!m)return null;
 const query=m[2];
 if(query&&(!TAG_CHARS.test(query)||isHexColour(query)&&query.length>=6))return null;
 return {start:caret-query.length-1,query};
}

/** Newest first; undated last, in the order the studio sent them. */
const newest=(a:RefItem,b:RefItem)=>(b.at??-Infinity)-(a.at??-Infinity);
/**
 * The list for a query: items whose tag or label contains it (any case), grouped by kind, each group newest first and the groups in the order of their
 * newest item, at most `limit` items in all.
 */
export function refGroups(items:readonly RefItem[],query:string,limit=30):{kind:string;items:RefItem[]}[]{
 const q=query.trim().toLowerCase();
 const hit=items.map((x,i)=>({x,i})).filter(({x})=>!q||x.tag.toLowerCase().includes(q)||x.label.toLowerCase().includes(q))
  .sort((a,b)=>newest(a.x,b.x)||a.i-b.i).slice(0,limit).map(({x})=>x);
 const groups:{kind:string;items:RefItem[]}[]=[];
 for(const x of hit){const g=groups.find(y=>y.kind===x.kind);if(g)g.items.push(x);else groups.push({kind:x.kind,items:[x]});}
 return groups;
}
/** The flat order the arrow keys walk: the groups' items one after another. */
export const refOrder=(groups:readonly {items:RefItem[]}[])=>groups.flatMap(g=>g.items);

/** Picking from the list: the "#query" becomes "#tag " and the caret goes after the space. */
export function pickTag(text:string,start:number,caret:number,tag:string):{text:string;caret:number}{
 const after=text.slice(caret).replace(/^[\w./-]*/,""),insert="#"+tag+(after.startsWith(" ")?"":" ");
 const next=text.slice(0,start)+insert+after;
 return {text:next,caret:start+insert.length+(after.startsWith(" ")?1:0)};
}
/** A card's Refer: "#tag " at the caret, with a space before it when the caret follows a word; never sends. */
export function insertTagAt(text:string,caret:number,tag:string):{text:string;caret:number}{
 const at=Math.max(0,Math.min(text.length,caret)),before=text.slice(0,at),after=text.slice(at);
 const lead=before&&!/\s$/.test(before)?" ":"",trail=after.startsWith(" ")?"":" ",insert=lead+"#"+tag+trail;
 return {text:before+insert+after,caret:at+insert.length+(trail?0:1)};
}
/** Text as plain runs and tags, for the field's chip styling (the runs join back to exactly the text). */
export function refTokens(text:string):{text:string;tag:boolean}[]{
 const out:{text:string;tag:boolean}[]=[],re=/(^|[\s([{])#([\w./-]+)/g;let last=0,m:RegExpExecArray|null;
 while((m=re.exec(text))){
  const name=m[2].replace(/[./-]+$/,"");if(!isTag(name))continue;
  const s=m.index+m[1].length,e=s+1+name.length;
  if(s>last)out.push({text:text.slice(last,s),tag:false});
  out.push({text:text.slice(s,e),tag:true});last=e;re.lastIndex=e;
 }
 if(last<text.length)out.push({text:text.slice(last),tag:false});
 return out;
}
/** The tag of another version of the same design: "D-v9" → "D-v4", "full-frame-fv1" → "full-frame-fv3". */
export const retag=(tag:string,revision:number)=>/v\d+$/.test(tag)?tag.replace(/v\d+$/,"v"+revision):tag;
/** A piece of a design from the list: the newest "<letter>-v<n>/<piece>" (pieces exist for each design's newest version only). */
export function pieceTag(items:readonly RefItem[],letter:string,piece:string):string|null{
 const p=piece.toLowerCase().replace(/\s+/g,"-");
 const hit=items.filter(x=>x.kind==="piece"&&new RegExp("^"+letter+"-v\\d+/","i").test(x.tag)&&x.tag.toLowerCase().endsWith("/"+p)).sort(newest)[0];
 return hit?.tag??null;
}
/** A file name's stem as a tag slug: "Alee Portrait 2.JPG" → "alee-portrait-2". */
export const slugStem=(name:string)=>(name.split("/").pop()??"").replace(/\?.*$/,"").replace(/\.[a-z0-9]+$/i,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
/**
 * The tag of a file or image shown in the chat: the listed item with the same url or preview, else the studio's own naming ("ref-<stem>" for an
 * upload, "img-<stem>" for a made image).
 */
export function tagForUrl(items:readonly RefItem[],url:string,kind:"upload"|"image"):string{
 const path=url.replace(/[?#].*$/,""),hit=items.find(x=>[x.url,x.preview].some(u=>u&&u.replace(/[?#].*$/,"")===path));
 return hit?.tag??(kind==="upload"?"ref-":"img-")+slugStem(path);
}
/** The newest listed design of a letter ("D-v9"), for an artboard that is being drawn. */
export const designTag=(items:readonly RefItem[],letter:string)=>items.filter(x=>x.kind==="design"&&new RegExp("^"+letter+"-v\\d+$").test(x.tag)).sort(newest)[0]?.tag??null;
/** The tags a message refers to, each once, in the order they first appear (colours and a bare "#" are text). */
export const tagsInText=(text:string)=>[...new Set(refTokens(text).filter(t=>t.tag).map(t=>t.text.slice(1)))];
/** The message without a tag: every "#tag" goes, with one space beside it, so the words around it close up. */
export function removeTag(text:string,tag:string):string{
 const esc=tag.replace(/[.*+?^${}()|[\]\\/]/g,"\\$&");
 return text.replace(new RegExp("(^|[\\s([{])#"+esc+"(?![\\w./-]*[\\w-])( ?)","g"),(_m,pre:string)=>pre).replace(/ {2,}/g," ").replace(/^ /,"");
}
/** The composer's reference cards: the known items its text refers to, in text order (an unknown tag stays plain text). */
export const referencedItems=(text:string,items:readonly RefItem[])=>tagsInText(text).flatMap(t=>{const x=items.find(i=>i.tag===t);return x?[x]:[];});
