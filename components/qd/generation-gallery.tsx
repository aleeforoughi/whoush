"use client";
import {useEffect,useRef,useState,type Ref} from "react";
import {Clapperboard,Image as ImageIcon,Maximize2} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";

/** One picture or film in the gallery (Whoush's GalleryItem held a generation job; Qooler's holds what was made or shared: a pilot, a check screenshot). */
export type GalleryItem={id:string;title:string;kind:"image"|"video";url?:string;caption?:string};
/** A request to bring one item into view; `n` changes on every request so the same item can be asked for twice. */
export type GalleryFocus={id:string;n:number};
let focusSeq=0;
export const galleryFocusOn=(id:string):GalleryFocus=>({id,n:++focusSeq});
/** A jump's smooth scroll is over once the list has not moved for this long; until then its in-between items do not take the highlight. */
const SCROLL_IDLE_MS=160;
const behavior=():ScrollBehavior=>typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
/** Scrolls one container (never its ancestors) so `el` sits at its top (`start`) or just inside it (`nearest`). */
const scrollWithin=(box:HTMLElement|null,el:HTMLElement|undefined,align:"start"|"nearest")=>{
 if(!box||!el)return;
 const b=box.getBoundingClientRect(),r=el.getBoundingClientRect(),now=box.scrollTop;
 const top=align==="start"?now+r.top-b.top:r.top<b.top?now+r.top-b.top-4:r.bottom>b.bottom?now+r.bottom-b.bottom+4:now;
 if(Math.abs(top-now)>1)box.scrollTo({top,behavior:behavior()});
};

/** One item at its own shape, the full width of the list; a picture opens full screen (Whoush's GenerationPreview, for a finished output). */
function GalleryPreview({item,onView}:{item:GalleryItem;onView?:()=>void}){
 if(!item.url)return <div className="flex aspect-video w-full items-center justify-center rounded-card bg-surface-hover text-fg-secondary"><Icon icon={item.kind==="video"?Clapperboard:ImageIcon} size={32} aria-hidden="true"/></div>;
 if(item.kind==="video")return <span className="relative block w-full">
  {onView&&<button type="button" onClick={onView} aria-label={S.attach.view(item.title)} className="absolute end-1.5 top-1.5 z-10 flex size-7 items-center justify-center rounded-control bg-background/85 text-fg-primary shadow-sm backdrop-blur-sm motion-hover hover:bg-surface-pressed"><Icon icon={Maximize2} size={16} aria-hidden="true"/></button>}
  <video src={item.url+"#t=0.1"} controls playsInline preload="metadata" aria-label={item.title} className="block h-auto w-full rounded-card bg-background"/>
 </span>;
 return <button type="button" onClick={onView} disabled={!onView} data-viewer-open={item.id} aria-label={S.attach.view(item.title)} className="block w-full overflow-hidden rounded-card motion-hover not-disabled:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
  {/* eslint-disable-next-line @next/next/no-img-element -- a served or sample image */}
  <img src={item.url} alt="" className="block h-auto w-full"/>
 </button>;
}

/**
 * Whoush's preview gallery (its Generations tab): every picture of this chat, oldest first, in one vertical scroll, each at its own ratio, with a vertical strip of
 * thumbnails beside it. Picking a thumbnail (or a chat preview card, through `focus`) scrolls the list to that generation; scrolling the list highlights its
 * thumbnail and keeps it in view in the strip.
 */
export function GenerationGallery({items,focus,onView}:{items:GalleryItem[];focus:GalleryFocus|null;
 /** Full screen, by the item's id. */onView?:(id:string)=>void}){
 const list=useRef<HTMLDivElement>(null),strip=useRef<HTMLDivElement>(null);
 const cards=useRef(new Map<string,HTMLElement>()),thumbs=useRef(new Map<string,HTMLElement>());
 const [current,setCurrent]=useState<string|null>(focus?.id??items.at(-1)?.id??null),jumping=useRef(false),lastScroll=useRef(0),order=useRef<string[]>([]);
 useEffect(()=>{order.current=items.map(it=>it.id);},[items]);

 /** Scrolls the list to one generation and its thumbnail into view. */
 const jump=(id:string)=>{
  setCurrent(id);jumping.current=true;
  // Already in place, the jump scrolls nothing: release the hold if no scroll starts soon.
  const at=performance.now();window.setTimeout(()=>{if(lastScroll.current<at)jumping.current=false;},SCROLL_IDLE_MS*2);
  scrollWithin(list.current,cards.current.get(id),"start");
  scrollWithin(strip.current,thumbs.current.get(id),"nearest");
 };
 // A focus request from outside (a chat preview card, a new generation, an opened project): once the item is rendered.
 useEffect(()=>{
  if(!focus)return;
  const t=window.setTimeout(()=>jump(focus.id),0);
  return()=>window.clearTimeout(t);
 },[focus]);

 // Scrolling the list: the current generation is the first one with at least 40% of itself (or of the view, for a tall one) inside the list's visible
 // area, so when several fit the top one wins. Its thumbnail is highlighted and kept in view. A jump holds the highlight until the scroll comes to rest.
 useEffect(()=>{
  const root=list.current;if(!root)return;
  let frame=0,idle=0;
  const pick=()=>{
   const box=root.getBoundingClientRect(),atEnd=root.scrollTop+root.clientHeight>=root.scrollHeight-2;
   // At the very end the last generations cannot reach the top, so the last one in view is the current one.
   const ids=atEnd?[...order.current].reverse():order.current;
   for(const id of ids){
    const r=cards.current.get(id)?.getBoundingClientRect();if(!r)continue;
    const seen=Math.min(r.bottom,box.bottom)-Math.max(r.top,box.top);
    if(seen>=0.4*Math.min(r.height,box.height))return id;
   }
   return undefined;
  };
  const check=()=>{
   frame=0;if(jumping.current)return;
   const best=pick();
   if(best){setCurrent(c=>c===best?c:best);scrollWithin(strip.current,thumbs.current.get(best),"nearest");}
  };
  const onScroll=()=>{
   lastScroll.current=performance.now();window.clearTimeout(idle);idle=window.setTimeout(()=>{jumping.current=false;},SCROLL_IDLE_MS);
   if(!frame)frame=window.setTimeout(check,60);
  };
  root.addEventListener("scroll",onScroll,{passive:true});
  return()=>{root.removeEventListener("scroll",onScroll);window.clearTimeout(frame);window.clearTimeout(idle);};
 },[]);

 const register=(which:"cards"|"thumbs",id:string)=>(el:HTMLElement|null)=>{const map=(which==="cards"?cards:thumbs).current;if(el)map.set(id,el);else map.delete(id);};
 return <div className="flex min-h-0 flex-1 gap-3 p-4 lg:p-6">
  {/* The thumbnail strip: at the end side. */}
  <GalleryThumbs items={items} current={current} onPick={jump} stripRef={strip} thumbRef={id=>register("thumbs",id)} className="order-last"/>
  <div ref={list} className="scrollbar-right flex min-h-0 min-w-0 flex-1 snap-y snap-proximity flex-col gap-8 overflow-y-auto overscroll-contain pb-2">
   {items.map(it=><section key={it.id} ref={register("cards",it.id)} data-gallery-id={it.id} aria-label={it.title}
    className="flex shrink-0 scroll-mt-1 snap-start flex-col gap-2">
    <p className="flex items-center gap-2 type-label text-fg-secondary"><bdi className="text-fg-primary">{it.title}</bdi>{it.caption&&<span>· {it.caption}</span>}</p>
    <GalleryPreview item={it} onView={onView?()=>onView(it.id):undefined}/>
   </section>)}
  </div>
 </div>;
}

/**
 * The vertical strip of thumbnails: thumbnails only (each button is labelled with its title), centred vertically, scrolling when they do not fit.
 */
export function GalleryThumbs({items,current,onPick,stripRef,thumbRef,className=""}:{items:GalleryItem[];current:string|null;onPick:(id:string)=>void;
 stripRef?:Ref<HTMLDivElement>;thumbRef?:(id:string)=>(el:HTMLElement|null)=>void;className?:string}){
 if(items.length===0)return null;
 return <nav aria-label={S.gallery.label} className={"flex w-[4.75rem] shrink-0 flex-col "+className}>
  <div ref={stripRef} className="scrollbar-right flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
   <div className="flex min-h-full flex-col justify-center gap-2 p-1">
    {items.map(it=>{
     const on=it.id===current;
     return <button key={it.id} ref={thumbRef?.(it.id)} type="button" onClick={()=>onPick(it.id)} aria-current={on||undefined} aria-label={S.gallery.show(it.title)}
      // The selection ring and the focus outline are drawn inside the button (in its padding), so the strip's scroll area never clips them.
      className={"flex shrink-0 items-center justify-center rounded-control p-1 motion-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring "+(on?"bg-surface-hover ring-2 ring-inset ring-primary":"hover:bg-surface-hover")}>
      <span className="flex w-full items-center justify-center overflow-hidden rounded-control bg-surface-subtle text-fg-secondary">
       {it.kind==="image"&&it.url
        // eslint-disable-next-line @next/next/no-img-element -- a served or sample thumbnail
        ?<img src={it.url} alt="" loading="lazy" className="block h-auto max-h-20 w-full"/>
        :<span className="flex aspect-square w-full items-center justify-center"><Icon icon={it.kind==="video"?Clapperboard:ImageIcon} size={20} aria-hidden="true"/></span>}
      </span>
     </button>;
    })}
   </div>
  </div>
 </nav>;
}

