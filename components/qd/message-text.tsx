"use client";
import type {ReactNode} from "react";
import ReactMarkdown,{type Components} from "react-markdown";
import remarkGfm from "remark-gfm";
import {ListChecks} from "lucide-react";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger,Icon} from "@aleeforoughi/feather-react";
import {TypeOut} from "@/components/qd/type-out";
import {splitReply} from "@/lib/qd/stages";
import {S} from "@/lib/qd/strings";
import {withBase} from "@/lib/qd/base";

/** A message the person sent: their own words, line breaks kept (Whoush's MessageText, without its # badges: Qooler's files travel as cards). */
export function MessageText({text}:{text:string}){
 return <span className="whitespace-pre-wrap break-words">{text}</span>;
}

/**
 * Qooler's replies are markdown (the studio's result). Rendered with Feather's type roles and tokens only, in the chat's reading size: no raw HTML (react-
 * markdown escapes it), links open in a new tab. docs/DESIGN_SYSTEM-additions.md: Reply markdown.
 */
const MD:Components={
 p:({children})=><p className="type-body-sm text-fg-primary">{children}</p>,
 h1:({children})=><h3 className="type-title text-fg-primary">{children}</h3>,
 h2:({children})=><h3 className="type-label text-fg-primary">{children}</h3>,
 h3:({children})=><h4 className="type-label text-fg-primary">{children}</h4>,
 h4:({children})=><h4 className="type-label text-fg-secondary">{children}</h4>,
 ul:({children})=><ul className="flex list-disc flex-col gap-1 ps-5 type-body-sm text-fg-primary marker:text-fg-secondary">{children}</ul>,
 ol:({children})=><ol className="flex list-decimal flex-col gap-1 ps-5 type-body-sm text-fg-primary marker:text-fg-secondary">{children}</ol>,
 li:({children})=><li className="break-words">{children}</li>,
 strong:({children})=><strong className="font-semibold text-fg-primary">{children}</strong>,
 a:({href,children})=><a href={typeof href==="string"?withBase(href):href} target="_blank" rel="noreferrer noopener" className="text-(color:--whoush-primary-ink) underline underline-offset-4 motion-hover hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{children}</a>,
 code:({children,className})=>className
  ?<code className={className}>{children}</code>
  :<code className="rounded-control bg-surface-subtle px-1 py-0.5 font-mono text-[0.9em] text-fg-primary">{children}</code>,
 pre:({children})=><pre className="scrollbar-right overflow-x-auto rounded-control bg-surface-subtle p-3 font-mono type-caption text-fg-primary">{children}</pre>,
 blockquote:({children})=><blockquote className="border-s-2 border-line-primary ps-3 text-fg-secondary">{children}</blockquote>,
 hr:()=><hr className="border-line-tertiary"/>,
 table:({children})=><div className="scrollbar-right overflow-x-auto"><table className="w-full border-collapse type-caption text-fg-primary">{children}</table></div>,
 th:({children})=><th className="border-b border-line-secondary px-2 py-1.5 text-start type-label text-fg-secondary">{children}</th>,
 td:({children})=><td className="border-b border-line-tertiary px-2 py-1.5 align-top">{children}</td>
};
export function Markdown({text}:{text:string}){
 return <div className="flex min-w-0 flex-col gap-3"><ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>{text}</ReactMarkdown></div>;
}

/**
 * A reply as part of the conversation: the short message above the studio's `---` line, typed in when it is new, then the rest folded under "Details"
 * (Whoush's PlanStory pattern: the summary shows, the details are a tap away in one collapsed accordion).
 */
export function ReplyText({text,animate=false,after}:{text:string;animate?:boolean;/** Shown between the message and the details (a card). */after?:ReactNode}){
 const {lead,details}=splitReply(text);
 return <div className="flex flex-col gap-3">
  <div className="break-words"><span className="sr-only">{S.chat.qooler}</span><TypeOut text={lead} animate={animate} render={t=><Markdown text={t}/>}/></div>
  {after}
  {details&&<Accordion>
   <AccordionItem value="details" className="border-b-0">
    <AccordionTrigger className="rounded-card px-3 py-2.5 hover:no-underline hover:bg-surface-hover aria-expanded:bg-surface-selected aria-expanded:hover:bg-surface-selected">
     <span className="flex items-center gap-2"><Icon icon={ListChecks} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="type-label">{S.progress.details}</span></span>
    </AccordionTrigger>
    <AccordionContent><div className="pt-3"><Markdown text={details}/></div></AccordionContent>
   </AccordionItem>
  </Accordion>}
 </div>;
}
