"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,AudioLines,Download,File as FileIcon,FileArchive,FileText,Film,Folder,Image as ImageIcon,Search,X,type LucideIcon} from "lucide-react";
import {Dialog as DialogPrimitive} from "@base-ui/react/dialog";
import {Button,Dialog,DialogPortal,Icon} from "@aleeforoughi/feather-react";
import {asText,listZip,readZipEntry,zipKind,type ZipEntry,type ZipKind} from "@/lib/qd/zip";
import {bytes} from "@/lib/qd/format";
import {S} from "@/lib/qd/strings";

/**
 * A zip's files, opened from its attachment card (owner, 2026-12-13: "unzip a zip file and see all files inside and read", every Qooe service).
 * Everything happens in this browser: the list comes from the zip's own directory, and a file is unpacked only when it is chosen. Text and code
 * show as text, pictures, films, sound and PDFs show as themselves, and every file can be downloaded on its own. The copy is `S.zip` in
 * lib/strings.ts (every language). Mount it per zip (`key`), so each zip starts with a fresh list.
 */
const T=S.zip;
const ICONS:Record<ZipKind,LucideIcon>={image:ImageIcon,video:Film,audio:AudioLines,pdf:FileText,text:FileText,other:FileIcon};
const TEXT_LIMIT=512*1024;

type Shown={entry:ZipEntry;url?:string;text?:string;cut?:boolean;error?:string};

function useZip(open:boolean,src:Blob|string|undefined){
 const [state,setState]=useState<{buf?:ArrayBuffer;entries?:ZipEntry[];error?:boolean}>({});
 useEffect(()=>{
  if(!open||!src)return;
  let live=true;
  (async()=>{
   try{
    const buf=typeof src==="string"?await (await fetch(src)).arrayBuffer():await src.arrayBuffer();
    const entries=listZip(buf);if(live)setState({buf,entries});
   }catch{if(live)setState({error:true});}
  })();
  return()=>{live=false;};
 },[open,src]);
 return state;
}

export function ZipViewer({open,name,src,onClose}:{open:boolean;name:string;src?:Blob|string;onClose:()=>void}){
 const {buf,entries,error}=useZip(open,src);
 const [query,setQuery]=useState(""),[shown,setShown]=useState<Shown|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(shown?.url)URL.revokeObjectURL(shown.url);},[shown]);
 const groups=useMemo(()=>{
  const q=query.trim().toLowerCase(),m=new Map<string,ZipEntry[]>();
  for(const e of entries??[])if(!q||e.path.toLowerCase().includes(q)){const g=m.get(e.dir)??[];g.push(e);m.set(e.dir,g);}
  return [...m.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
 },[entries,query]);
 const total=useMemo(()=>(entries??[]).reduce((s,e)=>s+e.size,0),[entries]);

 const choose=async(e:ZipEntry)=>{
  if(!buf)return;setBusy(true);
  try{
   const data=await readZipEntry(buf,e),{kind,mime}=zipKind(e.name),blob=new Blob([data as BlobPart],{type:mime});
   if(kind==="text"||kind==="other"){
    const text=asText(data.subarray(0,TEXT_LIMIT));
    setShown(text===null?{entry:e,url:URL.createObjectURL(blob),error:T.binary}:{entry:e,url:URL.createObjectURL(blob),text,cut:data.length>TEXT_LIMIT});
   }else setShown({entry:e,url:URL.createObjectURL(blob)});
  }catch(err){setShown({entry:e,error:T.cant(err instanceof Error?err.message:"unreadable")});}
  finally{setBusy(false);}
 };

 const list=<div className="flex min-h-0 flex-1 flex-col gap-3">
  <label className="flex h-11 items-center gap-2 rounded-control border px-3 focus-within:outline-2 focus-within:outline-ring">
   <Icon icon={Search} size={16} aria-hidden="true" className="shrink-0 text-fg-secondary"/>
   <input value={query} onChange={e=>setQuery(e.target.value)} placeholder={T.search} aria-label={T.search} className="min-w-0 flex-1 bg-transparent type-body outline-none"/>
  </label>
  <div className="min-h-0 flex-1 overflow-y-auto">
   {error?<p role="alert" className="p-3 type-body text-fg-secondary">{T.bad}</p>
    :!entries?<p role="status" className="p-3 type-body text-fg-secondary">{T.loading}</p>
    :entries.length===0?<p className="p-3 type-body text-fg-secondary">{T.empty}</p>
    :groups.length===0?<p className="p-3 type-body text-fg-secondary">{T.noMatch}</p>
    :groups.map(([dir,files])=><section key={dir} aria-label={dir||T.root} className="pb-2">
      {dir&&<h3 className="flex items-center gap-2 px-2 py-1 type-caption text-fg-secondary"><Icon icon={Folder} size={16} aria-hidden="true"/><bdi className="truncate">{dir}/</bdi></h3>}
      <ul>{files.map(e=>{const k=zipKind(e.name).kind,on=shown?.entry.path===e.path;return <li key={e.path}>
       <button type="button" onClick={()=>choose(e)} aria-current={on?"true":undefined}
        className={"flex min-h-11 w-full items-center gap-2 rounded-control px-2 text-start motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring "+(on?"bg-surface-hover":"")}>
        <Icon icon={ICONS[k]} size={16} aria-hidden="true" className="shrink-0 text-fg-secondary"/>
        <bdi className="min-w-0 flex-1 truncate type-label">{e.name}</bdi>
        <span className="shrink-0 type-caption text-fg-secondary">{bytes(e.size)}</span>
       </button></li>;})}</ul>
     </section>)}
  </div>
 </div>;

 const preview=shown?<div className="flex min-h-0 flex-1 flex-col gap-3">
  <div className="flex items-center gap-2">
   <Button type="button" variant="ghost" size="icon" aria-label={T.back} onClick={()=>setShown(null)} className="md:hidden"><Icon icon={ArrowLeft} aria-hidden="true" className="rtl:-scale-x-100"/></Button>
   <bdi className="min-w-0 flex-1 truncate type-label" title={shown.entry.path}>{shown.entry.path}</bdi>
   {shown.url&&<a href={shown.url} download={shown.entry.name} aria-label={T.download(shown.entry.name)}
    className="flex size-11 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-ring"><Icon icon={Download} size={20} aria-hidden="true"/></a>}
  </div>
  <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-control border bg-surface-hover/40">
   {shown.error?<p className="max-w-sm p-6 text-center type-body text-fg-secondary">{shown.error}</p>
    :shown.text!==undefined?<div className="size-full self-stretch overflow-auto"><pre className="whitespace-pre-wrap break-words p-4 font-mono type-caption">{shown.text}</pre>{shown.cut&&<p className="px-4 pb-4 type-caption text-fg-secondary">{T.cut(TEXT_LIMIT/1024)}</p>}</div>
    :(()=>{const k=zipKind(shown.entry.name).kind;
     // eslint-disable-next-line @next/next/no-img-element -- a local blob: URL from the zip
     return k==="image"?<img src={shown.url} alt={shown.entry.name} className="max-h-full max-w-full object-contain"/>
      :k==="video"?<video src={shown.url} controls playsInline className="max-h-full max-w-full"/>
      :k==="audio"?<audio src={shown.url} controls className="w-full max-w-md"/>
      :<iframe src={shown.url} title={shown.entry.name} className="size-full self-stretch bg-white"/>;})()}
  </div>
 </div>:<div className="hidden flex-1 items-center justify-center text-fg-secondary md:flex"><p className="type-body">{busy?T.reading:T.pick}</p></div>;

 return <Dialog open={open} onOpenChange={o=>{if(!o)onClose();}}>
  <DialogPortal>
   <DialogPrimitive.Popup data-slot="zip-viewer" aria-label={T.label(name)}
    className="motion-dialog fixed inset-0 z-50 m-0 flex h-dvh w-screen max-w-none flex-col gap-3 overflow-hidden border-0 bg-background p-4 text-fg-primary outline-none data-starting-style:opacity-0">
    <div className="flex items-center gap-3">
     <Icon icon={FileArchive} size={20} aria-hidden="true" className="shrink-0 text-fg-secondary"/>
     <DialogPrimitive.Title className="min-w-0 flex-1 truncate type-heading"><bdi>{name}</bdi></DialogPrimitive.Title>
     {entries&&<span className="shrink-0 type-caption text-fg-secondary">{T.count(entries.length)} · {bytes(total)}</span>}
     <DialogPrimitive.Close render={<Button type="button" variant="secondary" size="icon" aria-label={T.close}/>}><Icon icon={X} aria-hidden="true"/></DialogPrimitive.Close>
    </div>
    <div className="flex min-h-0 flex-1 gap-4">
     <div className={"min-h-0 flex-col md:flex md:w-80 md:shrink-0 "+(shown?"hidden":"flex flex-1")}>{list}</div>
     <div className={"min-h-0 flex-1 "+(shown?"flex":"hidden md:flex")}>{preview}</div>
    </div>
   </DialogPrimitive.Popup>
  </DialogPortal>
 </Dialog>;
}
