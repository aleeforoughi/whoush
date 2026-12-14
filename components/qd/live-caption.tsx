"use client";
import {useEffect,useState,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";

/** Typing speed of the caption: 40 characters a second, steady and readable. */
export const CAPTION_CPS=40;

/**
 * One caption line typed out (Whoush's TypeOut, slowed to reading pace: one character every 25 ms) with a soft caret. Keyed by its line, so a new line
 * fades in and types from the start; with reduced motion it shows whole at once (the caret stays). The typed part is hidden from screen readers.
 */
function TypedLine({text,typing,live}:{text:string;typing:boolean;live:boolean}){
 const [n,setN]=useState(typing?0:text.length);
 useEffect(()=>{
  if(n>=text.length)return;
  const id=window.setTimeout(()=>setN(v=>Math.min(text.length,v+1)),1000/CAPTION_CPS);
  return()=>window.clearTimeout(id);
 },[n,text.length]);
 // While the step is in progress a soft light passes through the words (the text itself, clipped); the caret keeps the ink's colour.
 return <span aria-hidden="true" className="qooler-fade-in"><span className={live?"q-caption-shimmer":undefined}>{text.slice(0,n)}</span><span className="q-caption-caret qooler-caret ms-0.5 inline-block h-[1em] w-px align-middle"/></span>;
}

/**
 * The live caption (new; docs/DESIGN_SYSTEM-additions.md: Live caption): what Qooler is doing right now, typed out in the brand's purple ink at a
 * regular weight, with a soft light passing through it while the step is in progress (the owner, 2026-11-22: "purple satisfying flashing showing
 * progress with typing animation", then "too big use the regular weight font too"), and the line before it as a quiet "Just did". Screen readers hear each new line once, whole, through a polite live region. Reduced motion: no typing, no
 * light, the static ink.
 */
export function LiveCaption({caption,prev,typing,compact=false,live=true}:{caption:{text:string;seq:number}|null;prev?:string;next:string|null;typing:boolean;
 /** The step is still in progress (the turn runs): the light passes through the line; it stops once the work is done. */live?:boolean;
 /** Full screen on a phone: the caption alone, in two lines at most, so the artboard keeps the screen. */compact?:boolean}){
 // The purple line, then "Just did" tight under it, a headline and its subtitle: a 2 px box gap (none in the compact bar), because the two lines' own
 // leading already adds about 5 px; the visible space from the purple descenders to the cap height below is about 7 px. The Next line is no longer shown (the owner, 2026-11-22: "remove the next
 // container after purple highlight, not needed"); `next` stays in the props for the callers that still compute it.
 return <div className={"flex min-w-0 flex-col "+(compact?"gap-0":"gap-0.5")}>
  <p role="status" aria-live="polite" className="sr-only">{caption?.text??""}</p>
  <p className={"q-caption-line break-words"+(compact?" q-caption-compact max-sm:line-clamp-2":"")}>{caption&&<TypedLine key={caption.seq} text={caption.text} typing={typing} live={live}/>}</p>
  {prev&&<p key={prev} className={"qooler-fade-in max-w-full truncate text-sm leading-[18px] text-fg-tertiary"+(compact?" max-sm:hidden":"")}>{S.canvas.justDid(prev)}</p>}
  {live&&caption&&<StillOn key={caption.seq+"|"+caption.text} compact={compact}/>}
 </div>;
}

/** After 20 s on the same line, a quiet count of how long the current step has run, so a long think never reads as a stall (owner, 2026-11-24: "why after
 * research it pauses, no act?"). Starts again with every new line. */
export const STILL_AFTER_S=20;
export const clock=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function StillOn({compact}:{compact:boolean}){
 const [s,setS]=useState(0);
 useEffect(()=>{const t0=Date.now();const id=window.setInterval(()=>setS(Math.round((Date.now()-t0)/1000)),1000);return()=>window.clearInterval(id);},[]);
 if(s<STILL_AFTER_S)return null;
 return <p className={"qooler-fade-in text-sm leading-[18px] tabular-nums text-fg-tertiary"+(compact?" max-sm:hidden":"")}>{S.canvas.stillOn(clock(s))}</p>;
}

/**
 * The caption with a small Details disclosure beside it that holds the full step list: the main progress line of every turn (pilot jobs, builds and the
 * front desk alike), with the list a tap away.
 */
export function CaptionBar({caption,prev,next,typing,details,compact,live}:{caption:{text:string;seq:number}|null;prev?:string;next:string|null;typing:boolean;details?:ReactNode;compact?:boolean;live?:boolean}){
 const [open,setOpen]=useState(false);
 return <div className="flex flex-col gap-2">
  <div className="flex items-start gap-3">
   <LiveCaption caption={caption} prev={prev} next={next} typing={typing} compact={compact} live={live}/>
   {details&&<button type="button" onClick={()=>setOpen(o=>!o)} aria-expanded={open} className="ms-auto flex shrink-0 items-center gap-1 rounded-control px-1.5 py-0.5 type-caption text-fg-secondary motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
    {S.progress.details}<Icon icon={ChevronDown} size={16} aria-hidden="true" className={"size-3.5 motion-state "+(open?"rotate-180":"")}/></button>}
  </div>
  {open&&details&&<div className="qooler-fade-in">{details}</div>}
 </div>;
}
