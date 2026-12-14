"use client";
import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {Crosshair,ExternalLink,Eye,Film,Hand,MessageCircle,MousePointer2,Image as ImageIcon,ImageOff,Maximize,Maximize2,Minus,Monitor,Plus,Smartphone,Tablet} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {DesignerCursor,QoolerSelection,type Rect} from "@/components/qd/designer-cursor";
import {FigmaMarks} from "@/components/qd/figma-marks";
import {usePageVisible,useReducedMotion} from "@/components/qd/use-reduced-motion";
import {frameView,fitTop,usableInsets,centerOn,fitZoom,FOLLOW_HOLD_MS,FOLLOW_MS,wheelAction,ARTBOARD_ORDER,CAMERA,DEVICE_BEAT,DEVICE_ORDER,MIRROR,RESUME_MS,SLOT,assetsLayout,boardLayout,changedRegion,clampZoom,deviceAt,fit,focusView,grid,mirrorLayout,mixView,pinch,regionRect,reloadDelay,resume,touched,viewDevice,wheelFactor,zoomAt,zoomLabel,type ContentRect,type Device,type Follow,type Region,type View} from "@/lib/qd/workspace";
import {TYPE_SELECTOR,norm,splitTyped,textPlan,typeMs,typeRate,type TextItem} from "@/lib/qd/text-typing";
import {buildScale,buildTargets,gapsOf,guidesFor,layerName,propsOf,stepMs,type BuildMark} from "@/lib/qd/figma-build";
import {assetMotion,assetTiles,mediaView,type AssetTile,type MediaInfo} from "@/lib/qd/media";
import {pointingLabel,shortSelector} from "@/lib/qd/widgets";
import type {HoverReport,Pointing} from "@/components/qd/widgets";
import {S} from "@/lib/qd/strings";
import {ReferChip,ThumbActions,useRefs} from "@/components/qd/refs";
import {CheckOverlay,pillText} from "@/components/qd/check-overlay";
import {artboardCheck,type LetterChecks} from "@/lib/qd/checks";
import {CommentComposer,CommentPin,boxAt,targetAt,useComments,whereLabel} from "@/components/qd/comments";
import {chooseTool,initialTools,isField,toolKey,type Tool,type ToolState} from "@/lib/qd/tools";
import {belongsTo,pinsFor,type CommentIdentity,type CommentTarget} from "@/lib/qd/comments";
import {designTag,pieceTag,tagForUrl} from "@/lib/qd/refs";

/** One artboard on the workspace. */
export type BoardSpec={id:string;letter:string;name?:string;status:"waiting"|"drawing"|"settled";page?:{rev:number;url:string};
 /** A still of the design (its preview image), painted until the live page has: a frame is never empty. */preview?:string;
 palette?:{name:string;value:string}[];/** Shown under the frame (swatches, faces, idea). */strip?:ReactNode};
/** Where Qooler is working: a board and a part of it, once per real event (`seq`). */
export type Focus={boardId:string;kind:"label"|"strip"|"page";seq:number;/** The device artboard Qooler is fixing (mirrored boards). */device?:Device};
const bust=(url:string,rev:number)=>url+(url.includes("?")?"&":"?")+"v="+rev;
const DEVICE_ICON={mobile:Smartphone,tablet:Tablet,desktop:Monitor};

// ---------------------------------------------------------------- inside a draft: typing, real boxes, media

type Box={x:number;y:number;w:number;h:number};
/** An element's box in its frame's pixels (the iframe is at its true width, so its viewport pixels are the frame's). */
const boxOf=(el:Element):Box=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};};
/** The text boxes of a draft in document order: elements with their own text (not text that belongs to a child box). */
function textBoxes(doc:Document):{el:HTMLElement;item:TextItem}[]{
 const out:{el:HTMLElement;item:TextItem}[]=[];
 doc.querySelectorAll<HTMLElement>(TYPE_SELECTOR).forEach(el=>{
  const own=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent??"").join("");
  if(norm(own))out.push({el,item:{tag:el.tagName.toLowerCase(),text:own}});
 });
 return out;
}
/**
 * Types one element's own text in place: each text node is split into a shown part and a hidden rest, so every character keeps its place and nothing
 * reflows; a thin caret rides at the typing point. `finish` completes it at once (a newer version arrived). Never changes what the draft says.
 */
function typeElement(el:HTMLElement,accent:string,signal:{stop:boolean},speed=1,maxMs=Infinity):Promise<void>{
 const doc=el.ownerDocument,nodes=[...el.childNodes].filter((n):n is Text=>n.nodeType===3&&norm(n.textContent??"")!=="");
 const total=nodes.reduce((n,t)=>n+t.data.length,0),rate=Math.max(typeRate(total)*speed,total/Math.max(.12,maxMs/1000));
 if(!total)return Promise.resolve();
 const parts=nodes.map(t=>{const shown=doc.createElement("span"),rest=doc.createElement("span");rest.style.visibility="hidden";
  rest.textContent=t.data;t.replaceWith(shown,rest);return {t,shown,rest,text:t.data};});
 const caret=doc.createElement("span");
 caret.style.cssText="display:inline-block;width:0;height:1em;vertical-align:-0.12em;outline:1px solid "+accent+";outline-offset:0";
 const restore=()=>{caret.remove();for(const p of parts){p.shown.replaceWith(p.t);p.rest.remove();}};
 return new Promise(res=>{
  let typed=0;const t0=performance.now();
  const tick=(now:number)=>{
   if(signal.stop||!el.isConnected){restore();res();return;}
   typed=Math.min(total,Math.floor((now-t0)/1000*rate));
   let left=typed;
   for(const p of parts){const n=Math.min(p.text.length,Math.max(0,left));left-=p.text.length;const s=splitTyped(p.text,n);p.shown.textContent=s.typed;p.rest.textContent=s.rest;
    if(n>0&&n<p.text.length)p.rest.before(caret);}
   if(typed>=total){restore();res();return;}
   requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
 });
}

/**
 * Images and films being made, shown INSIDE the draft (the owner, 2026-11-22: "show it in its own container in the design with a nice minimalistic
 * purple gradient and a percentage indicator ... without disrupting the design and other elements"). Each pending or generating box gets a soft
 * gradient in the brand's primary (with a slow sweep when motion is allowed) on the element itself, so the page's own stacking holds and text and
 * buttons over it stay visible; a tiny pill in its top-left corner gives the percentage (or a soft dot before there is one). Done: both go and the
 * image fades in where it is. Missing: the same quiet gradient and a small "Image missing" pill. Nothing dark, nothing centred, nothing over the page.
 */
const Q_STYLE="q-media-style";
function decorateMedia(doc:Document,media:Record<string,MediaInfo>,reduced:boolean,primary:string){
 if(!doc.getElementById(Q_STYLE)){
  const st=doc.createElement("style");st.id=Q_STYLE;
  st.textContent=".q-media-wait{background-color:transparent!important;background-image:linear-gradient(120deg,color-mix(in oklab,var(--q-p) 18%,transparent),color-mix(in oklab,var(--q-p) 6%,transparent))!important;background-size:100% 100%!important}"+
   ".q-media-sweep{background-image:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.18) 50%,transparent 70%),linear-gradient(120deg,color-mix(in oklab,var(--q-p) 18%,transparent),color-mix(in oklab,var(--q-p) 6%,transparent))!important;background-size:250% 100%,100% 100%!important;animation:q-sweep 2.4s ease-in-out infinite}"+
   "@keyframes q-sweep{from{background-position:120% 0,0 0}to{background-position:-120% 0,0 0}}"+
   ".q-media-in{animation:q-in .42s cubic-bezier(.22,1,.36,1) both}@keyframes q-in{from{opacity:0}to{opacity:1}}"+
   "[data-q-pill]{position:absolute;z-index:3;pointer-events:none;display:inline-flex;align-items:center;gap:6px;padding:2px 8px;border-radius:8px;font:500 12.5px/1.5 system-ui,sans-serif;color:rgb(29 21 48);background:rgba(255,255,255,.82);box-shadow:0 1px 2px rgba(0,0,0,.12);font-variant-numeric:tabular-nums}"+
   "[data-q-pill] i{width:6px;height:6px;border-radius:50%;background:var(--q-p)}";
  doc.head.appendChild(st);
 }
 doc.documentElement.style.setProperty("--q-p",primary||"rgb(124 58 237)");
 const seen=new Set<Element>();
 doc.querySelectorAll<HTMLElement>("img,video,[data-q-media]").forEach((el,i)=>{
  const tag=el.tagName.toLowerCase(),id=el.dataset.qMediaId??el.dataset.slot??(el.getAttribute("src")?.split("/").pop()||"media-"+i);
  const img=tag==="img"?el as HTMLImageElement:null,src=el.getAttribute("src");
  const loaded=img?img.complete&&img.naturalWidth>0:tag==="video"?(el as HTMLVideoElement).readyState>=2:false;
  const broken=Boolean(img&&src&&img.complete&&img.naturalWidth===0)||(tag==="video"&&Boolean((el as HTMLVideoElement).error));
  const info=media[id],v=mediaView(info,loaded,el.dataset.slot,broken),r=el.getBoundingClientRect();
  if(r.width<8||r.height<8)return;
  // A made file for a box the draft left empty: put it in place (the draft reloads with it soon anyway).
  if(v.phase==="ready"&&v.url&&!loaded){if(img&&!src)img.src=v.url;else if(!img&&tag!=="video")el.style.backgroundImage="url(\""+v.url+"\")",el.style.backgroundSize="cover";}
  const waiting=v.phase==="pending"||v.missing===true;
  let pill=el.nextElementSibling instanceof HTMLElement&&el.nextElementSibling.dataset.qPill!==undefined?el.nextElementSibling:null;
  if(waiting){
   el.classList.add("q-media-wait");el.classList.toggle("q-media-sweep",!reduced&&v.phase==="pending");el.dataset.qWaited="1";
   if(!pill){pill=doc.createElement("span");pill.dataset.qPill="";pill.setAttribute("aria-hidden","true");el.after(pill);}
   const text=v.missing?(v.chip??""):v.progress!==null?v.progress+"%":"";
   pill.innerHTML=text?"":"<i></i>";if(text)pill.textContent=text;
   // In the image's top-left corner, measured against the pill's own containing block.
   const cb=(pill.offsetParent as HTMLElement|null)??doc.body,cr=cb.getBoundingClientRect();
   pill.style.left=(r.left-cr.left+cb.scrollLeft+8)+"px";pill.style.top=(r.top-cr.top+cb.scrollTop+8)+"px";
   seen.add(pill);
  }else{
   if(el.dataset.qWaited){el.classList.remove("q-media-wait","q-media-sweep");delete el.dataset.qWaited;if(!reduced)el.classList.add("q-media-in");}
   pill?.remove();
  }
 });
 doc.querySelectorAll("[data-q-pill]").forEach(x=>{if(!seen.has(x))x.remove();});
}

// ---------------------------------------------------------------- the Figma build (lib/figma-build.ts)

const Q_BUILD="q-build-style";
/** Hidden pieces keep their place (visibility, never display), so nothing reflows as the page is put together. */
function buildStyle(doc:Document){
 if(doc.getElementById(Q_BUILD))return;
 const st=doc.createElement("style");st.id=Q_BUILD;
 st.textContent="[data-qb='0']{visibility:hidden!important}[data-qb='1']{visibility:visible!important}"+
  "[data-qb-draw]{animation:qb-draw var(--qb-ms,400ms) cubic-bezier(.22,1,.36,1) both!important}@keyframes qb-draw{from{clip-path:inset(0 100% 100% 0)}to{clip-path:inset(0 0 0 0)}}"+
  "[data-qb-make]{animation:qb-make var(--qb-ms,600ms) ease-out both!important}@keyframes qb-make{0%{opacity:0;filter:blur(16px) saturate(.3)}55%{opacity:1}100%{opacity:1;filter:none}}"+
  "[data-qb-snap]{animation:qb-snap 300ms cubic-bezier(.34,1.56,.64,1) both!important}@keyframes qb-snap{from{translate:var(--qb-dx,10px) var(--qb-dy,6px)}to{translate:0 0}}"+
  "[data-qb-flash]{outline:1.5px solid var(--qb-accent,rgb(124 58 237));outline-offset:2px}";
 doc.head.appendChild(st);
}
const wait=(ms:number)=>new Promise(res=>setTimeout(res,ms));
/** An element's own words (not its children's), as typed in place. */
const own=(el:HTMLElement)=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent??"").join("").length;
/** What a piece looks like now: its own words and its type and colour, to tell a restyled piece from an unchanged one. */
const sigOf=(el:HTMLElement,win:Window)=>{const s=win.getComputedStyle(el);return [norm(el.textContent??"").slice(0,80),s.fontFamily,s.fontSize,s.color,s.backgroundColor].join("|");};

/**
 * Puts a new version together on the artboard, piece by piece (lib/figma-build.ts): new pieces are drawn, typed or made in document order; pieces that
 * were already there and changed (a font, a colour, words) are selected and restyled; unchanged ones stay. Each step is reported (`mark`) so the
 * workspace draws the selection's name, size, real properties and guides, and the cursor goes there (`target`). A newer version stops it: everything
 * still hidden appears at once.
 */
async function buildPage(doc:Document,prev:Map<string,string>,keep:(sigs:Map<string,string>)=>void,accent:string,signal:{stop:boolean},budgetMs:number,
 mark:(m:BuildMark|null)=>void,target:(b:Box|null)=>void,bring:(el:HTMLElement)=>void):Promise<void>{
 const win=doc.defaultView!;buildStyle(doc);
 doc.documentElement.style.setProperty("--qb-accent",accent);
 const nodes=buildTargets(doc),sigs=new Map<string,string>();
 for(const n of nodes)sigs.set(n.key,sigOf(n.el,win));
 keep(sigs);   // at once: a newer version arriving mid-build compares with this one
 const fresh=nodes.filter(n=>!prev.has(n.key)),changed=nodes.filter(n=>prev.has(n.key)&&prev.get(n.key)!==sigs.get(n.key)&&n.kind!=="frame");
 const steps=nodes.filter(n=>fresh.includes(n)||changed.includes(n));
 for(const n of fresh)n.el.dataset.qb="0";
 const reveal=()=>{doc.querySelectorAll("[data-qb]").forEach(e=>{const h=e as HTMLElement;delete h.dataset.qb;delete h.dataset.qbDraw;delete h.dataset.qbMake;delete h.dataset.qbSnap;delete h.dataset.qbFlash;});};
 const holder=(el:HTMLElement)=>{let p=el.parentElement;while(p&&p!==doc.body){const n=nodes.find(x=>x.el===p&&(x.kind==="frame"||x.kind==="layout"));if(n)return n.el;p=p.parentElement;}return null;};
 // The whole version fits its budget (lib/figma-build.ts: buildPlan): it lands before the device check starts on it.
 const k=buildScale(steps.map(n=>({kind:n.kind,chars:n.kind==="text"||n.kind==="button"?own(n.el):0})),budgetMs);
 let seq=0;const placed:HTMLElement[]=[];
 try{
  for(const n of steps){
   if(signal.stop||!n.el.isConnected)break;
   const isNew=fresh.includes(n),el=n.el,ms=Math.max(90,Math.round(stepMs(n.kind,steps.length)*k));
   const typeMax=Math.max(140,typeMs(own(el))*k);
   bring(el);
   const box=boxOf(el),par=holder(el),pb=par?boxOf(par):null;
   const sib=[...placed].reverse().find(x=>x.parentElement===el.parentElement)??null,sb=sib?boxOf(sib):null;
   const guides=isNew&&n.kind!=="frame"?guidesFor(box,pb,sb):[];
   const s=win.getComputedStyle(el),props=propsOf(n.kind,s,box),name=layerName(el,n.kind);
   const kids=n.kind==="layout"?[...el.children].map(c=>boxOf(c)).filter(b=>b.w>0&&b.h>0):[];
   const gaps=n.kind==="layout"?gapsOf(kids,s.flexDirection.startsWith("column")||(s.display.includes("grid")&&s.gridTemplateColumns.split(" ").length<2)||s.display==="block"):[];
   seq++;
   mark({seq,kind:n.kind,name,box,props,guides,gaps,phase:n.kind==="text"?"type":n.kind==="image"?"make":"draw"});
   target(box);
   if(!isNew){   // restyled: selected, its new values shown, its words typed again if they changed
    el.dataset.qbFlash="";
    if(n.kind==="text"&&norm(el.textContent??"").slice(0,80)!==(prev.get(n.key)??"").split("|")[0])await typeElement(el,accent,signal,1,typeMax);
    else await wait(Math.min(ms,320));
    delete el.dataset.qbFlash;continue;
   }
   el.style.setProperty("--qb-ms",ms+"ms");
   if(n.kind==="frame"||n.kind==="layout"||n.kind==="button"){el.dataset.qb="1";el.dataset.qbDraw="";await wait(ms);
    if(n.kind==="button")await typeElement(el,accent,signal,1,typeMax);}
   else if(n.kind==="image"){el.dataset.qb="1";el.dataset.qbMake="";await wait(ms);}
   else{   // text: put down where its guide says (a real alignment snaps into place), then typed
    if(guides.some(g=>g.kind==="align"))el.dataset.qbSnap="";
    el.dataset.qb="1";
    await typeElement(el,accent,signal,1,typeMax);
   }
   delete el.dataset.qbDraw;delete el.dataset.qbMake;delete el.dataset.qbSnap;
   placed.push(el);
   await wait(Math.round(80*k));
  }
 }finally{
  reveal();
  if(!signal.stop){mark(null);target(null);}
 }
}

/**
 * One artboard's frame: the draft at its device's true width (in the workspace's scaled layer), new versions crossfading in, the text they add typed in
 * place (only on the frame Qooler works on), media boxes with honest placeholders, and Qooler's live target reported in frame pixels. A frame Qooler is
 * not working on shows a newer draft after a quiet second, and only while it is on screen, so mirrored artboards cost little. Not interactive.
 */
type FrameProps={fid:string;board:BoardSpec;w:number;h:number;typing:boolean;
 /** The Figma build's current step on this frame (lib/figma-build.ts), for the workspace's marks; null when it is done. */onBuild?:(fid:string,m:BuildMark|null)=>void;focused:boolean;reduced:boolean;dormant:boolean;media:Record<string,MediaInfo>;tint:string;
 /** A real website being built, in full screen: the person can scroll and click it while Qooler works (otherwise frames are only watched). */interactive?:boolean;
 /** Point Qooler's cursor at what a new version adds even without typing it (a build). */pointTo?:boolean;
 root:React.RefObject<HTMLDivElement|null>;onTarget:(fid:string,r:Box|null)=>void;onLayers:(boardId:string,l:string[])=>void;
 /** Lets the workspace read the draft's document (to find what the person points at); the frame itself stays inert. */registerDoc?:(id:string,get:(()=>Document|null)|null)=>void;
 /** The shown page's scroll offset, as it changes (the device check's outlines stay on the content they mark). */onScroll?:(fid:string,s:{x:number;y:number})=>void;
 /** The pointer came onto or left a page the person is using (its events stay inside the page, so the workspace hears of them from here). */onPointerIn?:(fid:string,inside:boolean)=>void};
const BoardFrame=memo(function BoardFrame({fid,board,w,h,typing,focused,reduced,dormant,media,tint,root,onTarget,onBuild,onLayers,registerDoc,onScroll,onPointerIn,interactive=false,pointTo=false}:FrameProps){
 const [layers,setLayers]=useState<{rev:number;url:string;loaded:boolean}[]>([]);
 const holder=useRef<HTMLDivElement>(null),frames=useRef(new Map<number,HTMLIFrameElement|null>()),prevTexts=useRef<string[]>([]),session=useRef<{stop:boolean}|null>(null),sigs=useRef(new Map<string,string>());
 const [inView,setInView]=useState(false);
 useEffect(()=>{const el=holder.current;if(!el||typeof IntersectionObserver==="undefined"){queueMicrotask(()=>setInView(true));return;}
  const io=new IntersectionObserver(es=>setInView(es.some(e=>e.isIntersecting)),{root:root.current,rootMargin:"160px"});io.observe(el);return()=>io.disconnect();},[root]);
 const rev=board.page?.rev,url=board.page?.url,top=layers.at(-1);
 // The newest draft is shown at once on the frame Qooler works on; elsewhere after a quiet second, and only on screen (held while full screen covers it).
 useEffect(()=>{
  if(rev===undefined||!url||(top&&top.rev===rev))return;
  // The first draft a frame shows loads at once, wherever it is (a fresh page or a reconnect); only later revisions wait.
  const d=!top?0:dormant?null:reloadDelay(focused,inView);if(d===null)return;
  const show=()=>setLayers(ls=>ls.some(l=>l.rev===rev)?ls:[...ls.slice(-1),{rev,url,loaded:false}]);
  if(d===0){queueMicrotask(show);return;}
  const id=window.setTimeout(show,d);return()=>window.clearTimeout(id);
 },[rev,url,top,focused,inView,dormant]);
 useEffect(()=>{if(!top?.loaded||layers.length<2)return;const id=window.setTimeout(()=>setLayers(ls=>ls.slice(-1)),reduced?140:420);return()=>window.clearTimeout(id);},[top?.loaded,layers.length,reduced]);
 const topRev=top?.rev??-1,topLoaded=Boolean(top?.loaded);
 useEffect(()=>{if(!registerDoc)return;registerDoc(fid,()=>{try{return frames.current.get(topRev)?.contentDocument??null;}catch{return null;}});return()=>registerDoc(fid,null);},[registerDoc,fid,topRev]);
 // The shown page's scroll offset (0 for a fresh version), once per frame while it scrolls.
 useEffect(()=>{
  if(!onScroll||!topLoaded)return;
  let win:Window|null=null;try{win=frames.current.get(topRev)?.contentWindow??null;void win?.scrollY;}catch{win=null;}
  if(!win){onScroll(fid,{x:0,y:0});return;}
  const w0=win;let raf=0;
  const tell=()=>{raf=0;try{onScroll(fid,{x:w0.scrollX,y:w0.scrollY});}catch{ /* gone */ }};
  const on=()=>{if(!raf)raf=requestAnimationFrame(tell);};
  tell();w0.addEventListener("scroll",on,{passive:true});
  return()=>{try{w0.removeEventListener("scroll",on);}catch{ /* gone */ }cancelAnimationFrame(raf);};
 },[onScroll,fid,topLoaded,topRev]);
 // A page the person uses keeps its own pointer events: entering and leaving it is told to the workspace (the blue hover ring), never taken from it.
 useEffect(()=>{
  if(!onPointerIn||!interactive||!topLoaded)return;
  let d:Document|null=null;try{d=frames.current.get(topRev)?.contentDocument??null;}catch{d=null;}
  const root=d?.documentElement;if(!root)return;
  const enter=()=>onPointerIn(fid,true),leave=()=>onPointerIn(fid,false);
  root.addEventListener("pointerenter",enter);root.addEventListener("pointerleave",leave);root.addEventListener("pointermove",enter,{passive:true});
  return()=>{try{root.removeEventListener("pointerenter",enter);root.removeEventListener("pointerleave",leave);root.removeEventListener("pointermove",enter);}catch{ /* gone */ }};
 },[onPointerIn,interactive,fid,topLoaded,topRev]);
 // Images being made are shown inside the draft itself, again whenever it reflows, a file loads or fails, or the media states change.
 useEffect(()=>{
  if(!topLoaded)return;
  let d:Document|null=null;try{d=frames.current.get(topRev)?.contentDocument??null;}catch{d=null;} // a page that is not ours: nothing to decorate
  const win=d?.defaultView;if(!d||!win)return;
  const doc=d,primary=getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
  let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;try{decorateMedia(doc,media,reduced,primary);}catch{ /* the page changed under us */ }});};
  later();win.addEventListener("resize",later);d.addEventListener("load",later,true);d.addEventListener("error",later,true);
  const ro=new ResizeObserver(later);ro.observe(d.documentElement);
  return()=>{win.removeEventListener("resize",later);doc.removeEventListener("load",later,true);doc.removeEventListener("error",later,true);ro.disconnect();cancelAnimationFrame(raf);};
 },[topLoaded,topRev,w,media,reduced]);

 /** A new version loaded: report its sections, then (on the frame Qooler works on) type the text it adds, headings first, moving the target to each box. */
 const onLoaded=async(r:number)=>{
  // Shown only after it has painted once (load, then two frames): the previous page or the still stays until then, so nothing flashes.
  // A watched artboard lays its page out at the device's full width, as a phone and the studio's headless check do (overlay scrollbars): a desktop
  // browser's classic scrollbar would narrow it by 15 px, reflow it, and put the device check's outlines off what they mark.
  if(!interactive)try{const pd=frames.current.get(r)?.contentDocument;if(pd?.head&&!pd.getElementById("q-no-bar")){const st=pd.createElement("style");st.id="q-no-bar";st.textContent="html{scrollbar-width:none}html::-webkit-scrollbar{display:none}";pd.head.appendChild(st);}}catch{ /* not ours */ }
  await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
  setLayers(ls=>ls.map(x=>x.rev===r?{...x,loaded:true}:x));
  if(session.current)session.current.stop=true;
  let d:Document|null=null;try{d=frames.current.get(r)?.contentDocument??null;}catch{d=null;}
  if(!d)return;
  const win=d.defaultView!,all=textBoxes(d);
  onLayers(board.id,[...d.querySelectorAll("[data-slot],h1,h2,h3")].map(e=>(e as HTMLElement).dataset.slot??norm(e.textContent??"").slice(0,40)).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,14));
  const plan=textPlan(prevTexts.current,all.map(a=>a.item));prevTexts.current=all.map(a=>a.item.text);
  const fresh=new Set([...plan.type,...plan.fade]);
  if(typing&&!reduced&&onBuild){   // the Figma build: the new version put together piece by piece on the frame Qooler works on
   const s={stop:false};session.current=s;
   const accent=getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()||"rgb(124 58 237)";
   await buildPage(d,sigs.current,x=>{sigs.current=x;},accent,s,sigs.current.size?7000:16000,m=>onBuild(fid,m),b=>onTarget(fid,b),el=>{
    const b=el.getBoundingClientRect();if(!interactive&&(b.top<40||b.bottom>win.innerHeight-40))win.scrollTo({top:Math.max(0,win.scrollY+b.top-win.innerHeight*.3)});});
   return;
  }
  if(!typing||reduced){
   for(const i of fresh){const el=all[i].el;el.style.transition="opacity 160ms ease-out";el.style.opacity="0";requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.opacity="";}));}
   const first=plan.type[0];
   if(first!==undefined&&(typing||pointTo)){const b=all[first].el.getBoundingClientRect();
    // A page the person is using is never scrolled for them; one they only watch is brought to the change.
    if(!interactive&&(b.top<0||b.bottom>win.innerHeight))win.scrollTo({top:Math.max(0,win.scrollY+b.top-win.innerHeight*.3)});onTarget(fid,boxOf(all[first].el));}
   return;
  }
  for(const i of plan.fade){const el=all[i].el;el.style.transition="opacity 300ms ease-out";el.style.opacity="0";window.setTimeout(()=>{el.style.opacity="";},900);}
  const s={stop:false};session.current=s;
  const accent=getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()||"currentColor";
  for(const i of plan.type){
   if(s.stop)break;
   const el=all[i].el,b=el.getBoundingClientRect();
   if(b.top<40||b.bottom>win.innerHeight-40)win.scrollTo({top:Math.max(0,win.scrollY+b.top-win.innerHeight*.3)});
   onTarget(fid,boxOf(el));
   await typeElement(el,accent,s);
   await new Promise(res=>setTimeout(res,120));
  }
  if(!s.stop)onTarget(fid,null);
 };
 // Settled: back to the top of the page, gently.
 useEffect(()=>{if(board.status!=="settled")return;try{frames.current.get(topRev)?.contentWindow?.scrollTo({top:0,behavior:reduced?"auto":"smooth"});}catch{ /* not ours */ }},[board.status,topRev,reduced]);
 useEffect(()=>()=>{if(session.current)session.current.stop=true;},[]);

 return <div ref={holder} className="absolute inset-0"><div className="absolute inset-0 overflow-hidden bg-background" inert={!interactive}>
  {layers.map(l=><div key={l.rev} className={"absolute inset-0 "+(l.loaded?"qooler-fade-in":"opacity-0")}>
   <iframe ref={el=>{frames.current.set(l.rev,el);}} src={bust(l.url,l.rev)} title={interactive?board.letter+(board.name?" · "+board.name:""):""} tabIndex={interactive?0:-1} aria-hidden={interactive?undefined:true}
    onLoad={()=>void onLoaded(l.rev)} style={{width:w,height:h}} className={(interactive&&l.loaded?"":"pointer-events-none ")+"absolute start-0 top-0 border-0 bg-background"}/>
  </div>)}
  {/* Until the live page has painted: the design's still, else a quiet skeleton in its own palette; never an empty or black frame. */}
  {!layers.some(l=>l.loaded)&&<div aria-hidden="true" className="absolute inset-0 overflow-hidden" data-q-placeholder="">
   {board.preview
    // eslint-disable-next-line @next/next/no-img-element -- the design's own preview, shown while its page loads
    ?<img src={board.preview} alt="" decoding="async" className="block size-full object-cover object-top"/>
    :<div className="flex size-full flex-col gap-[4%] p-[6%]" style={{background:board.palette?.[0]?.value??"var(--surface-hover)"}}>
     {[60,90,40].map((wd,i)=><span key={i} className="block rounded-control opacity-25" style={{width:wd+"%",height:i?"3%":"8%",background:board.palette?.[1]?.value??"var(--foreground)"}}/>)}
     {board.palette?.[2]&&<span className="mt-[4%] block h-[6%] w-[28%] rounded-control opacity-60" style={{background:board.palette[2].value}}/>}
    </div>}
  </div>}
 </div></div>;
},(a,b)=>a.board.id===b.board.id&&a.board.status===b.board.status&&a.board.preview===b.board.preview&&a.board.palette===b.board.palette&&a.board.page?.rev===b.board.page?.rev&&a.board.page?.url===b.board.page?.url&&
 a.fid===b.fid&&a.w===b.w&&a.h===b.h&&a.typing===b.typing&&a.focused===b.focused&&a.reduced===b.reduced&&a.dormant===b.dormant&&a.media===b.media&&a.tint===b.tint&&
 a.root===b.root&&a.onTarget===b.onTarget&&a.onBuild===b.onBuild&&a.onLayers===b.onLayers&&a.registerDoc===b.registerDoc&&a.onScroll===b.onScroll&&a.onPointerIn===b.onPointerIn&&a.interactive===b.interactive&&a.pointTo===b.pointTo);

/** A value that settles: it follows `value` once it has stopped changing for `ms` (thumbnails reload once a pass is done, not on every write). */
function useQuiet<T>(value:T,ms:number):T{
 const [v,setV]=useState(value);
 useEffect(()=>{if(Object.is(v,value))return;const id=window.setTimeout(()=>setV(value),ms);return()=>window.clearTimeout(id);},[value,v,ms]);
 return v;
}

/**
 * One tile of the Assets board: while it waits or generates, a moving gradient in the artboard's tint and, once the studio reports one, the percentage
 * as a clear number with a bar that only moves forward; when it is made, the image (or the muted, looping film) fades in; a failure is calm, never red.
 * Reduced motion: no sweep, a still state, the film's first frame.
 */
function AssetTileView({t,r,tint,reduced}:{t:AssetTile;r:{x:number;y:number;w:number;h:number};tint:string;reduced:boolean}){
 const motion=assetMotion(t.phase,reduced),font=Math.round(r.w*.22);
 return <div className="absolute overflow-hidden rounded-card bg-surface-hover shadow-md" style={{left:r.x,top:r.y,width:r.w,height:r.h}}>
  {(t.phase==="waiting"||t.phase==="generating")&&<span className="absolute inset-0" style={{background:tint}}/>}
  {motion.sweep&&<span className="qooler-media-sweep absolute inset-0" style={{background:"linear-gradient(100deg,transparent 20%,color-mix(in oklab,white 38%,transparent) 50%,transparent 80%)"}}/>}
  {t.phase==="done"&&(t.url
   ?t.kind==="video"
    ?<video key={t.url} src={t.url+(reduced?"#t=0.1":"")} muted loop playsInline autoPlay={!reduced} preload={reduced?"metadata":"auto"} className={"absolute inset-0 size-full object-cover "+(reduced?"":"qooler-fade-in")}/>
    // eslint-disable-next-line @next/next/no-img-element -- a made image on the Assets board
    :<img key={t.url} src={t.url} alt="" decoding="async" className={"absolute inset-0 size-full object-cover "+(reduced?"":"qooler-fade-in")}/>
   :<span className="absolute inset-0 flex items-center justify-center"><Icon icon={t.kind==="video"?Film:ImageIcon} size={32} aria-hidden="true" className="size-24 text-fg-secondary"/></span>)}
  {t.phase==="generating"&&<>
   {t.percent!==null&&<span className="absolute inset-x-0 bottom-0 h-3 origin-left bg-primary/70 transition-transform duration-500 motion-reduce:transition-none" style={{transform:"scaleX("+t.percent/100+")"}}/>}
   <span className="absolute inset-0 flex flex-col items-center justify-center gap-6">
    <Icon icon={t.kind==="video"?Film:ImageIcon} size={32} aria-hidden="true" className="size-20 text-fg-primary/50"/>
    {t.shown&&<span className="rounded-card bg-background/85 px-8 py-2 font-medium leading-none tabular-nums text-fg-primary" style={{fontSize:font}}>{t.shown}</span>}
   </span></>}
  {t.phase==="waiting"&&<span className="absolute inset-0 flex items-center justify-center"><span className="rounded-card bg-background/85 px-8 py-3 font-medium text-fg-secondary" style={{fontSize:Math.round(font*.45)}}>{t.shown}</span></span>}
  {t.phase==="failed"&&<span className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-10 text-center">
   <Icon icon={ImageOff} size={32} aria-hidden="true" className="size-20 text-fg-tertiary"/>
   <span className="text-fg-secondary" style={{fontSize:Math.round(font*.4)}}>{t.shown}</span></span>}
 </div>;
}

// ---------------------------------------------------------------- the workspace

type Laid={x:number;label:ContentRect;frame:ContentRect;strip:ContentRect;slot:ContentRect;device:Device;group:number};
type FrameSpec={fid:string;board:BoardSpec;device:Device;L:Laid};

/**
 * The Live Canvas workspace (new; docs/DESIGN_SYSTEM-additions.md): a quiet design-tool surface with a dot grid, artboards laid out side by side (each
 * named above its edge, at its device's true size), and a camera that follows Qooler: on each real event it eases in on what changed, holds while the
 * caption types, and eases back out. With `mirror`, each direction is three artboards in a row (Desktop, Tablet, Mobile) mirroring one draft, and the
 * camera follows Qooler to the one it is fixing. With `assets`, the images and films being made sit on their own Assets board at the end. Pan by
 * dragging, zoom with a pinch or Ctrl and the wheel (any wheel in full screen); a manual move pauses following until "Follow Qooler" or 8 s of quiet.
 * Only Qooler selects: the person watches, the artboards take no clicks. Transforms only.
 */
export function Workspace({boards,focus,activeId,media={},assets=false,mirror=false,dormant=false,interactive=false,onPreview,typing:typeOn=true,corner,full=false,height,onOpenPreview,thumbnails=true,layersPanel=false,onHover,pointing,checks,comment,watch=false,onOpenFull}:{boards:BoardSpec[];
 /**
  * The minimized view inside the chat's card (the owner, 2026-11-22: "in the minimized artboard preview always track and follow Qooler no matter what
  * and user can't interact with artboards, they only see the demo"): no toolbar, the camera always follows Qooler, the pages take nothing, and the one
  * thing the area does is open full screen (`onOpenFull`).
  */watch?:boolean;onOpenFull?:()=>void;focus:Focus|null;
 /** The live device check, by board id (mirrored boards: each device artboard its own); only while live work is on. */checks?:Record<string,LetterChecks>;
 /** Comments can be pinned on these artboards: a live set's round (each artboard is its letter), or the site. */comment?:{round?:string|null}|{site:"1"};
 /** The element under the person's pointer on an artboard (its letter, slot or selector, text), reported for a direction; the ring shows where they point. */
 onHover?:HoverReport;pointing?:Pointing|null;
 /** Each board as three device artboards (pilot and revise canvases). */mirror?:boolean;
 /** An artboard's Preview (shown on hover, focus or selection): that design in the browser preview at that device. */onPreview?:(boardId:string,device?:Device)=>void;
 /** A live website (a build): its frames can be used in full screen; nothing is typed, Qooler's cursor points at what changed. */interactive?:boolean;typing?:boolean;
 /** A small fixed card at the top left of the artboards (the build's files and caption); above them on a phone. */corner?:ReactNode;/** Show the Assets board when there are media events. */assets?:boolean;
 /** Covered (full screen is open over it): frames hold their reloads and the cursor rests. */dormant?:boolean;
 activeId:string|null;media?:Record<string,MediaInfo>;full?:boolean;/** CSS height of the viewport (inline). */height?:string;onOpenPreview?:(id:string)=>void;thumbnails?:boolean;layersPanel?:boolean}){
 const reduced=useReducedMotion(),visible=usePageVisible(),refs=useRefs();
 const vp=useRef<HTMLDivElement>(null),layer=useRef<HTMLDivElement>(null),watchRef=useRef(watch);
 useLayoutEffect(()=>{watchRef.current=watch;});
 const [size,setSize]=useState({w:0,h:0});
 useLayoutEffect(()=>{const el=vp.current;if(!el)return;const ro=new ResizeObserver(()=>setSize(s=>s.w===el.clientWidth&&s.h===el.clientHeight?s:{w:el.clientWidth,h:el.clientHeight}));ro.observe(el);return()=>ro.disconnect();},[]);
 const narrow=size.w>0&&size.w<640;
 // The dev card sits at the bottom left (the owner, 2026-11-22: "move the dev card in artboard to left bottom so there is enough space for tool bar on
 // top"): the top row is the toolbar's alone; the camera keeps the artboards clear of the card only where they would run under it.
 const cornerRef=useRef<HTMLDivElement>(null),[cornerBox,setCornerBox]=useState({w:0,h:0});
 useLayoutEffect(()=>{const el=cornerRef.current;if(!el)return;const read=()=>setCornerBox(b=>b.w===el.offsetLeft+el.offsetWidth&&b.h===el.offsetHeight?b:{w:el.offsetLeft+el.offsetWidth,h:el.offsetHeight});
  read();const ro=new ResizeObserver(read);ro.observe(el);return()=>ro.disconnect();
 // eslint-disable-next-line react-hooks/exhaustive-deps -- once the card is there, its size is observed
 },[Boolean(corner)]);
 // The viewing toolbar's measured place: the artboards' names start a deliberate margin below it (or, on a phone in full screen, it sits at the bottom).
 const barRef=useRef<HTMLDivElement>(null),[bar,setBar]=useState({bottom:48,h:40});
 useLayoutEffect(()=>{const el=barRef.current;if(!el)return;const read=()=>setBar(b=>b.bottom===el.offsetTop+el.offsetHeight&&b.h===el.offsetHeight?b:{bottom:el.offsetTop+el.offsetHeight,h:el.offsetHeight});
  read();const ro=new ResizeObserver(read);ro.observe(el);return()=>ro.disconnect();},[]);
 const bigBar=full&&narrow;
 /** The usable part of the area: below the toolbar, past the dev card on the left (it only takes room across), a margin at the bottom. */
 // Watching in the card: no toolbar and no dev card over the artboards, so an equal margin all round.
 const usable=watch?usableInsets({margin:16,toolbarBottom:0}):usableInsets({margin:8,toolbarBottom:bar.bottom,...(bigBar?{toolbarAtBottom:bar.h+8}:{})});
 /** The dev card's band at the bottom left (its right edge and its top, from the area's bottom), or none. */
 const card=corner?{w:(cornerBox.w||276)+8,h:(cornerBox.h||64)+(bigBar?bar.h+16:8)+8}:null;
 const topInset=usable.top;
 /** A centred or followed artboard also keeps its name (drawn at screen size above the frame) clear of the toolbar: the free area starts below both. */
 const topC=topInset+LABEL_ROOM;
 const focusIn=(r:ContentRect,vw:number,vh:number,maxZoom?:number,pad?:number):View=>{const v=focusView(r,vw-usable.left,vh-topInset-usable.bottom,maxZoom,pad);return {...v,x:v.x+usable.left,y:v.y+topInset};};
 const fitIn=(w:number,h:number,vw:number,vh:number,pad?:number):View=>{const v=fitTop(w,h,vw,vh,usable,pad);return card&&v.x<card.w?fitTop(w,h,vw,vh,{...usable,bottom:Math.max(usable.bottom,card.h)},pad):v;};
 // Devices (single artboards only): each board's own; after a page pass Qooler shows it on mobile, then tablet, then desktop, unless the person picked one.
 const [devices,setDevices]=useState<Record<string,Device>>({});
 const [picked,setPicked]=useState<Record<string,boolean>>({});
 /** Mirrored artboards: the device the person chose to look at (null: Qooler's, else Mobile on a phone). */
 const [lookDevice,setLookDevice]=useState<Device|null>(null);
 const tiles=useMemo(()=>assets?assetTiles(media):[],[assets,media]);
 const devKey=boards.map(b=>devices[b.id]??"desktop").join();
 const {frames,layout,al}=useMemo(()=>{
  const main=mirror?mirrorLayout(boards.length):(()=>{const l=boardLayout(devKey.split(",").filter(Boolean) as Device[]);return {...l,boards:l.boards.map((b,i)=>({...b,device:(devKey.split(",")[i]??"desktop") as Device,group:i}))};})();
  const frames:FrameSpec[]=mirror?boards.flatMap((b,g)=>ARTBOARD_ORDER.map((d,k)=>({fid:b.id+":"+d,board:b,device:d,L:main.boards[g*ARTBOARD_ORDER.length+k]}))):boards.map((b,i)=>({fid:b.id,board:b,device:main.boards[i].device,L:main.boards[i]}));
  const al=tiles.length?assetsLayout(main.w+(mirror?MIRROR.groupGap:SLOT.gap),tiles.map(t=>t.aspect)):null;
  return {frames,al,layout:{w:al?al.x+al.frame.w:main.w,h:Math.max(main.h,al?al.slot.h:0),main}};
 },[boards,mirror,devKey,tiles]);
 /** One artboard framed: its group's tallest artboard fits (the mirrored Mobile, Tablet and Desktop share a top), its top (name above) at the usable top; `z` keeps a zoom the person chose. */
 const frameIn=(r:ContentRect,z?:number):View=>{const g=frames.find(f=>f.L.frame===r)?.L.group,row=g===undefined?[]:frames.filter(f=>f.L.group===g).map(f=>f.L.frame);
  const o={label:LABEL_ROOM,pad:full?32:16,fitH:Math.max(r.h,...row.map(x=>x.h)),...(z!==undefined?{z}:{})};
  const v=frameView(r,size.w,size.h,usable,o);
  // The dev card at the bottom left: only when the row would run under it (across), the artboards end above it; otherwise they may sit beside it.
  if(!card)return v;const left=Math.min(r.x,...row.map(x=>x.x))*v.z+v.x;
  return left<card.w?frameView(r,size.w,size.h,{...usable,bottom:Math.max(usable.bottom,card.h)},o):v;};
 const frameInRef=useRef(frameIn);
 useLayoutEffect(()=>{frameInRef.current=frameIn;});
 const focusDevice=focus&&focus.boardId===activeId?focus.device:undefined;
 const vdev=viewDevice(lookDevice,focusDevice,narrow);
 /** Where Qooler works (typing, cursor, selection), and where the camera looks on a phone. */
 const workFid=mirror?activeId+":"+(focusDevice??vdev):activeId;
 const lookFid=mirror?activeId+":"+vdev:activeId;
 const frameOf=(fid:string|null)=>frames.find(f=>f.fid===fid)??frames.find(f=>f.board.id===activeId)??frames[0];
 // The camera.
 const view=useRef<View>({x:0,y:0,z:.2}),anim=useRef(0);
 const [follow,setFollow]=useState<Follow>(resume());
 const isFollowing=follow.manualAt===null&&!follow.off;
 /** The artboard the person selected (a frame id): zoom keeps it centred, Fit fits it; Esc clears it. */
 const [selected,setSelected]=useState<string|null>(null);
 const selectedRef=useRef<string|null>(null),isFollowingRef=useRef(isFollowing);
 useLayoutEffect(()=>{selectedRef.current=selected;isFollowingRef.current=isFollowing;workFidRef.current=workFid;});
 /** Where the camera is heading (the last target), so quick zoom steps build on the target, not on a frame mid-move. */
 const goal=useRef<View|null>(null),followed=useRef<string|null>(null),followedAt=useRef(0),followLater=useRef(0),workFidRef=useRef<string|null>(null),downAt=useRef<{x:number;y:number}|null>(null);
 const selRectRef=useRef<()=>ContentRect|null>(()=>null),topInsetRef=useRef(0);
 const zoomText=useRef<HTMLSpanElement>(null),marks=useRef<HTMLDivElement>(null),ctrl=useRef<HTMLDivElement>(null),chk=useRef<HTMLDivElement>(null);
 /** The artboard under the pointer (its Preview button shows). */
 const [hoverFid,setHoverFid]=useState<string|null>(null);
 /** The pointer over a live page (its own events): that artboard is hovered; leaving it clears it at once. */
 const onPointerIn=useCallback((fid:string,inside:boolean)=>setHoverFid(h=>inside?fid:h===fid?null:h),[]);
 /** Commenting (the speech bubble or C): the outline under the pointer, and a placed pin waiting for its words. */
 /** The tool (Move, Hand, Comment; Space held is Hand), the pointer over the canvas, and a drag with the Hand. */
 const [tools,setTools]=useState<ToolState>(initialTools()),over=useRef(false);
 const commenting=tools.tool==="comment",hand=tools.tool==="hand";
 const [cHover,setCHover]=useState<ContentRect|null>(null),[draft,setDraft]=useState<{x:number;y:number;target:CommentTarget}|null>(null);
 const setTool=useCallback((tool:Tool)=>{setTools(t=>chooseTool(t,tool));if(tool!=="comment"){setCHover(null);setDraft(null);}},[]);
 const setCommenting=useCallback((on:boolean)=>setTool(on?"comment":"move"),[setTool]);
 const cmt=useRef<HTMLDivElement>(null);
 const cmtRef=useCallback((el:HTMLDivElement|null)=>{cmt.current=el;if(el){const v=view.current;el.style.transform="translate3d("+v.x+"px,"+v.y+"px,0)";el.style.setProperty("--z",String(v.z));}},[]);
 /**
  * One camera view: the artboards' layer is translated and scaled; the marks (frame names, Qooler's selections and cursor) sit in an overlay that is
  * only translated, at screen size, placed by --z, so they are drawn at the device's pixel ratio and never blurred by the layer's scale.
  */
 const apply=(v:View)=>{view.current=v;const el=layer.current;if(el){el.style.transform="translate3d("+v.x+"px,"+v.y+"px,0) scale("+v.z+")";el.style.setProperty("--k",String(1/v.z));}
  for(const m of [marks.current,ctrl.current,chk.current,cmt.current])if(m){m.style.transform="translate3d("+v.x+"px,"+v.y+"px,0)";m.style.setProperty("--z",String(v.z));}
  if(zoomText.current)zoomText.current.textContent=zoomLabel(v.z);};
 /**
  * Crisp at rest: the layer is promoted (will-change) only while it moves; when it settles the hint is dropped and the transform nudged by an
  * imperceptible amount for one frame, so Chrome rasterizes the artboards again at the final scale instead of stretching a texture.
  */
 const isMoving=useRef(false);
 const moving=(on:boolean)=>{if(isMoving.current===on)return;isMoving.current=on;const el=layer.current;if(el)el.style.willChange=on?"transform":"auto";};
 const settle=()=>{if(!isMoving.current)return;moving(false);const v=view.current;requestAnimationFrame(()=>{apply({...v,x:v.x+.01});requestAnimationFrame(()=>apply(v));});};
 const wheelIdle=useRef(0);
 const lookRect=(f:FrameSpec|undefined):ContentRect|null=>f?{x:f.L.frame.x,y:0,w:f.L.frame.w,h:f.L.label.h+f.L.frame.h}:null;
 const overview=useCallback(():View=>{
  if(!size.w)return view.current;
  // Following: Qooler's artboard, centred at a comfortable zoom. A selected artboard: that one. Otherwise everything.
  const fr=(fid:string|null)=>{const f=fid?frames.find(x=>x.fid===fid):undefined;return f?f.L.frame:null;};
  // Following: the artboard it is on now (a resize or a new board elsewhere keeps it there; `run` decides when to move on).
  const one=isFollowingRef.current?fr(followed.current??(narrow?lookFid:workFid)):selectedRef.current?fr(selectedRef.current):null;
  if(one)return frameIn(one);
  if(narrow){const r=lookRect(frameOf(lookFid));return r?focusIn(r,size.w,size.h,1,full?16:8):view.current;}
  if(!mirror&&boards.length===1&&!al){const b=layout.main.boards[0];return b?focusIn(b.slot,size.w,size.h,1,full?32:12):view.current;}
  return fitIn(layout.w,layout.h,size.w,size.h,full?48:16);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- by size, layout and where it looks
 },[size.w,size.h,layout,narrow,lookFid,workFid,frames,full,boards.length,mirror,al,usable.top,usable.left,usable.bottom]);
 const animateTo=useCallback((to:View,ms:number,done?:()=>void)=>{
  cancelAnimationFrame(anim.current);goal.current=to;
  if(reduced||ms<=0){apply(to);moving(true);settle();done?.();return;}
  const from=view.current,t0=performance.now();moving(true);
  const step=(t:number)=>{const k=Math.min(1,(t-t0)/ms);apply(mixView(from,to,k));if(k<1)anim.current=requestAnimationFrame(step);else{settle();done?.();}};
  anim.current=requestAnimationFrame(step);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- settle and apply touch refs only
 },[reduced]);
 // First fit, and refit on resize, on a new layout or a new look while following.
 const fitted=useRef(false);
 useEffect(()=>{if(!size.w)return;if(!fitted.current){fitted.current=true;apply(overview());}else if(isFollowing)queueMicrotask(()=>animateTo(overview(),300));
 // Not on every look change: following moves through `run`, which holds on a letter (two directions drawn at once never ping-pong).
 // eslint-disable-next-line react-hooks/exhaustive-deps -- on size and layout only
 },[size.w,size.h,layout.w,layout.h,usable.top,usable.left,usable.bottom]);

 // Qooler's live target on the frame it works on (a text box being typed, in frame pixels), and each board's sections for the Layers list.
 const [target,setTarget]=useState<{id:string;box:Box|null}|null>(null);
 const [layers,setLayers]=useState<Record<string,string[]>>({});
 const prevLayers=useRef<Record<string,string[]>>({});
 const onTarget=useCallback((fid:string,box:Box|null)=>setTarget(t=>t&&t.id===fid&&t.box===box?t:{id:fid,box}),[]);
 // The Figma build's current step, per frame (lib/figma-build.ts): its name, size, properties and guides are drawn over the frame Qooler works on.
 const [builds,setBuilds]=useState<Record<string,BuildMark|null>>({});
 const onBuild=useCallback((fid:string,m:BuildMark|null)=>setBuilds(x=>x[fid]===m?x:{...x,[fid]:m}),[]);
 const onLayers=useCallback((id:string,l:string[])=>setLayers(x=>(x[id]??[]).join("\n")===l.join("\n")?x:{...x,[id]:l}),[]);
 // The device check on each artboard, and each checked frame's page scroll (its outlines stay on what they mark while the page scrolls).
 const checkOf=(f:FrameSpec)=>artboardCheck(checks?.[f.board.id],f.device);
 // Comments: who each artboard is, and its pins (in document pixels, numbered over the whole list).
 const cApi=useComments(),canComment=Boolean(cApi&&comment&&!dormant&&!watch);
 const idOf=useCallback((f:FrameSpec):CommentIdentity=>comment&&"site" in comment?{site:"1"}:{letter:f.board.letter,...(comment&&"round" in comment&&comment.round?{round:comment.round}:{})},[comment]);
 const pinsOf=(f:FrameSpec)=>cApi&&comment?pinsFor(cApi.items,{...idOf(f),device:f.device}):[];
 const checkedFids=frames.filter(f=>checkOf(f).pill||checkOf(f).issues.length||pinsOf(f).length).map(f=>f.fid).join(",");
 const tracked=useRef(new Set<string>());
 useLayoutEffect(()=>{tracked.current=new Set(checkedFids.split(",").filter(Boolean));},[checkedFids]);
 const [scrolls,setScrolls]=useState<Record<string,{x:number;y:number}>>({});
 const lastScroll=useRef<Record<string,{x:number;y:number}>>({});
 const onScroll=useCallback((fid:string,p:{x:number;y:number})=>{lastScroll.current[fid]=p;if(!tracked.current.has(fid))return;setScrolls(s=>s[fid]?.x===p.x&&s[fid]?.y===p.y?s:{...s,[fid]:p});},[]);
 // A frame checked now starts from where its page already is.
 useEffect(()=>{if(!checkedFids)return;queueMicrotask(()=>setScrolls(s=>{let n=s;for(const fid of checkedFids.split(",")){const p=lastScroll.current[fid];if(p&&(s[fid]?.x!==p.x||s[fid]?.y!==p.y))n={...n,[fid]:p};}return n;}));},[checkedFids]);
 const timers=useRef<number[]>([]);
 const clearTimers=()=>{timers.current.forEach(t=>window.clearTimeout(t));timers.current=[];};
 const fSeq=focus?.seq,fBoard=focus?.boardId,fKind=focus?.kind;
 /** One event's camera and devices: in on the region, hold, out; on a single artboard a page pass then shows mobile, tablet and desktop. */
 const run=(f:FrameSpec|undefined)=>{
  if(!fBoard||!f)return;
  clearTimers();
  if(!mirror&&fKind==="page"&&!picked[fBoard]&&!reduced&&isFollowing){
   setDevices(d=>({...d,[fBoard]:"desktop"}));
   for(const at of [DEVICE_BEAT.start,DEVICE_BEAT.start+DEVICE_BEAT.step,DEVICE_BEAT.start+2*DEVICE_BEAT.step])
    timers.current.push(window.setTimeout(()=>setDevices(d=>({...d,[fBoard]:deviceAt(at+1)})),at));
  }
  if(!isFollowing||dormant)return;
  // Following keeps Qooler's artboard centred: one eased move when it changes artboards, none while it stays on the same one (no drift, no hops).
  // Two directions drawn at once: stay on a letter at least FOLLOW_HOLD_MS before moving to the other (then to whichever was written last).
  const letter=f.fid.split(":")[0],since=clock()-followedAt.current;
  if(followed.current&&followed.current.split(":")[0]!==letter&&since<FOLLOW_HOLD_MS){
   window.clearTimeout(followLater.current);followLater.current=window.setTimeout(()=>{const g=frames.find(x=>x.fid===workFidRef.current);if(g&&isFollowingRef.current)run(g);},FOLLOW_HOLD_MS-since+20);return;}
  const prev=followed.current;followed.current=f.fid;
  const to=overview(),g=goal.current??view.current;
  if(prev===f.fid&&Math.abs(g.x-to.x)<1&&Math.abs(g.y-to.y)<1&&Math.abs(g.z-to.z)<1e-4)return;
  if(prev?.split(":")[0]!==letter)followedAt.current=clock();
  animateTo(to,FOLLOW_MS);
 };

 useEffect(()=>{
  if(fSeq===undefined||!fBoard||!size.w)return;
  const f=frames.find(x=>x.fid===(narrow?lookFid:workFid))??frames.find(x=>x.board.id===fBoard);if(!f)return;
  queueMicrotask(()=>run(f));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per real event
 },[fSeq]);
 const resumeTimer=useRef(0);
 useEffect(()=>()=>{clearTimers();cancelAnimationFrame(anim.current);window.clearTimeout(resumeTimer.current);},[]);

 // The person's view controls: pan, pinch, wheel; each pauses following (one state change, then only a timer is reset: no render per move).
 // A hand on the camera (pan, zoom, select, Fit) pauses following until the person turns it back on; the button shows it.
 const manual=()=>{
  if(watchRef.current)return; // the card's view always follows Qooler
  if(isFollowingRef.current){isFollowingRef.current=false;setFollow(f=>({...touched(f,performance.now()),off:true}));}
  cancelAnimationFrame(anim.current);clearTimers();
 };
 const manualRef=useRef(manual),handRef=useRef(hand);
 useLayoutEffect(()=>{handRef.current=hand;});
 useLayoutEffect(()=>{manualRef.current=manual;});
 const pts=useRef(new Map<number,{x:number;y:number}>()),start=useRef<{a:{x:number;y:number};b:{x:number;y:number};v:View}|null>(null);
 useEffect(()=>{
  const el=vp.current;if(!el)return;
  const onWheel=(e:WheelEvent)=>{
   if(watchRef.current)return; // watching: the wheel scrolls the chat, never the camera
   // The Hand: a plain wheel or two-finger swipe pans the canvas (Ctrl or Cmd and the wheel, or a pinch, still zoom).
   if(handRef.current&&!e.ctrlKey&&!e.metaKey){e.preventDefault();manualRef.current();goal.current=null;const v=view.current;apply({...v,x:v.x-e.deltaX,y:v.y-e.deltaY});window.clearTimeout(wheelIdle.current);wheelIdle.current=window.setTimeout(settle,160);return;}
   if(wheelAction({full,ctrlKey:e.ctrlKey,metaKey:e.metaKey})==="scroll-chat")return; // inline: a plain wheel scrolls the chat
   e.preventDefault();manualRef.current();moving(true);
   const r=el.getBoundingClientRect(),sel=selRectRef.current();
   if(sel){const base=goal.current??view.current,v=frameInRef.current(sel,clampZoom(base.z*wheelFactor(e.deltaY)));goal.current=v;apply(v);}
   else{goal.current=null;apply(zoomAt(view.current,e.clientX-r.left,e.clientY-r.top,wheelFactor(e.deltaY)));}
   window.clearTimeout(wheelIdle.current);wheelIdle.current=window.setTimeout(settle,160);
  };
  el.addEventListener("wheel",onWheel,{passive:false});
  return()=>el.removeEventListener("wheel",onWheel);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the listener reads refs
 },[full]);
 const local=(e:React.PointerEvent)=>{const r=vp.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const onDown=(e:React.PointerEvent)=>{
  if((e.target as HTMLElement).closest("button,a"))return;
  if(e.pointerType==="touch"&&!full&&!hand&&pts.current.size===0){pts.current.set(e.pointerId,local(e));if(commenting)downAt.current=local(e);return;} // one finger inline scrolls the chat (a tap still places a comment)
  pts.current.set(e.pointerId,local(e));downAt.current=local(e);moving(true);if(hand)vp.current?.classList.add("q-grabbing");try{vp.current?.setPointerCapture(e.pointerId);}catch{ /* no capture */ }
  if(pts.current.size===2){const [a,b]=[...pts.current.values()];start.current={a,b,v:view.current};}
 };
 // Pointing: what is under the person's pointer on an artboard, read from the draft's own document (the frames stay inert: watching, not editing).
 const docs=useRef(new Map<string,()=>Document|null>());
 const registerDoc=useCallback((id:string,get:(()=>Document|null)|null)=>{if(get)docs.current.set(id,get);else docs.current.delete(id);},[]);
 const lastHit=useRef<Element|null>(null);
 const point=(e:React.PointerEvent)=>{
  if(!onHover)return;
  const q=local(e),v=view.current,cx=(q.x-v.x)/v.z,cy=(q.y-v.y)/v.z;
  const f=frames.find(({L})=>cx>=L.frame.x&&cx<=L.frame.x+L.frame.w&&cy>=L.frame.y&&cy<=L.frame.y+L.frame.h);
  if(!f)return;
  const b=f.board,L=f.L,doc=docs.current.get(f.fid)?.();if(!doc)return;
  const hit=doc.elementFromPoint(cx-L.frame.x,cy-L.frame.y);if(!hit||hit===lastHit.current)return;lastHit.current=hit;
  const slotEl=hit.closest("[data-slot]"),el=(slotEl??hit) as HTMLElement,r=el.getBoundingClientRect();
  onHover("board:"+b.id,{letter:b.letter,...(slotEl?{slot:(slotEl as HTMLElement).dataset.slot}:{}),selector:shortSelector(el),text:(el.innerText||"").trim().slice(0,60)},
   {x:L.frame.x+r.left,y:L.frame.y+r.top,w:r.width,h:r.height});
 };
 const onMove=(e:React.PointerEvent)=>{
  if(watch){point(e);return;}
  if(!pts.current.has(e.pointerId)&&!(e.buttons&1)){
   if(onPreview&&e.pointerType!=="touch"){const q=local(e),fid=hitFrame(q.x,q.y,e.clientX,e.clientY);if(fid!==hoverFid)setHoverFid(fid);}
   if(commenting&&!draft&&e.pointerType!=="touch")hoverComment(e);
   point(e);return;}
  const p=pts.current.get(e.pointerId);if(!p)return;const q=local(e);pts.current.set(e.pointerId,q);
  if(pts.current.size===2&&start.current){const [a,b]=[...pts.current.values()],g=pinch(start.current.a,start.current.b,a,b);
   const base=start.current.v,sel=selRect();manual();
   const v=sel?frameIn(sel,clampZoom(base.z*g.factor)):zoomAt({...base,x:base.x+g.move.x,y:base.y+g.move.y},g.mid.x,g.mid.y,g.factor);goal.current=sel?v:null;apply(v);return;}
  if(e.pointerType==="touch"&&!full&&!hand)return;
  if(e.buttons&1||(hand&&e.pointerType==="touch")){const moved=Math.hypot(q.x-(downAt.current?.x??q.x),q.y-(downAt.current?.y??q.y))>4;if(!moved&&downAt.current)return;
   manual();goal.current=null;if(selectedRef.current)setSelected(null);apply({...view.current,x:view.current.x+q.x-p.x,y:view.current.y+q.y-p.y});}
 };
 const onUp=(e:React.PointerEvent)=>{
  const was=pts.current.has(e.pointerId),q=local(e),d=downAt.current;
  pts.current.delete(e.pointerId);if(pts.current.size<2)start.current=null;if(!pts.current.size)settle();
  // A click (no drag) on an artboard or its name selects it; while commenting it places a pin there.
  vp.current?.classList.remove("q-grabbing");
  if(was&&d&&!pts.current.size&&Math.hypot(q.x-d.x,q.y-d.y)<=4&&!hand){if(commenting){if(!draft)placeComment(q);}else{const fid=hitFrame(q.x,q.y,e.clientX,e.clientY);if(fid)select(fid);}}
  downAt.current=null;
 };
 /** Commenting: what is under the pointer on an artboard gets a thin purple outline (Figma's hover), in content pixels. */
 const frameAt=(q:{x:number;y:number})=>{const v=view.current,cx=(q.x-v.x)/v.z,cy=(q.y-v.y)/v.z;const f=frames.find(({L})=>cx>=L.frame.x&&cx<=L.frame.x+L.frame.w&&cy>=L.frame.y&&cy<=L.frame.y+L.frame.h);return f?{f,vx:cx-f.L.frame.x,vy:cy-f.L.frame.y}:null;};
 const hoverComment=(e:React.PointerEvent)=>{const hit=frameAt(local(e));if(!hit){setCHover(null);return;}const b=boxAt(docs.current.get(hit.f.fid)?.()??null,hit.vx,hit.vy);
  setCHover(b?{x:hit.f.L.frame.x+Math.max(0,b.x),y:hit.f.L.frame.y+Math.max(0,b.y),w:Math.min(b.w,hit.f.L.frame.w-Math.max(0,b.x)),h:Math.min(b.h,hit.f.L.frame.h-Math.max(0,b.y))}:null);};
 /** A click while commenting: the target under it (the point in the page's document pixels, what is there, its section) and the composer beside it. */
 const placeComment=(q:{x:number;y:number})=>{const hit=frameAt(q);if(!hit)return;const doc=docs.current.get(hit.f.fid)?.()??null,L=hit.f.L.frame;
  const t=targetAt(doc,hit.vx,hit.vy,{device:hit.f.device,vw:L.w,vh:L.h,...(hit.f.board.page?{url:hit.f.board.page.url}:{}),identity:idOf(hit.f)});
  if(t){setDraft({x:q.x,y:q.y,target:t});setCHover(null);}};
 /** The frame under a point: an artboard's name (drawn at screen size) or its frame. */
 const hitFrame=(x:number,y:number,cx:number,cy:number):string|null=>{
  for(const el of marks.current?.querySelectorAll<HTMLElement>("[data-fid]")??[]){const r=el.getBoundingClientRect();if(cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom)return el.dataset.fid??null;}
  const v=view.current,px=(x-v.x)/v.z,py=(y-v.y)/v.z;
  return frames.find(({L})=>px>=L.frame.x&&px<=L.frame.x+L.frame.w&&py>=L.frame.y&&py<=L.frame.y+L.frame.h)?.fid??null;
 };
 const selRect=()=>{const f=selectedRef.current?frames.find(x=>x.fid===selectedRef.current):undefined;return f?f.L.frame:null;};
 useLayoutEffect(()=>{selRectRef.current=selRect;topInsetRef.current=topInset;});
 /** Selects an artboard: it is outlined, the camera centres it (at a zoom that fits it), and following pauses. */
 const select=(fid:string)=>{
  manual();setSelected(fid);selectedRef.current=fid;
  const f=frames.find(x=>x.fid===fid);if(f)animateTo(frameIn(f.L.frame),FOLLOW_MS);
 };
 const zoomBy=(f:number)=>{
  manual();const base=goal.current??view.current,sel=selRect();
  // Around the selected artboard's centre, kept centred; else around the middle of the free area.
  animateTo(sel?frameIn(sel,clampZoom(base.z*f)):(()=>{const v=zoomAt(base,size.w/2,topInset+(size.h-topInset)/2,f);return {...v,z:clampZoom(v.z)};})(),180);
 };
 /** Fit: the selected artboard when there is one, else everything. A hand on the camera: following pauses. */
 const fitAll=()=>{manual();const sel=selRect();
  animateTo(sel?frameIn(sel):fitIn(layout.w,layout.h,size.w,size.h,full?48:16),420);};
 /** Follow Qooler again: back to its current artboard at a comfortable zoom; the selection goes. */
 const followAgain=()=>{setSelected(null);selectedRef.current=null;setLookDevice(null);isFollowingRef.current=true;setFollow(resume());followed.current=null;
  requestAnimationFrame(()=>animateTo(overview(),FOLLOW_MS));};
 const look=(id:string)=>{
  if(id!==ASSETS_ID){const f=frames.find(x=>x.fid===(mirror?id+":"+vdev:id))??frames.find(x=>x.board.id===id);if(f){select(f.fid);return;}}
  manual();const r=al?.slot;if(r)animateTo(focusIn(r,size.w,size.h,1,full?40:16),600);};
 const pick=(id:string,d:Device)=>{
  manual();
  if(mirror){setLookDevice(d);select(id+":"+d);return;}
  setPicked(p=>({...p,[id]:true}));setDevices(x=>({...x,[id]:d}));
 };

 const active=boards.find(b=>b.id===activeId)??boards[0],work=frameOf(workFid);
 const tint=(b?:BoardSpec)=>b?.palette?.[1]?.value?"color-mix(in oklab,"+b.palette[1].value+" 30%, "+(b.palette[0]?.value??"var(--surface-hover)")+")":"var(--surface-hover)";
 // Qooler's cursor and selection, in content pixels: the box being typed, else the region of the latest event.
 const cur=useMemo(()=>{
  if(!work||!active)return null;
  const L=work.L;
  if(target&&target.id===work.fid&&target.box){const t=target.box;return {point:{x:L.frame.x+t.x+Math.min(t.w,240)*.6,y:L.frame.y+t.y+t.h*.6},rect:{x:L.frame.x+t.x-6,y:L.frame.y+t.y-4,w:t.w+12,h:t.h+8}};}
  const r=regionRect(L,fKind==="label"?"label":fKind==="strip"?"strip":"top");
  return {point:{x:r.x+r.w*.45,y:r.y+r.h*.55},rect:fKind==="page"?null:{x:r.x-8,y:r.y-6,w:r.w+16,h:r.h+12}};
 },[work,active,target,fKind]);
 // The review: Qooler's pointer goes over the reviewed artboard's sections one by one, slowly, like a designer looking it over (the page is brought
 // to each section when it is watched, never when the person is using it). Reduced motion: no pointer, the pill only.
 const reviewId=checks?(checks[activeId??""]?.review!==undefined?activeId:boards.find(b=>checks[b.id]?.review!==undefined)?.id??null):null;
 const reviewFid=reviewId?(mirror?reviewId+":"+(reviewId===activeId?focusDevice??vdev:vdev):reviewId):null;
 const [gaze,setGaze]=useState<{n:number;x:number;y:number}|null>(null);
 useEffect(()=>{
  if(!reviewFid||reduced||dormant||!visible){queueMicrotask(()=>setGaze(null));return;}
  let i=0;
  const step=()=>{const f=frames.find(x=>x.fid===reviewFid);if(!f)return;const p=reviewPoint(f.L.frame,docs.current.get(f.fid)?.()??null,i++,!interactive);setGaze({n:i,...p});};
  const first=window.setTimeout(step,300),id=window.setInterval(step,2600);
  return()=>{window.clearTimeout(first);window.clearInterval(id);};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one walk per reviewed artboard
 },[reviewFid,reduced,dormant,visible,interactive]);
 // What a check found is brought into view on a watched artboard (its page may be scrolled down from the typing): the first problem near the top.
 const foundKey=frames.flatMap(f=>{const c=checkOf(f);return c.pill?.phase==="found"&&c.issues.length?[f.fid+"@"+c.pill.seq]:[];}).join(",");
 useEffect(()=>{
  if(!foundKey||interactive)return;
  const ids:number[]=[];
  for(const key of foundKey.split(",")){
   const fid=key.split("@")[0],f=frames.find(x=>x.fid===fid),first=f?checkOf(f).issues[0]:undefined;if(!f||!first)continue;
   try{
    const win=docs.current.get(fid)?.()?.defaultView;if(!win)continue;
    const [,y,,h]=first.box,vh=win.innerHeight,top=Math.max(0,y+h/2<vh*.8?0:y-vh*.15);
    if(Math.abs(win.scrollY-top)<4)continue;
    win.scrollTo({top,behavior:reduced?"auto":"smooth"});
    // Its scroll events move the outlines with the page; one more reading once it has settled, in case none came.
    ids.push(window.setTimeout(()=>{try{onScroll(fid,{x:win.scrollX,y:win.scrollY});}catch{ /* gone */ }},700));
   }catch{ /* not ours */ }
  }
  return()=>ids.forEach(id=>window.clearTimeout(id));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per finding
 },[foundKey,interactive]);
 /** The check layer mounts with the first check: it takes the camera's current view at once (later moves set it with the other layers). */
 const chkRef=useCallback((el:HTMLDivElement|null)=>{chk.current=el;if(el){const v=view.current;el.style.transform="translate3d("+v.x+"px,"+v.y+"px,0)";el.style.setProperty("--z",String(v.z));}},[]);
 /** Look closer at one problem the check found: the camera eases in on it (following pauses, like any hand on the camera). */
 const lookAt=useCallback((r:ContentRect)=>{manualRef.current();const pad=Math.max(r.w,r.h)*.8+40;animateTo(focusIn({x:r.x-pad,y:r.y-pad,w:r.w+2*pad,h:r.h+2*pad},size.w,size.h,1,16),FOLLOW_MS);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- by the viewport's size
 },[size.w,size.h,usable.top,usable.left,usable.bottom,animateTo]);
 const pills=dormant?[]:frames.flatMap(f=>{const c=checkOf(f);return c.pill?[f.board.letter+": "+pillText(c.pill,f.device).long]:[];});
 if(!canComment&&commenting)setCommenting(false);
 // The tools' keys (V, H, C, Space held, Esc): while the canvas has focus or the pointer is over it, never in a text field and never inside an
 // artboard's own page (its keys stay its own, so a page that uses Space gets it). Space is stopped from scrolling the chat while it is the canvas's.
 const toolsRef=useRef(tools),canCommentRef=useRef(canComment);
 useLayoutEffect(()=>{toolsRef.current=tools;canCommentRef.current=canComment;});
 useEffect(()=>{
  const on=(type:"down"|"up")=>(e:KeyboardEvent)=>{
   if(watchRef.current)return;
   const el=vp.current,cur=toolsRef.current;if(!el)return;
   const mine=over.current||el.contains(document.activeElement);
   // A Space released anywhere lets go of a held Hand.
   if(!mine&&!(type==="up"&&cur.held!==null))return;
   if(document.activeElement instanceof HTMLIFrameElement)return;
   const r=toolKey(cur,{key:e.key,type,repeat:e.repeat,inField:isField(document.activeElement),mod:e.ctrlKey||e.metaKey||e.altKey,noComment:!canCommentRef.current});
   if(!r.handled)return;
   e.preventDefault();e.stopPropagation();
   if(r.state!==cur){toolsRef.current=r.state;setTools(r.state);if(r.state.tool!=="comment"){setCHover(null);setDraft(null);}}
  };
  const down=on("down"),up=on("up"),blur=()=>{const cur=toolsRef.current;if(cur.held!==null){const st={tool:cur.held,held:null};toolsRef.current=st;setTools(st);}};
  // In the capture phase, so Esc leaves Comment before a full-screen dialog would close on it.
  window.addEventListener("keydown",down,true);window.addEventListener("keyup",up,true);window.addEventListener("blur",blur);
  return()=>{window.removeEventListener("keydown",down,true);window.removeEventListener("keyup",up,true);window.removeEventListener("blur",blur);};
 },[]);
 // A chat chip asked to show a comment: its artboard is selected (the camera centres it) and its page brought to the spot.
 const fN=cApi?.focus?.n,fId=cApi?.focus?.id;
 useEffect(()=>{
  if(!fId||!cApi||!comment)return;
  const c=cApi.items.find(x=>x.id===fId);if(!c?.target.point)return;
  const f=frames.find(x=>belongsTo(c.target,{...idOf(x),device:x.device},c.status));if(!f)return;
  queueMicrotask(()=>select(f.fid));
  try{const win=docs.current.get(f.fid)?.()?.defaultView;if(win&&!interactive){const y=Math.max(0,c.target.point[1]-f.L.frame.h*.35);win.scrollTo({top:y,behavior:reduced?"auto":"smooth"});
   window.setTimeout(()=>{try{onScroll(f.fid,{x:win.scrollX,y:win.scrollY});}catch{ /* gone */ }},700);}}catch{ /* not ours */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per ask
 },[fN]);
 const grd=grid({x:0,y:0,z:1});
 const big=full&&narrow;
 const btn=(on:boolean)=>"flex items-center justify-center rounded-control motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(big?"size-11 ":"size-8 ")+(on?"bg-surface-selected text-fg-primary":"text-fg-secondary hover:bg-surface-hover");
 const shownDevice=active?(mirror?vdev:devices[active.id]??"desktop"):"desktop";

 return <div className={"flex min-h-0 flex-col gap-2 "+(full?"flex-1":"")}>
  <div className={"relative flex min-h-0 gap-0 "+(full?"flex-1":"")}>
   <div ref={vp} aria-label={S.canvas.workspace} role="region" tabIndex={watch?undefined:0} onPointerEnter={()=>{over.current=true;}} onKeyDown={e=>{if(e.defaultPrevented)return;if(e.key==="Escape"&&selected){e.preventDefault();e.stopPropagation();setSelected(null);}}} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={()=>{over.current=false;setHoverFid(null);}}
    className={"qooler-workspace relative min-w-0 flex-1 overflow-hidden rounded-card select-none "+(full||hand?"touch-none":"touch-pan-y")+(commenting?" q-commenting":hand?" q-hand":"")} style={{height:full?undefined:height??"clamp(16rem,46vh,26rem)"}}>
    <div ref={layer} className="absolute start-0 top-0 origin-top-left" style={{width:layout.w,height:layout.h}}>
     <div aria-hidden="true" className="qooler-dots absolute" style={{left:-6000,top:-6000,width:layout.w+12000,height:layout.h+12000,backgroundSize:grd.size+"px "+grd.size+"px"}}/>
     {frames.map(f=>{const {board:b,L}=f;
      return <div key={f.fid}>
       <FrameMorph x={L.frame.x} y={L.frame.y} w={L.frame.w} h={L.frame.h} reduced={reduced} dashed={b.status==="waiting"}>
        <BoardFrame fid={f.fid} board={b} w={L.frame.w} h={L.frame.h} typing={typeOn&&b.status==="drawing"&&f.fid===workFid&&!dormant} interactive={interactive&&tools.tool==="move"} pointTo={!typeOn&&f.fid===workFid} focused={f.fid===workFid||f.fid===lookFid} dormant={dormant}
         reduced={reduced} media={media} tint={tint(b)} root={vp} onTarget={onTarget} onBuild={onBuild} onLayers={onLayers} registerDoc={registerDoc} onScroll={onScroll} onPointerIn={onPointerIn}/>
       </FrameMorph>
       {b.strip&&f.device===(mirror?ARTBOARD_ORDER[0]:f.device)&&<div className="absolute" style={{left:L.strip.x,top:L.strip.y,width:L.strip.w,height:L.strip.h}}>
        <div className="origin-top-left overflow-hidden" style={{transform:"scale(var(--k,1))",width:"min(36rem, calc("+L.strip.w+"px / var(--k,1)))"}}>{b.strip}</div></div>}
      </div>;})}
     {al&&<div aria-hidden="true">
      <div className="absolute rounded-card border border-line-tertiary bg-background/60" style={{left:al.frame.x,top:al.frame.y,width:al.frame.w,height:al.frame.h}}/>
      {tiles.map((t,i)=><AssetTileView key={t.id} t={t} r={al.tiles[i]} reduced={reduced} tint={tint(boards.find(b=>b.letter===t.letter)??active)}/>)}
     </div>}
    </div>
    {/* The device check, live on each artboard, at screen size: the sweep, the outlines with their markers, the pill. Only the markers take the pointer. */}
    {checks&&<div className="pointer-events-none absolute inset-0 overflow-hidden"><div ref={chkRef} className="absolute start-0 top-0">
     {frames.map(f=>{const c=checkOf(f);return c.pill||c.issues.length||c.sweep?<CheckOverlay key={f.fid} frame={f.L.frame} check={c} device={f.device} scroll={scrolls[f.fid]??{x:0,y:0}} reduced={reduced} onLook={lookAt}/>:null;})}
    </div></div>}
    {/* Qooler's marks, at screen size: each frame's name above its edge, the frame being drawn selected with its size, the tiles' slots, and the cursor. */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
     <div ref={marks} className="absolute start-0 top-0">
      {frames.map(f=>{const {board:b,L}=f,on=b.id===activeId&&b.status==="drawing",here=f.fid===workFid;
       const name=!mirror||f.device===ARTBOARD_ORDER[0]?(b.name?" · "+b.name:b.status==="waiting"?" · "+S.canvas.waiting:""):"";
       return <div key={f.fid}>
        {/* The person's marks are blue: the artboard under the pointer gets a ring just outside it (outside Qooler's purple frame), the one they selected a firmer one. */}
        {(f.fid===selected||f.fid===hoverFid)&&<span key={f.fid===selected?"sel":"hov"} className="q-you-ring absolute start-0 top-0" data-selected={f.fid===selected?"":undefined} style={{width:"calc("+L.frame.w+"px * var(--z,1))",height:"calc("+L.frame.h+"px * var(--z,1))",transform:"translate3d(calc("+L.frame.x+"px * var(--z,1)),calc("+L.frame.y+"px * var(--z,1)),0)"}}/>}
        {/* The name gives way first ("Site · alee-…"); the device always reads ("· Mobile"), even when the artboard is small on screen. */}
        <span data-fid={f.fid} className={"absolute start-0 top-0 flex whitespace-nowrap type-caption "+(f.fid===selected?"font-medium text-fg-primary ":"")+(on&&here?"text-(color:--whoush-primary-ink)":"text-fg-secondary")}
         style={{maxWidth:"max(4.5rem,calc("+L.frame.w+"px * var(--z,1) + 12px))",transform:"translate3d(calc("+L.frame.x+"px * var(--z,1)),calc("+L.frame.y+"px * var(--z,1) - 100% - 6px),0)"}}>
         <span className="min-w-0 truncate">{b.letter}{name}</span><span className="shrink-0">{"\u00a0· "}{mirror?S.canvas.deviceShort[f.device]:S.canvas.device[f.device]}</span></span>
        {on&&here&&!checkOf(f).pill&&<>
         <QoolerSelection r={{x:L.frame.x,y:L.frame.y,w:L.frame.w,h:L.frame.h}} className="[&>span:first-child]:bg-transparent"/>
         <span className="absolute start-0 top-0 whitespace-nowrap rounded-control bg-primary px-1.5 py-0.5 type-caption tabular-nums text-primary-foreground"
          style={{transform:"translate3d(calc("+(L.frame.x+L.frame.w/2)+"px * var(--z,1) - 50%),calc("+(L.frame.y+L.frame.h)+"px * var(--z,1) + 8px),0)"}}>{L.frame.w+" × "+L.frame.h}</span>
        </>}
       </div>;})}
      {al&&<>
       <span className="absolute start-0 top-0 whitespace-nowrap type-caption text-fg-secondary" style={{transform:"translate3d(calc("+al.frame.x+"px * var(--z,1)),calc("+al.frame.y+"px * var(--z,1) - 100% - 6px),0)"}}>{S.assets.title} · {S.assets.count(tiles.length)}</span>
       {tiles.map((t,i)=>{const r=al.tiles[i];return <span key={t.id} className="absolute start-0 top-0 truncate type-caption text-fg-secondary"
        style={{maxWidth:"calc("+r.w+"px * var(--z,1))",transform:"translate3d(calc("+r.x+"px * var(--z,1)),calc("+(r.y+r.h)+"px * var(--z,1) + 6px),0)"}}>{t.label}</span>;})}
      </>}
      {/* Where the person points: a dashed ring with its label, no handles (pointing, not selecting). */}
      {pointing&&pointing.key.startsWith("board:")&&<span className="q-you-point absolute start-0 top-0"
       style={{width:"calc("+pointing.box.w+"px * var(--z,1))",height:"calc("+pointing.box.h+"px * var(--z,1))",transform:"translate3d(calc("+pointing.box.x+"px * var(--z,1)),calc("+pointing.box.y+"px * var(--z,1)),0)"}}>
       <span className="absolute -top-7 start-0 whitespace-nowrap rounded-control bg-background px-1.5 py-0.5 type-caption shadow-sm">{pointingLabel(pointing.target)}</span></span>}
      {work&&builds[work.fid]&&!gaze&&!reduced&&!checkOf(work).pill&&<FigmaMarks frame={work.L.frame} mark={builds[work.fid]!}/>}
      <DesignerCursor target={gaze?{x:gaze.x,y:gaze.y}:cur?.point??null} pulse={gaze?{n:-gaze.n,rect:null}:{n:(focus?.seq??0)*1000+(target?.box?Math.round(target.box.y+target.box.x):0),rect:cur?.rect??null}} idle={gaze?null:work?work.L.frame:null}
       quiet={Boolean(gaze)} enabled={!reduced&&visible&&!dormant&&(Boolean(gaze)||Boolean(active&&active.status==="drawing"))}/>
     </div>
    </div>
    {/* Comments: each artboard's pins on their spot (following the page as it scrolls), the outline under the pointer while commenting. */}
    {cApi&&comment&&<div className="pointer-events-none absolute inset-0 overflow-hidden"><div ref={cmtRef} className="absolute start-0 top-0">
     {cHover&&<span aria-hidden="true" className="q-comment-hover absolute start-0 top-0" style={{width:"calc("+cHover.w+"px * var(--z,1))",height:"calc("+cHover.h+"px * var(--z,1))",transform:"translate3d(calc("+cHover.x+"px * var(--z,1)),calc("+cHover.y+"px * var(--z,1)),0)"}}/>}
     {frames.flatMap(f=>{const sc=scrolls[f.fid]??{x:0,y:0},L=f.L.frame;return pinsOf(f).flatMap(p=>{const x=L.x+p.point[0]-sc.x,y=L.y+p.point[1]-sc.y;
      return x<L.x-2||x>L.x+L.w+2||y<L.y-2||y>L.y+L.h+2?[]:[<CommentPin key={f.fid+p.id} n={p.n} text={p.text} status={p.status} x={"calc("+x+"px * var(--z,1))"} y={"calc("+y+"px * var(--z,1))"}/>];});})}
    </div></div>}
    {commenting&&!draft&&<p role="status" className="pointer-events-none absolute start-2 bottom-2 z-30 max-w-[calc(100%-1rem)] rounded-control bg-background/90 px-2.5 py-1 text-sm text-fg-secondary shadow-sm backdrop-blur-sm">{S.comments.toolOn}</p>}
    {commenting&&<div aria-hidden={!draft} className={"absolute inset-0 "+(draft?"z-40":"pointer-events-none")}>
     {draft&&<><span aria-hidden="true" className="q-pin-draft absolute start-0 top-0" style={{transform:"translate3d("+draft.x+"px,"+draft.y+"px,0)"}}/>
      <CommentComposer x={draft.x} y={draft.y} bounds={size} where={whereLabel(draft.target)} onCancel={()=>setDraft(null)} onSend={t=>{cApi?.add(t,draft.target);setCommenting(false);}}/></>}
    </div>}
    {/* Each artboard's Preview, at screen size in its top-right corner: on hover, on focus, or once selected (a tap selects on a touch screen). */}
    {onPreview&&!watch&&<div className="pointer-events-none absolute inset-0 overflow-hidden"><div ref={ctrl} className="absolute start-0 top-0">
     {frames.map(f=>{const L=f.L,on=f.fid===hoverFid||f.fid===selected,name=f.board.letter+(f.board.name?" · "+f.board.name:"")+" · "+S.canvas.deviceShort[f.device];
      return f.board.page?<button key={f.fid} type="button" onClick={()=>onPreview(f.board.id,f.device)} onPointerEnter={()=>setHoverFid(f.fid)} aria-label={S.browser.open(name)} title={S.browser.open(name)}
       className={"pointer-events-auto absolute start-0 top-0 flex size-11 items-center justify-center rounded-control transition-opacity duration-[120ms] ease-out focus-visible:opacity-100 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none "+(on?"opacity-100":"opacity-0")}
       style={{transform:"translate3d(calc("+(L.frame.x+L.frame.w)+"px * var(--z,1) - 100% - 2px),calc("+L.frame.y+"px * var(--z,1) + 2px),0)"}}>
       <span className="flex size-8 items-center justify-center rounded-control border border-line-secondary bg-popover/90 text-popover-foreground shadow-sm backdrop-blur-sm"><Icon icon={Eye} size={16} aria-hidden="true" className="size-3.5"/></span></button>:null;})}
    </div></div>}
    {/* The dev card, bottom left (above the toolbar when the toolbar sits at the bottom on a phone); hovering it fades it so what is under it shows. */}
    {corner&&<div ref={cornerRef} className="q-corner pointer-events-none absolute start-2 z-30 w-[min(17.5rem,calc(100%-1rem))] [&>*]:pointer-events-auto" style={{bottom:bigBar?bar.h+16:8}}>{corner}</div>}
    {/* Watching in the card: one layer over everything takes the pointer (pages, pins and all), and a click opens full screen; its hint is the person's blue. */}
    {watch&&<button type="button" tabIndex={-1} aria-hidden="true" onClick={onOpenFull} disabled={!onOpenFull} data-watch="" className="q-watch absolute inset-0 z-40">
     {onOpenFull&&<span className="q-watch-hint">{S.canvas.openFull}</span>}</button>}
    {/* Viewing controls: follow, the device to look at, zoom, fit. Watching, not editing. On a phone in full screen they sit at the bottom, in thumb reach. */}
    {!watch&&<div ref={barRef} className={"absolute z-30 flex max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-control bg-background/85 p-1 shadow-sm backdrop-blur-sm "+(big?"inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] mx-auto w-fit":"end-2 top-2")}>
     {/* The tools, Figma style: Move (V), Hand (H), Comment (C); exactly one is on. */}
     <div role="group" aria-label={S.tools.label} className="flex shrink-0 rounded-control bg-surface-subtle p-0.5">
      {TOOLS.filter(t=>t.id!=="comment"||canComment).map(t=><button key={t.id} type="button" aria-pressed={tools.tool===t.id} onClick={()=>setTool(t.id)} aria-label={S.tools[t.id]} title={S.tools[t.id]+"  "+t.key}
       aria-keyshortcuts={t.key.toLowerCase()} className={"hit-area flex items-center justify-center rounded-control motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(big?"size-11 ":"size-8 ")+
        (tools.tool===t.id?(t.id==="move"?"bg-background text-fg-primary shadow-sm":"bg-(--q-you) text-white shadow-sm"):"text-fg-secondary hover:text-fg-primary")}><Icon icon={t.icon} size={16} aria-hidden="true"/></button>)}
     </div>
     <button type="button" aria-pressed={isFollowing} onClick={()=>{if(isFollowing){isFollowingRef.current=false;setFollow(f=>({...f,off:true}));}else followAgain();}} title={isFollowing?S.canvas.follow:S.canvas.followOff}
      className={"flex items-center gap-1.5 rounded-control px-2 type-caption motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(big?"h-11 ":"h-8 ")+(isFollowing?"bg-surface-selected text-fg-primary":"text-fg-secondary hover:bg-surface-hover")}>
      <Icon icon={Crosshair} size={16} aria-hidden="true" className="size-3.5"/><span className="max-sm:sr-only">{isFollowing?S.canvas.follow:S.canvas.followOff}</span></button>
     {active&&<div role="group" aria-label={S.canvas.devices} className="flex">{(mirror?ARTBOARD_ORDER:DEVICE_ORDER).map(d=><button key={d} type="button" aria-pressed={shownDevice===d} onClick={()=>pick(active.id,d)} aria-label={S.canvas.deviceShort[d]} title={S.canvas.deviceShort[d]}
      className={btn(shownDevice===d)}><Icon icon={DEVICE_ICON[d]} size={16} aria-hidden="true"/></button>)}</div>}
     <button type="button" onClick={()=>zoomBy(1/1.25)} aria-label={S.canvas.zoomOut} className={btn(false)+(narrow&&!full?" max-sm:hidden":"")}><Icon icon={Minus} size={16} aria-hidden="true"/></button>
     <span ref={zoomText} aria-label={S.canvas.zoom} className={"min-w-11 text-center type-caption tabular-nums text-fg-primary"+(narrow&&!full?" max-sm:hidden":"")}>{ZOOM0}</span>
     <button type="button" onClick={()=>zoomBy(1.25)} aria-label={S.canvas.zoomIn} className={btn(false)+(narrow&&!full?" max-sm:hidden":"")}><Icon icon={Plus} size={16} aria-hidden="true"/></button>
     <button type="button" onClick={fitAll} className={"flex items-center gap-1 rounded-control px-2 type-caption text-fg-secondary motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring "+(big?"h-11":"h-8")}><Icon icon={Maximize} size={16} aria-hidden="true" className="size-3.5"/>{S.canvas.fit}</button>
    </div>}
   </div>
   {layersPanel&&active&&<aside aria-label={S.canvas.layers} className="hidden w-56 shrink-0 flex-col gap-1 overflow-y-auto border-s border-line-tertiary ps-3 xl:flex">
    <h3 className="type-caption font-medium text-fg-secondary">{S.canvas.layers} · {active.letter}{mirror?" · "+S.canvas.deviceShort[focusDevice??vdev]:""}</h3>
    <ol className="flex flex-col">{(layers[active.id]??[]).map((l,i,all)=><li key={l+i} className={"group flex min-h-8 items-center gap-1 rounded-control ps-2 type-caption "+(i===all.length-1&&active.status==="drawing"?"bg-surface-selected text-fg-primary":"text-fg-secondary")}>
     <span className="min-w-0 flex-1 truncate">{l}</span><ReferChip tag={refs?pieceTag(refs.items,active.letter,l):null} label={active.letter+" › "+l}/></li>)}</ol>
    {tiles.length>0&&<>
     <h3 className="mt-3 type-caption font-medium text-fg-secondary">{S.assets.title}</h3>
     <ol className="flex flex-col">{tiles.map(t=><li key={t.id} className="flex items-center gap-2 rounded-control px-2 py-1 type-caption text-fg-secondary">
      <span className="min-w-0 flex-1 truncate">{t.label}</span><span className="shrink-0 tabular-nums">{t.phase==="done"?S.assets.ready:t.phase==="generating"&&t.percent===null?S.assets.generating:t.shown}</span>
      {t.url&&<ReferChip tag={tagForUrl(refs?.items??[],t.url,"image")} label={t.label}/>}</li>)}</ol>
    </>}
   </aside>}
  </div>
  {checks&&<p className="sr-only" aria-live="polite">{pills.join(". ")}</p>}
  {tiles.length>0&&<ul aria-label={S.assets.title} className="sr-only">{tiles.map(t=><li key={t.id}>{t.spoken}</li>)}</ul>}
  {thumbnails&&boards.length>0&&<ul aria-label={S.canvas.frames} className="q-noscrollbar flex gap-2 overflow-x-auto">
   {boards.map(b=><Thumb key={b.id} b={b} active={b.id===activeId} onLook={watch?()=>onOpenFull?.():()=>look(b.id)} onOpenPreview={onOpenPreview} tag={refs?designTag(refs.items,b.letter):null}/>)}
   {al&&<li className="flex shrink-0 items-center"><button type="button" onClick={()=>look(ASSETS_ID)} aria-label={S.assets.look}
    className="flex items-center gap-2 rounded-control p-1 pe-2 text-start motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
    <span className="flex h-10 w-16 items-center justify-center rounded-control bg-surface-hover"><Icon icon={ImageIcon} size={16} aria-hidden="true" className="text-fg-secondary"/></span>
    <span className="flex flex-col"><span className="type-caption font-medium text-fg-primary">{S.assets.title}</span><span className="type-caption text-fg-secondary">{S.assets.count(tiles.length)}</span></span>
   </button></li>}
  </ul>}
 </div>;
}
const ASSETS_ID="\u0000assets";
/** The canvas's tools, in their order, with their keys. */
const TOOLS:{id:Tool;key:string;icon:typeof Hand}[]=[{id:"move",key:"V",icon:MousePointer2},{id:"hand",key:"H",icon:Hand},{id:"comment",key:"C",icon:MessageCircle}];
/**
 * Where Qooler's pointer looks during a review, step `i`: the page's sections in order (its data-slot elements, else header, sections and footer), each
 * brought into the watched frame first, then a point in the section's upper part; without a readable page, a slow path over the frame.
 */
function reviewPoint(frame:ContentRect,doc:Document|null,i:number,scroll:boolean):{x:number;y:number}{
 const fallback=()=>({x:frame.x+frame.w*(.3+.4*((i%3)/2)),y:frame.y+frame.h*(.22+.56*((i%4)/3))});
 try{
  const win=doc?.defaultView;if(!doc||!win)return fallback();
  const slots=[...doc.querySelectorAll<HTMLElement>("[data-slot]")],list=(slots.length?slots:[...doc.querySelectorAll<HTMLElement>("header,section,footer")]).filter(el=>{const r=el.getBoundingClientRect();return r.height>=40&&r.width>=40;});
  const top=list.filter(el=>!list.some(o=>o!==el&&o.contains(el)));
  if(!top.length)return fallback();
  const el=top[i%top.length];let r=el.getBoundingClientRect();
  if(scroll&&(r.top<0||r.top>win.innerHeight*.55)){
   const max=Math.max(0,doc.documentElement.scrollHeight-win.innerHeight),to=Math.min(max,Math.max(0,win.scrollY+r.top-win.innerHeight*.18)),dy=to-win.scrollY;
   win.scrollTo({top:to,behavior:"smooth"});r=new DOMRect(r.left,r.top-dy,r.width,r.height);
  }
  const y=Math.min(frame.h-16,Math.max(16,r.top+Math.min(r.height,260)*.4)),x=Math.min(frame.w-16,Math.max(16,r.left+Math.min(r.width,frame.w)*(.35+.25*((i%2)))));
  return {x:frame.x+x,y:frame.y+y};
 }catch{return fallback();}
}
/** The screen-size room an artboard's name takes above its frame. */
const LABEL_ROOM=28;
/** Now, for the camera's timing (outside render). */
const clock=()=>performance.now();
/** The zoom label's first text; the camera writes it from then on (no render per wheel step). */
const ZOOM0=zoomLabel(.2);

/** A board's thumbnail: its draft at phone width (mobile first), scaled to 64 px, reloaded once a pass settles (not on every write). */
function Thumb({b,active,onLook,onOpenPreview,tag}:{b:BoardSpec;active:boolean;onLook:()=>void;onOpenPreview?:(id:string)=>void;/** Its "#" reference, when the studio lists it. */tag?:string|null}){
 const page=useQuiet(b.page?bust(b.page.url,b.page.rev):null,1200);
 return <li className="group relative flex shrink-0 items-center gap-1 pe-12">
  <button type="button" onClick={onLook} aria-label={S.canvas.look(b.letter+(b.name?", "+b.name:""))} aria-current={active||undefined}
   className={"group flex items-center gap-2 rounded-control p-1 pe-2 text-start motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(active?"bg-surface-selected":"hover:bg-surface-hover")}>
   <span className="relative block h-10 w-16 overflow-hidden rounded-control bg-surface-hover">
    {page&&<iframe src={page} title="" tabIndex={-1} aria-hidden="true" inert loading="lazy" className="pointer-events-none absolute start-0 top-0 origin-top-left border-0" style={{width:390,height:844,transform:"scale("+(64/390)+")"}}/>}
    <span aria-hidden="true" className={"absolute end-0.5 top-0.5 size-2 rounded-full "+(b.status==="drawing"?"animate-pulse bg-primary motion-reduce:animate-none":b.status==="settled"?"bg-success":"bg-fg-tertiary/40")}/>
   </span>
   <span className="flex flex-col"><span className="type-caption font-medium text-fg-primary">{b.letter}</span><span className="max-w-28 truncate type-caption text-fg-secondary">{b.name??S.canvas.waiting}</span></span>
  </button>
  <ThumbActions tag={tag} label={b.letter+(b.name?" · "+b.name:"")} onOpen={onOpenPreview&&b.page?()=>onOpenPreview(b.id):undefined} openLabel={S.canvas.openPreview(b.letter+(b.name?", "+b.name:""))}/>
 </li>;
}

/** A frame that morphs between device sizes: its new size is set at once, then it eases from the old size's scale to the new (FLIP, transform only). */
function FrameMorph({x,y,w,h,reduced,dashed,children}:{x:number;y:number;w:number;h:number;reduced:boolean;dashed:boolean;children:ReactNode}){
 const el=useRef<HTMLDivElement>(null),prev=useRef({w,h});
 useLayoutEffect(()=>{
  const p=prev.current;prev.current={w,h};const node=el.current;
  if(!node||reduced||(p.w===w&&p.h===h))return;
  node.style.transition="none";node.style.transform="scale("+p.w/w+","+p.h/h+")";
  void node.offsetWidth;
  node.style.transition="transform 480ms cubic-bezier(.22,1,.36,1)";node.style.transform="none";
 },[w,h,reduced]);
 return <div ref={el} className={"absolute origin-top-left overflow-visible shadow-md "+(dashed?"outline-dashed outline-1 outline-line-secondary":"")} style={{left:x,top:y,width:w,height:h}}>{children}</div>;
}
