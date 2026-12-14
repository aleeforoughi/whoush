"use client";
import {Sparkles} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";

/**
 * The empty chat (Whoush's ChatEmpty): the welcome line and its subtitle with a flat, outline-only illustration, neutral, centred in the chat area. It is
 * the empty view only: it goes away when the first message is sent, and nothing of it stays fixed on top. Qooler's seed adds a few starters under it
 * (docs/DESIGN_SYSTEM-additions.md: Starters), each sent as the person's first message.
 */
export const EMPTY_TITLE=S.empty.title;
export const EMPTY_SUBTITLE=S.empty.subtitle;

/**
 * A photo frame, a video frame and a chat bubble, outline only (one stroke width, round joins), in the current text colour, on Whoush's gentle loop:
 * the frames float slowly out of step, the chat's lines write themselves, the sun glows and the sparkles twinkle (app/globals.css, `whoush-empty-*`).
 * Still with reduced motion.
 */
function EmptyIllustration({className}:{className?:string}){
 return <svg viewBox="0 0 200 110" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={"whoush-empty "+(className??"")}>
  <g className="whoush-empty-float">
   <rect x="58" y="22" width="84" height="64" rx="8"/>
   <circle cx="120" cy="40" r="6" className="whoush-empty-glow"/>
   <path d="M64 78 88 54l16 16 10-10 22 18"/>
  </g>
  <g className="whoush-empty-float whoush-empty-late">
   <rect x="8" y="54" width="42" height="32" rx="6"/>
   <path d="M25 64v12l10-6z" className="whoush-empty-pulse"/>
  </g>
  <g className="whoush-empty-float whoush-empty-later">
   <path d="M156 66h32a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6h-16l-9 8v-8h-7a6 6 0 0 1-6-6V72a6 6 0 0 1 6-6z"/>
   <path d="M160 77h24" pathLength={1} className="whoush-empty-write"/>
   <path d="M160 85h14" pathLength={1} className="whoush-empty-write whoush-empty-write-2"/>
  </g>
  <path d="M30 24v10M25 29h10" className="whoush-empty-twinkle"/>
  <path d="M172 30v8M168 34h8" className="whoush-empty-twinkle whoush-empty-late"/>
 </svg>;
}

export function ChatEmpty({onStarter,disabled}:{onStarter?:(text:string)=>void;disabled?:boolean}){
 return <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
  <EmptyIllustration className="h-auto w-40 text-fg-tertiary"/>
  <div className="flex max-w-md flex-col gap-1.5">
   <h2 className="type-title text-fg-primary">{EMPTY_TITLE}</h2>
   <p className="type-body-sm text-fg-secondary">{EMPTY_SUBTITLE}</p>
  </div>
  {onStarter&&<div role="group" aria-label={S.empty.starters} className="flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-2">
   {S.empty.starterList.map(s=><Button key={s} type="button" size="sm" variant="secondary" disabled={disabled} onClick={()=>onStarter(s)} className="h-auto min-h-control w-full justify-start whitespace-normal py-2.5 text-start sm:w-auto sm:max-w-full">
    <Icon icon={Sparkles} aria-hidden="true"/>{s}</Button>)}
  </div>}
 </div>;
}
