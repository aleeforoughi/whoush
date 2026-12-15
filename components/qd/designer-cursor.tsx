"use client";
import {useEffect,useRef,useState} from "react";
import {moveMs} from "@/lib/qd/canvas";
import {selectionStep} from "@/lib/qd/widgets";
import {S} from "@/lib/qd/strings";

export type Rect={x:number;y:number;w:number;h:number};
type Point={x:number;y:number};
const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
/**
 * Content pixels to screen pixels: inside the workspace's overlay (translated, never scaled) the container sets --z to the camera's zoom, so marks are
 * placed at zoomed positions while their own strokes stay 1 px crisp at the device's pixel ratio. Outside a workspace --z is 1.
 */
const at=(x:number,y:number)=>"translate3d(calc("+x+"px * var(--z,1)),calc("+y+"px * var(--z,1)),0)";

/** Qooler's selection around a real element: a thin brand outline with four square handles, drawn at screen size (never scaled), so it stays crisp. */
export function QoolerSelection({r,className=""}:{r:Rect;className?:string}){
 return <span className={"pointer-events-none absolute "+className} style={{left:0,top:0,width:"calc("+r.w+"px * var(--z,1))",height:"calc("+r.h+"px * var(--z,1))",transform:at(r.x,r.y)}}>
  <span className="absolute inset-0 border-[1.5px] border-solid border-primary bg-primary/5"/>
  {[["0","0"],["100%","0"],["0","100%"],["100%","100%"]].map(([x,y])=><span key={x+y} className="absolute size-[7px] border-[1.5px] border-solid border-primary bg-background" style={{left:x,top:y,transform:"translate(-50%,-50%)"}}/>)}
 </span>;
}

/**
 * The designer's cursor (new; docs/DESIGN_SYSTEM-additions.md: Live Canvas): a white design-tool pointer with a thin dark outline and a soft shadow (it
 * reads on light and dark artboards), and Qooler's name tag in the brand colour, like a multiplayer cursor. It moves, in content pixels, to where the
 * latest real event points: a slightly curved, eased path over 600 to 900 ms (requestAnimationFrame, transform only); when it arrives for a `pulse` it
 * clicks (a ring) and selects the real element that changed (select, work, deselect). Between events it idles honestly over `idle`: a slow hover now
 * and then, never a fake result. It is drawn at screen size outside the zoomed layer, so it is never blurred. It stops when `enabled` is false.
 */
export function DesignerCursor({target,pulse,idle,enabled,quiet=false,note}:{target:Point|null;
 /** What Qookie is doing where it is ("Drawing the wardrobe"), after its name on the tag (a product canvas's focus event). */note?:string;
 /** Changes on every real event: the cursor clicks and selects `rect` when it arrives. */pulse:{n:number;rect?:Rect|null};idle:Rect|null;enabled:boolean;
 /** Looking, not working (a review): slower glides, no click and no selection. */quiet?:boolean}){
 const el=useRef<HTMLDivElement>(null),pos=useRef<Point|null>(null),raf=useRef(0),lastMove=useRef(0),bend=useRef(1);
 const [ripple,setRipple]=useState<{n:number;x:number;y:number}|null>(null);
 const [sel,setSel]=useState<{n:number;r:Rect;key:string}|null>(null);
 /** The selection Qooler just let go of: it fades only now, as Qooler moves on (selectionStep). */
 const [leaving,setLeaving]=useState<{n:number;r:Rect}|null>(null);
 const [shown,setShown]=useState(false);
 const zNow=()=>{const v=el.current?getComputedStyle(el.current).getPropertyValue("--z"):"";return Number(v)||1;};

 /** Glides from where it is to `to`, curving slightly to one side, then calls `done`. */
 const glide=(to:Point,ms:number|null,done?:()=>void)=>{
  cancelAnimationFrame(raf.current);
  const z=zNow(),from=pos.current??{x:to.x-40/z,y:to.y+30/z},dx=to.x-from.x,dy=to.y-from.y,dist=Math.hypot(dx,dy);
  bend.current=-bend.current;
  const c={x:from.x+dx/2-dy*.12*bend.current,y:from.y+dy/2+dx*.12*bend.current},dur=ms??moveMs(dx*z,dy*z),t0=performance.now();
  lastMove.current=t0;
  if(dist<.5){pos.current=to;done?.();return;}
  const step=(now:number)=>{
   const t=Math.min(1,(now-t0)/dur),e=ease(t),u=1-e;
   const p={x:u*u*from.x+2*u*e*c.x+e*e*to.x,y:u*u*from.y+2*u*e*c.y+e*e*to.y};
   pos.current=p;if(el.current)el.current.style.transform=at(p.x,p.y);
   if(t<1)raf.current=requestAnimationFrame(step);else{lastMove.current=performance.now();done?.();}
  };
  raf.current=requestAnimationFrame(step);
 };

 // A real event: move there, then click and select what changed; the selection is let go before the next move.
 const tx=target?.x,ty=target?.y,pn=pulse.n,pr=pulse.rect;
 const prKey=pr?[pr.x,pr.y,pr.w,pr.h].map(Math.round).join(","):"";
 useEffect(()=>{
  if(!enabled||tx===undefined||ty===undefined)return;
  const key=pn+"|"+prKey;
  queueMicrotask(()=>{setShown(true);setSel(s=>{const step=selectionStep(s?.key??null,key);if(s&&step.leaving)setLeaving({n:s.n,r:s.r});return step.leaving?null:s;});});
  if(quiet)glide({x:tx,y:ty},1500);
  else glide({x:tx,y:ty},null,()=>{setRipple({n:pn,x:tx,y:ty});if(pr)setSel({n:pn,r:pr,key});});
  return()=>cancelAnimationFrame(raf.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a move per real target
 },[enabled,tx,ty,pn,prKey,quiet]);

 // Idle: a slow hover over the active artboard now and then. Paused while hidden.
 const ix=idle?.x,iy=idle?.y,iw=idle?.w,ih=idle?.h;
 useEffect(()=>{
  if(!enabled||ix===undefined||iy===undefined||!iw||!ih)return;
  const id=window.setInterval(()=>{
   if(document.hidden||performance.now()-lastMove.current<2600)return;
   glide({x:ix+iw*(.25+Math.random()*.5),y:iy+ih*(.2+Math.random()*.5)},1500);
  },3400);
  return()=>window.clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the idle area, by value
 },[enabled,ix,iy,iw,ih]);

 if(!enabled)return null;
 return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
  {/* Qooler's selection stays on the element it works on; the one it left fades out as it moves on. */}
  {leaving&&<QoolerSelection key={"l"+leaving.n} r={leaving.r} className="qooler-select-out"/>}
  {sel&&<QoolerSelection key={"s"+sel.key} r={sel.r} className="qooler-select-in"/>}
  {ripple&&<span key={"r"+ripple.n} className="absolute" style={{left:0,top:0,transform:at(ripple.x,ripple.y)}}>
   <span className="qooler-ripple absolute block size-10 rounded-full border-2 border-primary"/>
  </span>}
  <div ref={el} className={"absolute transition-opacity duration-300 "+(shown?"opacity-100":"opacity-0")} style={{left:0,top:0}}>
   <svg width="20" height="24" viewBox="0 0 20 24" className="drop-shadow-[0_2px_3px_rgb(0_0_0/0.35)]"><path d="M2 2v17.4l4.7-4.4 3.1 7.1 2.9-1.3-3.1-7 6.6-.4z" fill="white" stroke="rgb(20 20 24 / 0.9)" strokeWidth="1.4" strokeLinejoin="round"/></svg>
   <span className="absolute start-4 top-5 whitespace-nowrap rounded-control bg-primary px-1.5 py-0.5 type-caption font-medium text-white shadow-sm">{S.canvas.cursor}{note?<span className="font-normal opacity-90">{" · "+note}</span>:null}</span>
  </div>
 </div>;
}
