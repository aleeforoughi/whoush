"use client";
import {useState,type ComponentType,type ReactNode} from "react";
import Link from "next/link";
import {Clapperboard,Menu,MessageSquarePlus,MessagesSquare,X} from "lucide-react";
import {Button,Icon,Sheet,SheetClose,SheetContent,SheetDescription,SheetTitle,SheetTrigger,Tooltip,TooltipContent,TooltipTrigger,buttonVariants,cn} from "@aleeforoughi/feather-react";
import {BrandMark} from "@/components/qd/brand-mark";
import {NewProjectDialog,ProjectsSection} from "@/components/qd/projects-section";
import {ThemeToggle} from "@/components/qd/theme-toggle";
import {S} from "@/lib/qd/strings";

type IconType=ComponentType<{className?:string}>;
/** `always`: labels are shown (mobile menu). `responsive`: icons only on tablet, labels from 1024px up. */
export type RailLabels="always"|"responsive";
export type RailCurrent="chat"|"hub"|"cards";

function labelClass(labels:RailLabels){return labels==="always"?"":"sr-only lg:not-sr-only";}

function RailLink({href,icon,label,active,labels,onNavigate}:{href:string;icon:IconType;label:string;active?:boolean;labels:RailLabels;onNavigate?:()=>void}){
 const link=<Link href={href} aria-current={active?"page":undefined} onClick={onNavigate}
  className={cn(buttonVariants({variant:"ghost"}),"w-full justify-start",active&&"bg-surface-selected")}>
  <Icon icon={icon as never} aria-hidden="true"/><span className={labelClass(labels)}>{label}</span>
 </Link>;
 if(labels==="always")return link;
 return <Tooltip><TooltipTrigger render={link}/><TooltipContent side="inline-end" className="lg:hidden">{label}</TooltipContent></Tooltip>;
}

/** The workspace's navigation rail (Whoush's RailContent): brand, new project, destinations, the projects, theme. */
export function RailContent({labels,current,activeProjectId,onNewProject,onNavigate,onNotice}:{labels:RailLabels;current:RailCurrent;activeProjectId?:string|null;onNewProject:()=>void;onNavigate?:()=>void;onNotice?:(t:string)=>void}){
 return <div className="flex h-full min-h-0 flex-col gap-4 p-2 lg:p-4">
  {labels==="responsive"&&<>
   <BrandMark className="hidden lg:inline-flex"/>
   <BrandMark short className="justify-center lg:hidden"/>
  </>}
  {labels==="always"&&<BrandMark/>}
  <Button onClick={()=>{onNewProject();onNavigate?.();}} className="w-full justify-start" aria-label={S.rail.newProject}>
   <Icon icon={MessageSquarePlus} aria-hidden="true"/><span className={labelClass(labels)}>{S.rail.newProject}</span>
  </Button>
  <nav aria-label={S.rail.nav} className="shrink-0">
   <ul className="flex flex-col gap-1">
    <li><RailLink href={activeProjectId?"/?project="+encodeURIComponent(activeProjectId):"/"} icon={MessagesSquare} label={S.rail.chat} active={current==="chat"} labels={labels} onNavigate={onNavigate}/></li>
    {/* Qooe One: Whoush's full studio (making, editing, characters, Neurons) until this chat does all it does. */}
    <li><RailLink href="/studio" icon={Clapperboard} label={S.rail.hub} active={current==="hub"} labels={labels} onNavigate={onNavigate}/></li>
   </ul>
  </nav>
  <ProjectsSection mode={labels} base={current==="hub"?"/hub":"/"} activeId={activeProjectId} onNavigate={onNavigate} onNotice={onNotice}/>
  <div className="mt-auto flex flex-col gap-2">
   <ThemeToggle showLabel labelClassName={labelClass(labels)} className="w-full justify-start"/>
  </div>
 </div>;
}

/**
 * The workspace frame (Whoush's RailShell): a mobile top bar with a menu sheet, the rail on the start side from 768px up, and `children` (the page's `<main>`)
 * beside it. Whoush pins its phone bar to right-to-left; Qooler's follows the page direction, so the menu sits at the start (left) and `mobileAction` at the end.
 */
export function RailShell({current,activeProjectId,onProjectCreated,onNotice,mobileAction,floatingMobileHeader=false,mobileHeaderHidden=false,children}:{current:RailCurrent;activeProjectId?:string|null;
 onProjectCreated?:(id:string)=>void;onNotice?:(t:string)=>void;
 /** Phones only: a control at the end of the top bar (the preview toggle). */mobileAction?:ReactNode;
 /** Phones: the top bar floats over the page as glass (the chat scrolls under it). */floatingMobileHeader?:boolean;
 /** Phones: the floating top bar slides up out of sight (while the chat scrolls back). */mobileHeaderHidden?:boolean;children:ReactNode}){
 const [menuOpen,setMenuOpen]=useState(false),[creating,setCreating]=useState(false);
 const rail={current,activeProjectId,onNewProject:()=>setCreating(true),onNotice};
 return <div className="relative flex h-dvh flex-col overflow-hidden md:grid md:grid-cols-[4.5rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
  <header className={"grid grid-cols-[1fr_auto_1fr] items-center px-4 py-1 md:hidden "+(floatingMobileHeader?"whoush-glass whoush-glass-top pointer-events-none absolute inset-x-0 top-0 z-30 transition-[translate] duration-300 ease-out motion-reduce:transition-none [&>*]:pointer-events-auto"+(mobileHeaderHidden?" -translate-y-[calc(100%+2.5rem)] [&>*]:pointer-events-none":""):"border-b border-line-tertiary")}>
   <div className="flex items-center justify-start">
    <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
     <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={S.rail.menu}/>}><Icon icon={Menu} aria-hidden="true"/></SheetTrigger>
     <SheetContent side="left" showCloseButton={false} className="w-3/4 max-w-xs">
      <div className="flex items-center justify-between ps-4 pe-2 pt-2">
       <SheetTitle className="type-title text-fg-primary">{S.rail.menuTitle}</SheetTitle>
       <SheetClose render={<Button variant="ghost" size="icon" aria-label={S.rail.closeMenu}/>}><Icon icon={X} aria-hidden="true"/></SheetClose>
      </div>
      <SheetDescription className="sr-only">{S.rail.menuDescription}</SheetDescription>
      <RailContent labels="always" {...rail} onNavigate={()=>setMenuOpen(false)}/>
     </SheetContent>
    </Sheet>
   </div>
   <BrandMark className="justify-self-center"/>
   <div className="flex items-center justify-end">{mobileAction}</div>
  </header>
  <header className="hidden border-e border-line-tertiary md:block">
   <RailContent labels="responsive" {...rail}/>
  </header>
  {children}
  <NewProjectDialog open={creating} onOpenChange={setCreating} onCreated={id=>onProjectCreated?.(id)}/>
 </div>;
}
