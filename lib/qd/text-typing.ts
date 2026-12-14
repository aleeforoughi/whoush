/**
 * Typing the text a new draft adds (pure parts): which text boxes are new or changed against the artboard's previous version, in the order a designer
 * would type them (headings first, then paragraphs, then buttons and labels, each in reading order), how fast, and how a box is split while it types so
 * its layout never moves (every character stays in place; the untyped ones are only hidden). The DOM driver is in components/workspace.tsx.
 */
export type TextItem={tag:string;text:string};
export const TYPE_CAP=12;
const RANK=(tag:string)=>/^h[1-6]$/.test(tag)?0:tag==="p"||tag==="li"||tag==="blockquote"||tag==="figcaption"?1:2;

/** The elements whose own text is typed: headings, paragraphs, list items, buttons, links and labels. */
export const TYPE_SELECTOR="h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,button,a,label,dt,dd,small,b,strong,span";
/** Normalised text, for comparing versions: trimmed and with whitespace collapsed. */
export const norm=(s:string)=>s.replace(/\s+/g," ").trim();

/**
 * The plan for one new version: indexes into `items` (document order) to type, in typing order and at most `cap`; the other new ones only fade in.
 * An item counts as new when its text did not appear in the previous version (each previous text matches once, so a repeated line is still new).
 */
export function textPlan(prev:readonly string[],items:readonly TextItem[],cap=TYPE_CAP):{type:number[];fade:number[]}{
 const left=new Map<string,number>();
 for(const t of prev){const k=norm(t);if(k)left.set(k,(left.get(k)??0)+1);}
 const fresh:number[]=[];
 items.forEach((it,i)=>{const k=norm(it.text);if(!k)return;const n=left.get(k)??0;if(n>0)left.set(k,n-1);else fresh.push(i);});
 const order=[...fresh].sort((a,b)=>RANK(items[a].tag)-RANK(items[b].tag)||a-b);
 return {type:order.slice(0,cap),fade:order.slice(cap).sort((a,b)=>a-b)};
}

/** Characters a second for a text box: 50 for short ones, faster for long paragraphs so no box takes more than 1.5 s. */
export const typeRate=(len:number)=>Math.max(50,Math.ceil(len/1.5));
/** How long a box takes to type, in ms. */
export const typeMs=(len:number)=>Math.round(len/typeRate(len)*1000);

/** A text box part-way typed: the typed part shows, the rest stays in place but hidden. Together they are always the whole text, so nothing reflows. */
export function splitTyped(text:string,shown:number):{typed:string;rest:string}{
 const n=Math.max(0,Math.min(text.length,shown));
 return {typed:text.slice(0,n),rest:text.slice(n)};
}
