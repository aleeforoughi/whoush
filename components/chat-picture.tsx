"use client";
import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";

/**
 * No picture or video in the chat is larger than 480px on its longest side on a desktop, or 360px on a tablet (owner, 2026-11-08). A wide one is that
 * wide, a tall one that high (and as wide as its shape allows), so it is never squeezed and leaves no empty space. On a phone it keeps the chat's full width.
 */
export const CHAT_MEDIA_MAX_PX=480;
export const CHAT_MEDIA_TABLET_PX=360;
/** The width class: the full width on a phone, `--chat-media-tab` on a tablet (`md`), `--chat-media-w` on a desktop (`lg`), both from `chatMediaStyle`. */
export const CHAT_MEDIA_W="w-full md:w-[var(--chat-media-tab)] lg:w-[var(--chat-media-w)]";
/** The height limit of a picture or video that fills its card (a very tall one, when the card's `floor` keeps it wider than its shape). */
export const CHAT_MEDIA_MAX_H="md:max-h-[360px] lg:max-h-[480px]";
const widthFor=(max:number,ratio?:number,floor=0)=>"min(100%, "+(ratio&&ratio<1?Math.max(floor,Math.round(max*ratio)):max)+"px)";
/** The widths for a picture of this shape (width / height): the limit, or narrower for a tall one so it is that high; never under `floor` px. */
export function chatMediaStyle(ratio?:number,floor=0):CSSProperties{
 return {"--chat-media-w":widthFor(CHAT_MEDIA_MAX_PX,ratio,floor),"--chat-media-tab":widthFor(CHAT_MEDIA_TABLET_PX,ratio,floor)} as CSSProperties;
}

/** A picture in a chat card, at its own shape within the limit. `children` sit over it (the marked areas), sized to the picture itself. */
export function ChatPicture({src,children}:{src:string;children?:ReactNode}){
 const [ratio,setRatio]=useState<{src:string;r:number}|null>(null);
 const read=(img:HTMLImageElement|null)=>{if(img?.complete&&img.naturalWidth&&img.naturalHeight){const r=img.naturalWidth/img.naturalHeight;if(ratio?.src!==src||ratio.r!==r)setRatio({src,r});}};
 return <span style={chatMediaStyle(ratio?.src===src?ratio.r:undefined)} className={"relative block overflow-hidden rounded-control bg-surface-hover "+CHAT_MEDIA_W}>
  {/* eslint-disable-next-line @next/next/no-img-element -- a local or owned image */}
  <img ref={read} src={src} alt="" onLoad={e=>read(e.currentTarget)} className="block h-auto w-full"/>
  {children}
 </span>;
}

/**
 * A picture with its words beside it (owner, 2026-11-08: "never leave very large empty spaces in a card, utilize the space"). Where the card is wide enough
 * (a desktop or tablet card holding a picture of at most 480px), the words sit in the space next to the picture, the full height of it: `children` at its
 * top, `bottom` at its bottom. When they are taller than the picture, `bottom` goes on the next line under it, the card's full width ("if there is more
 * content that doesn't fit, it goes under the photo, full width"). Where the space left is narrower than 240px (a phone, or a wide picture), everything
 * wraps under the picture, one after the other.
 */
export function ChatMediaRow({media,children,bottom}:{media:ReactNode;children?:ReactNode;bottom?:ReactNode}){
 const row=useRef<HTMLDivElement>(null),col=useRef<HTMLDivElement>(null),top=useRef<HTMLDivElement>(null),low=useRef<HTMLDivElement>(null);
 const [under,setUnder]=useState(false),hasBottom=Boolean(bottom);
 useLayoutEffect(()=>{
  const el=row.current;if(!el||!hasBottom)return;
  let width=el.clientWidth;
  const check=()=>{
   // Another width (a turned tablet, a resized window): try beside the picture again.
   if(el.clientWidth!==width){width=el.clientWidth;setUnder(false);return;}
   const m=el.querySelector<HTMLElement>(":scope > .contents > *"),c=col.current;
   if(under||!m||!c||m.offsetHeight<40)return; // already under, or the picture has not loaded yet
   if(c.offsetTop>m.offsetTop+4)return; // the words already wrap under the picture: nothing sits beside it
   const need=(top.current?top.current.offsetHeight+12:0)+(low.current?.offsetHeight??0);
   if(need>m.offsetHeight+1)setUnder(true);
  };
  check();
  const ro=new ResizeObserver(check);
  for(const n of [el,el.querySelector(":scope > .contents > *"),top.current,low.current])if(n)ro.observe(n);
  return ()=>ro.disconnect();
 },[under,hasBottom]);
 return <>
  <div ref={row} className="flex flex-wrap items-start gap-x-5 gap-y-3">
   <div className="contents [&>*]:shrink-0">{media}</div>
   {(children||(bottom&&!under))&&<div ref={col} className="flex min-w-60 flex-1 basis-60 flex-col justify-between gap-3 self-stretch">
    {children&&<div ref={top} className="flex flex-col gap-3">{children}</div>}
    {bottom&&!under&&<div ref={low} className="flex flex-col gap-3">{bottom}</div>}
   </div>}
  </div>
  {bottom&&under&&<div className="flex flex-col gap-3">{bottom}</div>}
 </>;
}
