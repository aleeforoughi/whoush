"use client";
import {useEffect,useId,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {ChevronRight,Search,Sparkles,TrendingDown,Award} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {ThumbActions,useRefs} from "@/components/qd/refs";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {CROPS,bars,hostOf,sitemapGroups,storyCards,type Browse,type Insights,type Moodboard,type Persona,type PipelineState,type ReferenceItem,type Story,type StoryCardKey} from "@/lib/qd/pipeline";
import {S} from "@/lib/qd/strings";

/**
 * The design process as a story (the owner, 2026-11-22: "all the design process visualised in separate cards and widgets, very appealing, not crowded
 * ... clean storytelling with presentation skills"): one idea per card, told one card at a time. Each card expands into place, its title types in, then
 * its contents reveal in sequence; only then does the next card begin. Events that arrive faster wait their turn; a finished job, a reload or reduced
 * motion shows everything at once. Generous, readable (body 16 px, nothing under 12 px), phone first, no code. new; docs/DESIGN_SYSTEM-additions.md.
 */
const CARD="whoush-widget flex w-full min-w-0 flex-col rounded-card p-5 md:p-8";
const SUB="type-body-sm font-medium text-fg-secondary";
const ri=(i:number)=>({"--i":i}) as CSSProperties;

/** Types a card's title at about 25 ms a character, cut short on long titles (never more than about a second). */
function TypedTitle({text,run,onDone}:{text:string;run:boolean;onDone:()=>void}){
 const [n,setN]=useState(run?0:text.length),done=useRef(onDone);
 useEffect(()=>{done.current=onDone;});
 useEffect(()=>{
  if(!run){done.current();return;}
  const step=Math.max(1,Math.ceil(text.length/40));let k=0;
  const id=window.setInterval(()=>{k=Math.min(text.length,k+step);setN(k);if(k>=text.length){window.clearInterval(id);done.current();}},25);
  return()=>window.clearInterval(id);
 },[run,text]);
 return <h3 className="type-title text-fg-primary"><span aria-hidden="true">{text.slice(0,n)}</span><span className="sr-only">{text}</span></h3>;
}

type Phase="expand"|"title"|"content"|"done"|"still";
/**
 * A story card: it expands into place (height and opacity, 320 ms, ease-out), types its title, reveals its contents (their `qr-item` and `qr-bar`
 * parts in sequence), then says it is done. `still` shows it whole at once.
 */
function StoryCard({label,title,still,items,onDone,children}:{label:string;title:string;still:boolean;/** How many parts reveal in sequence (for its timing). */items:number;onDone:()=>void;children:ReactNode}){
 const [phase,setPhase]=useState<Phase>(still?"still":"expand"),done=useRef(onDone);
 useEffect(()=>{done.current=onDone;});
 useEffect(()=>{if(phase!=="expand")return;const id=window.setTimeout(()=>setPhase("title"),320);return()=>window.clearTimeout(id);},[phase]);
 useEffect(()=>{if(phase!=="content")return;const id=window.setTimeout(()=>{setPhase("done");done.current();},420+Math.min(items,14)*40);return()=>window.clearTimeout(id);},[phase,items]);
 const open=phase!=="expand";
 return <div className={"grid transition-[grid-template-rows,opacity] duration-[320ms] ease-out motion-reduce:transition-none "+(open?"grid-rows-[1fr] opacity-100":"grid-rows-[0fr] opacity-0")}>
  <section aria-label={label} data-phase={phase} className={CARD+" gap-5 overflow-hidden md:gap-6"} style={{minHeight:0}}>
   <TypedTitle text={title} run={phase==="title"} onDone={()=>setPhase(p=>p==="title"?"content":p)}/>
   {children}
  </section>
 </div>;
}

/** More than about five things: three or four show, the rest fold behind a quiet "More". */
function Folded<T>({list,show=4,render}:{list:readonly T[];show?:number;render:(x:T,i:number)=>ReactNode}){
 const [all,setAll]=useState(false),cut=list.length>show+1&&!all;
 return <>{(cut?list.slice(0,show):list).map(render)}
  {list.length>show+1&&<li className="list-none"><button type="button" onClick={()=>setAll(a=>!a)} aria-expanded={all}
   className="hit-area inline-flex min-h-8 items-center gap-1 rounded-control type-body-sm text-fg-secondary motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {all?S.phases.less:S.phases.more(list.length-show)}<Icon icon={ChevronRight} size={16} aria-hidden="true" className={"size-4 transition-transform duration-150 motion-reduce:transition-none "+(all?"rotate-90":"rtl:rotate-180")}/></button></li>}</>;
}

/** An abstract avatar from a role (no photo, no invented face): a few soft shapes whose colours and arrangement come from the role's own letters. */
function RoleAvatar({role}:{role:string}){
 let h=0;for(const c of role)h=(h*31+c.charCodeAt(0))>>>0;
 const hue=h%360,hue2=(hue+40+(h>>8)%80)%360,tilt=(h>>4)%30-15;
 return <svg viewBox="0 0 64 64" aria-hidden="true" className="size-16 shrink-0 rounded-full">
  <rect width="64" height="64" fill={"oklch(0.72 0.06 "+hue+")"}/>
  <circle cx="32" cy="26" r="11" fill={"oklch(0.92 0.03 "+hue2+")"}/>
  <path d={"M10 64c2-14 12-22 22-22s20 8 22 22z"} fill={"oklch(0.45 0.07 "+hue2+")"} transform={"rotate("+tilt+" 32 52)"}/>
 </svg>;
}

// ---------------------------------------------------------------- the cards, one idea each

function BriefBody({p}:{p:PipelineState}){
 const b=p.brief!;
 return <div className="flex flex-col gap-4">
  {b.for&&<div className="qr-item flex flex-col gap-1.5" style={ri(0)}><p className={SUB}>{S.phases.whoFor}</p><p className="type-body-lg text-fg-primary">{b.for}</p></div>}
  {b.success&&<div className="qr-item flex flex-col gap-1.5" style={ri(1)}><p className={SUB}>{S.phases.success}</p><p className="type-body text-fg-primary">{b.success}</p></div>}
 </div>;
}
function PersonasBody({list}:{list:readonly Persona[]}){
 return <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4"><Folded list={list} render={(x,i)=><li key={i} className="qr-item flex min-w-0 gap-4 rounded-control bg-surface-subtle p-4 md:p-5" style={ri(i)}>
  {/* eslint-disable-next-line @next/next/no-img-element -- the persona's portrait (an invented person, one matched series per project) */}
  {x.avatar?<img src={x.avatar} alt="" loading="lazy" decoding="async" className="qooler-fade-in size-16 shrink-0 rounded-full bg-surface-hover object-cover"/>:<RoleAvatar role={x.name??String(i)}/>}
  <div className="flex min-w-0 flex-col gap-2">
   <p className="type-body font-medium text-fg-primary">{x.name}</p>
   {x.goal&&<p className="type-body text-fg-primary">“{x.goal}”</p>}
   {x.context&&<p className="type-body-sm text-fg-secondary">{x.context}</p>}
   {x.need&&<p className="type-body-sm text-fg-secondary"><span className="font-medium text-fg-primary">{S.phases.need}: </span>{x.need}</p>}
  </div>
 </li>}/></ul>;
}
function JourneyBody({p}:{p:PipelineState}){
 const j=p.brief!.journey;
 // Every step in view (the owner: cut cards at the edge read as broken): a grid that wraps, in reading order.
 return <ol className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{j.map((x,i)=><li key={i} className={"qr-item flex min-w-0 flex-col gap-2 rounded-control border p-4 "+(x.aha?"border-primary/60 bg-primary/5":x.low?"border-line-secondary bg-surface-subtle":"border-line-tertiary")} style={ri(i)}>
  <span className="flex items-center gap-2 type-body-sm text-fg-secondary"><span className="tabular-nums">{i+1}</span>
   {x.low&&<span className="inline-flex items-center gap-1"><Icon icon={TrendingDown} size={16} aria-hidden="true" className="size-4"/>{S.phases.low}</span>}
   {x.aha&&<span className="inline-flex items-center gap-1 text-(color:--whoush-primary-ink)"><Icon icon={Sparkles} size={16} aria-hidden="true" className="size-4"/>{S.phases.aha}</span>}</span>
  <span className="type-body font-medium text-fg-primary">{x.phase}</span>
  {x.question&&<span className="type-body-sm text-fg-secondary">{x.question}</span>}
 </li>)}</ol>;
}
function SitemapBody({p}:{p:PipelineState}){
 let k=0;
 return <ul className="flex flex-col gap-4">{sitemapGroups(p.brief!.sitemap).map(g=><li key={g.priority} className="qr-item flex min-w-0 gap-4" style={ri(k++)}>
  <span className={"mt-0.5 inline-flex h-7 min-w-10 shrink-0 items-center justify-center rounded-control px-2 type-body-sm font-medium tabular-nums "+(g.lead?"bg-primary text-primary-foreground":"border border-line-secondary text-fg-secondary")}>{g.priority}</span>
  <ul className="flex min-w-0 flex-1 flex-col gap-1.5 border-s border-line-tertiary ps-4">{g.items.map((x,i)=><li key={i} className={"min-w-0 type-body "+(g.lead?"text-fg-primary":"text-fg-secondary")}>
   <span className="font-medium">{x.section}</span>{x.why&&<span className="text-fg-secondary"> · {x.why}</span>}</li>)}</ul>
 </li>)}</ul>;
}
/** An award worth showing: "none", "n/a" and empty mean no award (never a badge that says "none"). */
const realAward=(a?:string|null)=>{const t=(a??"").trim();return !t||/^(none|n\/?a|no award|-)$/i.test(t)?null:t;};
/** The research gallery: the real screenshots of the best in the category, each with its award and the move worth borrowing; names and links live in ⤢. */
function GalleryBody({p}:{p:PipelineState}){
 const refs=useRefs(),s=p.summary;
 return <div className="flex flex-col gap-5">
  {s?.defaultToBeat&&<blockquote className="qr-item flex flex-col gap-1.5 border-s-2 border-primary/60 ps-4" style={ri(0)}><span className={SUB}>{S.phases.toBeat}</span><span className="type-body-lg text-fg-primary">{s.defaultToBeat}</span></blockquote>}
  {s&&s.patterns.length>0&&<ul className="flex flex-col gap-2 ps-5 type-body text-fg-primary [list-style:disc] marker:text-fg-tertiary"><Folded list={s.patterns} show={3} render={(x,i)=><li key={x} className="qr-item" style={ri(i+1)}>{x}</li>}/></ul>}
  {p.research.length>0&&<ul aria-label={S.phases.references} className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">{p.research.map((x,i)=>{const name=x.name??x.id,award=realAward(x.award);
   return <li key={x.id} className="qr-item flex min-w-0 flex-col gap-2.5" style={ri(i+4)}>
    <div className="group relative aspect-16/10 overflow-hidden rounded-control bg-surface-hover">
     {/* eslint-disable-next-line @next/next/no-img-element -- the real site's screenshot, captured by the studio */}
     {x.shot?<img src={x.shot} alt={S.pipeline.shot(name)} loading="lazy" decoding="async" className="block size-full object-cover object-top"/>
      :<span aria-hidden="true" className="flex size-full flex-col items-center justify-center gap-1 bg-surface-subtle p-4 text-center"><span className="type-title text-fg-primary">{name}</span><span className="type-body-sm text-fg-tertiary">{hostOf(x.url??"")}</span></span>}
     <ThumbActions tag={refs?.items.find(it=>(x.shot&&it.preview===x.shot)||(x.url&&it.url===x.url))?.tag??null} label={name} onOpen={x.shot&&refs?.view?()=>refs.view!({id:"ref:"+x.id,url:x.shot!,kind:"image",name}):undefined} openId={"ref:"+x.id}/>
    </div>
    <div className="flex flex-col gap-0.5">
     <span className="type-body font-medium text-fg-primary">{name}</span>
     {award&&<span className="inline-flex items-center gap-1.5 type-body-sm text-fg-tertiary"><Icon icon={Award} size={16} aria-hidden="true" className="size-4 shrink-0 text-(color:--whoush-primary-ink)"/>{award}</span>}
    </div>
    {x.move&&<p className="type-body-sm text-fg-secondary">{x.move}</p>}
   </li>;})}</ul>}
 </div>;
}
/** What the research shows, as simple charts with their numbers in words: each reference's colours, dark or light grounds, what winners lean on, the award mix. */
function InsightsBody({d}:{d:Insights}){
 const g=d.grounds,total=Math.max(1,g.dark+g.light+g.mid),leans=bars(d.leans),awards=bars(d.awards,5),awardTotal=Math.max(1,awards.reduce((n,a)=>n+a.n,0));
 const fill=["color-mix(in oklab,var(--primary) 85%,transparent)","color-mix(in oklab,var(--primary) 55%,transparent)","color-mix(in oklab,var(--primary) 35%,transparent)","color-mix(in oklab,var(--foreground) 35%,transparent)","color-mix(in oklab,var(--foreground) 18%,transparent)"];
 return <div className="flex flex-col gap-6">
  {d.references.length>0&&<figure className="flex flex-col gap-2.5"><figcaption className={SUB}>{S.phases.paletteTitle}</figcaption>
   <ul className="flex flex-col gap-1.5"><Folded list={d.references} show={5} render={(r,i)=><li key={r.id} className="qr-item flex min-w-0 items-center gap-3" style={ri(i)}>
    <span className="flex h-5 w-40 shrink-0 overflow-hidden rounded-control sm:w-56" role="img" aria-label={(r.name??r.id)+": "+r.colors.join(", ")}>{r.colors.map(c=><span key={c} className="flex-1" style={{backgroundColor:c}}/>)}</span>
    <span className="min-w-0 truncate type-body-sm text-fg-secondary">{r.name??r.id}</span></li>}/></ul></figure>}
  {total>1&&<figure className="flex flex-col gap-2.5"><figcaption className={SUB}>{S.phases.groundsTitle}</figcaption>
   <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" className="qr-bar h-6 w-full overflow-hidden rounded-control border border-line-tertiary" style={ri(2)}>
    <rect x="0" y="0" width={100*g.dark/total} height="8" fill="rgb(28 28 30)"/>
    <rect x={100*g.dark/total} y="0" width={100*g.mid/total} height="8" fill="rgb(128 128 132)"/>
    <rect x={100*(g.dark+g.mid)/total} y="0" width={100*g.light/total} height="8" fill="rgb(238 236 230)"/>
   </svg>
   <p className="type-body-sm text-fg-primary">{S.phases.grounds(g.dark,g.light,g.mid)}</p></figure>}
  {leans.length>0&&<figure className="flex flex-col gap-2.5"><figcaption className={SUB}>{S.phases.leansTitle}</figcaption>
   <ul className="flex flex-col gap-2">{leans.map((b,i)=><li key={b.label} className="grid grid-cols-[minmax(0,8rem)_1fr_2rem] items-center gap-3 sm:grid-cols-[10rem_1fr_2rem]">
    <span className="min-w-0 break-words type-body-sm text-fg-primary">{b.label}</span>
    <span className="h-3 overflow-hidden rounded-control bg-surface-hover"><span className="qr-bar block h-full rounded-control" style={{...ri(i+3),width:b.share*100+"%",background:fill[0]}}/></span>
    <span className="text-end type-body-sm tabular-nums text-fg-secondary">{b.n}</span></li>)}</ul></figure>}
  {awards.length>0&&<figure className="flex flex-col gap-2.5"><figcaption className={SUB}>{S.phases.awardsTitle}</figcaption>
   <span className="qr-bar flex h-4 overflow-hidden rounded-control" aria-hidden="true" style={ri(9)}>{awards.map((a,i)=><span key={a.label} style={{width:a.n/awardTotal*100+"%",background:fill[i%fill.length]}}/>)}</span>
   <ul className="flex flex-wrap gap-x-4 gap-y-1.5">{awards.map((a,i)=><li key={a.label} className="inline-flex items-center gap-2 type-body-sm text-fg-primary"><span aria-hidden="true" className="size-3 rounded-control" style={{background:fill[i%fill.length]}}/>{a.label} · {a.n}</li>)}</ul></figure>}
 </div>;
}
/** A route's moodboard: cropped fragments of its references (varied focal points, mixed sizes, a tight grid), its palette, one line of its hook. */
const TILE_SPANS=["col-span-4 row-span-2","col-span-2","col-span-2","col-span-2 row-span-2","col-span-2","col-span-2"];
function MoodCollage({m,base}:{m:Moodboard;base:number}){
 const shots=m.refs.filter(r=>r.shot);
 return <div className="flex min-w-0 flex-col gap-3">
  {shots.length>0&&<div className="grid auto-rows-[4.5rem] grid-cols-6 gap-2 md:auto-rows-[5.5rem] md:gap-3">{TILE_SPANS.map((span,i)=>{const r=shots[i%shots.length],c=CROPS[(i+base)%CROPS.length];
   return <div key={i} className={"qr-item group relative overflow-hidden rounded-control bg-surface-hover "+span} style={ri(i)} title={r.name??undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a cropped fragment of a reference's real screenshot */}
    <img src={r.shot!} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" style={{objectPosition:c.pos,transform:"scale("+c.scale+")",transformOrigin:c.pos}}/>
    {r.name&&<span className="pointer-events-none absolute inset-x-0 bottom-0 bg-background/80 px-2 py-1 text-[13px] leading-5 text-fg-primary opacity-0 transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none">{S.phases.from(r.name)}</span>}
   </div>;})}</div>}
  {m.palette.length>0&&<ul aria-label={S.pilot.palette} className="qr-item flex gap-2" style={ri(6)}>{m.palette.map(c=><li key={c.value+(c.name??"")} title={(c.role??c.name??"")+" "+c.value} className="h-8 flex-1 rounded-control border border-line-tertiary" style={{backgroundColor:c.value}}><span className="sr-only">{(c.role??c.name??"")+" "+c.value}</span></li>)}</ul>}
  {m.hook&&<p className="qr-item type-body text-fg-primary" style={ri(7)}><span className="font-medium text-(color:--whoush-primary-ink)">{m.letter} </span>{m.hook}</p>}
 </div>;
}
function MoodboardsBody({p}:{p:PipelineState}){
 const list=Object.values(p.moodboards);
 return <div className="flex min-w-0 snap-x gap-5 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:gap-8 md:overflow-visible">{list.map((m,i)=><div key={m.letter} className="w-[min(22rem,82vw)] shrink-0 snap-start md:w-auto"><MoodCollage m={m} base={i*2}/></div>)}</div>;
}
/** A story chapter: its lead, bullets one by one, and real images (each opening full screen with its caption and credit); sources with their icons. */
function ChapterBody({c}:{c:Story}){
 const refs=useRefs();let k=0;
 return <div className="flex flex-col gap-5">
  {c.lead&&<p className="qr-item type-body text-fg-secondary" style={ri(k++)}>{c.lead}</p>}
  {c.bullets.length>0&&<ul className="flex flex-col gap-2 ps-5 type-body text-fg-primary [list-style:disc] marker:text-fg-tertiary"><Folded list={c.bullets} render={(b,i)=><li key={b} className="qr-item" style={ri(k+i)}>{b}</li>}/></ul>}
  {c.images.length>0&&<ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">{c.images.map((im,i)=><li key={im.url} className="qr-item flex min-w-0 flex-col gap-1.5" style={ri(k+c.bullets.length+i)}>
   <div className="group relative aspect-16/10 overflow-hidden rounded-control bg-surface-hover">
    {/* eslint-disable-next-line @next/next/no-img-element -- a real image Qooler found for this chapter */}
    <img src={im.url} alt={im.alt??""} loading="lazy" decoding="async" className="block size-full object-cover"/>
    <ThumbActions label={im.alt||im.caption||c.title} onOpen={refs?.view?()=>refs.view!({id:"story:"+im.url,url:im.url,kind:"image",name:im.alt||im.caption||c.title}):undefined} openId={"story:"+im.url}/>
   </div>
   {(im.caption||im.credit)&&<p className="type-body-sm text-fg-secondary">{im.caption}{im.credit&&<span>{im.caption?" · ":""}{im.link?<a href={im.link} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{im.credit}</a>:im.credit}</span>}</p>}
  </li>)}</ul>}
  {c.sources.length>0&&<ul aria-label={S.phases.sources} className="flex min-w-0 flex-wrap gap-2">{c.sources.map(x=><li key={x.url}>
   <a href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 max-w-[16rem] items-center gap-2 rounded-control bg-surface-subtle px-2.5 py-1 type-body-sm text-fg-secondary hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
    {/* eslint-disable-next-line @next/next/no-img-element -- the source's icon */}
    {x.icon?<img src={x.icon} alt="" loading="lazy" className="size-4 shrink-0 rounded-control"/>:null}<span className="truncate">{x.name??hostOf(x.url)}</span></a></li>)}</ul>}
 </div>;
}

/** What each card is called and holds. */
function cardOf(k:StoryCardKey,p:PipelineState):{title:string;items:number;body:ReactNode}{
 switch(k.kind){
  case "brief":return {title:S.phases.brief,items:2,body:<BriefBody p={p}/>};
  case "personas":return {title:S.phases.personasTitle,items:p.brief!.personas.length,body:<PersonasBody list={p.brief!.personas}/>};
  case "journey":return {title:S.phases.journeyTitle,items:p.brief!.journey.length,body:<JourneyBody p={p}/>};
  case "sitemap":return {title:S.phases.sitemapTitle,items:sitemapGroups(p.brief!.sitemap).length,body:<SitemapBody p={p}/>};
  case "gallery":return {title:S.phases.galleryTitle,items:4+p.research.length,body:<GalleryBody p={p}/>};
  case "insights":return {title:S.phases.insightsTitle,items:10,body:<InsightsBody d={p.insights!}/>};
  case "moodboards":return {title:S.phases.moodTitle,items:8,body:<MoodboardsBody p={p}/>};
  default:{const c=k.chapter!;return {title:c.title,items:1+c.bullets.length+c.images.length,body:<ChapterBody c={c}/>};}
 }
}

/**
 * "Qooler is looking at…" (new; docs/DESIGN_SYSTEM-additions.md: Browsing strip): a designer browsing and pinning references. A search is a pill with
 * its query; a page is a chip with its site's icon and name, settling into a short trail; once that site's screenshot lands, its chip shows it.
 */
export function BrowsingStrip({items,refs}:{items:readonly Browse[];refs:readonly ReferenceItem[]}){
 if(!items.length)return null;
 return <div className="flex min-w-0 flex-col gap-2" aria-live="polite">
  <p className="type-body-sm text-fg-secondary">{S.phases.looking}</p>
  <ul className="flex min-w-0 flex-wrap gap-2">{items.map(x=>{
   if(x.kind==="search")return <li key={"s"+x.query} className="qooler-fade-in inline-flex min-h-8 max-w-full items-center gap-2 rounded-control border border-line-tertiary px-3 py-1 type-body-sm text-fg-primary"><Icon icon={Search} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="truncate">{x.query}</span></li>;
   const shot=refs.find(r=>r.url&&hostOf(r.url)===hostOf(x.url))?.shot,name=x.name??hostOf(x.url);
   return <li key={"p"+x.url} className="qooler-fade-in inline-flex min-h-8 max-w-[16rem] items-center gap-2 rounded-control bg-surface-subtle py-1 pe-3 ps-1.5 type-body-sm text-fg-primary">
    {/* eslint-disable-next-line @next/next/no-img-element -- the site's screenshot once captured, else its icon */}
    {shot?<img src={shot} alt="" loading="lazy" className="h-6 w-10 shrink-0 rounded-control object-cover object-top"/>:x.icon?<img src={x.icon} alt="" loading="lazy" className="size-4 shrink-0 rounded-control"/>:<span aria-hidden="true" className="size-4 shrink-0 rounded-control bg-surface-hover"/>}
    <span className="truncate">{name}</span></li>;})}</ul>
 </div>;
}

/**
 * The story, told one card at a time: cards already there when it mounts (a reload, a finished job, the fold) show at once; each card that arrives
 * after waits its turn, expands, types its title and reveals its contents, then hands over to the next.
 */
export function ResearchPhases({pipeline:p,live=true}:{pipeline:PipelineState;letters?:readonly string[];/** While it works: the browsing strip, and new cards told in sequence. */live?:boolean}){
 const reduced=useReducedMotion(),cards=storyCards(p);
 const [told,setTold]=useState(()=>live?cards.length:Infinity);
 const still=!live||reduced;
 const shown=still?cards:cards.slice(0,told+1);
 const browsing=live&&(p.stage==="brief"||p.stage==="research");
 return <div className="flex min-w-0 flex-col gap-6 md:gap-8">
  {browsing&&<BrowsingStrip items={p.browsing??[]} refs={p.research}/>}
  {shown.map((k,i)=>{const c=cardOf(k,p);
   return <StoryCard key={k.key} label={c.title} title={c.title} still={still||i<told} items={c.items} onDone={()=>setTold(n=>Math.max(n,i+1))}>{c.body}</StoryCard>;})}
 </div>;
}

/** Once drawing starts: the story folded into one compact row above the artboards, opening in place (all at once). */
export function ResearchFold({pipeline:p}:{pipeline:PipelineState;letters?:readonly string[]}){
 const [open,setOpen]=useState(false),id=useId();
 return <div className="flex min-w-0 flex-col gap-4">
  <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(o=>!o)}
   className="hit-area inline-flex min-h-8 items-center gap-1 self-start rounded-control px-1 type-body-sm text-fg-secondary motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {S.phases.summary(p.research.length,Object.keys(p.moodboards).length,p.stories?.length??0)}<Icon icon={ChevronRight} size={16} aria-hidden="true" className={"size-4 transition-transform duration-150 motion-reduce:transition-none "+(open?"rotate-90":"rtl:rotate-180")}/></button>
  {open&&<div id={id}><ResearchPhases pipeline={p} live={false}/></div>}
 </div>;
}
