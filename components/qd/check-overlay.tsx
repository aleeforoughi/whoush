"use client";
import {useEffect,useState} from "react";
import {Check} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {issueMarks,pillLife,type ArtboardCheck} from "@/lib/qd/checks";
import {S} from "@/lib/qd/strings";

type Rect={x:number;y:number;w:number;h:number};
/** Content pixels to screen pixels inside the workspace's check layer (translated by the camera, never scaled; --z is the zoom). */
const at=(x:number,y:number)=>"translate3d(calc("+x+"px * var(--z,1)),calc("+y+"px * var(--z,1)),0)";
const size=(w:number,h:number)=>({width:"calc("+w+"px * var(--z,1))",height:"calc("+h+"px * var(--z,1))"});

/** The pill's words, long and short (a small artboard on screen shows the short form; its device is named above it). */
export function pillText(p:NonNullable<ArtboardCheck["pill"]>,device:string){
 const d=S.checks.device[device]??device,L=S.checks.pill,sh=S.checks.short;
 switch(p.phase){
  case "scan":return {long:L.scan(d),short:sh.scan};
  case "found":return {long:L.found(p.count,d),short:sh.found(p.count)};
  case "fixing":return {long:L.fixing(d),short:sh.fixing};
  case "holds":return {long:L.holds(d),short:sh.holds};
  case "error":return {long:L.error(d),short:sh.error};
  default:return {long:L.review,short:sh.review};
 }
}

/** A passing or failed device's note: it stays its while (1.5 s, 3 s), fades, and is gone; the next event brings a new one. */
function usePillGone(phase:string|undefined,seq:number|undefined){
 const [state,setState]=useState<{seq:number|undefined;stage:"on"|"out"|"gone"}>({seq,stage:"on"});
 const cur=state.seq===seq?state.stage:"on";
 useEffect(()=>{
  const life=phase?pillLife(phase):null;
  queueMicrotask(()=>setState({seq,stage:"on"}));
  if(life===null)return;
  const a=window.setTimeout(()=>setState({seq,stage:"out"}),life),b=window.setTimeout(()=>setState({seq,stage:"gone"}),life+320);
  return()=>{window.clearTimeout(a);window.clearTimeout(b);};
 },[phase,seq]);
 return cur;
}

/**
 * The device check, live on one artboard (new; the owner, 2026-11-22: "show the checks live on the artboards, so the person sees Qooler checking and
 * fixing, not waiting"). A slow, soft line sweeps down the frame while it is measured (calmer and slower while the whole design is reviewed); each
 * problem found is outlined in place with a thin purple ring and a numbered marker whose plain label shows on hover or focus, or beside it when the
 * artboard is large enough; a pill in the media placeholder's look says what is happening in plain words. It sits in the workspace's check layer at
 * screen size: rings and words stay crisp at any zoom and follow the page as it scrolls. Only the markers take the pointer; nothing else blocks the
 * artboard. Reduced motion: no sweep, the pill only.
 */
export function CheckOverlay({frame,check,device,scroll,reduced,onLook}:{frame:Rect;check:ArtboardCheck;device:string;scroll:{x:number;y:number};reduced:boolean;
 /** Look closer at one problem (the camera eases in on it). */onLook?:(r:Rect)=>void}){
 const stage=usePillGone(check.pill?.phase,check.pill?.seq);
 const marks=issueMarks(check.issues,frame,scroll),d=S.checks.device[device]??device;
 const pill=check.pill&&stage!=="gone"?check.pill:null,text=pill?pillText(pill,device):null;
 if(!pill&&!marks.length&&!check.sweep)return null;
 const live=pill&&(pill.phase==="scan"||pill.phase==="fixing"||pill.phase==="review");
 return <div className="q-check-frame absolute start-0 top-0" style={{...size(frame.w,frame.h),transform:at(frame.x,frame.y)}} data-check={pill?.phase??""}>
  {/* Inside the frame's edges: the sweep and the rings. */}
  <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
   {check.sweep&&!reduced&&<span key={check.sweep} className={"qooler-scan "+(check.sweep==="review"?"qooler-scan-review":"")}><i/></span>}
   {marks.map(m=>m.ring&&<span key={m.n} className="q-check-ring absolute start-0 top-0" style={{...size(m.ring.w,m.ring.h),transform:at(m.ring.x-frame.x,m.ring.y-frame.y)}}/>)}
  </div>
  {/* The markers, at each ring's top-left corner: the only part that takes the pointer. */}
  {marks.map(m=>m.ring&&<button key={m.n} type="button" className="q-check-marker group pointer-events-auto absolute start-0 top-0" style={{transform:at(m.ring.x-frame.x,m.ring.y-frame.y)}}
   aria-label={S.checks.issue(m.n,m.label,d)} onClick={()=>onLook?.(m.ring!)}>
   <span aria-hidden="true" className="q-check-num">{m.n}</span>
   <span aria-hidden="true" className="q-check-label">{m.label}</span>
  </button>)}
  {pill&&text&&<span aria-hidden="true" className={"q-check-pill absolute start-2 top-2 "+(stage==="out"?"qooler-fade-out":"qooler-fade-in")} data-phase={pill.phase}>
   {pill.phase==="holds"?<Icon icon={Check} size={16} aria-hidden="true" className="size-4 shrink-0 text-primary"/>:<i className={live&&!reduced?"q-check-dot-live":""}/>}
   <span className="q-check-long">{text.long}</span><span className="q-check-short">{text.short}</span>
  </span>}
 </div>;
}
