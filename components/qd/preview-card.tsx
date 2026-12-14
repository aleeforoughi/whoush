"use client";
import {useLayoutEffect,useRef,useState} from "react";
import {DesignerCursor} from "@/components/qd/designer-cursor";
import {usePageVisible,useReducedMotion} from "@/components/qd/use-reduced-motion";
import {buildTarget,motionPlan} from "@/lib/qd/canvas";
import {ExternalLink,Globe,Maximize2,RotateCw} from "lucide-react";
import {Badge,Button,Icon} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";

/** The width the preview page is laid out at before it is scaled into the card: a desktop viewport, so the card shows the site as a visitor sees it. */
const PAGE_W=1280,PAGE_H=800;

/**
 * The site itself, live, in a 16:10 frame: the page is laid out at desktop width and scaled to the frame (so it is the real layout, not a phone layout
 * squeezed). Not interactive inside the card (the panel and the new tab are for that), so a scroll over the card still scrolls the chat.
 */
export function SiteFrame({src,title,interactive=false,className=""}:{src:string;title:string;interactive?:boolean;className?:string}){
 const box=useRef<HTMLDivElement>(null),[scale,setScale]=useState(0);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>setScale(el.clientWidth/PAGE_W));ro.observe(el);return()=>ro.disconnect();},[]);
 return <div ref={box} className={"relative w-full overflow-hidden rounded-control bg-surface-hover "+className} style={{aspectRatio:PAGE_W+" / "+PAGE_H}}>
  {scale>0&&<iframe src={src} title={title} tabIndex={interactive?0:-1} aria-hidden={interactive?undefined:true} loading="lazy"
   style={{width:PAGE_W,height:PAGE_H,transform:"scale("+scale+")",transformOrigin:"0 0"}} className={"absolute start-0 top-0 border-0 bg-background "+(interactive?"":"pointer-events-none")}/>}
 </div>;
}

/**
 * The site preview as a card in the conversation (Whoush's PreviewCard pattern): the title row on top ("Site preview" and its state, a button that opens
 * the preview panel), the site under it at the card's full width (a tap opens the panel), then "Open in a new tab" and "Reload" as the card's buttons. While
 * Qooler is building and nothing is written yet, the frame is Whoush's waiting stage (the sweep, and its highway game on hover), counting the steps.
 * `version` changes whenever a file is written, which reloads the frame.
 */
/**
 * The designer's cursor over the live site while Qooler builds (new; docs/DESIGN_SYSTEM-additions.md: Live Canvas): each written file moves it to a band
 * of the page (lower with each write), clicks and selects it, and a light sweep crosses the preview while it reloads. Nothing with reduced motion.
 */
function BuildCursor({path,n,version}:{path:string;n:number;version:number}){
 const box=useRef<HTMLDivElement>(null),[size,setSize]=useState({w:0,h:0});
 const reduced=useReducedMotion(),visible=usePageVisible(),plan=motionPlan(reduced);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>setSize({w:el.clientWidth,h:el.clientHeight}));ro.observe(el);return()=>ro.disconnect();},[]);
 const t=buildTarget(path,n),rect={x:t.x*size.w,y:t.y*size.h,w:t.w*size.w,h:t.h*size.h};
 return <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-control">
  {plan.sweep&&version>0&&<span key={version} className="qooler-sweep absolute inset-y-0 w-1/2 bg-linear-to-r from-transparent via-primary/15 to-transparent" style={{left:0}}/>}
  {size.w>0&&<DesignerCursor target={{x:rect.x+rect.w*.4,y:rect.y+rect.h*.5}} pulse={{n,rect}} idle={{x:0,y:0,w:size.w,h:size.h}} enabled={plan.cursor&&visible}/>}
 </div>;
}

export function SitePreviewCard({project,src,version,state,status,onOpen,onReload,lastWrite}:{project:string;src:string;version:number;
 /** Building: the latest site file written and how many so far, for the designer's cursor. */lastWrite?:{path:string;n:number};
 /** "building": Qooler is working now; "ready": the site exists; "none": nothing is written yet. */state:"building"|"ready"|"none";
 /** Steps so far this turn (building only). */steps?:number;/** The live stage line while building. */status?:string;onOpen?:()=>void;onReload?:()=>void}){
 const url=src+(src.includes("?")?"&":"?")+"v="+version;
 const badge=state==="building"?S.preview.building:state==="ready"?S.preview.ready:S.preview.none;
 return <div data-preview-card="" className="flex w-full flex-col gap-3 rounded-card p-4 whoush-widget md:max-w-[36rem]">
  <button type="button" onClick={onOpen} disabled={!onOpen} aria-label={S.preview.title+": "+badge}
   className="flex w-full items-center gap-2 rounded-control px-1 py-0.5 text-start motion-hover not-disabled:hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <Icon icon={Globe} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/>
   <span className="type-label text-fg-primary">{S.preview.title}</span>
   <Badge variant="outline">{state==="building"?S.preview.building:state==="ready"?S.preview.ready:S.preview.live}</Badge>
   {onOpen&&<Icon icon={Maximize2} size={16} aria-hidden="true" className="ms-auto size-4 shrink-0 text-fg-secondary"/>}
  </button>
  {state==="none"
   ?<div className="flex aspect-16/10 w-full items-center justify-center rounded-control bg-surface-hover p-6 text-center type-caption text-fg-secondary">{S.preview.none}</div>
   :state==="building"&&version===0
    // Whoush's stage carries its own `order` for Whoush's card; here it is wrapped so it stays between the title and the buttons.
    // Before the site exists: the calm canvas placeholder, an empty frame on the workspace's dot grid with the stage line; never a step counter.
    ?<div className="qooler-workspace relative flex aspect-16/10 w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-control p-6">
     <span aria-hidden="true" className="qooler-dots absolute inset-0 bg-size-[16px_16px]"/>
     <span aria-hidden="true" className="relative h-1/2 w-3/5 border border-dashed border-line-primary bg-background/40"><span className="absolute -top-5 start-0 type-caption text-fg-tertiary">{S.canvas.site} · {S.canvas.device.desktop}</span></span>
     <p className="relative type-caption text-fg-secondary">{status??S.preview.waiting}</p>
    </div>
    :<button type="button" onClick={onOpen} disabled={!onOpen} aria-label={S.preview.frameTitle(project)} className="block w-full rounded-control motion-hover not-disabled:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
     <span className="relative block"><SiteFrame key={url} src={url} title={S.preview.frameTitle(project)}/>
      {state==="building"&&lastWrite&&<BuildCursor path={lastWrite.path} n={lastWrite.n} version={version}/>}</span>
    </button>}
  {state!=="none"&&<div className="flex gap-2">
   <Button size="sm" variant="secondary" render={<a href={src} target="_blank" rel="noreferrer"/>} nativeButton={false} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={ExternalLink} aria-hidden="true"/>{S.preview.newTab}</Button>
   {onReload&&<Button type="button" size="sm" variant="outline" onClick={onReload} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={RotateCw} aria-hidden="true"/>{S.preview.reload}</Button>}
  </div>}
 </div>;
}
