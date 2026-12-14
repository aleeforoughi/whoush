import "server-only";
import {mkdir,readFile,readdir,rename,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {randomBytes} from "node:crypto";

/**
 * Qooe One's conversations for the shared chat (Qooe Chat Experience engine contract: projects, messages, files). One folder per person (the
 * `X-Qooe-User-Id` Qooe Account's front door puts on every request; "local" on a Mac), one JSON file per project, its files beside it.
 * QOOE_ONE_DATA sets the folder (default .qooe-one/ in the app, ignored by git). Writes go to a temporary file first, then rename: never half-written.
 */
export type QMessage={role:"user"|"qooler";text:string;at:number;files?:string[];quick?:boolean;
 question?:{lead:string;question:string;choices:{label:string;send:string}[]};suggest?:{label:string;send:string}[]};
export type QProject={id:string;title:string;created:number;updated:number;messages:QMessage[]};

const ROOT=()=>process.env.QOOE_ONE_DATA||join(process.cwd(),".qooe-one");
/** A person's folder name: their account id (digits) or "local". Nothing from the browser reaches a path unchecked. */
export function userKey(h:Headers):string{const id=h.get("x-qooe-user-id")??"";return /^\d{1,12}$/.test(id)?"u"+id:"local";}
const ID=/^[a-z0-9][a-z0-9-]{0,62}$/;
export const isProjectId=(p:string)=>ID.test(p);
const dir=(u:string)=>join(ROOT(),u);
const file=(u:string,p:string)=>join(dir(u),p+".json");
export const filesDir=(u:string,p:string)=>join(dir(u),p+".files");

async function writeJson(path:string,v:unknown){const tmp=path+"."+randomBytes(4).toString("hex")+".tmp";await writeFile(tmp,JSON.stringify(v));await rename(tmp,path);}

export async function listProjects(u:string):Promise<QProject[]>{
 let names:string[]=[];try{names=await readdir(dir(u));}catch{return [];}
 const out:QProject[]=[];
 for(const n of names)if(n.endsWith(".json")){const p=await getProject(u,n.slice(0,-5));if(p)out.push(p);}
 return out.sort((a,b)=>b.updated-a.updated);
}
export async function getProject(u:string,p:string):Promise<QProject|null>{
 if(!isProjectId(p))return null;
 try{return JSON.parse(await readFile(file(u,p),"utf8")) as QProject;}catch{return null;}
}
/** A new project from the name the chat gives: its id is the name made safe, with a number added when taken. */
export async function createProject(u:string,name:string):Promise<QProject>{
 await mkdir(dir(u),{recursive:true});
 const base=(name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40))||"project";
 let id=base;for(let i=2;await getProject(u,id);i++)id=base+"-"+i;
 const now=Date.now()/1000,p:QProject={id,title:name.trim().slice(0,80)||id,created:now,updated:now,messages:[]};
 await writeJson(file(u,id),p);return p;
}
export async function addMessage(u:string,p:string,m:QMessage){
 const pr=await getProject(u,p);if(!pr)throw new Error("no such project");
 pr.messages.push(m);pr.updated=m.at;await writeJson(file(u,p),pr);
}
export async function resetProject(u:string,p:string){
 const pr=await getProject(u,p);if(!pr)return;pr.messages=[];pr.updated=Date.now()/1000;await writeJson(file(u,p),pr);
}
/** A file sent with a message (a data URL), kept under the project; returns its safe name. */
export async function saveUpload(u:string,p:string,name:string,dataUrl:string):Promise<string|null>{
 const m=/^data:([\w.+-]+\/[\w.+-]+)?(;base64)?,(.*)$/s.exec(dataUrl);if(!m)return null;
 const safe=name.normalize("NFKD").replace(/[^\w.-]+/g,"_").replace(/^\.+/,"").slice(-80)||"file";
 await mkdir(filesDir(u,p),{recursive:true});
 await writeFile(join(filesDir(u,p),safe),m[2]?Buffer.from(m[3],"base64"):Buffer.from(decodeURIComponent(m[3])));
 return safe;
}
