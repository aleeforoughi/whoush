"use client";
import {CircleAlert,X} from "lucide-react";
import {Alert,AlertDescription,Button,Icon} from "@aleeforoughi/feather-react";
import {MAX_ATTACHMENTS} from "@/lib/qd/attachments";
import {S} from "@/lib/qd/strings";

export type AttachmentProblem={key:string;name:string;message:string};

/**
 * Above the chat input (Whoush's AttachmentTray): per-file problems, a running count and the note on where files go. The files themselves are cards inside
 * the input (components/attachment-card.tsx).
 */
export function AttachmentTray({count,problems,reading,onDismiss}:{count:number;problems:AttachmentProblem[];reading:boolean;onDismiss:(key:string)=>void}){
 if(!count&&!problems.length&&!reading)return null;
 return <div className="scrollbar-right flex max-h-[45dvh] flex-col gap-2 overflow-y-auto">
  {problems.map(p=><Alert key={p.key} variant="destructive" role="alert" className="flex items-center gap-2">
   <Icon icon={CircleAlert} aria-hidden="true"/>
   <AlertDescription className="min-w-0 flex-1 break-words"><bdi>{p.name}</bdi>: {p.message}</AlertDescription>
   <Button type="button" variant="ghost" size="icon" onClick={()=>onDismiss(p.key)} aria-label={S.attach.dismiss(p.name)}><Icon icon={X} aria-hidden="true"/></Button>
  </Alert>)}
  <p className="type-caption text-fg-secondary">
   {count>0&&<span>{S.attach.count(count,MAX_ATTACHMENTS)}</span>}
   {reading&&<span role="status">{count>0?" · ":""}{S.attach.reading}</span>}
  </p>
  {count>0&&<p className="type-caption text-fg-secondary">{S.attach.note}</p>}
 </div>;
}
