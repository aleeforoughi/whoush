/** Upload cards: picking a «+» entry adds an empty card inside the chat input, which then takes one file of that entry's kind and role. Pure; safe in the browser and on the server. */
import {MAX_ATTACHMENTS,TAG_WORD_FA,lowestFreeTag,type AttachmentKind,type AttachmentRole} from "./attachments";
import {fa} from "./format";
import type {InsertIconKey,InsertItem} from "./insert-menu";

/** What a file is for: its kind must match, and `role` (absent for documents and the automatic entry) is what the user chose. */
export type Upload={kind:"image"|"video"|"audio"|"file";role?:AttachmentRole;/** «زیباسازی عکس» (lib/insert-menu.ts). */beautifyAsk?:true};
/**
 * An empty card. `upload` undefined: the automatic entry (any supported file; Whoush infers the role). `tag` is reserved when the card is made (the automatic card
 * has none until its file arrives, since its kind is unknown), so the card can show `#تصویر-۱` before the upload. Removing the card frees the number again.
 */
export type UploadSlot={id:string;titleFa:string;icon:InsertIconKey;upload?:Upload;tag?:string;/** Set once a file filled the card: the card stays in place and shows that file. */attachmentId?:string};
/** The category a card shows: its kind's icon and Persian word (تصویر، ویدیو، صدا، فایل), or «هر نوع فایل» for the automatic card. */
export type SlotCategory="image"|"video"|"audio"|"file"|"any";
export const slotCategory=(s:UploadSlot):SlotCategory=>s.upload?.kind??"any";
export const SLOT_CATEGORY_FA:Record<SlotCategory,string>={...TAG_WORD_FA,any:"هر نوع فایل"};
/** The attachment kind a card's tag is counted under (documents share the `file` prefix). */
const tagKind=(u:Upload):AttachmentKind=>u.kind==="file"?"pdf":u.kind;
/** Reserves the lowest free tag of the card's kind (`used`: every tag in the conversation and on other cards). Undefined for the automatic card (no kind yet) or when all 99 are in use. */
export function reserveSlotTag(used:Iterable<string>,u:Upload|undefined):string|undefined{
 return u?lowestFreeTag(used,tagKind(u)):undefined;
}
/** Every tag in use: the conversation's files (sent and in the composer) and the numbers reserved by cards. */
export const tagsInUse=(files:readonly {tag:string}[],slots:readonly UploadSlot[]):string[]=>[...files.map(f=>f.tag),...slots.flatMap(s=>s.tag&&!s.attachmentId?[s.tag]:[])];

export const UPLOAD_KIND_FA={image:"تصویر",video:"ویدیو",audio:"صدا",file:"سند (PDF، JSON یا Markdown)"} as const;
export const SLOT_DROP_FA="یا فایل رو اینجا رها کن";
export const SLOTS_FULL_FA="حداکثر "+fa(MAX_ATTACHMENTS)+" پیوست در هر پیام ممکن است.";

/** The Persian reason a file does not fit an upload, or undefined when it fits. */
export const uploadRejection=(u:Upload,kind:AttachmentKind)=>(u.kind==="file"?kind==="pdf"||kind==="json"||kind==="md":u.kind===kind)?undefined:"این گزینه فقط "+UPLOAD_KIND_FA[u.kind]+" می‌پذیرد.";

/** The card a menu entry adds; undefined for entries that do not upload (the saved-character dialog). */
export function slotFor(item:InsertItem,id:string):UploadSlot|undefined{
 const a=item.action;
 if(a.type==="characters")return undefined;
 const upload:Upload|undefined=a.type==="auto"?undefined:a.type==="file"?{kind:"file"}:{kind:a.kind,role:a.role,...(a.beautifyAsk?{beautifyAsk:true as const}:{})};
 return {id,titleFa:item.titleFa,icon:item.icon,...(upload?{upload}:{})};
}
/** Adds a card when empty cards plus attached files stay within MAX_ATTACHMENTS (a filled card is counted as its file); otherwise the list is unchanged and `full` is true. */
export function addSlot(slots:readonly UploadSlot[],slot:UploadSlot,attachmentCount:number):{slots:UploadSlot[];full:boolean}{
 if(slots.filter(s=>!s.attachmentId).length+attachmentCount>=MAX_ATTACHMENTS)return {slots:[...slots],full:true};
 return {slots:[...slots,slot],full:false};
}
export const removeSlot=(slots:readonly UploadSlot[],id:string):UploadSlot[]=>slots.filter(s=>s.id!==id);
/** The card was filled: it keeps its place and now shows the file. */
export const fillSlotWith=(slots:readonly UploadSlot[],id:string,attachmentId:string):UploadSlot[]=>slots.map(s=>s.id===id?{...s,attachmentId}:s);
/** A file was removed: the card it filled goes with it. */
export const forgetAttachment=(slots:readonly UploadSlot[],attachmentId:string):UploadSlot[]=>slots.filter(s=>s.attachmentId!==attachmentId);
export type ComposerCard<A>={type:"slot";slot:UploadSlot}|{type:"file";attachment:A};
/**
 * Every card inside the chat input, in order: the «+» cards where they were made (a filled one shows its file), then files added any other way (dropped on the composer,
 * pasted) in the order they arrived. Every attached file appears exactly once; a card whose file is gone is dropped.
 */
export function composerCards<A extends {id:string}>(slots:readonly UploadSlot[],attachments:readonly A[]):ComposerCard<A>[]{
 const byId=new Map(attachments.map(a=>[a.id,a])),linked=new Set<string>(),out:ComposerCard<A>[]=[];
 for(const s of slots){
  if(!s.attachmentId){out.push({type:"slot",slot:s});continue;}
  const a=byId.get(s.attachmentId);if(a&&!linked.has(a.id)){linked.add(a.id);out.push({type:"file",attachment:a});}
 }
 for(const a of attachments)if(!linked.has(a.id))out.push({type:"file",attachment:a});
 return out;
}
/** The accessible name of a card's upload button: «آپلود کاراکتر». */
export const slotLabelFa=(s:UploadSlot)=>"آپلود "+s.titleFa;
