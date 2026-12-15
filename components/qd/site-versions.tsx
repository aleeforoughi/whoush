"use client";
import {useCallback,useId,useRef,useState,type ReactNode} from "react";
import {BadgeCheck,ChevronRight,History,LoaderCircle,RotateCcw} from "lucide-react";
import {Badge,Button,Dialog,DialogBody,DialogClose,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle,Icon,Popover,PopoverContent,PopoverTrigger,ScrollArea} from "@aleeforoughi/feather-react";
import type {HubStatus} from "@/lib/qd/api";
import {S} from "@/lib/qd/strings";

export type SiteVersion={version:number;status:HubStatus;note?:string|null};

/**
 * Asks before something consequential, in Whoush's confirm dialog (projects-section's delete dialog: title, one plain sentence, the act and Cancel).
 * `ask(question)` opens it and resolves with the answer; render `dialog` once.
 */
export function useConfirm(){
 const [open,setOpen]=useState(false);
 // The words stay while the dialog animates out, so it never closes empty.
 const [content,setContent]=useState({title:"",body:"",act:""});
 const resolver=useRef<((yes:boolean)=>void)|null>(null);
 const ask=useCallback((title:string,body:string,act:string)=>new Promise<boolean>(res=>{resolver.current?.(false);resolver.current=res;setContent({title,body,act});setOpen(true);}),[]);
 const settle=(yes:boolean)=>{resolver.current?.(yes);resolver.current=null;setOpen(false);};
 const dialog=<Dialog open={open} onOpenChange={o=>{if(!o)settle(false);}}>
  <DialogContent showCloseButton={false} className="sm:max-w-md">
   <DialogHeader><DialogTitle>{content.title}</DialogTitle><DialogDescription>{content.body}</DialogDescription></DialogHeader>
   <DialogBody/>
   <DialogFooter>
    <Button type="button" onClick={()=>settle(true)}><Icon icon={RotateCcw} aria-hidden="true"/>{content.act}</Button>
    <DialogClose render={<Button type="button" variant="outline"/>}>{S.projects.cancel}</DialogClose>
   </DialogFooter>
  </DialogContent>
 </Dialog>;
 return {ask,dialog};
}

/** A version's status as a quiet badge (approved reads in the brand colour). */
export function StatusBadge({status}:{status:HubStatus|"earlier"}){
 return <Badge variant={status==="approved"?"default":status==="tampered"?"destructive":"outline"} className={status==="earlier"||status==="deprecated"?"text-fg-tertiary":undefined}>{S.versions.status[status]??status}</Badge>;
}

/**
 * Earlier things, folded (the owner, 2026-11-22: "for previous directions just collapse them, if user wants to see they will expand and see"): one quiet
 * row, "Earlier directions · 7 ▸", that opens its content in place. Closed by default.
 */
export function EarlierRow({label,children,className=""}:{label:string;children:ReactNode;className?:string}){
 const [open,setOpen]=useState(false),id=useId();
 return <div className={"flex flex-col gap-3 "+className}>
  <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(o=>!o)}
   className="hit-area inline-flex min-h-8 items-center gap-1 self-start rounded-control px-1 type-caption text-fg-secondary motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {label}<Icon icon={ChevronRight} size={16} aria-hidden="true" className={"size-3.5 transition-transform duration-150 motion-reduce:transition-none "+(open?"rotate-90":"rtl:rotate-180")}/></button>
  {open&&<div id={id} className="flex flex-col gap-3">{children}</div>}
 </div>;
}

/** The site's versions, newest first, each with its status, its note and Restore (all but the newest). */
export function VersionList({versions,onRestore,restoring}:{versions:readonly SiteVersion[];onRestore?:(v:number)=>void;restoring?:number|null}){
 const list=[...versions].sort((a,b)=>b.version-a.version);
 if(!list.length)return <p className="type-body-sm text-fg-secondary">{S.versions.none}</p>;
 return <ul className="flex flex-col gap-1">{list.map((v,i)=><li key={v.version} className="flex min-h-12 items-center gap-2 rounded-control px-2 py-1.5 hover:bg-surface-hover">
  <span className="w-8 shrink-0 type-label tabular-nums text-fg-primary">{S.versions.v(v.version)}</span>
  <span className="flex min-w-0 flex-1 flex-col">
   <span className="flex flex-wrap items-center gap-1.5"><StatusBadge status={v.status}/>{i===0&&<span className="type-caption text-fg-secondary">{S.versions.current}</span>}</span>
   {v.note&&<span className="truncate type-caption text-fg-secondary" title={v.note}>{v.note}</span>}
  </span>
  {i>0&&onRestore&&<Button type="button" size="sm" variant="secondary" onClick={()=>onRestore(v.version)} disabled={restoring!=null} aria-busy={restoring===v.version||undefined} aria-label={S.versions.restore+" "+S.versions.v(v.version)}>
   <Icon icon={restoring===v.version?LoaderCircle:RotateCcw} aria-hidden="true" className={restoring===v.version?"animate-spin motion-reduce:animate-none":undefined}/>{S.versions.restore}</Button>}
 </li>)}</ul>;
}

/**
 * The quiet line under a reply whose build was saved to the Brand Hub (new; docs/DESIGN_SYSTEM-additions.md: Version line): "Saved as version N",
 * Approve, and Earlier versions, which opens a Whoush-style popover listing the site's versions with Restore. Restoring asks first.
 */
export function VersionLine({version,status,versions,onApprove,onRestore,onOpenVersions,approving,restoring}:{version:number;status:HubStatus;versions:readonly SiteVersion[];
 onApprove?:()=>void;onRestore?:(v:number)=>void;/** The popover opened: refresh the list. */onOpenVersions?:()=>void;approving?:boolean;restoring?:number|null}){
 const [open,setOpen]=useState(false);
 const approved=status==="approved";
 return <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-fg-secondary">
  <Icon icon={History} size={16} aria-hidden="true" className="size-3.5 shrink-0"/>
  <span>{S.versions.saved(version)}</span>
  <span aria-hidden="true">·</span>
  {approved
   ?<span className="inline-flex items-center gap-1 text-fg-primary"><Icon icon={BadgeCheck} size={16} aria-hidden="true" className="size-3.5 text-primary"/>{S.versions.approved}</span>
   :<button type="button" onClick={onApprove} disabled={!onApprove||approving} aria-busy={approving||undefined} aria-label={S.versions.approve+" "+S.versions.v(version)}
     className="hit-area rounded-control text-(color:--whoush-primary-ink) underline-offset-4 motion-hover not-disabled:hover:underline disabled:opacity-disabled focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{S.versions.approve}</button>}
  <span aria-hidden="true">·</span>
  <Popover open={open} onOpenChange={o=>{setOpen(o);if(o)onOpenVersions?.();}}>
   <PopoverTrigger render={<button type="button" aria-haspopup="dialog" className="hit-area rounded-control text-fg-secondary underline-offset-4 motion-hover hover:text-fg-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"/>}>{S.versions.earlier}</PopoverTrigger>
   <PopoverContent side="top" align="start" sideOffset={8} aria-label={S.versions.title} className="w-[min(22rem,calc(100vw-2rem))]">
    <h2 className="type-label text-fg-primary">{S.versions.title}</h2>
    <ScrollArea className="max-h-80"><VersionList versions={versions} restoring={restoring} onRestore={onRestore?v=>{setOpen(false);onRestore(v);}:undefined}/></ScrollArea>
   </PopoverContent>
  </Popover>
 </div>;
}
