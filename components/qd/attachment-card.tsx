"use client";
import {ThumbActions,useRefs} from "@/components/qd/refs";
import {tagForUrl,type RefItem} from "@/lib/qd/refs";
import {AudioLines,FileArchive,FileJson,FileText,File as FileIcon,Hash,Image as ImageIcon,Layers,Palette,Play,Video,X,type LucideIcon} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {TagBadge} from "@/components/qd/attachment-chip";
import {displayTag,isVisual,isZip,kindLabel,opens,type AttachmentKind,type LocalAttachment} from "@/lib/qd/attachments";
import {bytes} from "@/lib/qd/format";
import {S} from "@/lib/qd/strings";

/**
 * Whoush's shared card geometry (components/attachment-card.tsx there): 12rem wide, a 16:9 media area on top, a 1.75rem tag row and a 2.25rem foot row
 * (kind icon at the start, the label, a small delete button at the end). In the composer row every card stretches to the tallest one.
 */
export const CARD_FRAME="relative flex w-48 shrink-0 flex-col gap-2 rounded-control border p-2";
export const CARD_MEDIA="relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-control";
export const CARD_META="flex h-7 items-center gap-2 ps-1";
export const CARD_FOOT="flex h-9 w-full items-center gap-2 ps-1";
const KIND_ICONS:Record<AttachmentKind,LucideIcon>={image:ImageIcon,video:Video,audio:AudioLines,pdf:FileText,json:FileJson,md:FileText,zip:FileArchive,file:FileIcon};

/** The small delete button at the end of the foot row: 28px to the eye, a 44px touch target (`hit-area`). */
export function CardRemove({label,onClick}:{label:string;onClick:()=>void}){
 return <button type="button" onClick={onClick} aria-label={label}
  className="hit-area -me-0.5 flex size-7 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
  <Icon icon={X} size={16} aria-hidden="true"/>
 </button>;
}
/** The foot row: the kind's icon at the start, the label, and the delete button at the end (none on a sent card). */
export function CardRoleRow({kind,label,muted,remove}:{kind:AttachmentKind;label:string;muted?:boolean;remove?:{label:string;onClick:()=>void}}){
 return <span className={CARD_FOOT}>
  <Icon icon={KIND_ICONS[kind]} size={16} aria-hidden="true" className="shrink-0 text-fg-secondary"/>
  <span className={"min-w-0 flex-1 truncate type-label "+(muted?"text-fg-secondary":"text-fg-primary")}>{label}</span>
  {remove&&<CardRemove {...remove}/>}
 </span>;
}

/** The card's media area: the thumbnail (a button that opens the full-screen viewer for images and video), or the kind's icon and the file name. */
function CardMedia({item:a,onPreview}:{item:LocalAttachment;onPreview?:()=>void}){
 const frame=CARD_MEDIA+" bg-surface-hover text-fg-secondary";
 const visual=a.kind==="image"&&a.previewUrl
  // eslint-disable-next-line @next/next/no-img-element -- a local blob: URL or a served upload; next/image cannot optimize it
  ?<img src={a.previewUrl} alt="" className="size-full object-cover"/>
  :a.kind==="video"&&a.previewUrl
   ?<><video src={a.previewUrl+"#t=0.1"} muted playsInline preload="metadata" aria-hidden="true" className="size-full object-cover"/>
    <span className="absolute inset-0 flex items-center justify-center"><span className="flex size-8 items-center justify-center rounded-control bg-background/70 text-fg-primary"><Icon icon={Play} size={16} aria-hidden="true"/></span></span></>
   :<span className="flex min-w-0 flex-col items-center gap-1 px-3 text-center"><Icon icon={KIND_ICONS[a.kind]} size={32} aria-hidden="true"/><span className="max-w-full truncate type-caption" title={a.name}><bdi>{a.name}</bdi></span></span>;
 return opens(a.kind)&&a.previewUrl&&onPreview
  ?<button type="button" onClick={onPreview} data-viewer-open={a.id} aria-label={isZip(a.kind)?S.attach.openZip(a.name):S.attach.view(displayTag(a.tag))} title={a.name} className={frame+" motion-hover not-disabled:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"}>{visual}</button>
  :<span className={frame}>{visual}</span>;
}

/**
 * A file attached to the next message, as a card inside the chat input (Whoush's AttachmentCard): the thumbnail on top (it opens the full-screen viewer for
 * images and video), the tag (it inserts itself into the message; name and size in the tooltip) and the foot row with the kind and a delete button.
 * Whoush's role menu is gone: Qooler reads every file itself.
 */
export function AttachmentCard({item:a,onRemove,onPreview,onMention}:{item:LocalAttachment;onRemove:()=>void;onPreview?:()=>void;onMention?:()=>void}){
 return <li id={"attachment-"+a.id} className={CARD_FRAME+" whoush-widget"}>
  <CardMedia item={a} onPreview={onPreview}/>
  <span className={CARD_META} title={a.name+" · "+bytes(a.bytes)}><TagBadge tag={a.tag} onMention={onMention}/><span className="ms-auto type-caption text-fg-secondary">{bytes(a.bytes)}</span></span>
  <CardRoleRow kind={a.kind} label={isVisual(a.kind)?kindLabel(a.kind):a.name} remove={{label:S.attach.remove(a.name),onClick:onRemove}}/>
 </li>;
}

/** A file in a sent message, as the same card, read-only: the thumbnail opens the viewer and there is no delete button. */
export function SentAttachmentCard({item:a,onPreview}:{item:LocalAttachment;onPreview?:()=>void}){
 const refs=useRefs();
 return <li className={CARD_FRAME+" whoush-widget group relative"}>
  <CardMedia item={a} onPreview={onPreview}/>
  {a.previewUrl&&<ThumbActions tag={refs?tagForUrl(refs.items,a.previewUrl,"upload"):null} label={a.name} onOpen={onPreview} openId={a.id}/>}
  <span className={CARD_META} title={a.name}><TagBadge tag={a.tag}/></span>
  <CardRoleRow kind={a.kind} label={a.name}/>
 </li>;
}

const REF_ICONS:Record<string,LucideIcon>={design:Palette,piece:Layers,reference:ImageIcon,image:ImageIcon};
/**
 * A "#" reference in the message, as a card in the same row as attached files (new; docs/DESIGN_SYSTEM-additions.md: Reference card): its preview (a
 * button that opens it full screen), its tag, and the foot row with its kind and a remove button that takes the tag out of the text. Nothing is
 * uploaded: the message sends its plain text and the studio resolves the tag.
 */
export function RefCard({item:x,onRemove,onOpen}:{item:RefItem;onRemove:()=>void;onOpen?:()=>void}){
 const kind=S.refs.kind[x.kind]??x.kind,frame=CARD_MEDIA+" bg-surface-hover text-fg-secondary";
 const media=x.preview
  // eslint-disable-next-line @next/next/no-img-element -- the referred item's own preview
  ?<img src={x.preview} alt="" className="size-full object-cover object-top"/>
  :<Icon icon={REF_ICONS[x.kind]??Hash} size={32} aria-hidden="true"/>;
 return <li className={CARD_FRAME+" whoush-widget"}>
  {onOpen&&x.preview?<button type="button" onClick={onOpen} data-viewer-open={"ref:"+x.tag} aria-label={S.refs.open(x.label)} title={x.label}
   className={frame+" motion-hover hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"}>{media}</button>:<span className={frame}>{media}</span>}
  <span className={CARD_META} title={"#"+x.tag}><span className="min-w-0 truncate font-mono type-caption text-(color:--whoush-primary-ink)">#{x.tag}</span><span className="ms-auto shrink-0 type-caption text-fg-secondary">{kind}</span></span>
  <span className={CARD_FOOT}>
   <Icon icon={REF_ICONS[x.kind]??Hash} size={16} aria-hidden="true" className="shrink-0 text-fg-secondary"/>
   <span className="min-w-0 flex-1 truncate type-label text-fg-primary">{x.label}</span>
   <CardRemove label={S.refs.remove(x.label)} onClick={onRemove}/>
  </span>
 </li>;
}
