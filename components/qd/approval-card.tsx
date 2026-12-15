"use client";
import {useId,useState,type ReactNode} from "react";
import {BadgeCheck,CircleCheck,Coins,Layers,MessageSquareText,ShieldCheck} from "lucide-react";
import {Badge,Button,Icon,WhyDisclosure} from "@aleeforoughi/feather-react";
import {SiteFrame} from "@/components/qd/preview-card";
import type {Peek} from "@/components/qd/version-menu";
import {NeedsYouBadge} from "@/components/qd/question-card";
import {WIDGET_BUTTON,WidgetActions,WidgetHeader} from "@/components/qd/widget";
import {S} from "@/lib/qd/strings";

export type ApprovalRequest={
 /** What is being approved, in a few words ("Homepage, mobile and desktop"). */subject:string;
 /** The exact version: approving it never approves anything newer. */version:string;
 /** One or two sentences: what changed in this version. */summary:string;
 /** What approving it affects: the pages, files or decisions that become final. */affects:string[];
 /** A preview of exactly this version: an image, or a page shown live. */preview?:{kind:"image"|"page";url:string};
 /** Why it is asked now (folds under "Why now?"). */why?:string;
 /** What approving costs, in the product's own words ("120 Qoins"); shown beside the summary and on Approve. */price?:string};

/**
 * A request to approve one exact version (new to the system, docs/DESIGN_SYSTEM-additions.md): Whoush's widget anatomy (title row with the waiting badge,
 * content, actions at the bottom splitting the width) holding the version badge, what changed, the preview of exactly that version, what approving it
 * affects (one icon line each, Whoush's PlanStory section pattern) and Feather's own "Why?" disclosure. Approve is the primary action, Ask for changes the
 * outline one; deciding leaves a quiet record line. The approval names its version in the button's description, so a screen reader hears what it commits.
 */
export function ApprovalCard({request:r,waiting,onApprove,onRequestChanges,decided,superseded,menu,peek,thumb}:{request:ApprovalRequest;waiting:boolean;onApprove?:()=>void;onRequestChanges?:()=>void;
 /** The card's version menu ("v3 · Latest ▾"), and an earlier version previewed in place. */menu?:ReactNode;peek?:Peek;/** The preview's thumbnail actions ([⤢][#]). */thumb?:ReactNode;
 /** How it was decided, once it was. */decided?:"approved"|"changes";
 /** A later version replaced this one ("v2"): a quiet record, its title, summary and the line saying what replaced it. */superseded?:string}){
 const id=useId(),[local,setLocal]=useState<"approved"|"changes"|undefined>(undefined),done=decided??local,open=waiting&&!done&&!superseded;
 if(superseded)return <section aria-label={S.approval.title} className="whoush-widget flex w-full flex-col gap-2 rounded-card p-4">
  <WidgetHeader icon={ShieldCheck} title={r.subject}><Badge variant="secondary">{S.approval.version(r.version)}</Badge><Badge variant="outline">{S.approval.supersededTag}</Badge>{menu}</WidgetHeader>
  <p className="type-body-sm text-fg-secondary">{r.summary}</p>
  <p role="status" className="type-caption text-fg-secondary">{S.approval.superseded(superseded)}</p>
 </section>;
 return <section aria-label={S.approval.title} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  <WidgetHeader icon={ShieldCheck} title={S.approval.title} tone={open?"attention":"neutral"}>
   <Badge variant="secondary">{S.approval.version(r.version)}</Badge>
   {open&&<NeedsYouBadge/>}
  </WidgetHeader>
  {menu}
  <div className="flex flex-col gap-1">
   <h4 className="type-label text-fg-primary">{r.subject}</h4>
   <p className="type-body-sm text-fg-primary">{r.summary}</p>
   {r.price&&<p className="inline-flex items-center gap-1.5 self-start rounded-control bg-surface-subtle px-2 py-1 type-label text-fg-primary"><Icon icon={Coins} size={16} aria-hidden="true" className="size-4 text-(color:--whoush-primary-ink)"/>{S.approval.price(r.price)}</p>}
  </div>
  {peek&&<p role="status" className="type-caption text-fg-secondary">{S.lineage.viewing(peek.label)}</p>}
  <div className="group relative">{thumb}
  {peek?(peek.entry.preview
   // eslint-disable-next-line @next/next/no-img-element -- an earlier version's preview
   ?<img src={peek.entry.preview} alt={r.subject+", "+peek.label} className="block h-auto w-full rounded-control"/>
   :peek.entry.page?<SiteFrame src={peek.entry.page} title={r.subject+", "+peek.label}/>:null)
  :r.preview&&(r.preview.kind==="page"
   ?<SiteFrame src={r.preview.url} title={r.subject+", "+S.approval.version(r.version)}/>
   // eslint-disable-next-line @next/next/no-img-element -- a served preview of the exact version
   :<img src={r.preview.url} alt={r.subject+", "+S.approval.version(r.version)} className="block h-auto w-full rounded-control"/>)}
  </div>
  <section className="flex flex-col gap-2">
   <h4 className="flex items-center gap-2 type-label text-fg-primary"><Icon icon={Layers} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/>{S.approval.affects}</h4>
   <ul id={id+"-affects"} className="flex flex-col gap-1.5">{r.affects.map(a=><li key={a} className="flex items-start gap-2 type-body-sm text-fg-primary">
    <Icon icon={CircleCheck} size={16} aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-secondary"/><span className="min-w-0 break-words">{a}</span></li>)}</ul>
   <p id={id+"-exact"} className="type-caption text-fg-secondary">{S.approval.exact}</p>
  </section>
  {r.why&&<WhyDisclosure expandable={{why:r.why}}/>}
  {open&&(onApprove||onRequestChanges)&&<WidgetActions label={r.subject}>
   {onApprove&&<Button type="button" onClick={()=>{setLocal("approved");onApprove();}} aria-describedby={id+"-affects "+id+"-exact"} className={WIDGET_BUTTON}><Icon icon={BadgeCheck} aria-hidden="true"/>{S.approval.approve} {r.version}{r.price?" · "+r.price:""}</Button>}
   {onRequestChanges&&<Button type="button" variant="outline" onClick={()=>{setLocal("changes");onRequestChanges();}} className={WIDGET_BUTTON}><Icon icon={MessageSquareText} aria-hidden="true"/>{S.approval.changes}</Button>}
  </WidgetActions>}
  {done&&<p role="status" className="flex items-center gap-1.5 type-caption text-fg-secondary"><Icon icon={CircleCheck} size={16} aria-hidden="true" className="size-3.5 text-primary"/>{done==="approved"?S.approval.approved(r.version):S.approval.changesAsked}</p>}
 </section>;
}

/**
 * The quiet record under an approval, and after a foundation's approval one quiet next act: "See page structures" (new;
 * docs/DESIGN_SYSTEM-additions.md: Decided line), until a template is approved.
 */
export function DecidedLine({version,offer,label}:{version:number;offer?:()=>void;/** The design's own version ("D v12"), when the studio sends it. */label?:string}){
 return <p className="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-fg-secondary">
  <span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-3.5 text-primary" aria-hidden="true"/>{S.approval.approved(label??"v"+version)}</span>
  {offer&&<><span aria-hidden="true">·</span><button type="button" onClick={offer}
   className="hit-area rounded-control text-(color:--whoush-primary-ink) underline-offset-4 motion-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{S.pilot.showTemplates}</button></>}
 </p>;
}

/**
 * A choice, approved at once (the owner, 2026-11-22: "when user chooses D it means approval, no need for ready for approval card again"): a compact
 * confirmation with the design's thumbnail (its [⤢][#] on hover), "D v12 · Full Frame" and an Approved pill. No approval to ask for.
 */
export function ApprovedCard({label,name,preview:pv,thumb}:{label:string;name?:string;/** The studio stores the request's preview ({kind,url}); older messages a plain URL. */preview?:string|{kind:"image"|"page";url:string}|null;thumb?:ReactNode}){
 const preview=typeof pv==="string"?{kind:"image" as const,url:pv}:pv&&typeof pv.url==="string"?pv:null;
 return <section aria-label={S.approval.approved(label)} className="whoush-widget flex w-full items-center gap-3 rounded-card p-4 md:max-w-[36rem]">
  <div className="group relative w-28 shrink-0">{thumb}
   {/* eslint-disable-next-line @next/next/no-img-element -- the approved design's preview */}
   {preview?.kind==="page"?<SiteFrame src={preview.url} title={label} className="aspect-16/10"/>
    :preview?<img src={preview.url} alt="" decoding="async" className="block aspect-16/10 w-full rounded-control bg-surface-hover object-cover object-top"/>:<span aria-hidden="true" className="block aspect-16/10 w-full rounded-control bg-surface-hover"/>}
  </div>
  <div className="flex min-w-0 flex-1 flex-col gap-1">
   <p className="truncate type-label text-fg-primary">{label}{name?" · "+name:""}</p>
   <span className="inline-flex w-fit items-center gap-1 rounded-control bg-primary/15 px-2 py-0.5 type-caption font-medium text-(color:--whoush-primary-ink)"><Icon icon={BadgeCheck} size={16} aria-hidden="true" className="size-3.5"/>{S.pilot.approvedPill}</span>
  </div>
 </section>;
}
