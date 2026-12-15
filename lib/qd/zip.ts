/**
 * A zip read in the browser (owner, 2026-12-13: "can unzip a zip file and see all files inside and read", for every Qooe service).
 * No dependency: the central directory gives the list, and each file is inflated on demand with the browser's own DecompressionStream
 * ("deflate-raw"). Stored and deflated entries are read; anything else (zip64 beyond 4 GB, other methods, encryption) is listed and
 * reported as unreadable. Pure helpers plus `readZipEntry`, which needs a browser (or Node 18+).
 */
export type ZipEntry={path:string;name:string;dir:string;size:number;packed:number;method:number;offset:number;encrypted:boolean};
export type ZipKind="image"|"video"|"audio"|"pdf"|"text"|"other";

const u16=(v:DataView,o:number)=>v.getUint16(o,true),u32=(v:DataView,o:number)=>v.getUint32(o,true);
const LITTER=/(^|\/)(__MACOSX\/|\._|\.DS_Store$)/;

/** Every file in the zip (folders and macOS litter left out), in the zip's own order. Throws when it is not a zip. */
export function listZip(buf:ArrayBuffer):ZipEntry[]{
 const v=new DataView(buf),n=buf.byteLength;
 let eocd=-1;
 for(let i=n-22;i>=Math.max(0,n-22-65535);i--)if(u32(v,i)===0x06054b50){eocd=i;break;}
 if(eocd<0)throw new Error("not a zip");
 const count=u16(v,eocd+10),start=u32(v,eocd+16);
 if(start>=n)throw new Error("zip directory out of range");
 const out:ZipEntry[]=[],utf8=new TextDecoder("utf-8"),latin=new TextDecoder("latin1");
 let p=start;
 for(let k=0;k<count&&p+46<=n;k++){
  if(u32(v,p)!==0x02014b50)break;
  const flags=u16(v,p+8),method=u16(v,p+10),packed=u32(v,p+20),size=u32(v,p+24),nl=u16(v,p+28),el=u16(v,p+30),cl=u16(v,p+32),offset=u32(v,p+42);
  const raw=new Uint8Array(buf,p+46,nl),path=((flags&0x800)?utf8:(isAscii(raw)?utf8:latin)).decode(raw).replace(/\\/g,"/");
  p+=46+nl+el+cl;
  if(path.endsWith("/")||LITTER.test(path))continue;
  const slash=path.lastIndexOf("/");
  out.push({path,name:path.slice(slash+1),dir:slash<0?"":path.slice(0,slash),size,packed,method,offset,encrypted:(flags&1)===1});
 }
 return out;
}
const isAscii=(b:Uint8Array)=>b.every(x=>x<0x80);

/** One file's bytes. Throws for an encrypted entry or a method other than stored (0) and deflate (8). */
export async function readZipEntry(buf:ArrayBuffer,e:ZipEntry):Promise<Uint8Array>{
 if(e.encrypted)throw new Error("password-protected");
 const v=new DataView(buf);
 if(u32(v,e.offset)!==0x04034b50)throw new Error("damaged entry");
 const start=e.offset+30+u16(v,e.offset+26)+u16(v,e.offset+28),data=new Uint8Array(buf,start,e.packed);
 if(e.method===0)return data;
 if(e.method!==8)throw new Error("unsupported compression");
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}

const EXT:Record<string,[ZipKind,string]>={png:["image","image/png"],jpg:["image","image/jpeg"],jpeg:["image","image/jpeg"],gif:["image","image/gif"],webp:["image","image/webp"],avif:["image","image/avif"],svg:["image","image/svg+xml"],
 mp4:["video","video/mp4"],mov:["video","video/quicktime"],webm:["video","video/webm"],m4v:["video","video/mp4"],
 mp3:["audio","audio/mpeg"],wav:["audio","audio/wav"],m4a:["audio","audio/mp4"],ogg:["audio","audio/ogg"],aac:["audio","audio/aac"],
 pdf:["pdf","application/pdf"]};
const TEXT=/\.(txt|md|markdown|json|csv|tsv|html?|css|scss|js|mjs|cjs|jsx|ts|tsx|py|rb|go|rs|java|kt|swift|c|h|cpp|sh|ya?ml|toml|xml|ini|env\.example|srt|vtt|log|sql|graphql|lock)$/i;

/** What a file inside is, by its extension, and the MIME type to show it with. */
export function zipKind(name:string):{kind:ZipKind;mime:string}{
 const ext=(name.split(".").pop()??"").toLowerCase(),hit=EXT[ext];
 if(hit)return {kind:hit[0],mime:hit[1]};
 if(TEXT.test(name)||!name.includes("."))return {kind:"text",mime:"text/plain"};
 return {kind:"other",mime:"application/octet-stream"};
}

/** Bytes as text, when they read as text (no NUL in the first 8 KB). */
export function asText(b:Uint8Array):string|null{
 const head=b.subarray(0,8192);
 if(head.includes(0))return null;
 return new TextDecoder("utf-8").decode(b);
}
