"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Monitor,Smartphone,Tablet,X} from "lucide-react";
import {Dialog as DialogPrimitive} from "@base-ui/react/dialog";
import {Button,Dialog,DialogPortal,Icon} from "@aleeforoughi/feather-react";
import {ARTBOARDS,ARTBOARD_ORDER,type Device} from "@/lib/qd/workspace";
import {DesignerCursor} from "@/components/qd/designer-cursor";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {TYPE_SELECTOR,norm,textPlan} from "@/lib/qd/text-typing";
import {S} from "@/lib/qd/strings";
import {CommentToolButton,PreviewComments,useCommentKeys,useComments} from "@/components/qd/comments";
import type {CommentIdentity} from "@/lib/qd/comments";

const ICON={mobile:Smartphone,tablet:Tablet,desktop:Monitor} as const;
const bust=(url:string,rev:number)=>url+(url.includes("?")?"&":"?")+"v="+rev;

/** What a browser preview shows: a design's page, its name, and (while a job runs) its revision, so it keeps updating. */
export type PreviewTarget={url:string;title:string;device?:Device;rev?:number;
 /** Who this design is, so comments can be pinned on it (a live letter and round, the site, or a finished design's version). */comment?:CommentIdentity};

/**
 * The browser preview (new; docs/DESIGN_SYSTEM-additions.md: Browser preview; the owner, 2026-11-22: "clicking it opens the browser experience of the
 * design, with a close button to come back"): a full-screen layer with a slim browser bar (the page's name, a Mobile, Tablet and Desktop switch, Close)
 * and the page itself, live and fully usable, at that device's true width, centred and scaled to fit. A newer revision crossfades in (the old page stays
 * until the new one has painted). Esc or Close goes back exactly where the person was; focus returns to the button that opened it.
 */
/** What a new version adds, in a page: the first new text element (the same rule as the artboards' typing), else none. */
function changedElement(doc:Document,prev:readonly string[]):{el:HTMLElement|null;texts:string[]}{
 const all:{el:HTMLElement;text:string;tag:string}[]=[];
 doc.querySelectorAll<HTMLElement>(TYPE_SELECTOR).forEach(el=>{const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent??"").join("");if(norm(own))all.push({el,text:own,tag:el.tagName.toLowerCase()});});
 const plan=textPlan(prev,all.map(a=>({tag:a.tag,text:a.text}))),i=plan.type[0]??plan.fade[0];
 return {el:i!==undefined?all[i].el:null,texts:all.map(a=>a.text)};
}

export function BrowserPreview({target,onClose,top,working=false}:{target:PreviewTarget|null;onClose:()=>void;/** While a job runs: its live caption, kept in view. */top?:ReactNode;
 /** A job is working on this design now: Qooler's pointer and selection stay on the page, on what each new version changed. */working?:boolean}){
 const [device,setDevice]=useState<Device>(target?.device??"mobile");
 const [shownFor,setShownFor]=useState<string|null>(null);
 // A new target opens on its own device (mobile first when it names none).
 if(target&&shownFor!==target.title+"|"+(target.device??"")){setShownFor(target.title+"|"+(target.device??""));setDevice(target.device??"mobile");}
 // The stage is measured as soon as it mounts (the dialog's portal may mount it after this component renders).
 const [box,setBox]=useState({w:0,h:0}),ro=useRef<ResizeObserver|null>(null);
 const stage=(el:HTMLDivElement|null)=>{ro.current?.disconnect();ro.current=null;if(!el)return;
  const read=()=>setBox(b=>b.w===el.clientWidth&&b.h===el.clientHeight?b:{w:el.clientWidth,h:el.clientHeight});read();
  ro.current=new ResizeObserver(read);ro.current.observe(el);};
 useEffect(()=>()=>ro.current?.disconnect(),[]);
 const dev=ARTBOARDS[device],k=box.w?Math.min(1,(box.w-16)/dev.w):1,frameH=box.h?Math.max(dev.h,box.h/k):dev.h;
 /** The part of the page in view (page pixels), for the pointer's edge. */
 const view=useRef({h:0,k:1});useEffect(()=>{view.current={h:box.h,k};},[box.h,k]);
 const rev=target?.rev??0,url=target?.url??"";
 // Each revision as a layer: the newest fades in once loaded and the older one then goes, so a live page never flashes.
 const [layers,setLayers]=useState<{rev:number;url:string;loaded:boolean}[]>([]);
 useEffect(()=>{if(!url)return;queueMicrotask(()=>setLayers(ls=>ls.some(l=>l.rev===rev&&l.url===url)?ls:[...ls.slice(-1),{rev,url,loaded:false}]));},[url,rev]);
 useEffect(()=>{const top=layers.at(-1);if(!top?.loaded||layers.length<2)return;const id=window.setTimeout(()=>setLayers(ls=>ls.slice(-1)),300);return()=>window.clearTimeout(id);},[layers]);
 // Qooler's pointer on the live page: what the newest version changed, followed as the person scrolls; only while a job works on this design.
 const reduced=useReducedMotion(),frames=useRef(new Map<string,HTMLIFrameElement|null>()),prevTexts=useRef<string[]>([]),changed=useRef<HTMLElement|null>(null);
 const [mark,setMark]=useState<{x:number;y:number;w:number;h:number;n:number}|null>(null);
 const topLayer=layers.at(-1),topKey=topLayer&&topLayer.loaded?topLayer.url+topLayer.rev:null;
 useEffect(()=>{
  if(!working||!topKey){queueMicrotask(()=>setMark(null));return;}
  const f=frames.current.get(topKey);let doc:Document|null=null;try{doc=f?.contentDocument??null;}catch{doc=null;}
  const win=doc?.defaultView;if(!doc||!win)return;
  const c=changedElement(doc,prevTexts.current);prevTexts.current=c.texts;if(c.el)changed.current=c.el;
  const place=()=>{const el=changed.current;if(!el?.isConnected){setMark(null);return;}const r=el.getBoundingClientRect();
   // Off the part of the page in view (the person scrolled elsewhere): the pointer waits at the nearest edge, pointing the way, instead of vanishing.
   const vh=Math.min(win.innerHeight,view.current.h/Math.max(.01,view.current.k)),y=Math.min(Math.max(r.top,8),Math.max(8,vh-48)),h=r.top>=0&&r.bottom<=vh?r.height:Math.min(r.height,40);
   setMark(m=>({x:r.left,y:y-Math.max(0,y+h+64-vh),w:r.width,h,n:(m?.n??0)+(m&&m.x===r.left&&m.y===y?0:1)}));};
  place();win.addEventListener("scroll",place,{passive:true});win.addEventListener("resize",place);
  return()=>{win.removeEventListener("scroll",place);win.removeEventListener("resize",place);};
 },[working,topKey]);
 // Comments: the speech bubble (or C) turns pins on; Esc leaves commenting first, then the preview.
 const comments=useComments(),canComment=Boolean(comments&&target?.comment);
 const [commenting,setCommenting]=useState(false);
 const keys=useCommentKeys(commenting,setCommenting,canComment);
 if(!target&&commenting)setCommenting(false);
 return <Dialog open={target!==null} onOpenChange={o=>{if(!o)onClose();}}>
  <DialogPortal>
   <DialogPrimitive.Popup aria-label={S.browser.label(target?.title??"")} aria-modal="true" onKeyDownCapture={e=>{if(e.key==="Escape"&&commenting){e.preventDefault();e.stopPropagation();setCommenting(false);}else keys(e);}}
    className="motion-dialog fixed inset-0 z-50 m-0 flex h-dvh w-screen max-w-none flex-col border-0 bg-background text-fg-primary outline-none data-starting-style:opacity-0">
    <div className="flex shrink-0 items-center gap-2 border-b border-line-tertiary px-[max(0.75rem,env(safe-area-inset-left))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
     <p className="min-w-0 flex-1 truncate type-body font-medium text-fg-primary">{target?.title}</p>
     <div role="group" aria-label={S.canvas.devices} className="flex shrink-0 rounded-control bg-surface-subtle p-0.5">
      {ARTBOARD_ORDER.map(d=><button key={d} type="button" aria-pressed={device===d} onClick={()=>setDevice(d)} aria-label={S.canvas.deviceShort[d]} title={S.canvas.deviceShort[d]}
       className={"flex size-11 items-center justify-center rounded-control motion-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:size-9 "+(device===d?"bg-background text-fg-primary shadow-sm":"text-fg-secondary hover:text-fg-primary")}>
       <Icon icon={ICON[d]} size={16} aria-hidden="true"/></button>)}
     </div>
     {canComment&&<CommentToolButton on={commenting} onToggle={()=>setCommenting(c=>!c)} size="lg"/>}
     <DialogPrimitive.Close render={<Button type="button" variant="ghost" size="icon" aria-label={S.browser.close} className="size-11 shrink-0"/>}><Icon icon={X} aria-hidden="true"/></DialogPrimitive.Close>
    </div>
    {top&&<div className="shrink-0 border-b border-line-tertiary px-3 py-2">{top}</div>}
    {commenting&&<p role="status" className="shrink-0 border-b border-line-tertiary bg-surface-subtle px-3 py-1.5 text-sm text-fg-secondary">{S.comments.toolOn}</p>}
    <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden bg-surface-subtle">
     {box.w>0&&<div className="absolute top-0 overflow-hidden bg-background shadow-md" style={{left:Math.max(0,(box.w-dev.w*k)/2),width:dev.w*k,height:box.h}}>
      {layers.map(l=><iframe key={l.url+l.rev} ref={el=>{frames.current.set(l.url+l.rev,el);}} src={bust(l.url,l.rev)} title={target?.title??""} onLoad={()=>setLayers(ls=>ls.map(x=>x===l?{...x,loaded:true}:x))}
       style={{width:dev.w,height:frameH,transform:"scale("+k+")",transformOrigin:"0 0"}} className={"absolute start-0 top-0 border-0 bg-background transition-opacity duration-300 motion-reduce:transition-none "+(l.loaded?"opacity-100":"opacity-0")}/>)}
      {/* Qooler's pointer and selection over the page, in page pixels scaled to the view (it never takes a click). */}
      {working&&mark&&<div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{"--z":k} as React.CSSProperties}>
       <DesignerCursor target={{x:mark.x+Math.min(mark.w,240)*.6,y:mark.y+mark.h*.6}} pulse={{n:mark.n,rect:{x:mark.x-6,y:mark.y-4,w:mark.w+12,h:mark.h+8}}} idle={{x:0,y:0,w:dev.w,h:box.h/k}} enabled={!reduced}/>
      </div>}
      {canComment&&target?.comment&&<PreviewComments frame={()=>topLayer?frames.current.get(topLayer.url+topLayer.rev)??null:null} scale={k} device={device} identity={target.comment} width={dev.w}
       on={commenting} onDone={()=>setCommenting(false)}/>}
     </div>}
    </div>
   </DialogPrimitive.Popup>
  </DialogPortal>
 </Dialog>;
}
