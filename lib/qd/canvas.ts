/**
 * The Live Canvas (pure): what the studio's `draft` events (studio/server.py) say about the three artboards while Qooler draws its pilots, what the
 * caption and the Next line say, where the designer's cursor should go, and how the canvas hands over to the real PilotSet. Driven only by events, so it
 * never runs ahead of real progress. Safe in the browser and in tests.
 */
import type {PilotStage} from "./api";
import {S} from "./strings";

/** A new set starts with two directions; "one more" adds the next letter, up to Z. */
export const LETTERS=["A","B"] as const;
export type Letter=string;
export type DraftFile="pilot.json"|"tokens.json"|"foundation.json"|"template.json"|"specimen.html"|"skeleton.html";
export type DraftEvent={type:"draft";stage:PilotStage;round:string;letter:string;file:string;url:string;current?:boolean};
/** The three artboards each direction gets, mobile first: Mobile, Tablet and Desktop, mirrors of one draft. */
export type ViewportDevice="desktop"|"tablet"|"mobile";
export const VIEWPORTS:readonly ViewportDevice[]=["mobile","tablet","desktop"];
export const isViewport=(x:unknown):x is ViewportDevice=>typeof x==="string"&&(VIEWPORTS as readonly string[]).includes(x);
export type ViewportEvent={type:"viewport";letter:string;device:string};
export const isLetter=(x:unknown):x is Letter=>typeof x==="string"&&/^[A-Z]$/.test(x);
/** The letter after the last one of a set: "C" after A and B. */
export const nextLetterAfter=(letters:readonly string[])=>String.fromCharCode(Math.max(64,...letters.map(l=>l.charCodeAt(0)))+1);
const isPage=(f:string)=>f==="specimen.html"||f==="skeleton.html";

/** One artboard as the events describe it: which files were written and how often (`rev`), and the newest URL of each. */
export type Artboard={letter:Letter;files:Partial<Record<DraftFile,{rev:number;url:string}>>;
 /** Filled from the fetched files. */name?:string;idea?:string;palette:{name:string;value:string}[];fonts:{display?:string;body?:string};
 /** The page draft that is loaded and shown (its rev); a newer write waits until it is fetched. */shown?:{rev:number;url:string};
 /** The newest revision of each file already applied. */applied?:Partial<Record<DraftFile,number>>;
 /** The page draft's sections in order (its data-slot names, else its headings): the Layers list. */layers?:string[];
 /** A still of the design (an existing card's preview image), painted until its live page has. */preview?:string};
export type CanvasState={stage:PilotStage;round:string|null;
 /** The set's letters in order: two for a new set, one more for each "one more". */letters:Letter[];artboards:Record<Letter,Artboard>;
 /** Seeded from a set already made (a "one more" job): a new draft round does not clear it. */seeded?:boolean;
 /** A revise: the name of the one direction being refined (its artboard reads "Halo · revising"). */revising?:string;
 /** The artboard being drawn now (the latest draft). */active:Letter|null;
 /** The latest draft, for the cursor and the caption. */last:{letter:Letter;file:DraftFile;rev:number;seq:number}|null;seq:number;
 /** The pilots arrived: the canvas hands over to the real cards. */done:boolean;
 /** The viewport Qooler is fixing on each artboard (the studio's `viewport` events); none until it says. */viewports?:Record<Letter,ViewportDevice>;
 /** The latest viewport event, for the camera and the cursor. */fixing?:{letter:Letter;device:ViewportDevice;seq:number};
 /** Artboards already announced as complete to screen readers. */announced:Letter[]};

const blank=(letter:Letter):Artboard=>({letter,files:{},palette:[],fonts:{}});
export const emptyCanvas=(stage:PilotStage="foundation",letters:readonly string[]=LETTERS):CanvasState=>({stage,round:null,letters:[...letters],
 artboards:Object.fromEntries(letters.map(l=>[l,blank(l)])),active:null,last:null,seq:0,done:false,announced:[]});
/**
 * A "one more" job's canvas: the set made so far stays on the workspace, drawn and settled (its specimens shown), and one empty artboard waits at the
 * end for the new direction.
 */
export function seedCanvas(stage:PilotStage,cards:readonly {letter:string;name?:string;idea?:string;page?:string;palette?:{name:string;value:string}[];type?:{display?:string;body?:string};preview?:{kind:string;url:string}}[],
 /** The letters this job adds; by default the next one. */adding?:readonly string[]):CanvasState{
 const letters=[...cards.map(c=>c.letter).filter(isLetter)].sort(),add=adding?.length?adding.filter(isLetter):[nextLetterAfter(letters)];
 const c=emptyCanvas(stage,[...letters,...add.filter(l=>!letters.includes(l))].sort());
 for(const k of cards){if(!isLetter(k.letter))continue;const file:DraftFile=stage==="template"?"skeleton.html":"specimen.html";
  c.artboards[k.letter]={...blank(k.letter),...(k.preview?.kind==="image"?{preview:k.preview.url}:{}),...(k.name?{name:k.name}:{}),...(k.idea?{idea:k.idea}:{}),palette:k.palette??[],fonts:{...(k.type?.display?{display:k.type.display}:{}),...(k.type?.body?{body:k.type.body}:{})},
   ...(k.page?{files:{[file]:{rev:1,url:k.page}},shown:{rev:1,url:k.page},applied:{[file]:1}}:{})};}
 return {...c,seeded:true,announced:letters};
}

/**
 * Folds one draft event in. A new round starts a fresh canvas. Events may come in any order (a late file for an earlier letter just makes that
 * artboard active again); every write of a file bumps its revision, so a refetch is cache-busted and a late answer for an older write is ignored.
 */
export function applyDraft(c:CanvasState,e:DraftEvent):CanvasState{
 if(!isLetter(e.letter)||c.done)return c;
 const file=e.file as DraftFile;
 const base=c.round!==null&&c.round!==e.round&&!c.seeded&&!c.revising?emptyCanvas(e.stage):c;
 const a=base.artboards[e.letter]??blank(e.letter),rev=(a.files[file]?.rev??0)+1,seq=base.seq+1;
 const letters=base.letters.includes(e.letter)?base.letters:[...base.letters,e.letter].sort();
 const artboards={...base.artboards,[e.letter]:{...a,files:{...a.files,[file]:{rev,url:e.url}}}};
 return {...base,stage:e.stage,round:e.round,letters,artboards,active:e.letter,last:{letter:e.letter,file,rev,seq},seq};
}

/**
 * Qooler starts fixing one viewport of a direction: that letter becomes active and its artboard for the device takes the focus. A later draft for the
 * letter stays on that device until another viewport event moves it.
 */
export function applyViewport(c:CanvasState,e:ViewportEvent):CanvasState{
 if(!isLetter(e.letter)||!isViewport(e.device)||c.done)return c;
 const seq=c.seq+1,letters=c.letters.includes(e.letter)?c.letters:[...c.letters,e.letter].sort();
 return {...c,letters,artboards:c.artboards[e.letter]?c.artboards:{...c.artboards,[e.letter]:blank(e.letter)},active:e.letter,seq,
  viewports:{...c.viewports,[e.letter]:e.device},fixing:{letter:e.letter,device:e.device,seq}};
}

/**
 * A fetched draft: JSON files fill the label, swatches and type; a page marks which revision is shown. An answer for a revision older than one already
 * applied (a late fetch) is ignored, so the artboard never steps backwards.
 */
export function applyContent(c:CanvasState,letter:Letter,file:DraftFile,rev:number,data:unknown,url?:string):CanvasState{
 const a=c.artboards[letter],cur=a?.files[file];
 if(!a||!cur||rev>cur.rev||(a.applied?.[file]??0)>=rev)return c;
 const applied={...a.applied,[file]:rev};
 let next:Artboard;
 if(isPage(file))next={...a,applied,shown:{rev,url:url??cur.url},...(typeof data==="string"?{layers:pageLayers(data)}:{})};
 else if(file==="pilot.json"&&data&&typeof data==="object"){
  const d=data as {name?:unknown;idea?:unknown;palette?:unknown;type?:{display?:unknown;body?:unknown}};
  next={...a,applied,...(typeof d.name==="string"?{name:d.name.slice(0,40)}:{}),...(typeof d.idea==="string"?{idea:d.idea.slice(0,160)}:{}),
   ...(!a.palette.length&&Array.isArray(d.palette)?{palette:swatches(d.palette)}:{}),
   ...(!a.fonts.display&&d.type&&typeof d.type.display==="string"?{fonts:{display:d.type.display,...(typeof d.type.body==="string"?{body:d.type.body}:{})}}:{})};
 }else if(file==="tokens.json"&&data&&typeof data==="object"){
  const d=data as {colors?:Record<string,unknown>;typography?:{fontFamily?:{display?:unknown;body?:unknown}}};
  const pal=d.colors&&typeof d.colors==="object"?Object.entries(d.colors).flatMap(([name,value])=>typeof value==="string"&&/^#[0-9a-f]{3,8}$/i.test(value)?[{name,value}]:[]).slice(0,8):[];
  const ff=d.typography?.fontFamily;
  next={...a,applied,palette:pal.length?pal:a.palette,fonts:{...a.fonts,...(typeof ff?.display==="string"?{display:ff.display}:{}),...(typeof ff?.body==="string"?{body:ff.body}:{})}};
 }else next={...a,applied};
 return {...c,artboards:{...c.artboards,[letter]:next}};
}
/**
 * A page draft's sections, in order, for the Layers list: each element's data-slot name when the draft names its slots, otherwise its section headings
 * (h1 to h3), tags stripped. At most 14.
 */
export function pageLayers(html:string):string[]{
 const clean=(s:string)=>s.replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&[a-z]+;/g," ").replace(/\s+/g," ").trim().slice(0,40);
 const slots=[...html.matchAll(/data-slot\s*=\s*["']([^"']+)["']/gi)].map(m=>clean(m[1]));
 const list=slots.length?slots:[...html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)].map(m=>clean(m[2]));
 return list.filter((x,i)=>x&&list.indexOf(x)===i).slice(0,14);
}
const swatches=(v:unknown[])=>v.flatMap(s=>s&&typeof s==="object"&&typeof (s as {value?:unknown}).value==="string"?[{name:String((s as {name?:unknown}).name??""),value:(s as {value:string}).value}]:[]).slice(0,8);

export type ArtboardStatus="waiting"|"drawing"|"settled";
/** Not started, being drawn now, or drawn and resting (another artboard is active, or the pilots arrived). */
export function artboardStatus(c:CanvasState,l:Letter):ArtboardStatus{
 const a=c.artboards[l];
 // A direction made before this job (seeded) is settled even when only its letter is known.
 if(!a||!Object.keys(a.files).length)return c.seeded&&c.announced.includes(l)?"settled":"waiting";
 return !c.done&&c.active===l?"drawing":"settled";
}

/** What a pass draws, by file and revision (the studio's pass order: idea, brand file, then the page in passes). */
export function passName(stage:PilotStage,file:DraftFile,rev:number):string{
 const p=S.canvas.pass;
 if(file==="pilot.json")return p.idea;
 if(file==="tokens.json"||file==="foundation.json")return p.paletteType;
 if(file==="template.json")return p.structure;
 if(stage==="template")return rev<=1?p.firstScreen:p.sections;
 return [p.hero,p.typeLadder,p.palette,p.components][Math.min(rev,4)-1];
}

/** "Drawing B: Night Desk · palette": the line the latest draft gives, or null before any draft. */
export function draftCaption(c:CanvasState):string|null{
 const l=c.last;if(!l)return null;
 const a=c.artboards[l.letter]??blank(l.letter);
 return S.canvas.drawing(l.letter,a.name,passName(c.stage,l.file,l.rev));
}

/** A narration line for one artboard ("A: setting the type ladder in Fraunces, for warmth."): its letter and its words, or null. */
export function parseNarration(text:string):{letter:Letter;text:string}|null{
 const m=/^\s*([A-Z])\s*:\s*(.+)$/s.exec(text);
 return m&&isLetter(m[1])?{letter:m[1],text:m[0].trim().replace(/\s+/g," ")}:null;
}
/** A build's narration as a caption: the first sentence, cut to about 90 characters. */
export function buildCaption(text:string):string{
 const line=text.split("\n").find(x=>x.trim())?.trim()??"";
 const first=/^(.+?[.!?])(\s|$)/.exec(line)?.[1]??line;
 return first.length>90?first.slice(0,first.lastIndexOf(" ",88)>40?first.lastIndexOf(" ",88):88).trimEnd()+"…":first;
}

/** The order of build stages, for the Next line. */
const BUILD_NEXT:Record<string,string|null>={reading:S.canvas.next.plan,planning:S.canvas.next.building,researching:S.canvas.next.building,building:S.canvas.next.check,checking:S.canvas.next.jury,reviewing:null};
/**
 * "Next: C's palette": what comes next from the known pass order, or null when it is not known (never a guess, never a time).
 * Foundation: idea, palette and type, then the page in four passes (hero, type ladder, palette, components and signature), then the next letter.
 * Template: idea, structure, the first screen, then sections (how many is not known), then the next letter.
 */
export function nextLine(c:CanvasState|null,buildStage?:string|null):string|null{
 const n=S.canvas.next;
 if(!c){return buildStage?BUILD_NEXT[buildStage]??null:null;}
 const l=c.last;
 if(c.done)return null;
 if(!l){const first=c.letters.find(x=>artboardStatus(c,x)==="waiting");return first?n.of(first,n.idea):null;}
 const after=(next:string)=>n.of(l.letter,next);
 const nextLetter=()=>{const i=c.letters.indexOf(l.letter);return i>=0&&i<c.letters.length-1?n.of(c.letters[i+1],n.idea):n.sideBySide;};
 if(l.file==="pilot.json")return after(c.stage==="template"?n.structure:n.paletteType);
 if(l.file==="tokens.json"||l.file==="foundation.json"||l.file==="template.json")return after(c.stage==="template"?n.firstScreen:n.hero);
 if(c.stage==="template")return l.rev<=1?after(n.sections):null;
 return [n.typeLadder,n.palette,n.components].map(after)[l.rev-1]??nextLetter();
}

/** Where on an artboard the cursor goes: the label for the idea, the swatch row for the brand file, the page (lower as it grows) for a page. */
export type CursorTarget={letter:Letter;region:"label"|"swatches"|"page";/** 0 to 1 down the page, where the newest pass landed. */depth:number};
export function cursorTarget(c:CanvasState,narrated?:Letter|null):CursorTarget|null{
 const l=c.last;
 if(narrated&&(!l||narrated!==l.letter))return {letter:narrated,region:"page",depth:.3};
 if(!l)return null;
 if(l.file==="pilot.json")return {letter:l.letter,region:"label",depth:0};
 if(l.file==="tokens.json"||l.file==="foundation.json"||l.file==="template.json")return {letter:l.letter,region:"swatches",depth:0};
 return {letter:l.letter,region:"page",depth:Math.min(.85,.18+.2*(l.rev-1))};
}

/** How much motion: with reduced motion, no travelling cursor and no sweeps; artboards change with quick fades. */
export function motionPlan(reduced:boolean){
 return reduced?{cursor:false,sweep:false,reveal:false,typing:false,fadeMs:120}:{cursor:true,sweep:true,reveal:true,typing:true,fadeMs:320};
}
/** The time a cursor move takes: 600 to 900 ms by distance. */
export const moveMs=(dx:number,dy:number)=>Math.round(Math.min(900,Math.max(600,600+Math.hypot(dx,dy)*0.6)));

/** Artboards that became complete since the last announcement: one short sentence each, for screen readers. */
export function completions(c:CanvasState):{letters:Letter[];sentences:string[]}{
 const letters=c.letters.filter(l=>!c.announced.includes(l)&&c.artboards[l]&&artboardStatus(c,l)==="settled"&&Boolean(c.artboards[l].files["specimen.html"]||c.artboards[l].files["skeleton.html"]));
 return {letters,sentences:letters.map(l=>S.canvas.complete(l,c.artboards[l].name))};
}

/** The handover: each artboard becomes the card of the same letter in the round that arrived. */
export function handoverPlan(c:CanvasState,cards:readonly {id:string;letter:string}[]){
 return {canvas:{...c,done:true,active:null},pairs:c.letters.flatMap(l=>{const card=cards.findLast(x=>x.letter===l);return card?[{letter:l,cardId:card.id,drawn:Boolean(c.artboards[l]?.shown)}]:[];})};
}

/** During a build: where on the preview a written file lands (a band that moves down with each write), as fractions of the frame. */
export function buildTarget(path:string,n:number){
 if(/\.css$/.test(path))return {x:.06,y:.06,w:.88,h:.5};
 const band=n%3;
 return {x:.08,y:.08+band*.28,w:.84,h:.24};
}

/**
 * A pilot job's first real event: placeholders for the letters it will draw at once, and for a "one more" job the set made so far, drawn and settled.
 * `existing` may be cards or just letters.
 */
export function startCanvas(stage:PilotStage,letters:readonly string[],existing:readonly unknown[]=[]):CanvasState{
 const cards=existing.flatMap(x=>typeof x==="string"?[{letter:x}]:x&&typeof x==="object"&&typeof (x as {letter?:unknown}).letter==="string"?[x as {letter:string}]:[]);
 return cards.length?seedCanvas(stage,cards,letters):emptyCanvas(stage,letters.filter(isLetter).length?letters.filter(isLetter):LETTERS);
}

/**
 * A revise's canvas: one artboard, the direction or structure being refined, labelled "<Name> · revising" from the first second. Its drafts may come
 * in a round of their own (f<n> for a foundation, u<n> for a template) or the set's (r<k>, t<k>): the first draft sets it.
 */
export function reviseCanvas(letter:string,name:string,stage:PilotStage="foundation"):CanvasState{
 return {...emptyCanvas(stage,[isLetter(letter)?letter:"A"]),revising:name};
}

/**
 * A pilot widget while its set is being drawn: the live artboard (its draft page, updating with each draft event); once the job has ended, null, and
 * the widget shows the stored card.
 */
export function livePilotBoard(c:CanvasState|null|undefined,letter:string|undefined,running:boolean){
 if(!running||!c||!letter||c.done||!c.letters.includes(letter))return null;
 return boardsFor(c).find(b=>b.id===letter)??null;
}

const pageOf=(a:Artboard|undefined)=>{const f=a?.files["specimen.html"]??a?.files["skeleton.html"];return f?{rev:f.rev,url:f.url}:a?.shown;};
/** The workspace's boards for a canvas, in the set's order: shared by the inline canvas, full screen and each artboard's own preview. */
export function boardsFor(c:CanvasState){
 return c.letters.map(l=>{const a=c.artboards[l],name=c.revising?S.canvas.revising(a?.name??c.revising):a?.name;return {id:l,letter:l,...(name?{name}:{}),status:artboardStatus(c,l),
  // The newest page draft starts loading the moment its event arrives (not after it is fetched): the frame keeps its last paint until it has painted.
  ...(pageOf(a)?{page:pageOf(a)!}:{}),...(a?.preview?{preview:a.preview}:{}),palette:a?.palette??[],fonts:a?.fonts??{},...(a?.idea?{idea:a.idea}:{})};});
}
/** Where the workspace looks for the latest event: the label for the idea, the strip for the brand file or structure, the page for a page pass. */
export function focusFor(c:CanvasState):{boardId:string;kind:"label"|"strip"|"page";seq:number;device?:ViewportDevice}|null{
 const l=c.last,f=c.fixing;
 // A viewport event newer than the latest draft: the page of that letter's artboard for the device.
 if(f&&(!l||f.seq>l.seq))return {boardId:f.letter,kind:"page",seq:f.seq,device:f.device};
 if(!l)return null;
 const device=c.viewports?.[l.letter];
 return {boardId:l.letter,kind:l.file==="pilot.json"?"label":isPage(l.file)?"page":"strip",seq:l.seq,...(device?{device}:{})};
}

/** Whether a canvas has anything to draw yet: a draft of this job (or a revision's current design), or a direction made before it. Until then no frames show. */
export const hasDesign=(c:CanvasState)=>Boolean(c.last)||c.letters.some(l=>Boolean(c.artboards[l]?.shown||Object.keys(c.artboards[l]?.files??{}).length));
