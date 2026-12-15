/**
 * Files attached to a message (Whoush's lib/attachments.ts, reduced to what Qooler's studio takes): each file is read in this browser as a base64 data URL
 * and sent in the chat request's `files`; the studio saves it in projects/<p>/assets/uploads/ and tells Qooler to read it first. Pure helpers plus one
 * browser reader.
 */
import {S} from "./strings";
import {PRODUCT} from "./product";

export type AttachmentKind="image"|"video"|"audio"|"pdf"|"json"|"md"|"zip"|"file";
export type LocalAttachment={id:string;name:string;kind:AttachmentKind;mime:string;bytes:number;
 /** `image-1`, `video-2`: the short handle shown as a badge. */tag:string;
 /** An object URL for images and video (the caller revokes it), or a served URL for a sent file. */previewUrl?:string;
 /** The base64 data URL that is sent. Absent on a file from an earlier message. */data?:string};

/** The studio keeps at most 10 files per message (studio/server.py). */
export const MAX_ATTACHMENTS=10;
/** Per file, and for the whole message: the studio refuses a request body over 60 MB, and base64 makes files a third larger. */
/** The product's limits (lib/product.ts). */
export const MAX_FILE_MB:number=PRODUCT.maxFileMb,MAX_TOTAL_MB:number=PRODUCT.maxTotalMb;
export const ATTACHMENT_ACCEPT="image/*,video/*,audio/*,application/pdf,application/json,.md,.markdown,.txt,.json,.svg,.zip,application/zip,application/x-zip-compressed";

export function kindOf(name:string,mime:string):AttachmentKind{
 const n=name.toLowerCase();
 if(mime.startsWith("image/")||/\.(png|jpe?g|gif|webp|avif|svg)$/.test(n))return "image";
 if(mime.startsWith("video/")||/\.(mp4|mov|webm|m4v)$/.test(n))return "video";
 if(mime.startsWith("audio/")||/\.(mp3|wav|m4a|ogg|aac)$/.test(n))return "audio";
 if(mime==="application/pdf"||n.endsWith(".pdf"))return "pdf";
 if(mime==="application/json"||n.endsWith(".json"))return "json";
 if(/\.(md|markdown)$/.test(n)||mime==="text/markdown")return "md";
 if(n.endsWith(".zip")||mime==="application/zip"||mime==="application/x-zip-compressed")return "zip";
 return "file";
}
export const kindLabel=(k:AttachmentKind)=>S.kinds[k];
export const isVisual=(k:AttachmentKind)=>k==="image"||k==="video";
/** A zip opens in the zip viewer (components/zip-viewer.tsx): every file inside, read in the browser. */
export const isZip=(k:AttachmentKind)=>k==="zip";
/** Whether the card opens something: the full-screen viewer for images and video, the zip viewer for a zip. */
export const opens=(k:AttachmentKind)=>isVisual(k)||isZip(k);
/** The next free tag for a kind, given the tags already used in this conversation: `image-1`, `image-2`. */
export function nextTag(kind:AttachmentKind,used:Iterable<string>):string{
 const taken=new Set(used);let i=1;while(taken.has(kind+"-"+i))i++;return kind+"-"+i;
}
export const displayTag=(tag:string)=>"#"+tag;

/** Why a file cannot be added, or null. `count` and `total` are what is already attached. */
export function attachProblem(file:{size:number},count:number,totalBytes:number):string|null{
 if(count>=MAX_ATTACHMENTS)return S.attach.tooMany(MAX_ATTACHMENTS);
 if(file.size>MAX_FILE_MB*1024*1024||totalBytes+file.size>MAX_TOTAL_MB*1024*1024)return S.attach.tooBig(MAX_FILE_MB);
 return null;
}

/** Reads a file as a data URL in the browser. */
export function readDataUrl(file:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error??new Error("read"));r.readAsDataURL(file);});
}
