"use client";
import {createContext,useContext,useEffect,useId,useRef,useState,type ReactElement,type ReactNode} from "react";
import {Hash,Maximize2} from "lucide-react";
import {Popover as PopoverPrimitive} from "@base-ui/react/popover";
import {Icon} from "@aleeforoughi/feather-react";
import {refGroups,refOrder,type RefItem} from "@/lib/qd/refs";
import {S} from "@/lib/qd/strings";

/**
 * What the chat offers for "#" and for thumbnails: the listed items (newest first), reading them again for a query, dropping a tag into the message at
 * the caret, and opening an image or film in the media viewer.
 */
export type RefsApi={items:readonly RefItem[];load:(q:string)=>Promise<readonly RefItem[]>;refer:(tag:string)=>void;
 view?:(m:{id:string;url:string;kind:"image"|"video";name:string})=>void};
const RefsContext=createContext<RefsApi|null>(null);
export const RefsProvider=({value,children}:{value:RefsApi|null;children:ReactNode})=><RefsContext.Provider value={value}>{children}</RefsContext.Provider>;
export const useRefs=()=>useContext(RefsContext);

const CHIP="flex size-8 items-center justify-center rounded-control border border-line-secondary bg-popover/90 text-popover-foreground shadow-sm backdrop-blur-sm";
/**
 * Thumbnail actions (new; docs/DESIGN_SYSTEM-additions.md: Thumb actions): on every thumbnail, [⤢][#] in its top-right corner. Hidden until the thumbnail
 * is hovered; reachable from the keyboard (shown while one has focus); on a touch screen the first tap on the thumbnail shows them for about 3 s.
 * ⤢ opens the item full screen; # drops its tag into the message at the caret (never sends). Each button is a 44 px target around a 32 px chip on a
 * contrast-safe backing. The host needs `group relative`. Fades in over 120 ms; no fade under reduced motion.
 */
export function ThumbActions({tag,label,onOpen,openId,openLabel}:{tag?:string|null;/** What it is ("D v9 · Full Frame"). */label:string;onOpen?:()=>void;openLabel?:string;
 /** The media viewer gives focus back to the element with this data-viewer-open id. */openId?:string}){
 const api=useRefs(),box=useRef<HTMLDivElement>(null),[shown,setShown]=useState(false);
 useEffect(()=>{
  const host=box.current?.parentElement;if(!host)return;let t=0;
  const down=(e:PointerEvent)=>{if(e.pointerType!=="touch"||box.current?.contains(e.target as Node))return;setShown(true);window.clearTimeout(t);t=window.setTimeout(()=>setShown(false),3000);};
  host.addEventListener("pointerdown",down);return()=>{host.removeEventListener("pointerdown",down);window.clearTimeout(t);};
 },[]);
 const refer=api&&tag?tag:null;
 if(!refer&&!onOpen)return null;
 return <div ref={box} data-shown={shown||undefined} className="pointer-events-none absolute end-0 top-0 z-10 flex opacity-0 transition-opacity duration-[120ms] ease-out group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 data-shown:pointer-events-auto data-shown:opacity-100 motion-reduce:transition-none">
  {onOpen&&<button type="button" data-viewer-open={openId} onClick={e=>{e.stopPropagation();onOpen();}} aria-label={openLabel??S.refs.open(label)} title={openLabel??S.refs.open(label)}
   className="flex size-11 items-center justify-center rounded-control focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"><span className={CHIP}><Icon icon={Maximize2} size={16} aria-hidden="true" className="size-3.5"/></span></button>}
  {refer&&<button type="button" onClick={e=>{e.stopPropagation();api!.refer(refer);}} aria-label={S.refs.referTo(label)} title={S.refs.referTo(label)}
   className="flex size-11 items-center justify-center rounded-control focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"><span className={CHIP}><Icon icon={Hash} size={16} aria-hidden="true" className="size-3.5"/></span></button>}
 </div>;
}

/** A small inline "#" for a row (a layer, a version): drops its tag into the message at the caret. */
export function ReferChip({tag,label}:{tag:string|null|undefined;label:string}){
 const api=useRefs();
 if(!api||!tag)return null;
 return <button type="button" onClick={e=>{e.stopPropagation();api.refer(tag);}} aria-label={S.refs.referTo(label)} title={S.refs.referTo(label)}
  className="inline-flex size-8 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
  <Icon icon={Hash} size={16} aria-hidden="true" className="size-3.5"/></button>;
}

/**
 * The references list (new; docs/DESIGN_SYSTEM-additions.md: Reference list): grouped by kind (sticky group names), newest first, each with its small
 * preview, its label (cut with an ellipsis) and its tag. The keyboard drives it from the field that owns it (aria-activedescendant); options take the
 * pointer too. It scrolls inside its popup.
 */
export function RefList({id,items,query,active,onPick,onHover,loading}:{id:string;items:readonly RefItem[];query:string;active:number;onPick:(x:RefItem)=>void;onHover?:(i:number)=>void;loading?:boolean}){
 const groups=refGroups(items,query),flat=refOrder(groups);
 const listRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{listRef.current?.querySelector("[data-active=true]")?.scrollIntoView({block:"nearest"});},[active]);
 if(!flat.length)return <p role="status" className="px-3 py-3 type-caption text-fg-secondary">{loading?S.refs.loading:S.refs.none}</p>;
 return <div ref={listRef} id={id} role="listbox" aria-label={S.refs.list} className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-contain pb-1">
  {groups.map(g=><div key={g.kind} role="group" aria-label={S.refs.kinds[g.kind]??g.kind} className="min-w-0">
   <p aria-hidden="true" className="sticky top-0 z-10 bg-popover px-3 pt-2 pb-1 type-caption font-medium text-fg-secondary">{S.refs.kinds[g.kind]??g.kind}</p>
   {g.items.map(x=>{const i=flat.indexOf(x),on=i===active;
    return <div key={x.tag} id={id+"-"+i} role="option" aria-selected={on} data-active={on} onMouseDown={e=>e.preventDefault()} onClick={()=>onPick(x)} onMouseEnter={()=>onHover?.(i)}
     className={"mx-1 flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-control px-2 py-1 "+(on?"bg-surface-selected":"hover:bg-surface-hover")}>
     <span className="block h-8 w-11 shrink-0 overflow-hidden rounded-control bg-surface-hover">
      {/* eslint-disable-next-line @next/next/no-img-element -- the item's own small preview */}
      {x.preview&&<img src={x.preview} alt="" loading="lazy" decoding="async" className="block size-full object-cover object-top"/>}</span>
     <span className="flex min-w-0 flex-1 flex-col"><span className="truncate type-caption text-fg-primary">{x.label}</span><span className="truncate font-mono text-[11px] leading-4 text-fg-secondary">#{x.tag}</span></span>
    </div>;})}
  </div>)}
 </div>;
}

/**
 * The popup shell every chat menu shares (the references list, a card's version menu): a Base UI popover in a portal, placed by its anchor or trigger,
 * flipping and shifting to stay on screen, never wider than the screen, as tall as the room allows up to `max`, its children laid out in a column
 * whose list scrolls inside. Nothing clips it and nothing spills out of it.
 */
export function PopupShell({open,onOpenChange,anchor,trigger,keepFocus=false,side="top",label,max="22rem",width="24rem",children}:{open:boolean;onOpenChange:(o:boolean)=>void;
 anchor?:React.ComponentProps<typeof PopoverPrimitive.Positioner>["anchor"];trigger?:ReactElement<Record<string,unknown>>;/** Typing: focus stays in the field. */keepFocus?:boolean;
 side?:"top"|"bottom";label:string;max?:string;width?:string;children:ReactNode}){
 // The chat's composer floats over the bottom of the screen: it is not room for a popup, so the bottom collision edge is its top.
 const bottom=open&&typeof document!=="undefined"?composerInset():8;
 // A trigger inside the composer (its "#" button) opens the popup above the composer's top edge, not over the composer.
 const triggerRef=useRef<HTMLButtonElement>(null);
 const above={getBoundingClientRect:()=>{const t=triggerRef.current?.getBoundingClientRect()??new DOMRect();return aboveComposer(t);}};
 return <PopoverPrimitive.Root open={open} onOpenChange={o=>onOpenChange(o)}>
  {trigger&&<PopoverPrimitive.Trigger ref={triggerRef} render={trigger}/>}
  <PopoverPrimitive.Portal>
   <PopoverPrimitive.Positioner anchor={anchor??(side==="top"&&trigger?above:undefined)} side={side} align="start" sideOffset={6} collisionPadding={{top:8,right:8,left:8,bottom}} collisionAvoidance={{side:"flip",align:"shift",fallbackAxisSide:"none"}} className="isolate z-50">
    <PopoverPrimitive.Popup initialFocus={keepFocus?false:undefined} finalFocus={keepFocus?false:undefined} aria-label={label} style={{maxHeight:"min("+max+",var(--available-height))",width:"min("+width+",calc(100vw - 2rem))"}}
     className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line-secondary bg-popover text-popover-foreground shadow-md outline-hidden transition-opacity duration-[120ms] ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none [&>*]:min-w-0">
     {children}
    </PopoverPrimitive.Popup>
   </PopoverPrimitive.Positioner>
  </PopoverPrimitive.Portal>
 </PopoverPrimitive.Root>;
}

/** How far the composer reaches up from the bottom of the screen (plus a gap), or 8 px when there is none. */
export function composerInset(){
 const c=document.querySelector("[data-composer]");if(!c)return 8;
 const r=c.getBoundingClientRect();return Math.max(8,Math.round(window.innerHeight-r.top+8));
}

/** A rectangle moved up to the composer's top edge when it sits inside the composer, so a popup placed above it clears the floating bar. */
export function aboveComposer(r:DOMRect):DOMRect{
 const c=document.querySelector("[data-composer]")?.getBoundingClientRect();
 return c&&r.top>=c.top&&r.bottom<=c.bottom+1?DOMRect.fromRect({x:r.x,y:c.top,width:r.width,height:1}):r;
}

/**
 * The references popup, one for both ways in: under the caret while typing "#" (the field keeps focus and drives the list) and from the composer's "#"
 * button (a sticky search field on top drives it). A Base UI popover in a portal, placed above its anchor, flipping and shifting to stay on screen,
 * never wider than the screen, as tall as the room allows up to 22rem, scrolling inside.
 */
export function RefPopup({open,onOpenChange,anchor,trigger,keepFocus=false,children}:{open:boolean;onOpenChange:(o:boolean)=>void;
 anchor?:React.ComponentProps<typeof PopoverPrimitive.Positioner>["anchor"];trigger?:ReactElement<Record<string,unknown>>;keepFocus?:boolean;children:ReactNode}){
 return <PopupShell open={open} onOpenChange={onOpenChange} anchor={anchor} trigger={trigger} keepFocus={keepFocus} label={S.refs.list}>{children}</PopupShell>;
}

/** The "#" button's panel: a sticky search field that drives the list (arrows, Enter picks, Esc closes), the same list as typing "#". */
export function RefSearch({onPick,onClose}:{onPick:(x:RefItem)=>void;onClose:()=>void}){
 const api=useRefs(),id=useId(),[q,setQ]=useState(""),[items,setItems]=useState<readonly RefItem[]>(api?.items??[]),[active,setActive]=useState(0),[loading,setLoading]=useState(false);
 useEffect(()=>{if(!api)return;let alive=true;const t=window.setTimeout(()=>{setLoading(true);api.load(q).then(x=>{if(alive)setItems(x);}).catch(()=>{}).finally(()=>{if(alive)setLoading(false);});},q?150:0);return()=>{alive=false;window.clearTimeout(t);};},[api,q]);
 const flat=refOrder(refGroups(items,q)),cur=Math.min(active,Math.max(0,flat.length-1));
 return <>
  <div className="w-full min-w-0 shrink-0 border-b border-line-tertiary p-1.5">
   <input autoFocus type="search" value={q} onChange={e=>{setQ(e.target.value);setActive(0);}} placeholder={S.refs.search} aria-label={S.refs.search} role="combobox" aria-expanded="true" aria-controls={id} aria-autocomplete="list"
    aria-activedescendant={flat.length?id+"-"+cur:undefined}
    onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setActive(a=>Math.min(flat.length-1,a+1));}else if(e.key==="ArrowUp"){e.preventDefault();setActive(a=>Math.max(0,a-1));}
     else if(e.key==="Enter"){e.preventDefault();const x=flat[cur];if(x)onPick(x);}else if(e.key==="Escape"){e.preventDefault();onClose();}}}
    className="block h-10 w-full min-w-0 rounded-control border border-line-secondary bg-transparent px-3 type-body-sm text-fg-primary outline-hidden placeholder:text-fg-tertiary focus-visible:outline-2 focus-visible:outline-ring"/>
  </div>
  <RefList id={id} items={items} query={q} active={cur} onPick={onPick} onHover={setActive} loading={loading}/>
  <p className="sr-only" aria-live="polite">{S.refs.count(flat.length)}</p>
 </>;
}
