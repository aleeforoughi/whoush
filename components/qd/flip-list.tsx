"use client";
import {Children,isValidElement,useLayoutEffect,useRef,type ReactNode} from "react";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {flipOffset,orderChanged} from "@/lib/qd/workcards";

/**
 * A column whose items glide to their new places when the order changes (FLIP: measure, move, then ease the transform back to none; transform and
 * opacity only). Used for the work cards: resuming moves the paused card to the bottom smoothly. Items need stable keys. It glides only when the order
 * changed, and measures each item from the list's own top, so a scroll or a card growing above never moves anything by itself.
 */
export function FlipList({children,className=""}:{children:ReactNode;className?:string}){
 const box=useRef<HTMLDivElement>(null),tops=useRef(new Map<string,number>()),order=useRef<string[]>([]),reduced=useReducedMotion();
 useLayoutEffect(()=>{
  const el=box.current;if(!el)return;
  const items=(Array.from(el.children) as HTMLElement[]).filter(c=>c.dataset.flip),keys=items.map(c=>c.dataset.flip!);
  const moved=orderChanged(order.current,keys);order.current=keys;
  const origin=el.getBoundingClientRect().top,next=new Map<string,number>();
  for(const c of items){
   const k=c.dataset.flip!;
   const top=c.getBoundingClientRect().top-origin,dy=flipOffset(tops.current.get(k),top);next.set(k,top);
   if(moved&&!reduced&&Math.abs(dy)>1){c.style.transition="none";c.style.transform="translateY("+dy+"px)";c.style.opacity="0.6";void c.offsetHeight;
    c.style.transition="transform 520ms cubic-bezier(.22,1,.36,1), opacity 320ms ease-out";c.style.transform="";c.style.opacity="";}
  }
  tops.current=next;
 });
 return <div ref={box} className={className}>{Children.map(children,ch=>isValidElement(ch)?<div key={String(ch.key)} data-flip={String(ch.key)}>{ch}</div>:ch)}</div>;
}
