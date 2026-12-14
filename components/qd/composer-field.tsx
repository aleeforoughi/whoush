"use client";
import {useEffect,useId,useImperativeHandle,useLayoutEffect,useRef,useState,type ClipboardEvent,type ReactNode,type RefObject} from "react";
import {enterAction,isTouchOnly} from "@/lib/qd/composer-keys";
import {RefList,RefPopup,aboveComposer,useRefs} from "@/components/qd/refs";
import {hashQuery,insertTagAt,pickTag,refGroups,refOrder,refTokens,type RefItem} from "@/lib/qd/refs";
import {S} from "@/lib/qd/strings";

export type ComposerHandle={focus:()=>void;/** Inserts text at the caret, or at the end when the field is not focused. */insertText:(text:string)=>void;
 /** A "#" reference at the caret (or where the caret last was), with the spaces it needs; focuses the field and never sends. */insertTag:(tag:string)=>void};

/**
 * The prompt field, from Whoush's MentionTextarea: the same frame (one input: the container owns the border, radius and focus ring), the upload cards inside
 * it above the text (`top`), `startAction` (the «+» menu) and `endAction` (send) pinned to the bottom corners with the text reserving both, and Whoush's keys:
 * Enter sends, Shift+Enter starts a new line, Ctrl/Cmd+Enter sends, a touch keyboard's Enter adds a line (lib/composer-keys.ts). On a phone the buttons sit
 * in a toolbar row under the text; `compact` slides that row away while the chat scrolls back. Whoush's `#` mention picker is not ported: Qooler's files
 * travel as cards, not tags. The field is a plain textarea that grows with its text up to 10rem.
 * "#" references (lib/refs.ts): typing "#" opens the references list under the caret (filtered as they type, arrows and Enter pick, Esc closes) and a
 * picked "#tag" reads as a chip: a layer behind the transparent-backed textarea mirrors its text and tints each tag, so the text stays plain.
 */
export function ComposerField({id,value,onValueChange,handleRef,startAction,endAction,top,onSubmitShortcut,onPaste,placeholder,maxLength,labelledBy,describedBy,startPad="sm:ps-14",endPad="sm:pe-14",compact=false}:{
 id?:string;value:string;onValueChange:(v:string)=>void;handleRef?:RefObject<ComposerHandle|null>;startAction?:ReactNode;endAction?:ReactNode;top?:ReactNode;
 onSubmitShortcut?:()=>void;onPaste?:(e:ClipboardEvent<HTMLTextAreaElement>)=>void;placeholder?:string;maxLength?:number;labelledBy?:string;describedBy?:string;
 /** Inline padding reserved for the pinned actions from `sm` up, written out by the caller so Tailwind finds it. */startPad?:string;endPad?:string;compact?:boolean}){
 const el=useRef<HTMLTextAreaElement>(null),mirror=useRef<HTMLDivElement>(null),caretMark=useRef<HTMLSpanElement>(null),lastCaret=useRef<number|null>(null);
 const refs=useRefs(),listId=useId();
 /** The "#query" at the caret while the list is open, the items for it, the highlighted one, and where the caret is (for the list's place). */
 const [hash,setHash]=useState<{start:number;query:string;caret:number}|null>(null),[items,setItems]=useState<readonly RefItem[]>([]),[active,setActive]=useState(0);
 const [closedAt,setClosedAt]=useState<number|null>(null),[at,setAt]=useState<{x:number;y:number}|null>(null);
 const flat=hash?refOrder(refGroups(items,hash.query)):[];
 const readCaret=()=>{const t=el.current;if(!t)return;lastCaret.current=t.selectionStart;
  const q=refs?hashQuery(t.value,t.selectionStart):null;
  setHash(h=>{const next=q&&q.start!==closedAt?{...q,caret:t.selectionStart}:null;if(next&&h?.query!==next.query)setActive(0);return next;});if(!q)setClosedAt(null);};
 useEffect(()=>{if(!refs||!hash)return;let alive=true;const id=window.setTimeout(()=>{refs.load(hash.query).then(x=>{if(alive)setItems(x);}).catch(()=>{if(alive)setItems(refs.items);});},hash.query?120:0);
  return()=>{alive=false;window.clearTimeout(id);};},[refs,hash?.query,hash]);
 // The list sits just above the caret's line, from the mirror's caret mark (the textarea's own geometry, wrapped lines included).
 // The popup is anchored to the caret (a virtual element from the mirror's caret mark) and placed by Base UI, in a portal: nothing clips it.
 useLayoutEffect(()=>{const m=caretMark.current,t=el.current;if(!hash||!m||!t){setAt(null);return;}const r=t.getBoundingClientRect();
  setAt({x:r.left+m.offsetLeft,y:r.top+m.offsetTop-t.scrollTop});},[hash,value]);
 // Above the caret, and never lower than the composer's own top (the floating bar would cover the list's last rows).
 const anchor=at?{getBoundingClientRect:()=>aboveComposer(DOMRect.fromRect({x:at.x,y:at.y,width:1,height:1}))}:null;
 const pick=(x:RefItem)=>{const t=el.current;if(!t||!hash)return;const r=pickTag(value,hash.start,hash.caret,x.tag);onValueChange(r.text);setHash(null);
  requestAnimationFrame(()=>{t.focus();t.selectionStart=t.selectionEnd=r.caret;lastCaret.current=r.caret;});};
 useImperativeHandle(handleRef,()=>({
  focus:()=>el.current?.focus(),
  insertTag:(tag:string)=>{
   const t=el.current;if(!t)return;
   const r=insertTagAt(value,document.activeElement===t?t.selectionStart:lastCaret.current??value.length,tag);
   if(maxLength&&r.text.length>maxLength)return;
   onValueChange(r.text);t.focus();requestAnimationFrame(()=>{t.selectionStart=t.selectionEnd=r.caret;lastCaret.current=r.caret;});
  },
  insertText:(text:string)=>{
   const t=el.current;if(!t)return;
   const at=document.activeElement===t?t.selectionStart:value.length,next=value.slice(0,at)+text+value.slice(at);
   if(maxLength&&next.length>maxLength)return;
   onValueChange(next);t.focus();requestAnimationFrame(()=>{t.selectionStart=t.selectionEnd=at+text.length;});
  }
 }));
 const pads=(compact?"max-sm:pb-control ":"max-sm:pb-12 ")+"transition-[padding] duration-300 ease-out motion-reduce:transition-none "+(startAction?startPad+" ":"")+(endAction?endPad:"");
 const tools=" transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none "+(compact?"max-sm:pointer-events-none max-sm:translate-y-full max-sm:opacity-0":"");
 return <div className="relative">
  <div className="relative rounded-control border border-line-primary bg-surface-base/45 motion-state has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-ring">
   {startAction&&<div className={"absolute bottom-1 start-1 z-10"+tools} aria-hidden={compact||undefined}>{startAction}</div>}
   {endAction&&<div className={"absolute bottom-1 end-1 z-10"+tools}>{endAction}</div>}
   {top&&<div className="px-2 pt-2">{top}</div>}
   <div className="relative">
   {/* The chips: the same text, same box and wrapping as the field, transparent but for each tag's tint; it scrolls with the field. */}
   {refs&&<div ref={mirror} aria-hidden="true" dir="auto" className={"pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-control py-control type-body text-transparent "+pads}>
    {hash?<>{value.slice(0,hash.caret)}<span ref={caretMark}/>{value.slice(hash.caret)}</>:refTokens(value).map((k,i)=>k.tag?<mark key={i} className="rounded-control bg-primary/18 text-transparent shadow-[0_0_0_2px_color-mix(in_oklab,var(--primary)_18%,transparent)]">{k.text}</mark>:<span key={i}>{k.text}</span>)}{"\u200b"}
   </div>}
   <textarea ref={el} id={id} value={value} rows={1} maxLength={maxLength} placeholder={placeholder} aria-labelledby={labelledBy} aria-describedby={describedBy}
    onChange={e=>{onValueChange(e.target.value);queueMicrotask(readCaret);}} onPaste={onPaste} dir="auto" onSelect={readCaret} onClick={readCaret} onBlur={()=>{lastCaret.current=el.current?.selectionStart??null;window.setTimeout(()=>setHash(null),120);}}
    onScroll={e=>{if(mirror.current)mirror.current.scrollTop=e.currentTarget.scrollTop;}}
    {...(hash?{role:"combobox","aria-expanded":true,"aria-controls":listId,"aria-autocomplete":"list" as const,...(flat.length?{"aria-activedescendant":listId+"-"+Math.min(active,flat.length-1)}:{})}:{})}
    onKeyDown={e=>{
     if(e.nativeEvent.isComposing)return;
     // The references list: arrows move, Enter or Tab picks, Esc closes it (the "#" stays as text).
     if(hash){
      if(e.key==="ArrowDown"&&flat.length){e.preventDefault();setActive(a=>(a+1)%flat.length);return;}
      if(e.key==="ArrowUp"&&flat.length){e.preventDefault();setActive(a=>(a-1+flat.length)%flat.length);return;}
      if((e.key==="Enter"||e.key==="Tab")&&flat.length&&!e.shiftKey){e.preventDefault();pick(flat[Math.min(active,flat.length-1)]);return;}
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setClosedAt(hash.start);setHash(null);return;}
     }
     if(onSubmitShortcut&&enterAction({key:e.key,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,altKey:e.altKey,isComposing:e.nativeEvent.isComposing},isTouchOnly())==="send"){e.preventDefault();onSubmitShortcut();}
    }}
    className={"relative block max-h-40 min-h-13 w-full resize-none overflow-y-auto border-0 bg-transparent px-control py-control type-body text-fg-primary outline-hidden field-sizing-content placeholder:text-fg-tertiary "+pads}/>
   {refs&&<RefPopup open={Boolean(hash&&anchor)} onOpenChange={o=>{if(!o&&hash){setClosedAt(hash.start);setHash(null);}}} anchor={anchor} keepFocus>
    {hash&&<RefList id={listId} items={items.length?items:refs.items} query={hash.query} active={Math.min(active,Math.max(0,flat.length-1))} onPick={pick} onHover={setActive}/>}
   </RefPopup>}
   <p className="sr-only" aria-live="polite">{hash?S.refs.count(flat.length):""}</p>
   </div>
  </div>
 </div>;
}
