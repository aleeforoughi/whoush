"use client";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {Hammer,Maximize2,Minimize2,PenTool,Sparkles,WandSparkles,type LucideIcon} from "lucide-react";
import {Dialog as DialogPrimitive} from "@base-ui/react/dialog";
import {Badge,Button,Dialog,DialogPortal,Icon} from "@aleeforoughi/feather-react";
import {foldStep,initialFold} from "@/lib/qd/fold";
import {Workspace,type BoardSpec} from "@/components/qd/workspace";
import type {HoverReport,Pointing} from "@/components/qd/widgets";
import {filledByLetter,pageRev,type MediaInfo} from "@/lib/qd/media";
import {CaptionBar} from "@/components/qd/live-caption";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {PIPELINE_STAGES,drawingStarted,hasResearch,type PipelineState} from "@/lib/qd/pipeline";
import {ResearchFold,ResearchPhases} from "@/components/qd/research-cards";
import {buildStage,devCard,type BuildStage} from "@/lib/qd/build";
import {BrowserPreview,type PreviewTarget} from "@/components/qd/browser-preview";
import type {Device} from "@/lib/qd/workspace";
import {Check} from "lucide-react";
import {applyContent,boardsFor,hasDesign,completions,draftCaption,focusFor,livePilotBoard,motionPlan,type CanvasState,type DraftFile,type Letter} from "@/lib/qd/canvas";
import {S} from "@/lib/qd/strings";
import type {ChecksState} from "@/lib/qd/checks";

export const PAGE_W=1440,PAGE_H=900;
export const bust=(url:string,rev:number)=>url+(url.includes("?")?"&":"?")+"v="+rev;
type Content={rev:number;data:unknown;url:string};

/** Fetches a draft that may land a moment after its event: every 300 ms, for about 4 s. JSON is parsed; a page comes back as its text (for the Layers list). */
export async function fetchDraft(url:string,json:boolean,signal?:AbortSignal,get:typeof fetch=fetch):Promise<{ok:true;data:unknown}|{ok:false}>{
 for(let i=0;i<14&&!signal?.aborted;i++){
  try{const r=await get(url,{cache:"no-store",signal});if(r.ok)return {ok:true,data:json?await r.json():await r.text()};}catch{ /* not there yet */ }
  await new Promise(res=>setTimeout(res,300));
 }
 return {ok:false};
}

/**
 * The canvas with what its drafts contain: fetches each draft once as its event arrives (with the short retry) and folds it in. One instance per turn,
 * read by the inline canvas and the full-screen workspace alike, so opening or closing full screen interrupts nothing and fetches nothing twice.
 */
export function useCanvasView(canvas:CanvasState|undefined|null):CanvasState|null{
 const [contents,setContents]=useState<Record<string,Content>>({});
 const asked=useRef(new Map<string,number>()),ctls=useRef(new Set<AbortController>());
 // Every file revision the events name is fetched once, not only the latest event's: a page opened mid-job (or a reconnect) replays all the events at
 // once, and fetching only the last one left every other artboard empty and unnamed ("Not started") although it was drawn.
 const wanted=canvas?canvas.letters.flatMap(l=>Object.entries(canvas.artboards[l]?.files??{}).map(([file,f])=>({key:(canvas.round??"")+"|"+l+"|"+file,file,rev:f!.rev,url:f!.url}))):[];
 const wantKey=wanted.map(w=>w.key+"@"+w.rev).join(",");
 useEffect(()=>{
  for(const w of wanted){
   if((asked.current.get(w.key)??0)>=w.rev)continue;
   asked.current.set(w.key,w.rev);
   const ctl=new AbortController();ctls.current.add(ctl);
   void fetchDraft(bust(w.url,w.rev),w.file.endsWith(".json"),ctl.signal).then(r=>{
    ctls.current.delete(ctl);
    if(r.ok)setContents(c=>(c[w.key]?.rev??0)>=w.rev?c:{...c,[w.key]:{rev:w.rev,data:r.data,url:w.url}});
    else if((asked.current.get(w.key)??0)===w.rev)asked.current.set(w.key,w.rev-1);
   });
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- by the set of file revisions named so far
 },[wantKey]);
 useEffect(()=>()=>{ctls.current.forEach(c=>c.abort());},[]);
 return useMemo(()=>canvas?Object.entries(contents).reduce((c,[key,v])=>{const [round,l,f]=key.split("|") as [string,Letter,DraftFile];return round===(canvas.round??"")?applyContent(c,l,f,v.rev,v.data,v.url):c;},canvas):null,[canvas,contents]);
}
/** The caption, with a draft-made line told again with what the files added (the pilot's name); it keeps its line, so it keeps typing. */
export function tellCaption<T extends {text:string}>(caption:T|null,raw:CanvasState,view:CanvasState):T|null{
 return caption&&caption.text===draftCaption(raw)?{...caption,text:draftCaption(view)??caption.text}:caption;
}

/** A board's strip: its palette painted in one by one, its faces, and its idea line. */
function BoardStrip({b,template}:{b:ReturnType<typeof boardsFor>[number];template:boolean}){
 return <div className="flex flex-col gap-2">
  {!template&&<span className="flex min-h-6 items-center gap-1.5">
   {b.palette.length?b.palette.map((s,i)=><span key={s.name+s.value} title={s.name+" "+s.value} className="qooler-fade-in size-6 shrink-0 rounded-control border border-line-tertiary" style={{backgroundColor:s.value,animationDelay:i*110+"ms"}}/>)
    :[0,1,2,3].map(i=><span key={i} aria-hidden="true" className="size-6 rounded-control bg-surface-hover"/>)}
   {b.fonts.display&&<span key={b.fonts.display} className="qooler-fade-in ms-2 type-body-sm text-fg-secondary">{[b.fonts.display,b.fonts.body].filter(Boolean).join(" · ")}</span>}
  </span>}
  {b.idea?<span key={b.idea} className="qooler-fade-in line-clamp-2 max-w-xl type-body-sm text-fg-secondary">{b.idea}</span>:<span aria-hidden="true" className="h-3 w-64 rounded-control bg-surface-hover"/>}
 </div>;
}
/**
 * The canvas's boards for the workspace, with their strips. A page also reloads when an image made for it lands (the studio fills the draft's pending
 * boxes after the design step, with no new draft event): its revision counts the letter's finished media too.
 */
function useBoards(view:CanvasState,media?:Record<string,MediaInfo>):BoardSpec[]{
 const fills=filledByLetter(media),fillKey=Object.entries(fills).map(([l,n])=>l+n).join();
 return useMemo(()=>boardsFor(view).map(b=>({...b,...(b.page?{page:{...b.page,rev:pageRev(b.page.rev,fills[b.letter]??0)}}:{}),strip:<BoardStrip b={b} template={view.stage==="template"}/>})),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- by the view and the letters' finished media
  [view,fillKey]);
}

/** Screen readers: one short sentence per artboard as it completes, once. */
function useCompletions(view:CanvasState){
 const [announced,setAnnounced]=useState<Letter[]>([]),[said,setSaid]=useState<string[]>([]);
 const done=completions({...view,announced:[...view.announced,...announced]}),doneKey=done.letters.join("");
 useEffect(()=>{
  if(!doneKey)return;
  const d=done;queueMicrotask(()=>{setAnnounced(a=>[...a,...d.letters.filter(l=>!a.includes(l))]);setSaid(s=>[...s,...d.sentences.filter(x=>!s.includes(x))]);});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per newly completed set
 },[doneKey]);
 return said;
}

/**
 * Full screen (new; docs/DESIGN_SYSTEM-additions.md): the same live state in the whole viewport. The caption and Next line pinned at the top, the
 * workspace below (zoom, pan, Fit, Follow), the Layers list on wide screens. A Base UI dialog: Esc closes, focus is trapped and returns where it was.
 * Opening or closing it never interrupts the stream or the cursor; it reads the same state as the inline view.
 */
export function LiveFullscreen({open,onOpenChange,title,top,children}:{open:boolean;onOpenChange:(o:boolean)=>void;title:string;top:ReactNode;children:ReactNode}){
 return <Dialog open={open} onOpenChange={onOpenChange}>
  <DialogPortal>
   {/* Safe-area insets on every side; on a phone the caption keeps to two lines and Close stays a 44 px target at the top. */}
   <DialogPrimitive.Popup aria-label={title} aria-modal="true" className="motion-dialog fixed inset-0 z-50 m-0 flex h-dvh w-screen max-w-none flex-col gap-2 overflow-hidden border-0 bg-background px-[max(0.75rem,env(safe-area-inset-left))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg-primary outline-none sm:gap-3 sm:p-4 data-starting-style:opacity-0">
    <div className="flex shrink-0 items-start gap-3">
     <div className="min-w-0 flex-1">{top}</div>
     <DialogPrimitive.Close render={<Button type="button" variant="ghost" size="icon" aria-label={S.canvas.closeFullscreen} className="shrink-0 max-sm:size-11"/>}><Icon icon={Minimize2} aria-hidden="true"/></DialogPrimitive.Close>
    </div>
    {open&&children}
   </DialogPrimitive.Popup>
  </DialogPortal>
 </Dialog>;
}

/**
 * The Live Canvas (new; docs/DESIGN_SYSTEM-additions.md): the main progress view of a pilot job. The typed caption and Next line on top, the design
 * workspace (two artboards for a new set, one more for each "one more"), the thumbnail strip, and buttons for full screen and each artboard's own preview.
 * It only shows what the real events say; the person watches and can look around, but nothing on the artboards is selectable.
 */
/**
 * Whether the live artboards are open or folded (lib/fold.ts): open on movement, folded after 12 s with nothing moving, held while full screen or a
 * preview is open, opened by hand with Open. Without an `activity` count (a replay that is always moving) they are always open.
 */
export function useLiveFold(activity:number|undefined,moving:boolean,held:boolean){
 const [s,setS]=useState(initialFold),movingRef=useRef(moving);
 useLayoutEffect(()=>{movingRef.current=moving;});
 useEffect(()=>{if(activity)queueMicrotask(()=>setS(x=>foldStep(x,{type:"activity",at:performance.now()})));},[activity]);
 useEffect(()=>{queueMicrotask(()=>setS(x=>foldStep(x,{type:"hold",on:held})));},[held]);
 const timed=activity!==undefined;
 useEffect(()=>{if(!timed)return;const id=window.setInterval(()=>setS(x=>foldStep(x,{type:"tick",at:performance.now(),moving:movingRef.current})),1000);return()=>window.clearInterval(id);},[timed]);
 return {open:!timed||s.open,openNow:()=>setS(x=>foldStep(x,{type:"open",at:performance.now()}))};
}
/**
 * The folded live view (the owner, 2026-11-22: "make the thumbnail in pause mode full width and hover opens full screen artboard live consistent with
 * transparent overlay 20% purple", then "show desktop in pause for all"): one still across the card, the whole first screen of the Desktop frame
 * (1440 × 900), contained and centred on the canvas colour, the box as tall as the frame needs to fill its width (at most 220 px). It is a button: hovering or focusing it shows the same purple fill and "Open full screen" as the watched artboards, and it opens full screen. No words on
 * it; screen readers hear once that the live view is paused.
 */
function FoldedStill({page,onOpen}:{page?:{url:string;rev:number};onOpen:()=>void}){
 const box=useRef<HTMLDivElement>(null),[w,setW]=useState(0);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const read=()=>setW(el.clientWidth);const ro=new ResizeObserver(read);ro.observe(el);read();return()=>ro.disconnect();},[]);
 const dev=STILL_FRAME,h=w?Math.min(STILL_MAX_H,Math.round(w*dev.h/dev.w)):STILL_MAX_H,size={w,h},k=w?Math.min(w/dev.w,h/dev.h):0;
 return <div ref={box} className="q-still relative w-full overflow-hidden rounded-card" style={{height:h}} data-device="desktop">
  <p className="sr-only" aria-live="polite">{S.canvas.paused}</p>
  {page&&k>0&&<div aria-hidden="true" className="absolute overflow-hidden bg-background shadow-sm" style={{width:dev.w*k,height:dev.h*k,left:(size.w-dev.w*k)/2,top:(size.h-dev.h*k)/2}}>
   <iframe src={bust(page.url,page.rev)} title="" tabIndex={-1} inert className="pointer-events-none absolute start-0 top-0 origin-top-left border-0 bg-background"
    style={{width:dev.w,height:dev.h,transform:"scale("+k+")"}}/></div>}
  <button type="button" onClick={onOpen} aria-label={S.canvas.reopenLabel} data-still="" className="q-watch absolute inset-0"><span className="q-watch-hint">{S.canvas.openFull}</span></button>
 </div>;
}
/** The folded still shows the Desktop frame's first screen, as tall as it needs to fill the card's width, at most 220 px. */
const STILL_FRAME={w:1440,h:900},STILL_MAX_H=220;

/**
 * The live work's card (the owner, 2026-11-22: "the artboard live preview in conversation needs to be inside a widget card like other cards or widgets
 * in the chat consistently, if clicked on full screen then we show full screen"): the chat's widget shell (surface, radius, padding, the header's icon
 * chip, title and Working badge, as WidgetCard), with Full screen in the header's action spot. Never wider than the chat column.
 */
export function LiveShell({title,icon,active=true,onFull,children,label}:{title:string;icon:LucideIcon;active?:boolean;onFull?:()=>void;children:ReactNode;label?:string}){
 return <section aria-label={label??title} data-widget="live" className={"whoush-widget flex w-full min-w-0 flex-col gap-3 rounded-card p-4 "+(active?"ring-1 ring-primary/40":"")}>
  {/* One content inset for the whole card: the header's icon tile and everything under it share the card's padding edge. */}
  <div className="flex min-w-0 items-center gap-2">
   <span className={"flex size-8 shrink-0 items-center justify-center rounded-control "+(active?"bg-primary/15 text-primary":"bg-surface-hover text-fg-secondary")}><Icon icon={icon} size={16} aria-hidden="true"/></span>
   <span className="min-w-0 flex-1 truncate type-label text-fg-primary">{title}</span>
   {active&&<Badge variant="outline">{S.widgets.working}</Badge>}
   {onFull&&<button type="button" onClick={onFull} aria-label={S.canvas.fullscreen} title={S.canvas.fullscreen}
    className="hit-area flex size-8 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Icon icon={Maximize2} size={16} aria-hidden="true"/></button>}
  </div>
  {children}
 </section>;
}

/**
 * The stage rail (new; docs/DESIGN_SYSTEM-additions.md): the direction round's enforced order, Brief, Research, Moodboards, Drawing, Devices, Gate, with
 * the stages done ticked and the current one marked. It scrolls sideways inside itself on a phone, never the page.
 */
export function StageRail({pipeline}:{pipeline:PipelineState}){
 return <ol aria-label={S.pipeline.label} className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5 type-caption">
  {PIPELINE_STAGES.map((st,i)=>{const done=pipeline.done.includes(st),now=pipeline.stage===st,name=S.pipeline.stage[st];
   return <li key={st} aria-current={now?"step":undefined} className="flex shrink-0 items-center gap-1">
    {i>0&&<span aria-hidden="true" className={"h-px w-3 "+(done||now?"bg-primary/60":"bg-line-secondary")}/>}
    <span className={"inline-flex h-6 items-center gap-1 rounded-control px-1.5 "+(now?"bg-surface-selected font-medium text-fg-primary":done?"text-fg-secondary":"text-fg-tertiary")}>
     {done?<Icon icon={Check} size={16} aria-hidden="true" className="size-3 text-primary"/>:now?<span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none"/>:null}
     {name}<span className="sr-only">{done?", done":now?", now":""}</span></span>
   </li>;})}
 </ol>;
}

export function LiveCanvas({canvas,view:given,caption,prevCaption,next,details,ghost=false,media,onHover,pointing,pipeline,checks,opened=true,activity}:{canvas:CanvasState;
 /** How often the artboards have visibly moved this turn (TurnState.activity): they fold after 12 s of quiet and open again on the next movement. */activity?:number;
 /**
  * The design is being changed this turn (designLive in lib/stages.ts): only then do the artboards open, in their card. Before that the turn shows its
  * caption (with the direction round's stages and research cards), never an idle canvas; the canvas state still loads in the background.
  */opened?:boolean;
 /** The live device check on the artboards, by letter (the turn's `checks`). */checks?:ChecksState;
 /** The direction round's stages, references and moodboards. */pipeline?:PipelineState;
 /** Pointing on the artboards, for a direction typed or spoken now. */onHover?:HoverReport;pointing?:Pointing|null;
 /** The canvas with its drafts' contents (useCanvasView), shared with full screen; fetched here when not given. */view?:CanvasState|null;
 caption:{text:string;seq:number;letter?:Letter}|null;prevCaption?:string;next:string|null;
 /** The full step list, under a small Details disclosure. */details?:ReactNode;/** The handover: drawn once more over the arriving cards while it settles out. */ghost?:boolean;
 media?:Record<string,MediaInfo>}){
 const own=useCanvasView(given?null:canvas),view=given??own??canvas;
 const reduced=useReducedMotion(),plan=motionPlan(reduced);
 const boards=useBoards(view,media),focus=focusFor(view),said=useCompletions(view);
 // Before anything is drawn, the research phases are cards in the chat; the first draft moves the turn to the artboards, the cards folded above them.
 // No empty frames: the canvas shows once there is something to draw (a draft, a revision's current design, a direction made before).
 const drawing=opened&&(pipeline?drawingStarted(pipeline,hasDesign(view)):hasDesign(view)),researching=Boolean(pipeline)&&!drawing;
 const active=view.active??view.last?.letter??view.letters[0]??null;
 const [full,setFull]=useState(false),[single,setSingle]=useState<(PreviewTarget&{id:string})|null>(null);
 /** An artboard's Preview (or a thumbnail's ⤢): that design in the browser preview, at that device, still updating while it is drawn. */
 const preview=(id:string,device?:Device)=>{const b=boards.find(x=>x.id===id);if(b?.page)setSingle({id,url:b.page.url,rev:b.page.rev,title:b.letter+(b.name?" · "+b.name:""),...(device?{device}:{})});};
 // The preview follows its design's newest version while it is drawn.
 const singleBoard=single?boards.find(b=>b.id===single.id):undefined;
 const liveSingle=single?{...single,...(singleBoard?.page?{url:singleBoard.page.url,rev:singleBoard.page.rev}:{})}:null;
 const told=tellCaption(caption,canvas,view);
 // Only while live work is on: never on the handover's ghost or once the cards are in.
 const live=!ghost&&!view.done&&checks?checks.letters:undefined;
 const bar=<CaptionBar caption={told} prev={prevCaption} next={next} typing={plan.typing} live={!ghost&&!view.done} details={details}/>;
 // Comments pin on each artboard as its letter in this round (the browser preview of one artboard too).
 const commentScope=useMemo(()=>({round:view.round}),[view.round]);
 const title=view.revising?S.canvas.card.refining(view.revising):researching?S.canvas.card.preparing:view.stage==="template"?S.canvas.card.structures:S.canvas.card.directions;
 const fold=useLiveFold(ghost?undefined:activity,Boolean(checks&&Object.values(checks.letters).some(l=>l.review!==undefined)),full||single!==null);
 const activeBoard=boards.find(b=>b.id===active);
 // Nothing changed in the design yet: the caption alone (and, for a direction round, its stages and research), no card, no artboards.
 const dock=(bare?:boolean)=><div className="q-progress-dock" data-bare={bare||undefined}>{bar}{pipeline&&!ghost&&<StageRail pipeline={pipeline}/>}</div>;
 if(!opened&&!ghost)return <div className="flex flex-col gap-3">{pipeline&&<ResearchPhases pipeline={pipeline} letters={view.letters}/>}{dock(true)}</div>;
 return <div className={ghost||view.done?"qooler-handover-out":undefined}><LiveShell title={title} label={S.canvas.label} icon={view.revising?WandSparkles:researching?Sparkles:PenTool} active={!ghost&&!view.done} onFull={!ghost&&drawing?()=>setFull(true):undefined}>
  {researching&&pipeline&&!ghost&&<ResearchPhases pipeline={pipeline} letters={view.letters}/>}
  {drawing&&pipeline&&hasResearch(pipeline)&&!ghost&&<ResearchFold pipeline={pipeline} letters={view.letters}/>}
  {/* The still and the folding artboards share one slot of the card, so a folded (zero-height) area never adds a gap under the still. */}
  {drawing&&<div className="flex min-w-0 flex-col">{!fold.open&&<FoldedStill page={activeBoard?.page} onOpen={()=>setFull(true)}/>}
  <div className={"q-fold "+(pipeline&&!ghost?"qooler-fade-in":"")} data-folded={fold.open?undefined:""}><div><Workspace boards={boards} focus={ghost?null:focus} activeId={active} media={media} mirror assets dormant={full||single!==null||!fold.open} watch onOpenFull={ghost?undefined:()=>setFull(true)} onOpenPreview={ghost?undefined:id=>preview(id)} thumbnails={!ghost} onHover={ghost?undefined:onHover} pointing={pointing} checks={live} {...(!ghost&&!view.done?{comment:commentScope}:{})}/></div></div></div>}
  <p className="sr-only" aria-live="polite">{said.join(" ")}</p>
  {!ghost&&<>
   <LiveFullscreen open={full} onOpenChange={setFull} title={S.canvas.label} top={<CaptionBar caption={told} prev={prevCaption} next={next} typing={plan.typing} live={!ghost&&!view.done} compact/>}>
    {pipeline&&<StageRail pipeline={pipeline}/>}
    <Workspace boards={boards} focus={focus} activeId={active} media={media} mirror assets full layersPanel onOpenPreview={id=>preview(id)} onPreview={preview} onHover={onHover} pointing={pointing} checks={live} {...(!view.done?{comment:commentScope}:{})}/>
   </LiveFullscreen>
   <BrowserPreview target={liveSingle&&{...liveSingle,comment:{letter:singleBoard?.letter??liveSingle.id,...(view.round?{round:view.round}:{})}}} working={singleBoard?.status==="drawing"} onClose={()=>setSingle(null)} top={<CaptionBar caption={told} prev={prevCaption} next={next} typing={plan.typing} live={!ghost&&!view.done} compact/>}/>
  </>}
  {dock()}
 </LiveShell></div>;
}

/**
 * The handover: the pilots arrived, so the real cards come in (`children`, rising into place) while the canvas, laid over them, settles out; after the
 * fade the canvas is gone and only the cards remain.
 */
export function CanvasHandover({canvas,children}:{canvas:CanvasState;children:ReactNode}){
 const reduced=useReducedMotion(),[ghost,setGhost]=useState(true);
 useEffect(()=>{const id=window.setTimeout(()=>setGhost(false),reduced?130:360);return()=>window.clearTimeout(id);},[reduced]);
 return <div className="relative">
  <div className="qooler-handover-in">{children}</div>
  {ghost&&<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0"><LiveCanvas canvas={canvas} view={canvas} caption={null} next={null} ghost/></div>}
 </div>;
}

/** A number that ticks up (or down) to its new value over about 300 ms; with reduced motion it simply changes. */
function useTicker(value:number,reduced:boolean){
 const [shown,setShown]=useState(value),from=useRef(value);
 useEffect(()=>{
  if(reduced||shown===value){if(shown!==value)queueMicrotask(()=>setShown(value));from.current=value;return;}
  const a=from.current,t0=performance.now();let raf=0;
  const step=(now:number)=>{const k=Math.min(1,(now-t0)/300),e=1-Math.pow(1-k,3),v=Math.round(a+(value-a)*e);setShown(v);if(k<1)raf=requestAnimationFrame(step);else from.current=value;};
  raf=requestAnimationFrame(step);
  return()=>{cancelAnimationFrame(raf);from.current=value;};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a tick per new value
 },[value,reduced]);
 return shown;
}

/**
 * The dev card (the owner, 2026-11-22: "showing the icons, files that are getting coded, like site.html ... only showing the progress of coding. one at
 * a time not a scroll"): small and fixed at the top left of the artboards, never expandable. One file at a time, the one being coded now: a type badge,
 * its real file name, what is happening to it (Writing, Editing, Checking, Done) and the part it touches, and its lines added and removed over the turn.
 * A new file slides in over the last; a 1 px line under the row runs while it is written and becomes the device check's calm scan while the site is
 * checked. A quiet count says how many files the turn has touched. Never code. Reduced motion: no slide, no caret, no running line, static numbers.
 */
export function BuildCard({steps,stage}:{steps:readonly {path:string;wrote:boolean;verb?:string;added?:number;removed?:number;area?:string;changes?:string}[];stage:BuildStage}){
 const reduced=useReducedMotion(),card=devCard(steps,stage);
 const added=useTicker(card?.file.added??0,reduced),removed=useTicker(card?.file.removed??0,reduced);
 const D=S.build.dev;
 if(!card)return <section aria-label={S.build.card} className="q-dev-card"><p className="q-dev-meta">{S.build.waiting}</p></section>;
 const {file,status,files}=card,status_=D.status[status],working=status==="new"||status==="edit";
 return <section aria-label={S.build.card} className="q-dev-card">
  <p className="sr-only" aria-live="polite">{D.spoken(file.name,status_,file.area,file.added,file.removed)}</p>
  {/* Two rows in a narrow card (name and numbers, then what is happening and the count); one row when the card is wide (the in-card view). */}
  <div aria-hidden="true" key={file.path} className={"q-dev-grid "+(reduced?"":"q-dev-in")}>
   <span className="q-dev-badge [grid-area:badge]" data-kind={file.kind}>{D.badge[file.kind]}</span>
   <span className="q-dev-name min-w-0 truncate [grid-area:name]">{file.name}</span>
   {file.added>0||file.removed>0?<span className="q-dev-num shrink-0 justify-self-end [grid-area:nums]"><span className="text-success">+{added}</span> <span className="text-fg-tertiary">{"\u2212"}{removed}</span></span>
    :file.counted?<span className="q-dev-meta shrink-0 justify-self-end text-fg-tertiary [grid-area:nums]">{D.noChange}</span>:null}
   <p className="q-dev-meta flex min-w-0 items-center [grid-area:meta]">
    <span className="shrink-0">{status_}</span>
    {/* status · area · what changed (one line, cut short) */}
    {[file.area,file.changes].filter(Boolean).length>0&&<><span className="mx-1.5 shrink-0 text-fg-tertiary">·</span><span className="min-w-0 truncate">{[file.area,file.changes].filter(Boolean).join(" · ")}</span></>}
    {working&&!reduced&&<span className="qooler-caret ms-0.5 inline-block h-[1em] w-px shrink-0 bg-current align-middle"/>}
   </p>
   {files>1&&<span className="q-dev-meta shrink-0 justify-self-end text-fg-tertiary [grid-area:files]">{D.files(files)}</span>}
  </div>
  {/* The line under the row: it runs while the file is written; while the site is checked it is the device check's scan; done, it rests. */}
  <span aria-hidden="true" className={"q-dev-line "+(reduced?"":working?"q-dev-line-run":status==="checking"?"q-dev-line-scan":"")}/>
 </section>;
}

/** The build's stages in plain words: Building, Checking, Done. */
function BuildRail({stage}:{stage:BuildStage}){
 const order:BuildStage[]=["building","checking","done"],at=order.indexOf(stage);
 return <ol aria-label={S.pipeline.label} className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5 type-caption">
  {order.map((st,i)=>{const done=i<at||stage==="done",now=i===at&&stage!=="done";
   return <li key={st} aria-current={now?"step":undefined} className="flex shrink-0 items-center gap-1">
    {i>0&&<span aria-hidden="true" className={"h-px w-3 "+(i<=at?"bg-primary/60":"bg-line-secondary")}/>}
    <span className={"inline-flex h-6 items-center gap-1 rounded-control px-1.5 "+(now?"bg-surface-selected font-medium text-fg-primary":done?"text-fg-secondary":"text-fg-tertiary")}>
     {done?<Icon icon={Check} size={16} aria-hidden="true" className="size-3 text-primary"/>:now?<span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none"/>:null}
     {S.build.stage[st]}<span className="sr-only">{done?", done":now?", now":""}</span></span>
   </li>;})}
 </ol>;
}

/**
 * A build's live progress, as design (the owner, 2026-11-22: "instead of the code card show design artboards that show Qooler creating the website"):
 * the caption and Next line with the steps under Details, the stages in plain words, and the real site as Mobile, Tablet and Desktop artboards that
 * reload as files are written (the previous one stays until the new one has painted), with Qooler's cursor on what changed and the build card at the
 * top left. Full screen keeps it all live, and there the site can be used: scrolled and clicked while Qooler works.
 */
export function BuildLive({caption,prevCaption,next,details,typing,site,title,version,writes,steps=[],stage="building",ended=false,activity}:{caption:{text:string;seq:number}|null;prevCaption?:string;next:string|null;details?:ReactNode;typing:boolean;
 site:string;title:string;version:number;/** Site files written so far this turn. */writes:number;
 /** The turn's steps (for the build card) and its stage. */steps?:readonly {path:string;wrote:boolean;verb?:string;added?:number;removed?:number;area?:string;changes?:string}[];stage?:string;ended?:boolean;
 /** How often the site visibly changed this turn: the artboards fold after 12 s of quiet. */activity?:number}){
 const [full,setFull]=useState(false),[pv,setPv]=useState<Device|null>(null);
 const fold=useLiveFold(ended?undefined:activity,false,full||pv!==null);
 const st=buildStage(stage,ended);
 const boards=useMemo<BoardSpec[]>(()=>[{id:"site",letter:S.build.site,name:title,status:ended?"settled":"drawing",...(version>0||writes>0?{page:{rev:version,url:site}}:{})}],[title,ended,version,writes,site]);
 const focus={boardId:"site",kind:"page" as const,seq:writes};
 const card=<BuildCard steps={steps} stage={st}/>;
 const bar=<CaptionBar caption={caption} prev={prevCaption} next={next} typing={typing} live={!ended} details={details}/>;
 return <LiveShell title={S.canvas.card.build} icon={Hammer} active={!ended} onFull={()=>setFull(true)}>
  {/* In the card the dev card sits in the body, after the steps; the artboards below only watch. Full screen keeps it on the canvas, bottom left. */}
  <div className="q-dev-inline">{card}</div>
  <div className="flex min-w-0 flex-col">{!fold.open&&<FoldedStill page={version>0||writes>0?{url:site,rev:version}:undefined} onOpen={()=>setFull(true)}/>}
  <div className="q-fold" data-folded={fold.open?undefined:""}><div><Workspace boards={boards} focus={focus} activeId="site" mirror typing={false} dormant={full||pv!==null||!fold.open} thumbnails={false} watch onOpenFull={()=>setFull(true)} comment={SITE_COMMENTS}/></div></div></div>
  <LiveFullscreen open={full} onOpenChange={setFull} title={S.canvas.preview(title)} top={<CaptionBar caption={caption} prev={prevCaption} next={next} typing={typing} live={!ended} compact/>}>
   <BuildRail stage={st}/>
   <Workspace boards={boards} focus={focus} activeId="site" mirror typing={false} interactive full thumbnails={false} corner={card} onPreview={(_,d)=>setPv(d??"mobile")} comment={SITE_COMMENTS}/>
  </LiveFullscreen>
  <BrowserPreview target={pv?{url:site,rev:version,title,device:pv,comment:SITE_COMMENTS}:null} working={!ended} onClose={()=>setPv(null)} top={<CaptionBar caption={caption} prev={prevCaption} next={next} typing={typing} live={!ended} compact/>}/>
 <div className="q-progress-dock">{bar}<BuildRail stage={st}/></div>
 </LiveShell>;
}
/** The website's comments: pinned on the site, by device. */
const SITE_COMMENTS={site:"1"} as const;

/** A pilot widget while its set is being drawn: that artboard alone, live (its draft, its typing and Qooler's cursor), from the shared canvas. */
export function LivePilot({view,letter,media}:{view:CanvasState;letter:string;media?:Record<string,MediaInfo>}){
 const board=livePilotBoard(view,letter,true);
 const boards=useBoards(view,media).filter(b=>b.id===letter),focus=focusFor(view);
 if(!board)return null;
 return <Workspace boards={boards} focus={focus&&focus.boardId===letter?focus:null} activeId={letter} media={media} mirror thumbnails={false} watch height="clamp(16rem,40vh,24rem)"/>;
}

