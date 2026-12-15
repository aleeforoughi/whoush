"use client";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent,type PointerEvent,type RefObject} from "react";
import {AudioLines,ChevronLeft,ChevronRight,Download,FileQuestion,FileText,Film,Images,X,ZoomIn,ZoomOut,type LucideIcon} from "lucide-react";
import {Dialog as DialogPrimitive} from "@base-ui/react/dialog";
import {Badge,Button,Dialog,DialogPortal,Icon} from "@aleeforoughi/feather-react";
import {displayTag,type AttachmentKind} from "@/lib/qd/attachments";
import {HIDE_AFTER_MS,SWIPE_THRESHOLD,hasNext,hasPrev,keyToStep,nextIndex,swipeStep,viewerCounter,type ViewerStep} from "@/lib/qd/viewer";
import {S} from "@/lib/qd/strings";

/** One file in the viewer: a served or object URL the caller owns. */
export type ViewerItem={id:string;kind:AttachmentKind;name:string;url?:string;tag?:string;/** One or two lines under the tag. */caption?:string};
const KIND_ICONS:Record<AttachmentKind,LucideIcon>={image:Images,video:Film,audio:AudioLines,pdf:FileText,json:FileText,md:FileText,zip:FileText,file:FileText};
export const VIEWER_LABEL=S.viewer.label;
const label=(item:ViewerItem)=>item.tag?displayTag(item.tag):item.name;

function useReducedMotion():boolean{
 const [reduced,setReduced]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 useEffect(()=>{
  const q=window.matchMedia("(prefers-reduced-motion: reduce)"),on=()=>setReduced(q.matches);
  on();q.addEventListener("change",on);
  return()=>q.removeEventListener("change",on);
 },[]);
 return reduced;
}
const isRtl=()=>typeof document!=="undefined"&&getComputedStyle(document.documentElement).direction==="rtl";

function Missing(){
 return <div role="status" className="flex max-w-xs flex-col items-center gap-3 p-6 text-center text-fg-secondary">
  <Icon icon={FileQuestion} size={32} aria-hidden="true" className="size-12"/><p className="type-body text-fg-primary">{S.viewer.missing}</p>
 </div>;
}

/**
 * A picture you can explore (Whoush's ZoomableImage): pinch to zoom and drag to move on a phone, the wheel and drag on a computer, double-tap or
 * double-click to zoom in or back; a zoom bar on devices with hover. While zoomed the gestures are the picture's, so a drag never turns into a swipe.
 */
function ZoomableImage({src,alt,onBusy,controls=true}:{src:string;alt:string;onBusy:(busy:boolean)=>void;controls?:boolean}){
 const [v,setV]=useState({s:1,x:0,y:0});
 const pts=useRef(new Map<number,{x:number;y:number}>());
 const pinch=useRef<{d:number;mx:number;my:number;v:{s:number;x:number;y:number}}|null>(null);
 const drag=useRef<{x:number;y:number;v:{s:number;x:number;y:number}}|null>(null);
 const lastTap=useRef(0);
 const [moving,setMoving]=useState(false);
 const set=(n:{s:number;x:number;y:number})=>{const s=Math.min(6,Math.max(1,n.s));const next=s===1?{s:1,x:0,y:0}:{...n,s};setV(next);onBusy(next.s>1);};
 const dist=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
 function down(e:PointerEvent<HTMLDivElement>){
  pts.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const p=[...pts.current.values()];
  if(p.length===2){pinch.current={d:dist(p[0],p[1]),mx:(p[0].x+p[1].x)/2,my:(p[0].y+p[1].y)/2,v};drag.current=null;setMoving(true);onBusy(true);e.stopPropagation();return;}
  const now=Date.now();if(now-lastTap.current<300){set(v.s>1?{s:1,x:0,y:0}:{s:2.5,x:0,y:0});lastTap.current=0;e.stopPropagation();return;}lastTap.current=now;
  if(v.s>1){drag.current={x:e.clientX,y:e.clientY,v};setMoving(true);try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* no capture */}e.stopPropagation();}
 }
 function move(e:PointerEvent<HTMLDivElement>){
  if(!pts.current.has(e.pointerId))return;pts.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const p=[...pts.current.values()];
  if(pinch.current&&p.length>=2){const c=pinch.current,d=dist(p[0],p[1]),mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;set({s:c.v.s*d/c.d,x:c.v.x+(mx-c.mx),y:c.v.y+(my-c.my)});return;}
  if(drag.current){const c=drag.current;set({...c.v,x:c.v.x+e.clientX-c.x,y:c.v.y+e.clientY-c.y});}
 }
 function up(e:PointerEvent<HTMLDivElement>){pts.current.delete(e.pointerId);if(pts.current.size<2)pinch.current=null;if(!pts.current.size){drag.current=null;setMoving(false);onBusy(v.s>1);}}
 const pct=Math.round(v.s*100);
 return <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
  onWheel={e=>set({...v,s:v.s*(e.deltaY<0?1.15:1/1.15)})} className="relative flex size-full touch-none items-center justify-center" style={{cursor:v.s>1?"grab":"default"}}>
  {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL or a served file */}
  <img src={src} alt={alt} draggable={false} className="h-dvh w-auto max-w-full select-none object-contain" style={{transform:`translate(${v.x}px,${v.y}px) scale(${v.s})`,transition:moving?"none":"transform .15s ease-out"}}/>
  <div data-viewer-chrome dir="ltr" onPointerDown={e=>e.stopPropagation()} className={"absolute inset-x-0 bottom-4 mx-auto hidden w-fit items-center gap-2 rounded-control border border-line-secondary bg-surface-subtle px-2 py-1 text-fg-primary shadow-sm [@media(hover:hover)]:flex motion-state "+(controls?"opacity-100":"pointer-events-none opacity-0")}>
   <Button type="button" variant="ghost" size="icon" aria-label={S.viewer.zoomOut} title={S.viewer.zoomOut} disabled={v.s<=1} onClick={()=>set({...v,s:v.s/1.25})}><Icon icon={ZoomOut} aria-hidden="true"/></Button>
   <input type="range" dir="ltr" min={100} max={600} step={1} value={pct} onChange={e=>set({...v,s:Number(e.target.value)/100})} aria-label={S.viewer.zoom} aria-valuetext={pct+"%"} className="h-5 w-32 cursor-pointer accent-primary"/>
   <span className="min-w-10 text-center type-caption tabular-nums">{pct}%</span>
   <Button type="button" variant="ghost" size="icon" aria-label={S.viewer.zoomIn} title={S.viewer.zoomIn} disabled={v.s>=6} onClick={()=>set({...v,s:v.s*1.25})}><Icon icon={ZoomIn} aria-hidden="true"/></Button>
  </div>
 </div>;
}

/** The file itself at the full height of the screen (owner, 2026-12-14: "always full height, not small"): never cropped, narrower only when too wide. */
function Media({item,autoPlay,onBusy,controls=true}:{item:ViewerItem;autoPlay:boolean;onBusy:(busy:boolean)=>void;controls?:boolean}){
 if(!item.url)return <Missing/>;
 if(item.kind==="image")return <ZoomableImage src={item.url} alt={label(item)} onBusy={onBusy} controls={controls}/>;
 if(item.kind==="video")return <video src={item.url} controls playsInline muted autoPlay={autoPlay} aria-label={label(item)} className="h-[calc(100dvh-4rem)] w-auto max-w-full object-contain"/>;
 if(item.kind==="audio")return <div className="flex w-full max-w-md flex-col items-center gap-6 p-6">
  <Icon icon={AudioLines} size={32} aria-hidden="true" className="size-24 text-fg-secondary"/>
  <audio src={item.url} controls aria-label={label(item)} className="w-full"/>
 </div>;
 return <div className="flex w-full max-w-md flex-col items-center gap-4 p-6 text-center">
  <Icon icon={KIND_ICONS[item.kind]} size={32} aria-hidden="true" className="size-24 text-fg-secondary"/>
  <p className="max-w-full break-all type-title text-fg-primary"><bdi>{item.name}</bdi></p>
  <Button variant="secondary" render={<a href={item.url} download={item.name}/>} nativeButton={false}><Icon icon={Download} aria-hidden="true"/>{S.viewer.download}</Button>
 </div>;
}

/** Whether keyboard focus is on one of the overlay controls: the overlays must not fade out from under it. */
function focusInChrome(root:HTMLElement|null):boolean{
 const el=document.activeElement;
 if(!root||!(el instanceof HTMLElement)||!root.contains(el)||!el.closest("[data-viewer-chrome]"))return false;
 try{return el.matches(":focus-visible");}catch{return true;}
}

function ViewerBody({items,index,onIndexChange,stageRef}:{items:ViewerItem[];index:number;onIndexChange:(i:number)=>void;stageRef:RefObject<HTMLDivElement|null>}){
 const item=items[index],n=items.length;
 const busy=useRef(false);
 useEffect(()=>{busy.current=false;},[item.id]);
 const [rtl]=useState(isRtl);
 const reduced=useReducedMotion();
 const [shown,setShown]=useState(true);
 const [bare,setBare]=useState(false),tapTimer=useRef(0);
 useEffect(()=>()=>window.clearTimeout(tapTimer.current),[]);
 const rootRef=useRef<HTMLDivElement>(null),timer=useRef(0);
 const swipe=useRef<{x:number;y:number;id:number;t:boolean}|null>(null);
 const arm=useCallback(()=>{
  window.clearTimeout(timer.current);
  if(reduced)return;
  const tick=()=>{if(focusInChrome(rootRef.current)){timer.current=window.setTimeout(tick,HIDE_AFTER_MS);return;}setShown(false);};
  timer.current=window.setTimeout(tick,HIDE_AFTER_MS);
 },[reduced]);
 /** Pointer move, tap, key press, focus and a new item all bring the overlays back and restart the countdown. */
 const wake=useCallback(()=>{setShown(true);arm();},[arm]);
 useEffect(()=>{arm();return()=>window.clearTimeout(timer.current);},[arm]);
 const visible=(shown||reduced)&&!bare;
 const go=useCallback((step:ViewerStep)=>{const to=nextIndex(index,n,step,rtl);if(to!==index){onIndexChange(to);wake();}},[index,n,rtl,onIndexChange,wake]);
 useEffect(()=>{
  const root=rootRef.current,active=document.activeElement;
  if(root&&(!active||active===document.body||!root.contains(active)))stageRef.current?.focus({preventScroll:true});
 },[index,stageRef]);
 function onKeyDown(e:KeyboardEvent<HTMLDivElement>){
  wake();
  const target=e.target as HTMLElement;
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!e.currentTarget.contains(target)||target.closest("input,textarea,select,video,audio,[contenteditable]"))return;
  const step=keyToStep(e.key,rtl);if(!step)return;
  e.preventDefault();go(step);
 }
 function onPointerDown(e:PointerEvent<HTMLDivElement>){
  wake();
  const t=e.target as HTMLElement;
  if(!e.isPrimary||(e.pointerType==="mouse"&&e.button!==0)||t.closest("[data-viewer-chrome],audio")){swipe.current=null;return;}
  if(t instanceof HTMLVideoElement&&e.clientY>t.getBoundingClientRect().bottom-64){swipe.current=null;return;}
  swipe.current={x:e.clientX,y:e.clientY,id:e.pointerId,t:e.target instanceof HTMLImageElement};
 }
 function onPointerUp(e:PointerEvent<HTMLDivElement>){
  const s=swipe.current;swipe.current=null;
  if(!s||s.id!==e.pointerId||busy.current)return;
  const step=swipeStep(e.clientX-s.x,rtl,SWIPE_THRESHOLD,e.clientY-s.y);
  if(step)go(step);
  else if(s.t&&Math.hypot(e.clientX-s.x,e.clientY-s.y)<10){window.clearTimeout(tapTimer.current);tapTimer.current=window.setTimeout(()=>{setBare(b=>!b);wake();},320);}
 }
 const fade="motion-state "+(visible?"opacity-100":"pointer-events-none opacity-0");
 const PrevIcon=rtl?ChevronRight:ChevronLeft,NextIcon=rtl?ChevronLeft:ChevronRight;
 return <div ref={rootRef} onKeyDown={onKeyDown} onPointerMove={wake} onPointerDownCapture={()=>window.clearTimeout(tapTimer.current)} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={()=>{swipe.current=null;}} onFocusCapture={wake} className="absolute inset-0 overflow-hidden">
  <div ref={stageRef} tabIndex={-1} className="absolute inset-0 flex touch-pan-y items-center justify-center outline-none">
   <Media key={item.id} item={item} autoPlay={!reduced} onBusy={b=>{busy.current=b;}} controls={visible}/>
  </div>
  <p className="sr-only" aria-live="polite">{label(item)} · {viewerCounter(index,n)}</p>
  <div data-viewer-chrome className={"absolute inset-x-0 top-0 z-10 flex flex-wrap items-start gap-2 bg-linear-to-b from-black/75 via-black/45 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-12 "+fade}>
   <DialogPrimitive.Close render={<Button type="button" variant="secondary" size="icon" aria-label={S.viewer.close} className="order-1 max-sm:size-11"/>}><Icon icon={X} aria-hidden="true"/></DialogPrimitive.Close>
   <div className="order-3 flex w-full min-w-0 flex-col items-start gap-1 text-start sm:order-2 sm:w-auto sm:flex-1">
    <div className="flex min-w-0 max-w-full flex-wrap items-center justify-start gap-2">
     <Badge variant="secondary"><bdi>{label(item)}</bdi></Badge>
    </div>
    {item.caption&&<p className="line-clamp-2 max-w-full type-label text-fg-primary">{item.caption}</p>}
   </div>
  </div>
  {n>1&&<>
   <div data-viewer-chrome className={"absolute start-2 top-1/2 z-10 -translate-y-1/2 "+fade}><Button type="button" variant="secondary" size="icon" aria-label={S.viewer.prev} disabled={!hasPrev(index)} onClick={()=>go("prev")}><Icon icon={PrevIcon} aria-hidden="true"/></Button></div>
   <div data-viewer-chrome className={"absolute end-2 top-1/2 z-10 -translate-y-1/2 "+fade}><Button type="button" variant="secondary" size="icon" aria-label={S.viewer.next} disabled={!hasNext(index,n)} onClick={()=>go("next")}><Icon icon={NextIcon} aria-hidden="true"/></Button></div>
   <div aria-hidden="true" className={"pointer-events-none absolute bottom-0 start-0 z-10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] "+fade}><span className="type-caption text-fg-secondary">{viewerCounter(index,n)}</span></div>
  </>}
 </div>;
}

/**
 * The full-screen viewer for images, video, audio and files (Whoush's MediaViewer, without its share, Instagram, edit and details controls, which have no
 * Qooler meaning yet): the whole viewport, no corners, with the controls laid over the media and faded out after 3 seconds without pointer movement. A Base
 * UI dialog (focus trap, Escape, focus return) styled with tokens; the `dark` class gives it Feather's dark tokens in both themes. `index` is the open item
 * or null; moves are reported through `onIndexChange`, closing through `onClose`.
 */
export function MediaViewer({items,index,onIndexChange,onClose,restoreFocusTo}:{
 items:ViewerItem[];index:number|null;onIndexChange:(index:number)=>void;onClose:()=>void;restoreFocusTo?:(item:ViewerItem)=>HTMLElement|null;
}){
 const stageRef=useRef<HTMLDivElement>(null);
 const current=index!==null?items[index]:undefined;
 const open=current!==undefined;
 const was=useRef({open:false,opened:undefined as ViewerItem|undefined,opener:null as HTMLElement|null,last:undefined as ViewerItem|undefined});
 // A layout effect runs before the dialog moves focus into itself, so the opener is still the active element.
 useLayoutEffect(()=>{
  const w=was.current;
  if(current){if(!w.open){w.opened=current;w.opener=document.activeElement instanceof HTMLElement?document.activeElement:null;}w.last=current;}
  w.open=current!==undefined;
 });
 const finalFocus=useCallback(()=>{
  const {opened,opener,last}=was.current;
  if(last&&opened&&last.id!==opened.id)return restoreFocusTo?.(last)??true;
  if(opener&&opener!==document.body&&opener.isConnected)return opener;
  return (opened&&restoreFocusTo?.(opened))??true;
 },[restoreFocusTo]);
 return <Dialog open={open} onOpenChange={o=>{if(!o)onClose();}}>
  <DialogPortal>
   <DialogPrimitive.Popup data-slot="media-viewer" aria-label={VIEWER_LABEL} aria-modal="true" initialFocus={stageRef} finalFocus={finalFocus}
    className="dark motion-dialog fixed inset-0 z-50 m-0 h-dvh w-screen max-w-none overflow-hidden rounded-none border-0 bg-background p-0 text-fg-primary opacity-100 outline-none data-starting-style:opacity-0">
    {current&&index!==null&&<ViewerBody items={items} index={index} onIndexChange={onIndexChange} stageRef={stageRef}/>}
   </DialogPrimitive.Popup>
  </DialogPortal>
 </Dialog>;
}
