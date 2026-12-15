"use client";
import {useEffect,useRef,useState,type ReactElement,type ReactNode,type RefObject} from "react";
import {Check,Copy,RotateCcw,type LucideIcon} from "lucide-react";
import {Icon,Tooltip,TooltipContent,TooltipTrigger} from "@aleeforoughi/feather-react";
import {dateTime,relativeTime,seconds,toIso,usd} from "@/lib/qd/format";
import {S} from "@/lib/qd/strings";

/** The current time, refreshed every `ms` (half a minute by default), so "6 min ago" keeps counting while the chat is open. */
export function useNow(ms=30_000){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),ms);return()=>window.clearInterval(id);},[ms]);
 return now;
}

/** The focus band on a touch screen: 200px tall, centred at 60% of the screen's height, where the eye rests while reading a chat. */
export const FOCUS_BAND={heightPx:200,centre:.6};
/** Whether the element is inside the focus band now (touch screens only: with hover there is no band, and this stays false). */
export function useInFocusBand(ref:RefObject<HTMLElement|null>):boolean{
 const [inside,setInside]=useState(false);
 useEffect(()=>{
  const el=ref.current;
  if(!el||!window.matchMedia("(hover: none)").matches)return;
  let frame=0;
  const measure=()=>{frame=0;const r=el.getBoundingClientRect(),mid=window.innerHeight*FOCUS_BAND.centre,half=FOCUS_BAND.heightPx/2;
   setInside(r.height>0&&r.bottom>=mid-half&&r.top<=mid+half);};
  const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(measure);};
  schedule();
  document.addEventListener("scroll",schedule,{capture:true,passive:true});window.addEventListener("resize",schedule);
  return()=>{document.removeEventListener("scroll",schedule,{capture:true});window.removeEventListener("resize",schedule);if(frame)window.cancelAnimationFrame(frame);};
 },[ref]);
 return inside;
}
/** Whether the element is on screen; only watched while `active`. */
function useOnScreen(ref:RefObject<HTMLElement|null>,active:boolean):boolean{
 const [on,setOn]=useState(false);
 useEffect(()=>{
  const el=ref.current;if(!active||!el||typeof IntersectionObserver==="undefined")return;
  const io=new IntersectionObserver(es=>setOn(es.some(e=>e.isIntersecting)));io.observe(el);return()=>io.disconnect();
 },[ref,active]);
 return active&&on;
}
/** A tooltip that opens on hover and on keyboard focus; the trigger is rendered as `render`. */
function Hint({label,render,children}:{label:string;render:ReactElement;children:ReactNode}){
 return <Tooltip><TooltipTrigger render={render}>{children}</TooltipTrigger><TooltipContent side="bottom">{label}</TooltipContent></Tooltip>;
}
/** An icon-only action: 32px to the eye, a 44px touch target (`hit-area`), its name in the tooltip and as the accessible name. */
function ActionButton({label,icon,onClick,disabled}:{label:string;icon:LucideIcon;onClick:()=>void;disabled?:boolean}){
 return <Hint label={label} render={<button type="button" onClick={onClick} disabled={disabled} aria-label={label}
  className="hit-area flex size-8 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover not-disabled:hover:bg-surface-hover not-disabled:hover:text-fg-primary disabled:opacity-disabled focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"/>}>
  <Icon icon={icon} size={16} aria-hidden="true" className="size-4"/>
 </Hint>;
}

/** What a reply cost and how long Qooler worked on it, from the studio's result. */
export type ReplyMeta={cost?:number|null;ms?:number|null};
/** "$0.42 spent · 2 min 14 s thinking", or nothing when the studio reported neither. */
export function metaText(m?:ReplyMeta):string{
 if(!m)return "";
 return [typeof m.cost==="number"?S.actions.cost(usd(m.cost)):"",typeof m.ms==="number"&&m.ms>0?S.actions.seconds(seconds(m.ms)):""].filter(Boolean).join(" · ");
}

/**
 * The action bar under a chat message (Whoush's MessageActions, user and agent alike): copy the text, send it again, and when it was sent ("6 min ago"; the
 * full date and time on hover or focus), and for a reply what it cost and how long Qooler worked (`meta`). Only icons; each one's name is its tooltip. The
 * bar keeps its space but stays invisible until the pointer is over the message (the nearest `group`) or focus is inside it. On touch screens, a bar fades
 * in only while its message passes through the focus band; at the very top or bottom of the chat (`edge`) every bar on screen shows.
 */
export function MessageActions({text,at,now,onRerun,rerunDisabled,meta,edge=false}:{text:string;at:number|string;now:number;onRerun?:()=>void;rerunDisabled?:boolean;meta?:ReplyMeta;edge?:boolean}){
 const bar=useRef<HTMLDivElement>(null),near=useInFocusBand(bar),onScreen=useOnScreen(bar,edge);
 const [copied,setCopied]=useState(false);
 const timer=useRef(0);
 useEffect(()=>()=>window.clearTimeout(timer.current),[]);
 const copy=()=>{
  void navigator.clipboard?.writeText(text).then(()=>{
   setCopied(true);window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>setCopied(false),2000);
  }).catch(()=>{ /* clipboard blocked: nothing copied, nothing claimed */ });
 };
 const info=metaText(meta);
 return <div ref={bar} data-near={near||(edge&&onScreen)} className="flex h-8 items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:pointer-events-none [@media(hover:none)]:data-[near=true]:pointer-events-auto [@media(hover:none)]:data-[near=true]:opacity-100">
  {text&&<ActionButton label={copied?S.actions.copied:S.actions.copy} icon={copied?Check:Copy} onClick={copy}/>}
  {onRerun&&<ActionButton label={S.actions.rerun} icon={RotateCcw} onClick={onRerun} disabled={rerunDisabled}/>}
  <Hint label={dateTime(at)} render={<time suppressHydrationWarning dateTime={toIso(at)} tabIndex={0} className="rounded-control px-1 type-caption text-fg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"/>}>
   {relativeTime(at,now)}
  </Hint>
  {info&&<span aria-label={S.actions.meta+": "+info} className="px-1 type-caption tabular-nums text-fg-secondary">· {info}</span>}
  <span role="status" className="sr-only">{copied?S.actions.copied:""}</span>
 </div>;
}
