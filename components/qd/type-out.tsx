"use client";
import {useEffect,useState,type ReactNode} from "react";
import {Check,ChevronDown,FileText,FolderSearch,Globe,MonitorSmartphone,PencilLine,Search,Sparkles,TextSearch,Users,type LucideIcon} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";
import type {ActivityCard,ActivityKind} from "@/lib/qd/activity";

/**
 * Types a new message out quickly, like a chat app (Whoush's TypeOut): the whole text is already final, so this is presentation only. About 20 characters
 * per frame-step, at most 1.2 s for any message; under reduced motion, or for messages from earlier, it shows at once. Screen readers get the full text
 * immediately (the typed part is aria-hidden). `render` draws the text (Qooler's replies are markdown: each step renders the part typed so far).
 */
export function TypeOut({text,animate,render=(t:string)=>t,ms}:{text:string;animate:boolean;render?:(text:string)=>ReactNode;
 /** A person's typing instead of a chat app's: the whole text over about this many ms, a character or a few at a time, with a little jitter. */ms?:number}){
 const [n,setN]=useState(()=>animate&&!(typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)?0:text.length);
 useEffect(()=>{
  if(n>=text.length)return;
  if(ms){const per=ms/Math.max(1,text.length),tick=Math.max(16,per),step=Math.max(1,Math.round(tick/per));
   // A short pause after a word or a comma, as a typist takes.
   const pause=/[\s,.;:]/.test(text[n-1]??"")?per*1.6:0;
   const id=window.setTimeout(()=>setN(v=>Math.min(text.length,v+step)),tick*(0.7+Math.random()*0.6)+pause);
   return()=>window.clearTimeout(id);}
  const step=Math.max(2,Math.ceil(text.length/60)),id=window.setTimeout(()=>setN(v=>Math.min(text.length,v+step)),20);
  return()=>window.clearTimeout(id);
 },[n,text,ms]);
 if(n>=text.length)return <>{render(text)}</>;
 return <><span className="sr-only">{text}</span><span aria-hidden="true">{render(text.slice(0,n))}<span className="ms-0.5 inline-block h-[1em] w-0.5 animate-pulse bg-current align-middle motion-reduce:animate-none"/></span></>;
}

/** How long each live line stays before the next one types in. */
export const LIVE_LINE_MS=3400;
export type DoneStage={text:string;details:string[];/** The plan's story lines for the stage. */story?:string[];/** The steps as readable cards. */cards?:ActivityCard[]};

const KIND_ICON:Record<ActivityKind,LucideIcon>={search:Search,web:Globe,read:FileText,find:FolderSearch,grep:TextSearch,write:PencilLine,skill:Sparkles,
 agent:Users,check:MonitorSmartphone};
const MAX_LINES=4;

/** One step, or a run of the same kind, as a card: its icon, a plain title, and what it touched (Cursor's tool rows, in Qooler's words). */
function ActivityRow({c}:{c:ActivityCard}){
 const [more,setMore]=useState(false);
 const lines=more?c.lines:c.lines.slice(0,MAX_LINES),rest=c.lines.length-lines.length;
 return <li className="flex items-start gap-3.5 rounded-card border border-line-secondary bg-surface-subtle px-4 py-3.5">
  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface-selected text-fg-primary">
   <Icon icon={KIND_ICON[c.kind]} size={20} className="size-5"/>
  </span>
  <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
   <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 type-body font-medium text-fg-primary">
    <span>{c.title}</span>
    {(c.added||c.removed)?<span className="type-body-sm font-normal tabular-nums text-fg-tertiary">{c.added?<span className="text-primary">+{c.added}</span>:null}{c.added&&c.removed?" ":""}{c.removed?<span>−{c.removed}</span>:null}</span>:null}
   </p>
   {lines.map((x,j)=><p key={j} className="type-body-sm text-fg-secondary break-words">{x}</p>)}
   {rest>0&&<button type="button" onClick={()=>setMore(true)} className="self-start rounded-control type-body-sm text-fg-tertiary underline-offset-2 motion-hover hover:text-fg-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{S.progress.more(rest)}</button>}
  </div>
 </li>;
}

/** One stage: its tick (or a live dot while it runs), its name, the plan's lines, then its steps as cards. */
function StageBlock({text,story=[],cards,details=[],live=false}:{text:string;story?:string[];cards?:ActivityCard[];details?:string[];live?:boolean}){
 const plain=cards?story:details;   // an older caller without cards still shows its lines
 return <li className="flex flex-col gap-3">
  <span className={"flex items-center gap-3 type-body font-medium "+(live?"text-fg-primary":"text-fg-secondary")}>
   <span aria-hidden="true" className={"flex size-6 shrink-0 items-center justify-center rounded-full "+(live?"":"bg-primary/15")}>
    {live?<span className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none"/>:<Icon icon={Check} size={16} className="size-3.5 text-primary"/>}
   </span>
   {text}
  </span>
  {plain.length>0&&<div className="flex flex-col gap-1.5 ps-9">{plain.map((x,j)=><p key={j} className="type-body-sm text-fg-secondary break-words">{x}</p>)}</div>}
  {cards&&cards.length>0&&<ul className="flex flex-col gap-2.5 ps-9">{cards.map((c,j)=><ActivityRow key={j+c.title} c={c}/>)}</ul>}
 </li>;
}

/** The ticked stages, each with what it did: shared by the live progress and the finished turn's list. */
function DoneList({done}:{done:DoneStage[]}){
 return <>{done.map((d,i)=><StageBlock key={i+d.text} text={d.text} story={d.story} cards={d.cards} details={d.details}/>)}</>;
}

/**
 * The turn's progress, conversational and expandable (Whoush's TurnProgress: alive and specific, never one static line). Collapsed: the current stage, and
 * when the studio sent lines for it (the plan's story), those lines one after another, each typed in with a soft shimmer. Opened: the stages already done
 * (ticked), each with its steps, the current one with its own, and why Qooler works in this order.
 */
export function TurnProgress({current,live,steps=[],cards,done,why}:{current:string;live:string[];/** The current stage's steps so far, under it in the open list. */steps?:string[];/** The same steps as cards. */cards?:ActivityCard[];done:DoneStage[];why:string}){
 const [open,setOpen]=useState(false);
 const [tick,setTick]=useState(0);
 // A new stage starts its lines from the first one; the lines then cycle at an even pace.
 const key=current+"|"+(live[0]??"");
 const [shownKey,setShownKey]=useState(key);
 if(shownKey!==key){setShownKey(key);setTick(0);}
 useEffect(()=>{if(live.length<2)return;const id=window.setInterval(()=>setTick(t=>t+1),LIVE_LINE_MS);return()=>window.clearInterval(id);},[live.length,key]);
 const line=live.length?live[tick%live.length]:current;
 return <div role="status" aria-live="polite" className="flex flex-col gap-1.5 type-body-sm text-fg-secondary">
  <button type="button" onClick={()=>setOpen(o=>!o)} aria-expanded={open} className="flex items-center gap-2 self-start rounded-control text-start motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <span aria-hidden="true" className="flex shrink-0 items-center gap-1">
    {[0,1,2].map(i=><span key={i} className="size-1.5 animate-bounce rounded-full bg-current motion-reduce:animate-none" style={{animationDelay:i*120+"ms"}}/>)}
   </span>
   <span key={line} className="whoush-shimmer"><TypeOut text={line} animate/></span>
   {(done.length>0||live.length>0||steps.length>0)&&<Icon icon={ChevronDown} size={16} aria-hidden="true" className={"size-4 shrink-0 motion-state "+(open?"rotate-180":"")}/>}
  </button>
  {open&&<ul className="flex flex-col gap-6 pt-2">
   <DoneList done={done}/>
   <StageBlock text={current} story={live} cards={cards} details={[...live,...steps]} live/>
   <li className="type-body-sm text-fg-tertiary">{why}</li>
  </ul>}
 </div>;
}

/**
 * A finished turn's "what I did this turn": the same list as the live progress, folded under one quiet line ("12 steps · 3 files written"), so the reply
 * keeps its record without crowding it.
 */
export function TurnSteps({summary,done}:{summary:string;done:DoneStage[]}){
 const [open,setOpen]=useState(false);
 if(!done.length||done.every(d=>!d.details.length))return null;   // a quick reply ran no steps: nothing to list
 return <div className="flex flex-col gap-1.5 type-body-sm text-fg-secondary">
  <button type="button" onClick={()=>setOpen(o=>!o)} aria-expanded={open} aria-label={(open?S.progress.hide:S.progress.show)+": "+summary}
   className="flex items-center gap-2 self-start rounded-control text-start type-caption motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <Icon icon={Check} size={16} aria-hidden="true" className="size-3.5 shrink-0 text-primary"/>
   <span>{S.progress.turn}</span><span aria-hidden="true">·</span><span>{summary}</span>
   <Icon icon={ChevronDown} size={16} aria-hidden="true" className={"size-4 shrink-0 motion-state "+(open?"rotate-180":"")}/>
  </button>
  {open&&<ul className="flex flex-col gap-6 pt-2"><DoneList done={done}/></ul>}
 </div>;
}

/** The full step list of a running turn, for the Details disclosure: the stages done with their steps, then the current one with its own. */
export function StepDetails({done,current,steps,cards}:{done:DoneStage[];current:string;steps:string[];cards?:ActivityCard[]}){
 return <ul className="flex flex-col gap-6">
  <DoneList done={done}/>
  <StageBlock text={current} cards={cards} details={steps} live/>
 </ul>;
}
