"use client";
import {useId,useMemo,useRef,useState,type KeyboardEvent} from "react";
import {FileText,Film,Image as ImageIcon,Music,Plus,Search,Shapes,type LucideIcon} from "lucide-react";
import {Button,Icon,Input,Popover,PopoverContent,PopoverTrigger,ScrollArea} from "@aleeforoughi/feather-react";
import {filterInsertMenu,visibleInsertMenu,type InsertIconKey,type InsertItem} from "@/lib/qd/insert-menu";
import {S} from "@/lib/qd/strings";

export const INSERT_ICONS:Record<InsertIconKey,LucideIcon>={audio:Music,image:ImageIcon,brand:Shapes,video:Film,document:FileText};

/**
 * The «+» insert menu (Whoush's InsertMenu): a popover anchored to the button, opening upwards, with a search field on top that filters as you type and the
 * entries grouped below, set apart by a line. Built as an ARIA combobox: focus stays in the search field, ArrowUp/ArrowDown move the active option
 * (announced through aria-activedescendant), Enter picks it, Escape closes and returns focus to «+». Each entry opens the file picker for its kind.
 */
export function InsertMenu({disabled,onPick}:{disabled?:boolean;onPick:(item:InsertItem)=>void}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[active,setActive]=useState(0),[picked,setPicked]=useState(false);
 const input=useRef<HTMLInputElement>(null),uid=useId(),listId=uid+"-list",optionId=(i:number)=>uid+"-opt-"+i;
 const sections=useMemo(()=>filterInsertMenu(visibleInsertMenu(),query),[query]);
 const flat=useMemo(()=>sections.flatMap(s=>s.items),[sections]);
 const current=Math.min(active,Math.max(0,flat.length-1));
 const choose=(item:InsertItem)=>{setPicked(true);setOpen(false);onPick(item);};
 const move=(i:number)=>{if(!flat.length)return;const n=(i+flat.length)%flat.length;setActive(n);document.getElementById(optionId(n))?.scrollIntoView({block:"nearest"});};
 const onKey=(e:KeyboardEvent<HTMLInputElement>)=>{
  if(e.key==="ArrowDown"){e.preventDefault();move(current+1);}
  else if(e.key==="ArrowUp"){e.preventDefault();move(current-1);}
  else if(e.key==="Enter"){e.preventDefault();if(flat[current])choose(flat[current]);}
 };
 let n=-1;
 return <Popover open={open} onOpenChange={o=>{setOpen(o);if(o){setPicked(false);setQuery("");setActive(0);}}}>
  <PopoverTrigger render={<Button type="button" variant="ghost" size="icon" aria-label={S.attach.add} aria-haspopup="dialog" disabled={disabled}/>}>
   <Icon icon={Plus} aria-hidden="true"/>
  </PopoverTrigger>
  <PopoverContent side="top" align="start" sideOffset={8} initialFocus={input} finalFocus={!picked} aria-label={S.attach.add} className="flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-0 overflow-hidden p-0!">
   <div className="relative border-b border-[color-mix(in_oklab,var(--foreground)_16%,transparent)] p-2">
    <Icon icon={Search} aria-hidden="true" className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-fg-secondary"/>
    <Input ref={input} type="search" value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={onKey} placeholder={S.attach.search}
     role="combobox" aria-label={S.attach.searchLabel} aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={flat.length?optionId(current):undefined}
     autoComplete="off" spellCheck={false} className="ps-9"/>
   </div>
   <ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-[min(55dvh,var(--available-height))]">
    <div id={listId} role="listbox" aria-label={S.attach.options} className="p-1">
     {sections.map((s,si)=>{
      const opts=s.items.map(i=>{n++;const idx=n,on=idx===current;
       return <div key={i.id} id={optionId(idx)} role="option" aria-selected={on} onClick={()=>choose(i)} onMouseMove={()=>{if(active!==idx)setActive(idx);}}
        className={"flex min-h-control cursor-pointer items-start gap-2 rounded-control px-3 py-2 "+(on?"bg-surface-hover":"")}>
        <Icon icon={INSERT_ICONS[i.icon]} aria-hidden="true" className="mt-0.5 shrink-0"/>
        <span className="flex min-w-0 flex-1 flex-col text-start">
         <span className="type-label">{i.title}</span>
         <span className="type-caption text-fg-secondary">{i.hint}</span>
        </span>
       </div>;});
      return <div key={s.id} role="group" aria-label={s.label??s.items[0]?.title}>
       {si>0&&<div role="separator" aria-hidden="true" className="mx-3 my-1 h-px bg-[color-mix(in_oklab,var(--foreground)_16%,transparent)]"/>}
       {opts}
      </div>;
     })}
    </div>
    {!flat.length&&<p role="status" className="px-4 py-6 text-center type-caption text-fg-secondary">{S.attach.noResults}</p>}
   </ScrollArea>
  </PopoverContent>
 </Popover>;
}
