"use client";
import {useId,useRef,useState,type KeyboardEvent,type ReactNode} from "react";
import {Blend,Check,ChevronDown,ChevronRight,CircleCheck,Eye,LayoutTemplate,Layers,Plus,Lightbulb,ListOrdered,MessageSquareText,SquarePen,Monitor,Palette,RefreshCw,Send,Smartphone,Sparkles,Type as TypeIcon} from "lucide-react";
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger,Badge,Button,Icon,Tradeoff} from "@aleeforoughi/feather-react";
import {SiteFrame} from "@/components/qd/preview-card";
import {VersionMenu,type Peek,type VersionsApi} from "@/components/qd/version-menu";
import {initialCard,peerIndexes,versionLabel} from "@/lib/qd/versions";
import type {Route} from "@/lib/qd/pipeline";
import {PopupShell,ThumbActions,useRefs} from "@/components/qd/refs";
import {BrowserPreview,type PreviewTarget} from "@/components/qd/browser-preview";
import {retag} from "@/lib/qd/refs";
import {NeedsYouBadge} from "@/components/qd/question-card";
import {WIDGET_BUTTON,WidgetActions,WidgetHeader} from "@/components/qd/widget";
import {MIX_PARTS_BY_STAGE,checksView,isAddedCard,isTemplate,mixMessage,type MixSelection,type PilotStage} from "@/lib/qd/pilots";
import type {PilotChecks} from "@/lib/qd/api";
import {PagePeek} from "@/components/qd/page-peek";
import {S} from "@/lib/qd/strings";

export type Swatch={name:string;/** Any CSS colour: the pilot's own palette, shown as it is (it is the work, not the interface). */value:string};
export type Pilot={
 id:string;/** "A", "B", "C": the short handle used in the conversation. */letter:string;name:string;
 /** The idea in one line. */idea:string;
 preview:{kind:"image"|"page";url:string};
 palette:Swatch[];
 /** The pilot's type pair and a line set in it. The faces are named; the sample uses them only when the page has them, and falls back to the interface face. */
 type:{display:string;body:string;sample:string};
 /** Why it fits this brand, two or three lines. */rationale:string[];
 tradeoffs:{summary?:string;gains:string[];costs:string[]};
 /** The live specimen page (studio pilots), opened in a new tab; for a template, its skeleton page. */page?:string;
 /** "template": a page structure on the approved foundation; the card then leads with the structure and hides palette and type. */stage?:PilotStage;kind?:string;
 /** A template's sections in order. */structure?:{slot:string;purpose:string}[];/** A template's 390px full-page preview (`preview` is the 1440 one). */phone?:string;
 /** Feather's validator on the pilot's brand file. */checks?:PilotChecks;
 /** The hub's version (for the version menu; never shown), the direction's own count and its label ("D v4"). */version?:number;revision?:number;label?:string;
 /** Its "#" reference ("D-v4"). */tag?:string;
 /** The route it was drawn from (studio/pipeline.py): its hook shows under the name. */route?:Route;
 /** The stored card was older: this is its line's latest version ("v5"), said quietly on the card. */updated?:string};

/** The pilot's palette as Qooe Tunes' swatch strip (.pc .sw): equal bands, each named for screen readers and on hover. */
export function SwatchStrip({palette,size="strip"}:{palette:readonly Swatch[];size?:"strip"|"chips"}){
 if(size==="chips")return <ul className="flex flex-wrap gap-2">{palette.map(s=><li key={s.name+s.value} className="inline-flex h-7 items-center gap-1.5 rounded-control bg-surface-subtle pe-2 ps-1 type-caption text-fg-primary">
  <span aria-hidden="true" className="size-5 rounded-control border border-line-tertiary" style={{backgroundColor:s.value}}/>{s.name}<span className="font-mono text-fg-secondary">{s.value}</span></li>)}</ul>;
 return <ul aria-label={S.pilot.palette} className="flex h-1.5 w-full overflow-hidden rounded-control">{palette.map(s=><li key={s.name+s.value} title={S.pilot.swatch(s.name,s.value)} className="flex-1" style={{backgroundColor:s.value}}><span className="sr-only">{S.pilot.swatch(s.name,s.value)}</span></li>)}</ul>;
}

/** The pilot's type: the display face's sample line large, then the pair named. */
export function TypeSample({type}:{type:Pilot["type"]}){
 return <div className="flex flex-col gap-1 rounded-control bg-surface-subtle p-3">
  <p className="type-heading-2 break-words text-fg-primary" style={{fontFamily:"\""+type.display+"\", var(--brand-font-display)"}}>{type.sample}</p>
  <p className="type-caption text-fg-secondary">{type.display} · {type.body}</p>
 </div>;
}

/** A section of the pilot: an icon and a title, then its content (Whoush's PlanStory Section). */
function Section({icon,title,children}:{icon:typeof Sparkles;title:string;children:ReactNode}){
 return <section className="flex flex-col gap-2">
  <h4 className="flex items-center gap-2 type-label text-fg-primary"><Icon icon={icon} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/>{title}</h4>
  {children}
 </section>;
}

/**
 * The pilot's brand-file check (Feather's validator: schema and WCAG contrast). Qooler fixes any problem in the background before the pilot is shown,
 * so this is only ever a quiet line with a tick, or nothing.
 */
export function ChecksLine({checks}:{checks?:PilotChecks}){
 const v=checksView(checks);
 if(!v)return null;
 return <p className="flex items-center gap-1.5 type-caption text-fg-secondary"><Icon icon={CircleCheck} size={16} aria-hidden="true" className="size-3.5 shrink-0 text-primary"/><span className="sr-only">{S.pilot.checksLabel}: </span>{v.summary}</p>;
}

/** A template's sections in order: a compact numbered outline, each slot with its purpose. */
export function StructureOutline({structure}:{structure:readonly {slot:string;purpose:string}[]}){
 return <ol aria-label={S.pilot.structure} className="flex flex-col divide-y divide-line-tertiary rounded-control bg-surface-subtle">
  {structure.map((x,i)=><li key={i+x.slot} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-2 px-3 py-2">
   <span className="font-mono type-caption tabular-nums text-fg-tertiary">{String(i+1).padStart(2,"0")}</span>
   <span className="flex min-w-0 flex-col"><span className="type-label text-fg-primary">{x.slot}</span>{x.purpose&&<span className="type-caption text-fg-secondary">{x.purpose}</span>}</span>
  </li>)}
 </ol>;
}

/**
 * A tall full-page preview (1440 desktop, 390 phone) inside a scrolling frame, so a page several screens long never stretches the chat; a Desktop and
 * Phone toggle switches between them (new; docs/DESIGN_SYSTEM-additions.md: TallPreview).
 */
export function TallPreview({desktop,phone,name}:{desktop:string;phone?:string;name:string}){
 // Mobile first: a structure opens on its phone view when it has one.
 const [view,setView]=useState<"desktop"|"phone">(phone?"phone":"desktop");
 const src=view==="phone"&&phone?phone:desktop,label=view==="phone"?S.pilot.phone:S.pilot.desktop;
 return <div className="flex flex-col gap-2">
  {phone&&<div role="group" aria-label={S.pilot.viewAs} className="inline-flex self-start rounded-control bg-surface-subtle p-0.5">
   {([["phone",Smartphone,S.pilot.phone],["desktop",Monitor,S.pilot.desktop]] as const).map(([v,icon,text])=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}
    className={"flex min-h-8 items-center gap-1.5 rounded-control px-3 type-caption motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(view===v?"bg-surface-selected text-fg-primary":"text-fg-secondary hover:text-fg-primary")}>
    <Icon icon={icon} size={16} aria-hidden="true" className="size-3.5"/>{text}</button>)}
  </div>}
  <div tabIndex={0} aria-label={S.pilot.tallPreview(name,label)} className="scrollbar-right max-h-[28rem] overflow-y-auto overscroll-contain rounded-control bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {/* eslint-disable-next-line @next/next/no-img-element -- the studio's full-page render of the skeleton */}
   <img key={src} src={src} decoding="async" alt={S.pilot.tallPreview(name,label)} className={"mx-auto block h-auto "+(view==="phone"?"w-full max-w-[16rem]":"w-full")}/>
  </div>
 </div>;
}

/** A page template in full: the structure first, then its tall preview, the skeleton link, and the rationale and tradeoffs folded away. No palette or type: all three share the foundation. */
function TemplateCard({pilot:p,chosen,menu,peek,bare,thumb,onPreview}:{pilot:Pilot;chosen?:boolean;menu?:ReactNode;peek?:Peek;bare?:boolean;thumb?:ReactNode;onPreview?:()=>void}){
 return <article aria-label={p.letter+": "+p.name} className="flex flex-col gap-3">
  <div className="flex flex-col gap-1">
   {peek?<p role="status" className="type-caption text-fg-secondary">{S.lineage.viewing(peek.label)}</p>:p.updated&&<p className="type-caption text-fg-secondary">{S.lineage.updated(p.updated)}</p>}
   {!bare&&<div className="flex flex-wrap items-center gap-2">
    <span className="type-caption font-medium uppercase tracking-wide text-fg-secondary">{p.letter}</span>
    <h4 className="type-title text-fg-primary">{p.name}</h4>
    {chosen&&<Badge variant="default"><Icon icon={Check} aria-hidden="true"/>{S.pilot.chosen}</Badge>}
    {p.structure?.length?<span className="type-caption text-fg-secondary">{S.pilot.slots(p.structure.length)}</span>:null}
    {menu}
    {onPreview&&<button type="button" onClick={onPreview} aria-label={S.pilot.previewOf(p.letter+" · "+p.name)}
     className="hit-area ms-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2.5 type-caption font-medium text-fg-primary motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Icon icon={Eye} size={16} aria-hidden="true" className="size-3.5"/>{S.pilot.previewButton}</button>}
   </div>}
   {p.route?.hook&&<p className="truncate type-body-sm text-fg-secondary">{p.route.hook}</p>}
   <p className="type-body-sm text-fg-primary">{p.idea}</p>
  </div>
  {p.structure?.length?<StructureOutline structure={p.structure}/>:null}
  <div className="group relative">{thumb}{p.preview.kind==="image"?<TallPreview desktop={p.preview.url} phone={p.phone} name={p.name}/>:<SiteFrame src={p.preview.url} title={S.pilot.preview(p.name)}/>}</div>
  {p.checks&&<ChecksLine checks={p.checks}/>}
  <Accordion>
   <AccordionItem value="why" className="border-b-0">
    <AccordionTrigger className="rounded-card px-3 py-2.5 hover:no-underline hover:bg-surface-hover aria-expanded:bg-surface-selected aria-expanded:hover:bg-surface-selected">
     <span className="flex items-center gap-2"><Icon icon={Lightbulb} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="type-label">{S.pilot.details}</span></span>
    </AccordionTrigger>
    <AccordionContent><div className="flex flex-col gap-5 pt-3">
     {p.rationale.length>0&&<Section icon={Sparkles} title={S.pilot.why}><ul className="list-disc ps-5 type-body-sm text-fg-primary marker:text-fg-secondary">{p.rationale.map(x=><li key={x}>{x}</li>)}</ul></Section>}
     <Section icon={Blend} title={S.pilot.tradeoffs}><Tradeoff summary={p.tradeoffs.summary} gains={p.tradeoffs.gains} costs={p.tradeoffs.costs}/></Section>
    </div></AccordionContent>
   </AccordionItem>
  </Accordion>
 </article>;
}

/** A card with an earlier version previewed in place: its own preview, page and name (palette and type stay the latest's: the menu is a look back). */
function peeked(p:Pilot,peek?:Peek):Pilot{
 const e=peek?.entry;if(!e)return p;
 const preview=e.preview?{kind:"image" as const,url:e.preview}:e.page?{kind:"page" as const,url:e.page}:p.preview;
 return {...p,preview,...(e.page?{page:e.page}:{}),...(e.name?{name:e.name}:{}),...(e.preview&&isTemplate(p)?{phone:undefined}:{})};
}

/**
 * One design pilot in full: its live preview (a page, laid out at desktop width, or an image), the palette strip, the idea, the type sample, and the
 * rationale and tradeoffs folded under one accordion (Whoush's PlanStory: the summary shows, the details are a tap away), the tradeoffs in Feather's own
 * Tradeoff. Typed props; used inside PilotSet and on its own.
 */
export function PilotCard({pilot:given,chosen,menu,peek,bare=false,thumb,onPreview}:{onPreview?:()=>void;pilot:Pilot;chosen?:boolean;/** The card's version menu. */menu?:ReactNode;/** An earlier version previewed in place. */peek?:Peek;
 /** The preview's thumbnail actions ([⤢][#]). */thumb?:ReactNode;
 /** The widget's header already names it (a widget with one card): no letter and name row. */bare?:boolean}){
 const p=peeked(given,peek);
 if(isTemplate(p))return <TemplateCard pilot={p} chosen={chosen} menu={menu} peek={peek} bare={bare} thumb={thumb} onPreview={onPreview}/>;
 return <article aria-label={p.letter+": "+p.name} className="flex flex-col gap-3">
  <div className="flex flex-col gap-2">
   {peek?<p role="status" className="type-caption text-fg-secondary">{S.lineage.viewing(peek.label)}</p>:p.updated&&<p className="type-caption text-fg-secondary">{S.lineage.updated(p.updated)}</p>}
   <div className="group relative">{thumb}{p.preview.kind==="page"
    ?<SiteFrame src={p.preview.url} title={S.pilot.preview(p.name)}/>
    // eslint-disable-next-line @next/next/no-img-element -- a served pilot preview
    :<img src={p.preview.url} alt={S.pilot.preview(p.name)} decoding="async" className="block aspect-16/10 h-auto w-full rounded-control bg-surface-hover object-cover"/>}</div>
   <SwatchStrip palette={p.palette}/>
  </div>
  <div className="flex flex-col gap-1">
   {!bare&&<div className="flex flex-wrap items-center gap-2">
    <span className="type-caption font-medium uppercase tracking-wide text-fg-secondary">{p.letter}</span>
    <h4 className="type-title text-fg-primary">{p.name}</h4>
    {chosen&&<Badge variant="default"><Icon icon={Check} aria-hidden="true"/>{S.pilot.chosen}</Badge>}
    {menu}
    {onPreview&&<button type="button" onClick={onPreview} aria-label={S.pilot.previewOf(p.letter+" · "+p.name)}
     className="hit-area ms-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2.5 type-caption font-medium text-fg-primary motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Icon icon={Eye} size={16} aria-hidden="true" className="size-3.5"/>{S.pilot.previewButton}</button>}
   </div>}
   {p.route?.hook&&<p className="truncate type-body-sm text-fg-secondary">{p.route.hook}</p>}
   <p className="type-body-sm text-fg-primary">{p.idea}</p>
  </div>
  <TypeSample type={p.type}/>
  <ChecksLine checks={p.checks}/>
  <Accordion>
   <AccordionItem value="why" className="border-b-0">
    <AccordionTrigger className="rounded-card px-3 py-2.5 hover:no-underline hover:bg-surface-hover aria-expanded:bg-surface-selected aria-expanded:hover:bg-surface-selected">
     <span className="flex items-center gap-2"><Icon icon={Lightbulb} size={16} aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><span className="type-label">{S.pilot.details}</span></span>
    </AccordionTrigger>
    <AccordionContent><div className="flex flex-col gap-5 pt-3">
     <Section icon={Sparkles} title={S.pilot.why}><ul className="list-disc ps-5 type-body-sm text-fg-primary marker:text-fg-secondary">{p.rationale.map(x=><li key={x}>{x}</li>)}</ul></Section>
     <Section icon={Palette} title={S.pilot.palette}><SwatchStrip palette={p.palette} size="chips"/></Section>
     <Section icon={TypeIcon} title={S.pilot.type}><p className="type-body-sm text-fg-primary">{p.type.display} · {p.type.body}</p></Section>
     <Section icon={Blend} title={S.pilot.tradeoffs}><Tradeoff summary={p.tradeoffs.summary} gains={p.tradeoffs.gains} costs={p.tradeoffs.costs}/></Section>
    </div></AccordionContent>
   </AccordionItem>
  </Accordion>
 </article>;
}

/**
 * The Mix picker (new; docs/DESIGN_SYSTEM-additions.md): for each part (type, palette, layout) a row of the round's letters as a radio group, so each
 * part is taken from one pilot. It shows the sentence it will send, and sends only a real mix (two pilots or more).
 */
export function MixPicker({pilots,start,stage="foundation",onSend,onCancel}:{pilots:readonly Pilot[];/** The pilot shown when Mix was opened: the first part starts from it, the others from the next pilot. */start:string;
 /** Which parts: a foundation's type, palette and layout, or a template's first screen, section order and navigation. */stage?:PilotStage;onSend:(sel:MixSelection,text:string)=>void;onCancel:()=>void}){
 const parts=MIX_PARTS_BY_STAGE[stage];
 const letters=pilots.map(p=>p.letter),other=letters.find(l=>l!==start)??start;
 const [sel,setSel]=useState<MixSelection>(()=>Object.fromEntries(parts.map((part,i)=>[part,i===0?start:other])));
 const text=mixMessage(sel,S.pilot.mixPartNames,parts);
 const uid=useId();
 return <div className="flex flex-col gap-3 rounded-control bg-surface-subtle p-3">
  <p className="type-label text-fg-primary">{S.pilot.mixTitle}</p>
  {parts.map(part=><div key={part} role="radiogroup" aria-labelledby={uid+part} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
   <span id={uid+part} className="type-caption text-fg-secondary">{S.pilot.mixLabels[part]}</span>
   <div className="flex flex-wrap gap-1">{pilots.map(p=>{const on=sel[part]===p.letter;
    return <button key={p.id} type="button" role="radio" aria-checked={on} aria-label={S.pilot.mixFrom(S.pilot.mixLabels[part],p.letter+", "+p.name)} onClick={()=>setSel(s=>({...s,[part]:p.letter}))}
     className={"flex min-h-control min-w-0 flex-1 basis-24 items-center gap-1.5 rounded-control px-2 type-caption motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(on?"bg-surface-selected text-fg-primary ring-2 ring-inset ring-primary":"text-fg-secondary hover:bg-surface-hover")}>
     <span className="font-medium">{p.letter}</span><span className="min-w-0 truncate">{p.name}</span></button>;})}</div>
  </div>)}
  <p role="status" className="type-caption text-fg-secondary">{text??S.pilot.mixSame}</p>
  <WidgetActions>
   <Button type="button" disabled={!text} onClick={()=>text&&onSend(sel,text)} className={WIDGET_BUTTON}><Icon icon={Send} aria-hidden="true"/>{S.pilot.mixSend}</Button>
   <Button type="button" variant="outline" onClick={onCancel} className={WIDGET_BUTTON}>{S.projects.cancel}</Button>
  </WidgetActions>
 </div>;
}

/**
 * Three distinct design pilots as one widget (new to the system, after Qooe Tunes' pilot cards and pilot switcher, docs/DESIGN_SYSTEM-additions.md):
 * Whoush's widget anatomy around a switcher of three thumbnail tabs (each with the pilot's palette strip; arrow keys move between them) and the selected
 * pilot in full. Actions at the bottom: Choose and Comment act on the shown pilot; Mix opens the picker that takes each part from one pilot; Three more asks
 * as one new direction in the same set. Only an actionable round (`waiting`) has actions and the flashing "Needs your answer" badge; an earlier round shows quietly, its
 * chosen pilot marked.
 */
export function PilotSet({pilots,waiting,chosen,round,busy,added=[],showAll,onChoose,onComment,onMix,onMore,versions,hidden=0,onShowAll,others}:{pilots:readonly Pilot[];waiting:boolean;chosen?:string;
 /** The round asked to show its whole set: every card is a peer. */showAll?:boolean;
 /** A one-design card: the set's directions at their latest, for "Other directions" (it replaces Mix there). */others?:readonly Pilot[];
 /** Each card's version menu (its line, newest first, with Restore). */versions?:VersionsApi;
 /** Directions of the set not shown (a new idea shows alone): "Show all N directions" reveals them in place. */hidden?:number;onShowAll?:()=>void;
 /** Letters this job added to the set: briefly highlighted. */added?:readonly string[];
 /** The set's round: kept with the data, never shown (an internal grouping). */round?:number;/** Choosing is on its way: the actions wait. */busy?:boolean;
 onChoose?:(p:Pilot)=>void;onComment?:(p:Pilot)=>void;onMix?:(text:string,sel:MixSelection)=>void;onMore?:()=>void}){
 const uid=useId(),[shown,setShown]=useState(()=>initialCard(pilots,added,chosen)),[mixing,setMixing]=useState(false),[peek,setPeek]=useState<Peek>(null);
 const refs=useRefs(),[full,setFull]=useState<PreviewTarget|null>(null);
 const tabs=useRef<(HTMLButtonElement|null)[]>([]);
 const [alt,setAlt]=useState<Pilot|null>(null),[othersOpen,setOthersOpen]=useState(false),[setOpen,setSetOpen]=useState(false);
 // Directions made in the same round are peers, shown together with a switcher; only earlier rounds' fold behind "Earlier directions · N".
 const peers=peerIndexes(pilots,added,showAll,chosen),visible=setOpen?pilots.map((_,i)=>i):peers,folded=visible.length<pilots.length;
 const at=visible.includes(shown)?shown:visible[visible.length-1]??0;
 const p=pilots.length===1&&alt?alt:pilots[Math.min(at,pilots.length-1)];
 if(!p)return null;
 const open=waiting&&!chosen,stage:PilotStage=isTemplate(p)?"template":"foundation",one=visible.length===1;
 /** A card's ⤢: its page full screen as Desktop, Tablet and Mobile artboards; a card with only an image opens it in the media viewer. */
 const opener=(x:Pilot,label:string)=>{const shownX=x.id===p.id?peeked(x,peek):x,page=shownX.page??(shownX.preview.kind==="page"?shownX.preview.url:null);
  // Comments pin on that exact version of the design (a revise of it applies them).
  const v=x.id===p.id&&peek?peek.entry.version:x.version,comment=x.kind&&v?{scope:"pilot",kind:x.kind,version:v}:undefined;
  return page?()=>setFull({url:page,title:label+" · "+shownX.name,...(comment?{comment}:{})}):refs?.view?()=>refs.view!({id:"pilot:"+x.id,url:shownX.preview.url,kind:"image",name:label}):undefined;};
 const labelOf=(x:Pilot)=>x.id===p.id&&peek?x.letter+" "+peek.label:x.label??x.letter;
 const tagOf=(x:Pilot)=>x.id===p.id&&x.tag&&peek?.entry.revision?retag(x.tag,peek.entry.revision):x.tag;
 const thumbOf=(x:Pilot)=><ThumbActions tag={tagOf(x)} label={labelOf(x)+" · "+x.name} onOpen={opener(x,labelOf(x))} openId={"pilot:"+x.id}/>;
 const menu=versions&&p.kind&&typeof p.version==="number"?<VersionMenu api={versions} scope="pilot" kind={p.kind} version={p.version} tag={p.tag} name={p.letter} shown={versionLabel({...(p.label?{label:p.label}:{}),...(p.revision?{revision:p.revision}:{}),version:p.version})} peek={peek} onPeek={setPeek} busy={busy}/>:null;
 const onKey=(e:KeyboardEvent<HTMLButtonElement>,i:number)=>{
  // Arrows move among the tabs shown (the peers, or the whole set once opened).
  const k=visible.indexOf(i),m=visible.length,to=e.key==="ArrowRight"?k+1:e.key==="ArrowLeft"?k-1:e.key==="Home"?0:e.key==="End"?m-1:null;
  if(to===null)return;
  e.preventDefault();const n=visible[(to+m)%m];setShown(n);setPeek(null);tabs.current[n]?.focus();
 };
 const setLabel=stage==="template"?S.pilot.templateSet:S.pilot.set;
 return <section aria-label={setLabel} className="whoush-widget flex w-full flex-col gap-4 rounded-card p-4">
  {/* One card: the header says what it is ("D · Full Frame") with its version menu; a set: "Directions" and how many. The round is never shown. */}
  <WidgetHeader icon={stage==="template"?LayoutTemplate:Sparkles} title={one?S.pilot.one(p.letter,p.name):stage==="template"?S.pilot.templatesTitle:S.pilot.title} tone={open?"attention":"neutral"}>
   {one&&opener(p,labelOf(p))&&<button type="button" onClick={opener(p,labelOf(p))} aria-label={S.pilot.previewOf(labelOf(p)+" · "+p.name)}
    className="hit-area inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2.5 type-caption font-medium text-fg-primary motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Icon icon={Eye} size={16} aria-hidden="true" className="size-3.5"/>{S.pilot.previewButton}</button>}
   {one?menu:<Badge variant="secondary">{(stage==="template"?S.pilot.countTemplates:S.pilot.count)(pilots.length+hidden)}</Badge>}
   {one&&chosen===p.id&&<Badge variant="default"><Icon icon={Check} aria-hidden="true"/>{S.pilot.chosen}</Badge>}
   {open&&<NeedsYouBadge/>}
  </WidgetHeader>
  {folded&&<button type="button" aria-expanded={false} onClick={()=>setSetOpen(true)}
   className="hit-area inline-flex min-h-8 items-center gap-1 self-start rounded-control px-1 type-caption text-fg-secondary motion-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {S.lineage.earlierDirections(pilots.length-visible.length)}<Icon icon={ChevronRight} size={16} aria-hidden="true" className="size-3.5 rtl:-scale-x-100"/></button>}
  {!one&&<div role="tablist" aria-label={setLabel} className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{"--n":Math.min(visible.length,4)} as React.CSSProperties}>
   {pilots.map((x,i)=>{if(!visible.includes(i))return null;const on=i===at,isChosen=x.id===chosen;
    return <div key={x.id} role="presentation" className="group relative min-w-0"><button ref={el=>{tabs.current[i]=el;}} type="button" role="tab" aria-selected={on} aria-controls={uid+"-panel"} tabIndex={on?0:-1} aria-label={S.pilot.pick(x.letter+", "+x.name)+(isChosen?", "+S.pilot.chosen:"")}
     onClick={()=>{setShown(i);setPeek(null);}} onKeyDown={e=>onKey(e,i)}
     className={"flex w-full min-w-0 flex-col gap-1.5 rounded-control p-1.5 text-start motion-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring "+(on?"bg-surface-hover ring-2 ring-inset ring-primary":"hover:bg-surface-hover")+(isAddedCard(pilots,added,x)?" qooler-added":"")}>
     <span className="relative block w-full overflow-hidden rounded-control bg-surface-subtle">
      {x.preview.kind==="image"
       // eslint-disable-next-line @next/next/no-img-element -- a served pilot thumbnail
       ?<img src={x.preview.url} alt="" decoding="async" className={"block aspect-16/10 w-full object-cover"+(stage==="template"?" object-top":"")}/>
       :<PagePeek url={x.preview.url} className="aspect-16/10 w-full"/>}
      {isChosen&&<span aria-hidden="true" className="absolute start-1 top-1 flex size-5 items-center justify-center rounded-control bg-primary text-primary-foreground"><Icon icon={Check} size={16} className="size-3.5"/></span>}
     </span>
     {stage==="foundation"&&<SwatchStrip palette={x.palette}/>}
     <span className="flex min-w-0 items-baseline gap-1.5 px-0.5"><span className="type-caption font-medium text-fg-secondary">{x.letter}</span><span className="min-w-0 truncate type-caption text-fg-primary">{x.name}</span>
      {isAddedCard(pilots,added,x)&&<Badge className="ms-auto">{S.pilot.added}</Badge>}</span>
    </button>{thumbOf(x)}</div>;})}
  </div>}
  {hidden>0&&onShowAll&&<button type="button" onClick={onShowAll} className="hit-area self-start rounded-control type-caption text-(color:--whoush-primary-ink) underline-offset-4 motion-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   {(stage==="template"?S.lineage.showAllTemplates:S.lineage.showAll)(hidden+pilots.length)}</button>}
  <div id={uid+"-panel"} role={!one?"tabpanel":undefined} aria-label={p.name}><PilotCard key={p.id} pilot={p} chosen={chosen===p.id} peek={peek} bare={one} menu={one?undefined:menu} thumb={thumbOf(p)} onPreview={one?undefined:opener(p,labelOf(p))}/></div>
  <BrowserPreview target={full} onClose={()=>setFull(null)}/>
  {open&&(mixing&&onMix
   ?<MixPicker pilots={pilots} start={p.letter} stage={stage} onCancel={()=>setMixing(false)} onSend={(sel,text)=>{setMixing(false);onMix(text,sel);}}/>
   :<div className="flex flex-col gap-3 sm:gap-2">
    <WidgetActions label={p.name}>
     {onChoose&&<Button type="button" onClick={()=>onChoose(p)} disabled={busy} aria-busy={busy||undefined} className={WIDGET_BUTTON}><Icon icon={Check} aria-hidden="true"/>{S.pilot.choose} {p.label??p.letter}</Button>}
     {onComment&&<Button type="button" variant="secondary" onClick={()=>onComment(p)} disabled={busy} className={WIDGET_BUTTON}><Icon icon={SquarePen} aria-hidden="true"/>{S.pilot.comment}</Button>}
    </WidgetActions>
    <WidgetActions>
     {one&&others&&others.length>1
      // One design shown: the set's other directions in a list, each switching this card in place (it replaces Mix here).
      ?<PopupShell open={othersOpen} onOpenChange={setOthersOpen} side="top" max="26rem" label={S.pilot.others}
        trigger={<Button type="button" variant="outline" disabled={busy} className={WIDGET_BUTTON}><Icon icon={Layers} aria-hidden="true"/>{S.pilot.others}<Icon icon={ChevronDown} aria-hidden="true"/></Button>}>
       <h2 className="shrink-0 border-b border-line-tertiary px-3 py-2 type-label text-fg-primary">{S.pilot.others}</h2>
       <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">{others.map(x=>{const on=x.letter===p.letter;
        return <li key={x.id} className="group relative">
         <button type="button" aria-pressed={on} onClick={()=>{setAlt(x.id===pilots[0].id?null:x);setPeek(null);setOthersOpen(false);}}
          className={"flex min-h-14 w-full min-w-0 items-center gap-3 rounded-control px-2 py-1.5 text-start motion-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring "+(on?"bg-surface-selected":"hover:bg-surface-hover")}>
          <span className="block h-10 w-16 shrink-0 overflow-hidden rounded-control bg-surface-hover">
           {x.preview.kind==="image"
            // eslint-disable-next-line @next/next/no-img-element -- the direction's own preview
            ?<img src={x.preview.url} alt="" loading="lazy" decoding="async" className="block size-full object-cover object-top"/>
            :<PagePeek url={x.preview.url} className="size-full"/>}</span>
          <span className="flex min-w-0 flex-1 flex-col">
           <span className="flex min-w-0 items-center gap-2"><span className="truncate type-label text-fg-primary">{(x.label??x.letter)+" · "+x.name}</span>
            {x.id===chosen&&<Badge variant="default">{S.pilot.chosen}</Badge>}</span>
           <span className="truncate type-caption text-fg-secondary">{x.idea}</span>
          </span>
          {on&&<Icon icon={Check} size={16} aria-hidden="true" className="size-4 shrink-0 text-primary"/>}
         </button>
         {thumbOf(x)}
        </li>;})}</ul>
      </PopupShell>
      :onMix&&<Button type="button" variant="outline" onClick={()=>setMixing(true)} disabled={busy} className={WIDGET_BUTTON}><Icon icon={Blend} aria-hidden="true"/>{S.pilot.mix}</Button>}
     {onMore&&<Button type="button" variant="outline" onClick={onMore} disabled={busy} className={WIDGET_BUTTON}><Icon icon={Plus} aria-hidden="true"/>{stage==="template"?S.pilot.moreTemplate:S.pilot.more}</Button>}
    </WidgetActions>
   </div>)}
 </section>;
}
