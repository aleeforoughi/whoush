"use client";
import {Sparkles} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import type {QuestionChoice} from "@/lib/qd/api";
import {S} from "@/lib/qd/strings";

/**
 * One-tap next steps under a quick reply, in Whoush's suggestion row (components/studio.tsx there: the safe ideas under a reply, each a small secondary
 * button with a sparkle, wrapping). Nothing is being asked, so it is not a question card. A tap sends the step as the person's message, shown as its label.
 */
export function SuggestionChips({choices,onPick,disabled}:{choices:readonly QuestionChoice[];onPick:(c:QuestionChoice)=>void;disabled?:boolean}){
 if(!choices.length)return null;
 return <div role="group" aria-label={S.suggest.label} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-2">
  {choices.map(c=><Button key={c.label} type="button" size="sm" variant="secondary" disabled={disabled} onClick={()=>onPick(c)} title={c.send} className="h-auto w-full justify-start whitespace-normal py-2.5 text-start sm:w-auto"><Icon icon={Sparkles} aria-hidden="true"/>{c.label}</Button>)}
 </div>;
}
