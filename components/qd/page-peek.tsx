"use client";
/**
 * A design's own first screen, live and scaled, standing in for its thumbnail when no picture was rendered (Qooe Design, 2026-11-28: "the
 * thumbnails are so ugly": a palette gradient stood in, and a gradient says nothing about the design). The page is laid out at a true
 * 1440x900 desktop and scaled to the box, so it is the real layout; not interactive (inert, out of the tab order, hidden from screen readers,
 * whose card already names it), loaded only when near the screen, with no scripts, so many cards never cost a page of motion each.
 */
import {useLayoutEffect,useRef,useState} from "react";

const W=1440,H=900;

export function PagePeek({url,className=""}:{url:string;className?:string}){
 const box=useRef<HTMLSpanElement>(null),[scale,setScale]=useState(0);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>setScale(el.clientWidth/W));ro.observe(el);return()=>ro.disconnect();},[]);
 return <span ref={box} aria-hidden="true" className={"relative block overflow-hidden bg-surface-hover "+className}>
  {scale>0&&<iframe src={url} title="" tabIndex={-1} inert loading="lazy" sandbox="allow-same-origin" referrerPolicy="same-origin"
   style={{width:W,height:H,transform:"scale("+scale+")",transformOrigin:"0 0"}} className="pointer-events-none absolute start-0 top-0 border-0 bg-background"/>}
 </span>;
}
