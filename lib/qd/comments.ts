/**
 * Comments on live artboards and previews, Figma style (the owner, 2026-11-22: "user can leave comments figma style and then the comment goes into
 * queue of chat with considering the position of comment, qooler understands where user is talking about exactly and applies the feedback").
 * Pure: where a click lands in the page (document pixels at the frame's width, its scroll included), what is there (a short selector, its words, its
 * section), the target the studio receives (POST /api/projects/<p>/comments), the comments' statuses as the job's `comment` events move them, which
 * pins belong on which artboard, and the chip the chat shows. Safe in the browser and in tests.
 */
import type {ElLike} from "./widgets";
import {S} from "./strings";

export type CommentStatus="queued"|"applying"|"done"|"open";
export type CommentDevice="mobile"|"tablet"|"desktop";
/** Where a comment points (studio: POST /comments `target`). Point and box are document CSS pixels at the frame's width, scroll included. */
export type CommentTarget={letter?:string;round?:string;page?:string;device?:CommentDevice;vw?:number;vh?:number;point?:[number,number];box?:[number,number,number,number];
 selector?:string;text?:string;section?:string;url?:string;
 /** A finished design shown in its browser preview. */scope?:string;kind?:string;version?:number;
 /** The website preview. */site?:"1"};
export type CommentItem={id:string;text:string;target:CommentTarget;status:CommentStatus;at:number;job?:string|null;
 /** Shown at once on send, before the studio answered with its id. */local?:boolean};
export type CommentEvent={type:"comment";id:string;status:CommentStatus;text?:string;target?:CommentTarget};
/** Who a frame or preview is, for new comments and for its pins: a live artboard (letter, round), the site, or a finished design (scope, kind, version). */
export type CommentIdentity=Pick<CommentTarget,"letter"|"round"|"site"|"scope"|"kind"|"version">;

const STATUSES:readonly CommentStatus[]=["queued","applying","done","open"];
export const isCommentStatus=(x:unknown):x is CommentStatus=>typeof x==="string"&&(STATUSES as readonly string[]).includes(x);
const DEVICES:readonly CommentDevice[]=["mobile","tablet","desktop"];
const isDevice=(x:unknown):x is CommentDevice=>typeof x==="string"&&(DEVICES as readonly string[]).includes(x);

/** A point on the screen as a document point in the frame: undo the scale, add the page's scroll. */
export function docPoint(client:{x:number;y:number},frame:{left:number;top:number},scale:number,scroll:{x:number;y:number}={x:0,y:0}):[number,number]{
 const k=scale>0?scale:1;
 return [Math.round((client.x-frame.left)/k+scroll.x),Math.round((client.y-frame.top)/k+scroll.y)];
}
/** A document point back on the screen (the pins): the page's scroll off, then the scale. */
export function screenPoint(p:readonly [number,number],frame:{left:number;top:number},scale:number,scroll:{x:number;y:number}={x:0,y:0}){
 return {x:frame.left+(p[0]-scroll.x)*scale,y:frame.top+(p[1]-scroll.y)*scale};
}

/** A short selector for what was clicked: at most four levels, stopping at an id (or a data-slot); tags with up to two classes and their place. */
export function commentSelector(el:ElLike|null|undefined):string{
 const parts:string[]=[];
 for(let e=el,depth=0;e&&depth<4&&e.tagName&&!/^(HTML|BODY)$/i.test(e.tagName);e=e.parentElement,depth++){
  const id=e.id,slot=e.getAttribute?.("data-slot");
  if(id){parts.unshift("#"+id);break;}
  if(slot){parts.unshift('[data-slot="'+slot+'"]');break;}
  let n=1;for(let s=e.previousElementSibling;s;s=s.previousElementSibling)if(s.tagName===e.tagName)n++;
  const cls=e.classList?Array.from({length:Math.min(2,e.classList.length)},(_,i)=>"."+e.classList![i]).filter(c=>/^\.[A-Za-z_-][\w-]*$/.test(c)).join(""):"";
  parts.unshift(e.tagName.toLowerCase()+cls+(n>1?":nth-of-type("+n+")":""));
 }
 return parts.join(" > ");
}

/** An element as the section lookup reads it. */
export type SectionEl=ElLike&{querySelector?:(s:string)=>{textContent:string|null;innerText?:string}|null};
/** An element's words as they read (a line break is a space), else its text. */
const said=(e:{textContent?:string|null;innerText?:string}|null|undefined)=>typeof e?.innerText==="string"?e.innerText:e?.textContent;
const SECTION_TAGS=/^(SECTION|HEADER|FOOTER|NAV|MAIN|ARTICLE|ASIDE|FORM)$/i;
const words=(s:string|null|undefined,n:number)=>(s??"").replace(/\s+/g," ").trim().slice(0,n);
const humanize=(s:string)=>s.replace(/[-_]+/g," ").replace(/\s+/g," ").trim().replace(/^\w/,c=>c.toUpperCase());
/**
 * The section a point is in, in words: the nearest section, header, footer, nav, main, article, aside or form (or an element with a data-slot), named by
 * its aria-label, else its data-slot, else its id, else its first heading, else what it is ("Header", "Footer").
 */
export function sectionLabel(el:SectionEl|null|undefined):string{
 for(let e:SectionEl|null|undefined=el;e&&e.tagName&&!/^(HTML|BODY)$/i.test(e.tagName);e=e.parentElement as SectionEl|null|undefined){
  const slot=e.getAttribute?.("data-slot");
  if(!SECTION_TAGS.test(e.tagName)&&!slot)continue;
  const aria=words(e.getAttribute?.("aria-label"),40);if(aria)return aria;
  if(slot)return humanize(slot).slice(0,40);
  if(e.id)return humanize(e.id).slice(0,40);
  const h=words(said(e.querySelector?.("h1,h2,h3,h4")),40);if(h)return h;
  return humanize(e.tagName.toLowerCase());
 }
 return "";
}

/** A comment's target from what is under the click, the frame it is in and who that frame is. Unset values are left out. */
export function buildTarget(o:{point:[number,number];el?:(SectionEl&{textContent?:string|null;innerText?:string})|null;box?:[number,number,number,number]|null;device:CommentDevice;vw:number;vh:number;
 url?:string;page?:string;identity:CommentIdentity}):CommentTarget{
 const sel=o.el?commentSelector(o.el):"",text=words(said(o.el),120),section=o.el?sectionLabel(o.el):"";
 const page=o.page??(o.url?decodeURIComponent((o.url.split("?")[0].split("#")[0].split("/").pop())??""):"");
 const id=Object.fromEntries(Object.entries(o.identity).filter(([,v])=>v!==undefined&&v!==null&&v!==""));
 return {...id,point:o.point,device:o.device,vw:Math.round(o.vw),vh:Math.round(o.vh),...(o.box?{box:o.box.map(Math.round) as [number,number,number,number]}:{}),
  ...(sel?{selector:sel}:{}),...(text?{text}:{}),...(section?{section}:{}),...(o.url?{url:o.url}:{}),...(page?{page}:{})};
}

/** The device a frame width is, for a preview without one (the side panel): a phone under 600 px, a tablet under 1024 px. */
export const deviceForWidth=(w:number):CommentDevice=>w<600?"mobile":w<1024?"tablet":"desktop";

// ---------------------------------------------------------------- the list

/** The studio's list (GET /comments) as items, oldest first; anything malformed is left out. */
export function commentsFrom(list:unknown):CommentItem[]{
 if(!Array.isArray(list))return [];
 return list.flatMap(c=>{
  if(!c||typeof c!=="object")return [];
  const o=c as Record<string,unknown>;
  if(typeof o.id!=="string"||typeof o.text!=="string")return [];
  return [{id:o.id,text:o.text,target:(o.target&&typeof o.target==="object"?o.target:{}) as CommentTarget,status:isCommentStatus(o.status)?o.status:"queued",at:typeof o.at==="number"?o.at:0,
   ...(typeof o.job==="string"?{job:o.job}:{})}];
 }).sort((a,b)=>a.at-b.at);
}
/** A comment sent now: shown at once as queued, under a local id until the studio answers. */
export const localComment=(text:string,target:CommentTarget,at:number):CommentItem=>({id:"local-"+Math.round(at*1000),text,target,status:"queued",at,local:true});
/** The studio answered: the local pin takes its id and status (its place in the list stays). */
export function reconcile(items:readonly CommentItem[],localId:string,server:Partial<CommentItem>&{id:string}):CommentItem[]{
 // Its events already arrived under the studio's id: that copy is newer than the answer, so it stays as it is and the local one goes.
 if(items.some(c=>c.id===server.id&&c.id!==localId))return items.filter(c=>c.id!==localId);
 return items.map(c=>c.id===localId?{...c,...server,target:server.target??c.target,status:isCommentStatus(server.status)?server.status:c.status,local:false}:c);
}
/** A send that failed: its pin goes. */
export const dropComment=(items:readonly CommentItem[],id:string)=>items.filter(c=>c.id!==id);
/** One `comment` event: that comment (by id) moves to its new status; an unknown id is added when the event carries its words and target. */
export function applyCommentEvent(items:readonly CommentItem[],e:CommentEvent):CommentItem[]{
 if(!e||typeof e.id!=="string"||!isCommentStatus(e.status))return [...items];
 const i=items.findIndex(c=>c.id===e.id);
 if(i<0)return typeof e.text==="string"&&e.target?[...items,{id:e.id,text:e.text,target:e.target,status:e.status,at:Date.now()/1000}]:[...items];
 return items.map((c,j)=>j===i?{...c,status:e.status}:c);
}
/** A newer list from the studio, merged: its comments win, local ones still waiting for their answer stay. */
export function mergeComments(items:readonly CommentItem[],server:readonly CommentItem[]):CommentItem[]{
 const ids=new Set(server.map(c=>c.id));
 return [...server,...items.filter(c=>c.local&&!ids.has(c.id))];
}

/** Whether a comment belongs on a frame: the same device and the same design (a live letter, the site, or a finished design's version). */
export function belongsTo(t:CommentTarget,where:CommentIdentity&{device:CommentDevice},status:CommentStatus="queued"):boolean{
 if(t.device&&t.device!==where.device)return false;
 if(where.site)return t.site==="1";
 if(where.scope)return t.scope===where.scope&&t.kind===where.kind&&Number(t.version)===Number(where.version);
 if(where.letter){
  if(t.letter!==where.letter||t.site||t.scope)return false;
  // A done comment of an earlier round stays with that round; one still to do follows the letter into its revision.
  return status!=="done"||!t.round||!where.round||t.round===where.round;
 }
 return false;
}
/** The pins of one frame, numbered by their place in the whole list (1 is the oldest comment), each with its document point. */
export function pinsFor(items:readonly CommentItem[],where:CommentIdentity&{device:CommentDevice}){
 return items.flatMap((c,i)=>c.target.point&&belongsTo(c.target,where,c.status)?[{n:i+1,id:c.id,text:c.text,status:c.status,point:c.target.point}]:[]);
}

/** The chat chip: "A · Mobile · Hero", "Site · Desktop · Footer", the design's own words for a finished one. */
export function commentChip(t:CommentTarget|null|undefined):string{
 if(!t)return "";
 const who=t.site?S.comments.site:t.letter?t.letter:t.scope?S.comments.design(t.kind,t.version):"";
 const dev=isDevice(t.device)?S.canvas.deviceShort[t.device]:"";
 return [who,dev,t.section||(t.text?"“"+t.text.slice(0,32)+"”":"")].filter(Boolean).join(" · ");
}
/** The live region's line for a status change. */
export const commentSpoken=(status:CommentStatus)=>S.comments.spoken[status];
