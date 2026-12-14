"use client";
import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {Check,MessageCircle,SendHorizontal} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {buildTarget,docPoint,deviceForWidth,pinsFor,type CommentDevice,type CommentIdentity,type CommentItem,type CommentTarget} from "@/lib/qd/comments";
import {S} from "@/lib/qd/strings";

/**
 * Comments, Figma style (the owner, 2026-11-22): the person turns on Comment (the speech bubble, or C), points at the exact spot on a live artboard or a
 * preview, writes, and it goes into the chat's queue with where it is, so Qooler applies it there. The studio keeps the list; this context lends it to
 * every artboard and preview, with `add` (shown at once as queued) and `focus` (a chat chip asking to show a pin).
 */
export type CommentsApi={items:CommentItem[];add:(text:string,target:CommentTarget)=>void;
 /** A chat chip asked to show this comment: the artboard or preview that has it brings it into view (n changes on every ask). */focus?:{id:string;n:number}|null};
const Ctx=createContext<CommentsApi|null>(null);
export const CommentsProvider=({value,children}:{value:CommentsApi|null;children:ReactNode})=><Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useComments=()=>useContext(Ctx);

/** The Comment tool's button: a speech bubble, pressed while commenting. */
export function CommentToolButton({on,onToggle,size="sm"}:{on:boolean;onToggle:()=>void;size?:"sm"|"lg"}){
 return <button type="button" aria-pressed={on} onClick={onToggle} aria-label={S.comments.tool} title={S.comments.tool+" ("+S.comments.key+")"} aria-keyshortcuts="c"
  className={"flex shrink-0 items-center justify-center rounded-control motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(size==="lg"?"size-11 sm:size-9 ":"size-8 ")+(on?"bg-(--q-you) text-white":"text-fg-secondary hover:bg-surface-hover hover:text-fg-primary")}>
  <Icon icon={MessageCircle} size={16} aria-hidden="true"/></button>;
}

/** One pin: its number in a round marker with a pointed corner at the spot; its words on hover or focus. Queued outlined, applying filled and pulsing, done a check, open amber. */
export function CommentPin({n,text,status,x,y}:{n:number;text:string;status:CommentItem["status"];x:string|number;y:string|number}){
 return <button type="button" className="q-pin group pointer-events-auto absolute start-0 top-0" data-status={status} style={{transform:"translate3d("+(typeof x==="number"?x+"px":x)+","+(typeof y==="number"?y+"px":y)+",0)"}}
  aria-label={S.comments.pin(n,text,S.comments.status[status])}>
  <span aria-hidden="true" className="q-pin-mark">{status==="done"?<Icon icon={Check} size={16} className="size-3.5"/>:n}</span>
  <span aria-hidden="true" className="q-pin-text">{text}</span>
 </button>;
}

/**
 * The composer at a placed pin: a small card anchored beside it with the field ("Add a comment"); Enter sends, Shift+Enter is a new line, Esc cancels.
 * Focus stays inside while it is open and goes back where it was when it closes. It keeps inside its container.
 */
export function CommentComposer({x,y,bounds,where,onSend,onCancel}:{x:number;y:number;bounds:{w:number;h:number};where:string;onSend:(text:string)=>void;onCancel:()=>void}){
 const [text,setText]=useState(""),box=useRef<HTMLFormElement>(null),field=useRef<HTMLTextAreaElement>(null),back=useRef<Element|null>(null);
 useLayoutEffect(()=>{back.current=document.activeElement;field.current?.focus();return()=>{const b=back.current as HTMLElement|null;if(b?.isConnected)b.focus?.();};},[]);
 const W=Math.min(288,bounds.w-16),left=Math.max(8,Math.min(x+14,bounds.w-W-8)),top=Math.max(8,Math.min(y-10,bounds.h-132));
 const send=()=>{const t=text.trim();if(t)onSend(t);};
 return <form ref={box} role="dialog" aria-label={S.comments.composer(where)} onSubmit={e=>{e.preventDefault();send();}}
  onKeyDown={e=>{
   if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onCancel();return;}
   if(e.key==="Tab"){const els=[...(box.current?.querySelectorAll<HTMLElement>("textarea,button:not([disabled])")??[])];if(!els.length)return;const i=els.indexOf(document.activeElement as HTMLElement);
    if(e.shiftKey&&i<=0){e.preventDefault();els.at(-1)!.focus();}else if(!e.shiftKey&&i===els.length-1){e.preventDefault();els[0].focus();}}
  }}
  onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}
  className="q-comment-composer pointer-events-auto absolute z-40 flex flex-col gap-2 p-2" style={{left,top,width:W}}>
  <p className="truncate px-1 text-sm leading-5 text-fg-secondary">{where}</p>
  <textarea ref={field} value={text} onChange={e=>setText(e.target.value)} rows={2} maxLength={2000} placeholder={S.comments.placeholder} aria-label={S.comments.placeholder}
   onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send();}}}
   className="min-h-16 w-full resize-none rounded-control border border-line-secondary bg-background px-2.5 py-2 text-[15px] leading-[22px] text-fg-primary outline-none placeholder:text-fg-tertiary"/>
  <div className="flex items-center justify-end gap-1">
   <button type="button" onClick={onCancel} className="h-11 rounded-control px-3 text-sm text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:h-9">{S.comments.cancel}</button>
   <button type="submit" disabled={!text.trim()} aria-label={S.comments.send} title={S.comments.send}
    className="flex size-11 items-center justify-center rounded-control bg-primary text-primary-foreground motion-hover hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40"><Icon icon={SendHorizontal} size={16} aria-hidden="true"/></button>
  </div>
 </form>;
}

/** The C key toggles commenting and Esc leaves it, while focus is in this area (never while typing in a field). */
export function useCommentKeys(on:boolean,set:(v:boolean)=>void,enabled:boolean){
 return useCallback((e:React.KeyboardEvent)=>{
  if(!enabled)return;
  const t=e.target as HTMLElement;if(t.closest("textarea,input,[contenteditable=true]"))return;
  if((e.key==="c"||e.key==="C")&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();set(!on);}
  else if(e.key==="Escape"&&on){e.preventDefault();e.stopPropagation();set(false);}
 },[on,set,enabled]);
}

/** What is under a point of a frame's page, as a comment's target (null when the page is not ours to read). */
export function targetAt(doc:Document|null,vx:number,vy:number,o:{device:CommentDevice;vw:number;vh:number;url?:string;identity:CommentIdentity}):CommentTarget|null{
 try{
  const win=doc?.defaultView;if(!doc||!win)return null;
  const el=doc.elementFromPoint(vx,vy) as HTMLElement|null,r=el?.getBoundingClientRect();
  const url=o.url??win.location.pathname+win.location.search;
  return buildTarget({point:[Math.round(vx+win.scrollX),Math.round(vy+win.scrollY)],el:el&&!/^(HTML|BODY)$/i.test(el.tagName)?el:null,
   box:r&&el&&!/^(HTML|BODY)$/i.test(el.tagName)?[r.left+win.scrollX,r.top+win.scrollY,r.width,r.height]:null,device:o.device,vw:o.vw,vh:o.vh,url,identity:o.identity});
 }catch{return null;}
}
/** The box of what is under a point, in the frame's viewport pixels (the hover outline). */
export function boxAt(doc:Document|null,vx:number,vy:number):{x:number;y:number;w:number;h:number}|null{
 try{const el=doc?.elementFromPoint(vx,vy);if(!el||/^(HTML|BODY)$/i.test(el.tagName))return null;const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}catch{return null;}
}

/**
 * Comments over a preview's page (the browser preview, the side panel): a layer the size of the frame's visible part, over a same-origin iframe drawn at
 * `scale`. Off, only the pins take the pointer (the page stays fully usable); on, the layer takes the pointer: a thin purple outline follows what is under
 * it, a click or tap places a pin there and opens the composer, the wheel still scrolls the page. Pins stay on their spot as the page scrolls.
 */
export function PreviewComments({frame,scale,device,identity,on,onDone,width}:{frame:()=>HTMLIFrameElement|null;scale:number;device?:CommentDevice;identity:CommentIdentity;on:boolean;onDone:()=>void;
 /** The page's CSS width (for the device when none is given). */width:number}){
 const api=useComments(),layer=useRef<HTMLDivElement>(null);
 const [scroll,setScroll]=useState({x:0,y:0}),[hover,setHover]=useState<{x:number;y:number;w:number;h:number}|null>(null);
 const [draft,setDraft]=useState<{x:number;y:number;target:CommentTarget}|null>(null),[size,setSize]=useState({w:0,h:0});
 const dev=device??deviceForWidth(width);
 const doc=()=>{try{return frame()?.contentDocument??null;}catch{return null;}};
 // The page's scroll, as it changes (and when its document changes).
 const [tick,setTick]=useState(0);
 useEffect(()=>{const id=window.setInterval(()=>setTick(t=>t+1),1500);return()=>window.clearInterval(id);},[]);
 useEffect(()=>{
  const w=doc()?.defaultView;if(!w)return;
  const read=()=>setScroll(s=>s.x===w.scrollX&&s.y===w.scrollY?s:{x:w.scrollX,y:w.scrollY});read();
  w.addEventListener("scroll",read,{passive:true});return()=>{try{w.removeEventListener("scroll",read);}catch{ /* gone */ }};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the frame's document may be replaced by a newer version
 },[tick]);
 useLayoutEffect(()=>{const el=layer.current;if(!el)return;const ro=new ResizeObserver(()=>setSize({w:el.clientWidth,h:el.clientHeight}));ro.observe(el);return()=>ro.disconnect();},[]);
 useEffect(()=>{if(!on){queueMicrotask(()=>{setHover(null);setDraft(null);});}},[on]);
 if(!api)return null;
 const k=scale>0?scale:1,pins=pinsFor(api.items,{...identity,device:dev});
 const local=(e:React.PointerEvent)=>{const r=layer.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 return <div ref={layer} className={"q-comment-layer absolute inset-0 "+(on?"q-commenting":"pointer-events-none")}
  onPointerMove={on&&!draft?e=>{if(e.pointerType==="touch")return;const q=local(e);const b=boxAt(doc(),q.x/k,q.y/k);setHover(b?{x:b.x*k,y:b.y*k,w:b.w*k,h:b.h*k}:null);}:undefined}
  onPointerLeave={()=>setHover(null)}
  onPointerUp={on&&!draft?e=>{const q=local(e),d=doc(),w=d?.defaultView,vw=w?.innerWidth??width,vh=w?.innerHeight??0;
   const target=targetAt(d,q.x/k,q.y/k,{device:dev,vw,vh,identity});
   if(target){setDraft({x:q.x,y:q.y,target});setHover(null);}}:undefined}
  onWheel={on?e=>{try{doc()?.defaultView?.scrollBy(e.deltaX/k,e.deltaY/k);}catch{ /* not ours */ }}:undefined}>
  {hover&&<span aria-hidden="true" className="q-comment-hover absolute start-0 top-0" style={{transform:"translate3d("+hover.x+"px,"+hover.y+"px,0)",width:hover.w,height:hover.h}}/>}
  {pins.map(p=>{const x=(p.point[0]-scroll.x)*k,y=(p.point[1]-scroll.y)*k;return x<-4||y<-4||(size.h&&y>size.h+4)?null:<CommentPin key={p.id} n={p.n} text={p.text} status={p.status} x={x} y={y}/>;})}
  {draft&&<>
   <span aria-hidden="true" className="q-pin-draft absolute start-0 top-0" style={{transform:"translate3d("+draft.x+"px,"+draft.y+"px,0)"}}/>
   <CommentComposer x={draft.x} y={draft.y} bounds={size} where={whereLabel(draft.target)} onCancel={()=>setDraft(null)}
    onSend={t=>{api.add(t,draft.target);setDraft(null);onDone();}}/>
  </>}
 </div>;
}
/** The composer's heading: where the comment goes. */
export const whereLabel=(t:CommentTarget)=>[t.site?S.comments.site:t.letter??"",t.device?S.canvas.deviceShort[t.device]:"",t.section??""].filter(Boolean).join(" · ");
