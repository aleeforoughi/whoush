"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {BookOpen,ChevronDown,ChevronRight,Code2,FileText,Globe,History,Image as ImageIcon,LayoutTemplate,Monitor,Palette,Pause,Smartphone,Sparkles,SquareDashedMousePointer,Tablet,type LucideIcon} from "lucide-react";
import {Badge,Icon} from "@aleeforoughi/feather-react";
import {QoolerSelection} from "@/components/qd/designer-cursor";
import {StatusBadge,VersionList} from "@/components/qd/site-versions";
import {FoundationBook} from "@/components/qd/brand-hub";
import {PilotCard} from "@/components/qd/pilot-card";
import {getHub,hubFile,type HubSummary} from "@/lib/qd/api";
import {foundationView,type FoundationDoc,type FoundationView,type TokensDoc} from "@/lib/qd/hub-view";
import {parseCssTokens,pointingLabel,shortSelector,type CssTokens,type Renderer,type Target,type WidgetSpec} from "@/lib/qd/widgets";
import {DEVICES,DEVICE_ORDER,type Device} from "@/lib/qd/workspace";
import {S} from "@/lib/qd/strings";
import {friendlyFile} from "@/lib/qd/build";

type Box={x:number;y:number;w:number;h:number};
export type Pointing={key:string;target:Target;box:Box};
/** What a widget tells the composer: the element under the person's pointer (a target), with its box in the widget's pixels. */
export type HoverReport=(key:string,target:Target,box:Box)=>void;
const ICONS:Record<Renderer,LucideIcon>={image:ImageIcon,svg:ImageIcon,pdf:FileText,file:FileText,html:Globe,page:Globe,section:SquareDashedMousePointer,"design-system":Palette,
 foundation:Sparkles,hub:BookOpen,pilot:LayoutTemplate,versions:History,work:Sparkles};
const DEVICE_ICON={mobile:Smartphone,tablet:Tablet,desktop:Monitor};

// ---------------------------------------------------------------- a live page, read-only, at its true width

/** Finds the element a target names inside a page: its data-slot, its selector, else the first element whose own text contains it. */
function findTarget(doc:Document,t:Target|undefined):Element|null{
 if(!t)return null;
 try{
  if(t.slot){const e=doc.querySelector('[data-slot="'+CSS.escape(t.slot)+'"]')??doc.getElementById(t.slot)??doc.querySelector(t.slot.toLowerCase()==="footer"?"footer":"#__none");if(e)return e;}
  if(t.selector){const e=doc.querySelector(t.selector);if(e)return e;}
 }catch{ /* a selector that is not valid here */ }
 if(t.text){const want=t.text.trim().toLowerCase().slice(0,60);for(const e of doc.querySelectorAll("h1,h2,h3,h4,p,li,a,button,span,footer,section"))if((e.textContent??"").toLowerCase().includes(want))return e;}
 return null;
}

/**
 * The site page, live and scrollable, at its device's true width scaled to the widget (crisp: the iframe renders at its real size). For a section it
 * scrolls to the target and Qooler's selection sits on the real element. It reports what the person's pointer is over, so a direction typed now points
 * there; the pointing ring is drawn on that element (no handles: pointing, not selecting).
 */
export function LivePage({src,path,target,widgetKey,onHover,pointing,height=420,devices=true}:{src:string;path?:string;target?:Target;widgetKey:string;onHover?:HoverReport;
 pointing?:Pointing|null;height?:number;devices?:boolean}){
 const box=useRef<HTMLDivElement>(null),frame=useRef<HTMLIFrameElement>(null);
 const [device,setDevice]=useState<Device>("desktop"),[w,setW]=useState(0),[sel,setSel]=useState<Box|null>(null),[rev,setRev]=useState(0);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>setW(el.clientWidth));ro.observe(el);return()=>ro.disconnect();},[]);
 const dev=DEVICES[device],scale=w?Math.min(1,w/dev.w):0,frameH=Math.round(height/(scale||1));
 // The target, found and kept in view; its box follows the page's own scrolling and reflows.
 useEffect(()=>{
  const f=frame.current;let doc:Document|null=null;try{doc=f?.contentDocument??null;}catch{doc=null;}
  const win=doc?.defaultView;if(!doc||!win||!rev)return;
  const el=findTarget(doc,target);
  // Into view inside the page only: Element.scrollIntoView would also scroll the chat (every scrolling ancestor), and the card would jump.
  if(el){const r=el.getBoundingClientRect();win.scrollTo({top:Math.max(0,win.scrollY+r.top-win.innerHeight/2+r.height/2)});}
  const measure=()=>{if(!el){setSel(null);return;}const r=el.getBoundingClientRect();setSel({x:r.left,y:r.top,w:r.width,h:r.height});};
  measure();
  let last:Element|null=null,raf=0;
  const move=(e:MouseEvent)=>{
   if(!onHover)return;
   if(raf)return;raf=requestAnimationFrame(()=>{raf=0;
    const hit=doc!.elementFromPoint(e.clientX,e.clientY);if(!hit||hit===last)return;last=hit;
    const slotEl=hit.closest("[data-slot]"),el2=(slotEl??hit) as HTMLElement,r=el2.getBoundingClientRect();
    onHover(widgetKey,{...(slotEl?{slot:(slotEl as HTMLElement).dataset.slot}:{}),selector:shortSelector(el2),text:(el2.innerText||"").trim().slice(0,60),...(path?{page:path}:{})},{x:r.left,y:r.top,w:r.width,h:r.height});});
  };
  win.addEventListener("scroll",measure,{passive:true});win.addEventListener("resize",measure);doc.addEventListener("mousemove",move);
  return()=>{win.removeEventListener("scroll",measure);win.removeEventListener("resize",measure);doc!.removeEventListener("mousemove",move);cancelAnimationFrame(raf);};
 },[rev,target,device,onHover,widgetKey,path]);
 const ring=pointing&&pointing.key===widgetKey?pointing:null;
 return <div className="flex flex-col gap-2">
  {devices&&<div role="group" aria-label={S.canvas.devices} className="flex self-end rounded-control bg-surface-subtle p-0.5">{DEVICE_ORDER.map(d=><button key={d} type="button" aria-pressed={device===d} onClick={()=>setDevice(d)} title={S.canvas.device[d]} aria-label={S.canvas.device[d]}
   className={"flex size-8 items-center justify-center rounded-control motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(device===d?"bg-surface-selected text-fg-primary":"text-fg-secondary hover:text-fg-primary")}><Icon icon={DEVICE_ICON[d]} size={16} aria-hidden="true"/></button>)}</div>}
  <div ref={box} className="relative w-full overflow-hidden rounded-control bg-surface-hover" style={{height}}>
   {scale>0&&<div className="absolute top-0 origin-top-left" style={{left:"50%",width:dev.w,height:frameH,transform:"translateX(-50%) scale("+scale+")",transformOrigin:"50% 0"}}>
    <iframe ref={frame} src={src} title={path??src} onLoad={()=>setRev(r=>r+1)} style={{width:dev.w,height:frameH}} className="block border-0 bg-background"/>
   </div>}
   {/* Marks at screen size (never scaled): Qooler's selection on the target, and the ring where the person points. */}
   <div aria-hidden="true" className="pointer-events-none absolute top-0" style={{left:"calc(50% - "+(dev.w*scale)/2+"px)",width:dev.w*scale,height,["--z" as string]:scale}}>
    {sel&&<QoolerSelection r={sel} className="qooler-select-in"/>}
    {ring&&<span className="absolute rounded-control outline-2 outline-dashed outline-(color:--whoush-primary-ink)" style={{left:0,top:0,width:ring.box.w*scale,height:ring.box.h*scale,transform:"translate3d("+ring.box.x*scale+"px,"+ring.box.y*scale+"px,0)"}}>
     <span className="absolute -top-7 start-0 whitespace-nowrap rounded-control bg-background px-1.5 py-0.5 type-caption text-(color:--whoush-primary-ink) shadow-sm">{pointingLabel(ring.target)}</span></span>}
   </div>
  </div>
 </div>;
}

// ---------------------------------------------------------------- files

/**
 * A file that is not an image, a page or a document: never its code (the owner, 2026-11-22: "I don't like to see codes"). Its friendly name and a
 * quiet line; the work itself shows on the design.
 */
function FileNote({path}:{path?:string}){
 return <p className="flex items-center gap-2 type-body-sm text-fg-secondary"><Icon icon={FileText} size={16} aria-hidden="true" className="size-4 shrink-0"/>{S.widgets.fileNote(friendlyFile(path??""))}</p>;
}

// ---------------------------------------------------------------- the brand: design system, foundation, hub, pilot, versions

function useHub(project:string|null|undefined,rev:number){
 const [hub,setHub]=useState<HubSummary|null>(null);
 useEffect(()=>{if(!project)return;let alive=true;getHub(project).then(h=>{if(alive)setHub(h);}).catch(()=>{});return()=>{alive=false;};},[project,rev]);
 return hub;
}
/** The design system as a living spec: the approved foundation (palette roles, type, spacing, grid) and the site's own CSS tokens, re-read on each write. */
function DesignSystemView({project,cssUrl,rev}:{project?:string|null;cssUrl:string;rev:number}){
 const hub=useHub(project,rev);
 const [book,setBook]=useState<FoundationView|null>(null),[css,setCss]=useState<CssTokens|null>(null);
 useEffect(()=>{let alive=true;fetch(cssUrl+(cssUrl.includes("?")?"&":"?")+"v="+rev,{cache:"no-store"}).then(r=>r.ok?r.text():"").then(t=>{if(alive)setCss(t?parseCssTokens(t):null);}).catch(()=>{});return()=>{alive=false;};},[cssUrl,rev]);
 useEffect(()=>{
  const v=hub?.approved;if(!project||!v)return;let alive=true;
  const get=async<T,>(n:string)=>{try{const r=await fetch(hubFile(project,"foundation","brand",v,n),{cache:"no-store"});return r.ok?await r.json() as T:null;}catch{return null;}};
  void Promise.all([get<TokensDoc>("tokens.json"),get<FoundationDoc>("foundation.json")]).then(([t,f])=>{if(alive)setBook(foundationView(t,f,null,hub?.brand?.name??project));});
  return()=>{alive=false;};
 },[project,hub,rev]);
 const empty=!book&&!(css&&(css.colors.length||css.type.length||css.space.length||css.radius.length));
 return <div className="flex flex-col gap-6">
  {book&&<FoundationBook view={book}/>}
  {css&&(css.colors.length+css.type.length+css.space.length+css.radius.length>0)&&<section className="flex flex-col gap-4">
   <h4 className="type-label text-fg-secondary">{S.widgets.tokens}</h4>
   {css.colors.length>0&&<ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">{css.colors.map(c=><li key={c.name} className="flex flex-col overflow-hidden rounded-control border border-line-tertiary">
    <span aria-hidden="true" className="h-12 w-full" style={{background:c.value}}/><span className="flex flex-col gap-0.5 p-2"><span className="type-caption text-fg-primary">--{c.name}</span><span className="font-mono type-caption text-fg-secondary">{c.value}</span></span></li>)}</ul>}
   {css.type.length>0&&<ul className="flex flex-col divide-y divide-line-tertiary">{css.type.map(t=><li key={t.name} className="flex items-baseline gap-3 py-1.5"><span className="w-28 shrink-0 font-mono type-caption text-fg-secondary">--{t.name}</span><span className="truncate text-fg-primary" style={{fontSize:"min("+t.value+", 64px)",lineHeight:1.15}}>Aa {t.value}</span></li>)}</ul>}
   {css.space.length>0&&<ul className="flex flex-col gap-1.5">{css.space.map(t=><li key={t.name} className="flex items-center gap-3"><span className="w-28 shrink-0 font-mono type-caption text-fg-secondary">--{t.name}</span><span aria-hidden="true" className="h-2.5 rounded-control bg-primary/70" style={{width:"min("+t.value+", 100%)"}}/><span className="type-caption text-fg-tertiary">{t.value}</span></li>)}</ul>}
   {css.radius.length>0&&<ul className="flex flex-wrap gap-3">{css.radius.map(t=><li key={t.name} className="flex flex-col items-center gap-1"><span aria-hidden="true" className="size-12 border-2 border-primary/60" style={{borderRadius:t.value}}/><span className="font-mono type-caption text-fg-secondary">{t.value}</span></li>)}</ul>}
  </section>}
  {empty&&<p className="type-body-sm text-fg-secondary">{S.widgets.noTokens}</p>}
 </div>;
}
function FoundationView({project,rev}:{project?:string|null;rev:number}){
 const hub=useHub(project,rev);
 const list=hub?.foundation??[],v=hub?.approved??list.at(-1)?.version;
 if(!project||!v)return <p className="type-body-sm text-fg-secondary">{S.widgets.missing}</p>;
 return <div className="flex flex-col gap-3">
  <div className="flex flex-wrap items-center gap-2"><span className="type-label text-fg-primary">{S.widgets.version(v)}</span><StatusBadge status={list.find(f=>f.version===v)?.status??"proposed"}/></div>
  {/* eslint-disable-next-line @next/next/no-img-element -- the studio's 2× render of the specimen, shown at its display size */}
  <img src={hubFile(project,"foundation","brand",v,"preview.png")} alt={S.widgets.specimen} decoding="async" className="block h-auto w-full rounded-control bg-surface-hover"/>
  {list.length>1&&<ul className="flex flex-col divide-y divide-line-tertiary">{[...list].reverse().map(f=><li key={f.version} className="flex items-center gap-3 py-2"><span className="w-8 type-label tabular-nums">{S.versions.v(f.version)}</span><span className="min-w-0 flex-1 truncate type-body-sm">{f.name??""}</span><StatusBadge status={f.status}/></li>)}</ul>}
 </div>;
}
function HubView({project,rev}:{project?:string|null;rev:number}){
 const hub=useHub(project,rev);
 if(!hub)return <p className="type-caption text-fg-secondary">{S.widgets.loading}</p>;
 const sites=hub.artifacts.filter(a=>a.kind==="site");
 return <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
  {([[S.hub.overview,hub.brand?S.hub.state(hub.brand.state):"–"],[S.hub.foundation,hub.approved?S.versions.v(hub.approved):"–"],[S.hub.templates,hub.approved_template?S.versions.v(hub.approved_template):"–"],[S.hub.sites,String(sites.length)]] as const).map(([k,v])=>
   <div key={k} className="flex flex-col gap-0.5 rounded-control bg-surface-subtle p-3"><dt className="type-caption text-fg-secondary">{k}</dt><dd className="type-label text-fg-primary">{v}</dd></div>)}
 </dl>;
}
function PilotView({project,letter,rev,live}:{project?:string|null;letter?:string;rev:number;live?:ReactNode}){
 const hub=useHub(live?null:project,rev);
 if(live)return <>{live}</>;
 const card=[...(hub?.pilots??[]),...(hub?.template_pilots??[])].flatMap(r=>r.cards).filter(c=>c.letter===letter).at(-1);
 return card?<PilotCard pilot={card}/>:<p className="type-body-sm text-fg-secondary">{S.widgets.missing}</p>;
}
function VersionsView({project,rev,onRestore}:{project?:string|null;rev:number;onRestore?:(v:number)=>void}){
 const hub=useHub(project,rev);
 return <VersionList versions={(hub?.artifacts??[]).filter(a=>a.kind==="site")} onRestore={onRestore}/>;
}

// ---------------------------------------------------------------- the registry and the card

export type WidgetContext={project?:string|null;urlFor:(path:string)=>string;
 /** Bumps when a file is written: live widgets re-read. */rev:number;onHover?:HoverReport;pointing?:Pointing|null;onRestore?:(v:number)=>void;
 /** The live artboard for a pilot widget, when the canvas is drawing it. */livePilot?:(letter:string)=>ReactNode|null};

/** The registry: a renderer per kind of place. Adding a kind is one entry here and one case in lib/widgets.ts resolveWidget. */
export function WidgetView({spec,ctx}:{spec:WidgetSpec;ctx:WidgetContext}):ReactNode{
 const src=spec.src?(spec.src+(spec.src.includes("?")?"&":"?")+"v="+ctx.rev):"";
 switch(spec.renderer){
  // eslint-disable-next-line @next/next/no-img-element -- a project file at its display size
  case "image":return <img src={src} alt={spec.title} decoding="async" className="mx-auto block h-auto max-h-[32rem] max-w-full rounded-control bg-surface-hover object-contain"/>;
  // eslint-disable-next-line @next/next/no-img-element -- an SVG shown as an image (scripts never run)
  case "svg":return <img src={src} alt={spec.title} decoding="async" className="mx-auto block h-auto max-h-[32rem] max-w-full rounded-control bg-background object-contain"/>;
  case "pdf":return <iframe src={src} title={spec.title} className="h-[32rem] w-full rounded-control border-0 bg-background"/>;
  case "file":return <FileNote path={spec.path}/>;
  case "html":case "page":return <LivePage src={src} path={spec.path} widgetKey={spec.key} onHover={ctx.onHover} pointing={ctx.pointing}/>;
  case "section":return <LivePage src={src} path={spec.path} target={spec.target} widgetKey={spec.key} onHover={ctx.onHover} pointing={ctx.pointing}/>;
  case "design-system":return <DesignSystemView project={ctx.project} cssUrl={ctx.urlFor("site/css/tokens.css")} rev={ctx.rev}/>;
  case "foundation":return <FoundationView project={ctx.project} rev={ctx.rev}/>;
  case "hub":return <HubView project={ctx.project} rev={ctx.rev}/>;
  case "pilot":return <PilotView project={ctx.project} letter={spec.target?.letter} rev={ctx.rev} live={spec.target?.letter?ctx.livePilot?.(spec.target.letter):null}/>;
  case "versions":return <VersionsView project={ctx.project} rev={ctx.rev} onRestore={ctx.onRestore}/>;
  default:return null;
 }
}

/**
 * A place in the conversation (new; docs/DESIGN_SYSTEM-additions.md: Widget cards): Whoush's widget anatomy with the place's icon and title, its path
 * as a breadcrumb inside the card (never a folder page), and the live, read-only view. Active while Qooler works there (`top` holds the caption);
 * collapsed to a one-line receipt when Qooler has finished there, still openable.
 */
export function WidgetCard({spec,state="shown",receipt,top,children}:{spec:WidgetSpec;state?:"active"|"receipt"|"shown"|"paused";receipt?:string;top?:ReactNode;children:ReactNode}){
 const [open,setOpen]=useState(state!=="receipt");
 const [was,setWas]=useState(state);
 if(was!==state){setWas(state);setOpen(state!=="receipt");}
 const icon=ICONS[spec.renderer]??FileText;
 return <section aria-label={spec.title} data-widget={spec.key} className={"whoush-widget flex w-full flex-col gap-3 rounded-card p-4 "+(state==="active"?"ring-1 ring-primary/40":"")}>
  <button type="button" onClick={()=>setOpen(o=>!o)} aria-expanded={open} className="flex min-w-0 items-center gap-2 rounded-control px-1 text-start motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <span className={"flex size-8 shrink-0 items-center justify-center rounded-control "+(state==="active"?"bg-primary/15 text-primary":"bg-surface-hover text-fg-secondary")}><Icon icon={icon} size={16} aria-hidden="true"/></span>
   <span className="flex min-w-0 flex-1 flex-col">
    <span className="truncate type-label text-fg-primary">{state==="receipt"&&receipt?receipt:spec.title}</span>
    {spec.crumbs.length>1&&<span aria-label={S.widgets.path} className="flex min-w-0 items-center gap-0.5 truncate type-caption text-fg-tertiary">{spec.crumbs.map((c,i)=><span key={i} className="flex items-center gap-0.5">{i>0&&<Icon icon={ChevronRight} size={16} aria-hidden="true" className="size-3 rtl:-scale-x-100"/>}{c}</span>)}</span>}
   </span>
   {state==="active"&&<Badge variant="outline">{S.widgets.working}</Badge>}
   <Icon icon={ChevronDown} size={16} aria-hidden="true" className={"size-4 shrink-0 text-fg-secondary motion-state "+(open?"rotate-180":"")}/>
  </button>
  {open&&top}
  {open&&<div className="qooler-fade-in">{children}</div>}
 </section>;
}

/** The work card while Qooler works elsewhere: one compact line, in place. */
export function PausedHeader({title}:{title:string}){
 return <div className="whoush-widget flex items-center gap-2 rounded-card px-3 py-2"><Icon icon={Pause} size={16} aria-hidden="true" className="size-4 text-fg-secondary"/>
  <span className="min-w-0 truncate type-label text-fg-primary">{title}</span><span className="ms-auto truncate type-caption text-fg-secondary">{S.widgets.paused}</span></div>;
}
