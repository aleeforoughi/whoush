"use client";
import {CircleCheck,CircleHelp,MessageCircle,Sparkles,Star} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {WIDGET_BUTTON,WidgetActions,WidgetHeader} from "@/components/qd/widget";
import type {QuestionChoice} from "@/lib/qd/api";
import {S} from "@/lib/qd/strings";

export const NEEDS_INPUT=S.widget.needsYou;

/** The flashing "Needs your answer" badge of a widget that waits (Whoush's AgentQuestion: a gentle pulse; still under reduced motion). */
export function NeedsYouBadge(){
 // On a phone it is a dot (its words stay for screen readers), so the widget's name in the same row shows whole.
 return <span title={NEEDS_INPUT} className="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-control bg-primary px-2.5 py-0.5 type-caption font-medium text-primary-foreground animate-pulse motion-reduce:animate-none max-sm:size-3 max-sm:rounded-full max-sm:p-0">
  <span aria-hidden="true" className="size-1.5 rounded-full bg-current max-sm:hidden"/><span className="max-sm:sr-only">{NEEDS_INPUT}</span>
 </span>;
}

/**
 * Qooler's question, always the last item of its message so it is not missed (Whoush's AgentQuestion). The front desk's lead line, the question, then the
 * one-tap answers: each sends its `send` as the person's message, shown in the conversation as its `label`. While it waits (`waiting`: nothing has been
 * sent since and nothing is running) it is highlighted with the flashing badge; once answered the buttons go and it stays as a quiet record.
 * `recommended` marks the answer Qooler would pick (it comes first, as the primary button); `onDecide` adds "Or I'll decide" (Qooler's house rule: every
 * question carries a default the person can hand back).
 */
export function QuestionCard({lead,question,choices,recommended,waiting,onChoose,onDecide,onAnswer,answeredWith}:{lead?:string;question:string;choices?:readonly QuestionChoice[];
 /** The `label` of the recommended choice. */recommended?:string;waiting:boolean;onChoose?:(c:QuestionChoice)=>void;
 /** "Or I'll decide": hands the choice back to Qooler. */onDecide?:()=>void;/** No choices: moves focus to the message field. */onAnswer?:()=>void;
 /** The label the person picked, once answered. */answeredWith?:string}){
 const list=[...(choices??[])].sort((a,b)=>(b.label===recommended?1:0)-(a.label===recommended?1:0));
 return <div role={waiting?"status":undefined} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  <WidgetHeader icon={CircleHelp} title={S.question.title} tone={waiting?"attention":"neutral"}>{waiting&&<NeedsYouBadge/>}</WidgetHeader>
  {lead&&<p className="whitespace-pre-wrap break-words type-body-sm text-fg-secondary">{lead}</p>}
  <p className="whitespace-pre-wrap break-words type-body-sm text-fg-primary">{question}</p>
  {waiting&&list.length>0&&onChoose&&<div role="group" aria-label={question} className="flex flex-col gap-2">
   <WidgetActions>
    {list.map(c=>{const rec=c.label===recommended;
     return <Button key={c.label} type="button" variant={rec?"default":"secondary"} onClick={()=>onChoose(c)} className={WIDGET_BUTTON}>
      <Icon icon={rec?Star:Sparkles} aria-hidden="true"/>{c.label}{rec&&<span className="sr-only"> ({S.question.recommended})</span>}
     </Button>;})}
   </WidgetActions>
   {recommended&&<p className="flex items-center gap-1.5 type-caption text-fg-secondary"><Icon icon={Star} size={16} aria-hidden="true" className="size-3.5 text-primary"/>{S.question.recommended}: {recommended}</p>}
  </div>}
  {waiting&&onDecide&&<Button type="button" variant="ghost" onClick={onDecide} className="self-start">{S.question.decide}</Button>}
  {waiting&&!list.length&&onAnswer&&<WidgetActions>
   <Button type="button" variant="outline" onClick={onAnswer} className={WIDGET_BUTTON}><Icon icon={MessageCircle} aria-hidden="true"/>{S.widget.answer}</Button>
  </WidgetActions>}
  {!waiting&&answeredWith&&<p className="flex items-center gap-1.5 type-caption text-fg-secondary"><Icon icon={CircleCheck} size={16} aria-hidden="true" className="size-3.5 text-primary"/>{S.question.answered(answeredWith)}</p>}
 </div>;
}
