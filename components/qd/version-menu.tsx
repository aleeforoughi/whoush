"use client";
import {useState} from "react";
import {Check,ChevronDown,LoaderCircle,RotateCcw} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import type {HistoryEntry,LineHistory} from "@/lib/qd/api";
import {historyRows} from "@/lib/qd/versions";
import {PopupShell,ReferChip} from "@/components/qd/refs";
import {retag} from "@/lib/qd/refs";
import {S} from "@/lib/qd/strings";

/** What a version menu needs from the chat: read the card's line, and restore one of its versions. */
export type VersionsApi={load:(scope:string,kind:string,version:number)=>Promise<LineHistory>;restore:(scope:string,kind:string,version:number)=>Promise<void>};
export type Peek={entry:HistoryEntry;label:string}|null;

/**
 * A design card's version menu (new; docs/DESIGN_SYSTEM-additions.md: Version menu): a compact "v4 · Latest ▾" that lists the card's line newest
 * first, each with its status, its note and a small preview. Picking an earlier one previews it in place on the card (`onPeek`), with "Restore v2"
 * beside it; picking the latest goes back. A Feather popover: keyboard reachable, Esc closes and focus returns to the button.
 */
export function VersionMenu({api,scope,kind,version,shown,peek,onPeek,busy,tag,name}:{api:VersionsApi;scope:string;kind:string;version:number;
 /** The card's "#" tag and name ("D"): each row can be referred to as its own version. */tag?:string;name?:string;
 /** The label of the version the card shows ("v4"). */shown:string;peek:Peek;onPeek:(p:Peek)=>void;busy?:boolean}){
 const [open,setOpen]=useState(false),[h,setH]=useState<LineHistory|null>(null),[state,setState]=useState<"idle"|"loading"|"failed">("idle");
 const [restoring,setRestoring]=useState<number|null>(null);
 const load=()=>{setState("loading");api.load(scope,kind,version).then(x=>{setH(x);setState("idle");}).catch(()=>setState("failed"));};
 const rows=h?historyRows(h):[];
 const restore=async(v:HistoryEntry)=>{setRestoring(v.version);try{await api.restore(scope,kind,v.version);onPeek(null);setOpen(false);}finally{setRestoring(null);}};
 const label=peek?peek.label:shown;
 return <div className="flex flex-wrap items-center gap-2">
  <PopupShell open={open} onOpenChange={o=>{setOpen(o);if(o)load();}} side="bottom" max="26rem" width="24rem" label={S.lineage.title}
   trigger={<button type="button" aria-haspopup="dialog" aria-label={S.lineage.label(label,!peek)}
    className="hit-area inline-flex h-8 items-center gap-1 rounded-control px-2 type-caption tabular-nums text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
    {peek?S.lineage.menuOld(peek.label):S.lineage.menu(shown)}<Icon icon={ChevronDown} size={16} aria-hidden="true" className="size-3.5"/></button>}>
   <h2 className="shrink-0 border-b border-line-tertiary px-3 py-2 type-label text-fg-primary">{S.lineage.title}</h2>
   {state==="loading"&&!h&&<p role="status" className="px-3 py-2 type-caption text-fg-secondary">{S.lineage.loading}</p>}
   {state==="failed"&&<p role="status" className="px-3 py-2 type-caption text-fg-secondary">{S.lineage.failed}</p>}
   {h&&<ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">{rows.map(v=>{const on=peek?peek.entry.version===v.version:v.latest;
    return <li key={v.version} className="flex min-w-0 items-center gap-1">
     <button type="button" aria-pressed={on} onClick={()=>{onPeek(v.latest?null:{entry:v,label:v.label});setOpen(false);}}
      className={"flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5 text-start motion-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring "+(on?"bg-surface-selected":"hover:bg-surface-hover")}>
      <span className="block h-9 w-14 shrink-0 overflow-hidden rounded-control bg-surface-hover">
       {/* eslint-disable-next-line @next/next/no-img-element -- the version's own preview */}
       {v.preview&&<img src={v.preview} alt="" loading="lazy" decoding="async" className="block size-full object-cover object-top"/>}</span>
      <span className="flex min-w-0 flex-1 flex-col">
       <span className="flex min-w-0 items-center gap-2"><span className="w-9 shrink-0 type-label tabular-nums text-fg-primary">{v.label}</span>
        <span className="inline-flex h-5 w-20 shrink-0 items-center justify-center rounded-control border border-line-secondary type-caption text-fg-secondary">{S.versions.status[v.status]??v.status}</span>
        {v.latest&&<span className="truncate type-caption text-(color:--whoush-primary-ink)">{S.lineage.latest}</span>}</span>
       {v.note&&<span className="truncate type-caption text-fg-secondary" title={v.note}>{v.note}</span>}
      </span>
      {on&&<Icon icon={Check} size={16} aria-hidden="true" className="size-4 shrink-0 text-primary"/>}
     </button>
     {tag&&<ReferChip tag={v.revision?retag(tag,v.revision):v.latest?tag:null} label={(name?name+" ":"")+v.label}/>}
    </li>;})}{rows.length<2&&<li className="px-2 py-1 type-caption text-fg-secondary">{S.lineage.none}</li>}</ul>}
  </PopupShell>
  {peek&&<>
   <Button type="button" size="sm" variant="secondary" disabled={busy||restoring!==null} aria-busy={restoring!==null||undefined} onClick={()=>void restore(peek.entry)}>
    <Icon icon={restoring!==null?LoaderCircle:RotateCcw} aria-hidden="true" className={restoring!==null?"animate-spin motion-reduce:animate-none":undefined}/>{restoring!==null?S.lineage.restoring:S.lineage.restore(peek.label)}</Button>
   <button type="button" onClick={()=>onPeek(null)} className="hit-area rounded-control type-caption text-fg-secondary underline-offset-4 motion-hover hover:text-fg-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{S.lineage.back}</button>
  </>}
 </div>;
}
