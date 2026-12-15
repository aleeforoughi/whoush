"use client";
import {CirclePause,Play,RotateCw} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {WIDGET_BUTTON,WidgetActions,WidgetHeader} from "@/components/qd/widget";
import {S} from "@/lib/qd/strings";

/**
 * A turn that was stopped or went wrong (studio/server.py's stop note): what happened and what was kept, in the studio's own words, and one Carry on
 * button that sends the studio's resume request (the conversation shows "Carry on"). Built on Whoush's widget anatomy (title row, content, full-width
 * action); new to the system, see docs/DESIGN_SYSTEM-additions.md. Once anything else is sent, the button goes and the note stays as a record.
 */
export function StopNoteCard({text,onCarryOn,busy,answered}:{text:string;onCarryOn?:()=>void;busy?:boolean;/** Something was sent since: no button. */answered?:boolean}){
 const waiting=!answered&&Boolean(onCarryOn);
 return <section aria-label={S.stopnote.title} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  <WidgetHeader icon={CirclePause} title={S.stopnote.title} tone={waiting?"attention":"neutral"}/>
  <p className="whitespace-pre-wrap break-words type-body-sm text-fg-primary">{text}</p>
  {waiting&&<WidgetActions>
   <Button type="button" onClick={onCarryOn} disabled={busy} className={WIDGET_BUTTON}><Icon icon={Play} aria-hidden="true"/>{S.stopnote.carryOn}</Button>
  </WidgetActions>}
 </section>;
}

/**
 * A job that ended `failed`: nothing more will happen, so it says so, calmly and without red ("I couldn't finish that one."), with one Try again
 * that resends the same request. The person must act here, so this is the one failure the conversation shows. Once anything else is sent, the
 * button goes and the line stays as a record. Same widget anatomy as the stop note; see docs/DESIGN_SYSTEM-additions.md.
 */
export function FailedCard({onTryAgain,busy,answered}:{onTryAgain?:()=>void;busy?:boolean;/** Something was sent since: no button. */answered?:boolean}){
 const waiting=!answered&&Boolean(onTryAgain);
 return <section aria-label={S.calm.failed} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  <WidgetHeader icon={RotateCw} title={S.calm.failed} tone={waiting?"attention":"neutral"}/>
  {waiting&&<WidgetActions>
   <Button type="button" onClick={onTryAgain} disabled={busy} className={WIDGET_BUTTON}><Icon icon={RotateCw} aria-hidden="true"/>{S.calm.tryAgain}</Button>
  </WidgetActions>}
 </section>;
}
