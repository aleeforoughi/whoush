"use client";
import {Globe,ImageIcon,Link2Off,LoaderCircle,Maximize2} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {WidgetHeader} from "@/components/qd/widget";
import {withBase} from "@/lib/qd/base";
import {hostOf,type RefBoard,type RefPick} from "@/lib/qd/ref-board";
import {S} from "@/lib/qd/strings";

/**
 * A research board in the chat (Qooe Research): the pictures found for what the person asked, or the answer to their question. Owner, 2026-12-14:
 * no numbers, no choices ("remove the choose button, Movix finds the best and understands, unless the user in chat says it's wrong"), tiles clean
 * and aligned with no empty space, and no dropdown-like "where these came from": each picture carries its source in one quiet line under it.
 * Movix keeps the best ones itself; the person corrects it in the chat. Same card in every Qooe service.
 */
export function RefBoardCard({board:cur,onView}:{board:RefBoard;
 /** Opens a picture full screen. */onView?:(p:RefPick)=>void}){
 const picks=cur.picks??[],facts=Boolean(cur.findings?.length||cur.answer),working=cur.state==="working";
 const title=facts?S.refBoard.facts:S.refBoard.images(cur.kind);
 // One picture fills the row; an odd count lets the first one span both columns, so the grid never leaves a hole.
 const cols=picks.length===1?"grid-cols-1":"grid-cols-2";
 return <section aria-label={title+": "+cur.what} aria-busy={working||undefined} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  <WidgetHeader icon={facts?Globe:ImageIcon} title={title}/>
  <p className="type-body text-fg-secondary">{cur.what}</p>
  {working&&<p role="status" className="flex items-center gap-2 type-body text-fg-secondary"><Icon icon={LoaderCircle} size={20} aria-hidden="true" className="animate-spin motion-reduce:animate-none"/>{S.refBoard.working}</p>}
  {cur.answer&&<p className="type-body text-fg">{cur.answer}</p>}
  {!working&&!facts&&!picks.length&&<p className="type-body text-fg-secondary">{cur.error||S.refBoard.none}</p>}

  {picks.length>0&&<ul className={"grid gap-2 "+cols}>{picks.map((p,i)=>{const wide=picks.length>1&&picks.length%2===1&&i===0;
   return <li key={p.id} className={"flex min-w-0 flex-col gap-1.5 "+(wide?"col-span-2":"")}>
    <button type="button" onClick={()=>onView?.(p)} disabled={!onView} aria-label={S.refBoard.open+": "+(p.note||cur.what)}
     className="group relative block w-full overflow-hidden rounded-control bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
     style={{aspectRatio:wide?"16/9":"4/3"}}>
     {/* eslint-disable-next-line @next/next/no-img-element */}
     <img src={withBase(p.crop)} alt={p.note||cur.what} loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"/>
     {onView&&<span aria-hidden="true" className="absolute end-2 top-2 flex size-8 items-center justify-center rounded-control bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Icon icon={Maximize2} size={16}/></span>}
    </button>
    <Source p={p}/>
   </li>;})}</ul>}

  {cur.savedTo&&<p role="status" className="type-body-sm text-fg-secondary">{S.refBoard.saved(cur.savedTo)}</p>}

  {cur.findings&&cur.findings.length>0&&<ul className="flex flex-col gap-3">{cur.findings.map((f,i)=><li key={i} className="flex flex-col gap-1 type-body">
   <span className="text-fg">{f.claim}</span>
   <span className="flex flex-wrap gap-x-3 gap-y-1 type-caption">{f.sources.map(s=>{const dead=!s.live||s.live>=400&&s.live!==403;
    return <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" title={dead?S.refBoard.dead:s.url} className="inline-flex items-center gap-1 text-fg-tertiary underline-offset-2 hover:text-fg hover:underline">
     {dead&&<Icon icon={Link2Off} size={16} aria-label={S.refBoard.dead}/>}{hostOf(s.url)}</a>;})}</span>
  </li>)}</ul>}
 </section>;
}

/** Where a picture came from, in one quiet line: its site (a link) and its licence. */
function Source({p}:{p:RefPick}){
 const host=hostOf(p.page),lic=p.source==="web"?S.refBoard.unknown:S.refBoard.licence(p.licence??"");
 return <p className="flex min-w-0 items-baseline gap-1.5 type-caption text-fg-tertiary" title={lic}>
  {p.page?<a href={p.page} target="_blank" rel="noopener noreferrer" className="truncate underline-offset-2 hover:text-fg hover:underline">{host||S.refBoard.source}</a>:null}
  {p.page&&<span aria-hidden="true">·</span>}
  <span className="truncate">{p.source==="web"?S.refBoard.licence(""):lic}</span>
 </p>;
}
