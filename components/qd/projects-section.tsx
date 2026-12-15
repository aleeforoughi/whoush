"use client";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import Link from "next/link";
import {FolderOpen,MoreHorizontal,RotateCcw} from "lucide-react";
import {Button,Dialog,DialogBody,DialogClose,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle,DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger,Icon,Input,Label,Popover,PopoverContent,PopoverTrigger,ScrollArea,Skeleton,Tooltip,TooltipContent,TooltipTrigger,buttonVariants,cn} from "@aleeforoughi/feather-react";
import {ApiError,createProject,listProjects,resetProject,type ProjectSummary} from "@/lib/qd/api";
import {relativeTime} from "@/lib/qd/format";
import {useNow} from "@/components/qd/message-actions";
import {S} from "@/lib/qd/strings";

/** Projects changed (created, or a turn wrote a site): every list re-reads. */
const listeners=new Set<()=>void>();
export const refreshProjects=()=>listeners.forEach(l=>l());

/** The studio's projects (GET /api/projects), newest site first; `null` while loading. */
export function useProjects():{projects:ProjectSummary[]|null;error:string}{
 const [projects,setProjects]=useState<ProjectSummary[]|null>(null);
 const [error,setError]=useState("");
 useEffect(()=>{
  let alive=true;
  const load=()=>listProjects().then(r=>{if(alive){setProjects([...r.projects].sort((a,b)=>(b.updated??0)-(a.updated??0)));setError("");}}).catch(()=>{if(alive){setProjects(p=>p??[]);setError(S.projects.error);}});
  void load();listeners.add(load);
  return()=>{alive=false;listeners.delete(load);};
 },[]);
 return {projects,error};
}

function ProjectRow({project,active,now,base,onNavigate,onFresh}:{project:ProjectSummary;active:boolean;now:number;base:string;onNavigate?:()=>void;onFresh:()=>void}){
 const link=<Link href={base+"?project="+encodeURIComponent(project.id)} aria-current={active?"page":undefined} onClick={onNavigate}
  className={cn(buttonVariants({variant:"ghost"}),"h-auto min-h-control min-w-0 flex-1 flex-col items-start justify-center gap-0 py-1 text-start",active&&"bg-surface-selected")}>
  <span className="block w-full truncate type-label">{project.title}</span>
  <span className="type-caption text-fg-secondary">{project.updated?relativeTime(project.updated,now):S.projects.noSite}</span>
 </Link>;
 return <li className="flex items-center gap-1">
  <Tooltip><TooltipTrigger render={link}/><TooltipContent side="inline-end" className="max-w-64 break-words">{project.title}</TooltipContent></Tooltip>
  <DropdownMenu>
   <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon" aria-label={S.projects.options(project.title)}/>}><Icon icon={MoreHorizontal} aria-hidden="true"/></DropdownMenuTrigger>
   <DropdownMenuContent align="start" className="w-56">
    <DropdownMenuItem onClick={onFresh}><Icon icon={RotateCcw} aria-hidden="true"/>{S.projects.fresh}</DropdownMenuItem>
   </DropdownMenuContent>
  </DropdownMenu>
 </li>;
}

function List({projects,error,activeId,base,onNavigate,onFresh}:{projects:ProjectSummary[]|null;error:string;activeId?:string|null;base:string;onNavigate?:()=>void;onFresh:(p:ProjectSummary)=>void}){
 const now=useNow();
 if(projects===null)return <div role="status" aria-label={S.projects.loading} className="flex flex-col gap-2 px-1"><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div>;
 if(error&&!projects.length)return <p role="alert" className="px-3 type-body-sm text-destructive">{error}</p>;
 if(projects.length===0)return <p className="px-3 type-body-sm text-fg-secondary">{S.projects.empty}</p>;
 return <ul className="flex flex-col gap-1">{projects.map(p=><ProjectRow key={p.id} project={p} now={now} base={base} active={p.id===activeId} onNavigate={onNavigate} onFresh={()=>onFresh(p)}/>)}</ul>;
}

/** New project (POST /api/projects): one name, which becomes the folder. Whoush's rename dialog, repurposed. */
export function NewProjectDialog({open,onOpenChange,onCreated}:{open:boolean;onOpenChange:(o:boolean)=>void;onCreated:(id:string)=>void}){
 const [value,setValue]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||!value.trim())return;
  setBusy(true);setError("");
  try{const r=await createProject(value.trim());refreshProjects();onCreated(r.id);onOpenChange(false);setValue("");}
  catch(err){setError(err instanceof ApiError&&err.status===400?S.projects.badName:S.projects.error);}
  finally{setBusy(false);}
 }
 return <Dialog open={open} onOpenChange={o=>{if(!o)setError("");onOpenChange(o);}}>
  <DialogContent showCloseButton={false} className="sm:max-w-md">
   <form onSubmit={e=>void submit(e)} className="grid">
    <DialogHeader><DialogTitle>{S.projects.newTitle}</DialogTitle><DialogDescription>{S.projects.newDescription}</DialogDescription></DialogHeader>
    <DialogBody>
     <Label htmlFor="project-name">{S.projects.nameLabel}</Label>
     <Input id="project-name" value={value} onChange={e=>{setValue(e.target.value);setError("");}} maxLength={60} aria-invalid={error?true:undefined} aria-describedby={error?"project-name-error":undefined} autoComplete="off" spellCheck={false}/>
     {error&&<p id="project-name-error" role="alert" className="type-caption text-destructive">{error}</p>}
    </DialogBody>
    <DialogFooter>
     <Button type="submit" disabled={busy||!value.trim()}>{busy?S.projects.creating:S.projects.create}</Button>
     <DialogClose render={<Button type="button" variant="outline"/>}>{S.projects.cancel}</DialogClose>
    </DialogFooter>
   </form>
  </DialogContent>
 </Dialog>;
}

/**
 * «Projects» in the rail (Whoush's ProjectsSection): the studio's projects, the active one `aria-current="page"`, each with a menu. Whoush's rename and
 * delete are gone (the studio keeps projects as folders and offers neither); the menu holds Start a fresh session (POST /reset). `always` (mobile menu)
 * and `lg` rails show the list; on the tablet icon rail one button opens it in a popover.
 */
export function ProjectsSection({mode,activeId,base="/",onNavigate,onNotice}:{mode:"always"|"responsive";activeId?:string|null;/** Where a project opens: the chat ("/") or the Brand Hub ("/hub"). */base?:string;onNavigate?:()=>void;onNotice?:(text:string)=>void}){
 const {projects,error}=useProjects();
 const [popover,setPopover]=useState(false);
 const fresh=useCallback((p:ProjectSummary)=>{void resetProject(p.id).then(()=>onNotice?.(S.projects.freshDone)).catch(()=>onNotice?.(S.projects.error));},[onNotice]);
 const list=<List projects={projects} error={error} base={base} activeId={activeId} onNavigate={()=>{setPopover(false);onNavigate?.();}} onFresh={fresh}/>;
 return <>
  <section aria-labelledby={"rail-projects-"+mode} className={cn("min-h-0 flex-1 flex-col gap-2",mode==="always"?"flex":"hidden lg:flex")}>
   <h2 id={"rail-projects-"+mode} className="px-3 type-label text-fg-secondary">{S.projects.title}</h2>
   <ScrollArea className="min-h-0 flex-1">{list}</ScrollArea>
  </section>
  {mode==="responsive"&&<div className="lg:hidden">
   <Popover open={popover} onOpenChange={setPopover}>
    <Tooltip>
     <TooltipTrigger render={<PopoverTrigger render={<Button type="button" variant="ghost" aria-label={S.projects.title} className="w-full justify-start"/>}><Icon icon={FolderOpen} aria-hidden="true"/></PopoverTrigger>}/>
     <TooltipContent side="inline-end">{S.projects.title}</TooltipContent>
    </Tooltip>
    <PopoverContent side="inline-end" align="start" className="w-72">
     <h2 className="type-label text-fg-primary">{S.projects.title}</h2>
     <ScrollArea className="max-h-80">{list}</ScrollArea>
    </PopoverContent>
   </Popover>
  </div>}
 </>;
}
