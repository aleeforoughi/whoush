"use client";
import {S} from "@/lib/qd/strings";

export type Reaction={emoji:string;by:"user"|"qooler"};
/** One chip per emoji with who reacted. */
export function groupReactions(list?:readonly Reaction[]):{emoji:string;user:boolean;qooler:boolean}[]{
 const out:{emoji:string;user:boolean;qooler:boolean}[]=[];
 for(const r of list??[]){let g=out.find(x=>x.emoji===r.emoji);if(!g){g={emoji:r.emoji,user:false,qooler:false};out.push(g);}if(r.by==="user")g.user=true;else g.qooler=true;}
 return out;
}
/** Toggles one person's reaction (Whoush's toggleReaction). */
export function toggleReaction(list:readonly Reaction[]|undefined,emoji:string,by:Reaction["by"]):Reaction[]{
 const all=list??[];
 return all.some(r=>r.emoji===emoji&&r.by===by)?all.filter(r=>!(r.emoji===emoji&&r.by===by)):[...all,{emoji,by}];
}

/**
 * Slack-style reactions under a message (Whoush's MessageReactions): one chip per emoji with who reacted ("you", "Qooler" or both). The chip with your
 * reaction is highlighted and toggles it off; a chip with only Qooler's reaction adds yours.
 */
export function MessageReactions({reactions,onToggle}:{reactions?:readonly Reaction[];onToggle:(emoji:string)=>void}){
 const groups=groupReactions(reactions);
 if(!groups.length)return null;
 return <ul aria-label={S.reactions.label} className="flex flex-wrap gap-1">
  {groups.map(g=>{
   const who=[g.user?S.reactions.you:"",g.qooler?S.reactions.qooler:""].filter(Boolean).join(S.reactions.and);
   return <li key={g.emoji}>
    <button type="button" onClick={()=>onToggle(g.emoji)} aria-pressed={g.user} aria-label={S.reactions.from(g.emoji,who)} title={who}
     className={"flex h-7 items-center gap-1 rounded-control border px-2 type-caption motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(g.user?"border-primary bg-surface-selected text-fg-primary":"border-line-secondary bg-surface-subtle text-fg-secondary hover:bg-surface-hover")}>
     <span className="text-base leading-none">{g.emoji}</span>{g.user&&g.qooler?<span>2</span>:null}
    </button>
   </li>;
  })}
 </ul>;
}
