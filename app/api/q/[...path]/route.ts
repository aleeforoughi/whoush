import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {approvePlan,getJob,planStatuses,runningFor,startTurn,stopJob,talkFrom} from "@/lib/q/jobs";
import {addMessage,createProject,filesDir,getProject,isProjectId,listProjects,resetProject,saveUpload,userKey} from "@/lib/q/store";

/**
 * Qooe One's engine for the shared chat (Qooe Chat Experience engine contract, qooe-chat-experience/QOOE_CHAT_EXPERIENCE.md), under /api/q:
 * projects (list, create, get), projects/<p>/chat, reset, jobs/<id>/events (SSE) and jobs/<id>/stop, files/<p>/<name>, and approvals: each plan
 * is a "foundation" version in the hub, and projects/<p>/foundation/approve makes it (lib/q/jobs.ts approvePlan). The other design-studio parts
 * (lines, history, pilots, comments, refs, notify) answer empty: Qooe One has none of them yet, and the chat shows nothing for an empty answer. Every project belongs to the person Qooe Account signed in (lib/q/store.ts).
 */
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"no-store"};
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:noStore});
const missing=()=>json({detail:"Not found."},404);

const EMPTY_GET:Record<string,unknown>={
 hub:{brand:null,foundation:[],approved:null,pilots:[],artifacts:[]},lines:{lines:{},of:{}},comments:{comments:[]},refs:{items:[]},
 notify:{channels:{email:false,sms:false},subscribed:{}},
};
const MIME:Record<string,string>={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",mp4:"video/mp4",webm:"video/webm",
 mov:"video/quicktime",mp3:"audio/mpeg",wav:"audio/wav",m4a:"audio/mp4",pdf:"application/pdf",txt:"text/plain; charset=utf-8",md:"text/plain; charset=utf-8",json:"application/json"};

type Ctx={params:Promise<{path:string[]}>};

export async function GET(req:Request,{params}:Ctx){
 const u=userKey(req.headers),[a,b,c,d]=(await params).path;
 if(a==="projects"&&!b)return json({projects:(await listProjects(u)).map(p=>({id:p.id,title:p.title,hasSite:false,updated:p.updated})),model:""});
 if(a==="projects"&&b&&!c){
  const p=await getProject(u,b);if(!p)return missing();
  return json({id:p.id,messages:p.messages,files:[],running:runningFor(u,p.id),hasSession:false});
 }
 if(a==="projects"&&b&&c==="hub"){
  if(!(await getProject(u,b)))return missing();
  const foundation=await planStatuses(u,b);
  return json({...(EMPTY_GET.hub as object),foundation,approved:foundation.filter(f=>f.status==="approved").at(-1)?.version??null});
 }
 if(a==="projects"&&b&&c&&c in EMPTY_GET)return (await getProject(u,b))?json(EMPTY_GET[c]):missing();
 if(a==="projects"&&b&&c==="history")return json({line:"",scope:"",kind:"",latest:0,versions:[]});
 if(a==="game"&&b==="scores")return json({you:{name:"You",best:0,total:0,games:0},board:[]});
 if(a==="files"&&b&&c&&!d){
  if(!isProjectId(b)||!/^[\w.-]+$/.test(c)||c.startsWith("."))return missing();
  try{const body=await readFile(join(filesDir(u,b),c));
   return new NextResponse(new Uint8Array(body),{headers:{"Content-Type":MIME[c.split(".").pop()!.toLowerCase()]??"application/octet-stream",
    "Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox"}});}catch{return missing();}
 }
 if(a==="jobs"&&b&&c==="events"){
  const j=getJob(b);if(!j||j.user!==u)return missing();
  const after=Number(req.headers.get("last-event-id")??"0")||0,enc=new TextEncoder();
  let off:(()=>void)|undefined,beat:ReturnType<typeof setInterval>|undefined;
  const stream=new ReadableStream<Uint8Array>({
   start(ctl){
    let sent=after;
    const push=()=>{
     for(const e of j.events.slice(sent)){ctl.enqueue(enc.encode("id: "+e.id+"\ndata: "+JSON.stringify(e.data)+"\n\n"));sent=e.id;}
     if(j.done&&sent>=j.events.length){off?.();try{ctl.close();}catch{/* already closed */}}
    };
    j.listeners.add(push);off=()=>{j.listeners.delete(push);if(beat)clearInterval(beat);};
    beat=setInterval(()=>{try{ctl.enqueue(enc.encode(": keep-alive\n\n"));}catch{off?.();}},15_000);
    push();
   },
   cancel(){off?.();}
  });
  return new NextResponse(stream,{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-store","X-Accel-Buffering":"no"}});
 }
 return missing();
}

export async function POST(req:Request,{params}:Ctx){
 const u=userKey(req.headers),[a,b,c,d]=(await params).path;
 let body:Record<string,unknown>={};try{body=await req.json() as Record<string,unknown>;}catch{/* an empty body */}
 if(a==="projects"&&!b){
  const name=typeof body.name==="string"?body.name:"";
  return json({id:(await createProject(u,name)).id});
 }
 if(a==="projects"&&b&&c==="chat"){
  if(!(await getProject(u,b)))return missing();
  if(runningFor(u,b))return json({detail:"Qooe One is still working on this project."},409);
  const message=typeof body.message==="string"?body.message.trim():"";
  const shown=typeof body.display==="string"&&body.display.trim()?body.display.trim():message;
  const files:string[]=[];
  for(const f of Array.isArray(body.files)?body.files.slice(0,10):[]){
   const x=f as {name?:unknown;data?:unknown};
   if(typeof x.name==="string"&&typeof x.data==="string"){const s=await saveUpload(u,b,x.name,x.data);if(s)files.push(s);}
  }
  if(!message&&!files.length)return json({detail:"Write a message."},400);
  return json({job:await startTurn(u,b,message||"(files)",shown||"(files)",files,talkFrom((await cookies()).get("qooe-lang")?.value))});
 }
 if(a==="projects"&&b&&c==="foundation"&&d==="approve"){
  const v=Number(body.version);if(!Number.isSafeInteger(v)||v<1)return json({detail:"Which version?"},400);
  if(runningFor(u,b))return json({detail:"Qooe One is still working on this project."},409);
  const r=await approvePlan(u,b,v,talkFrom((await cookies()).get("qooe-lang")?.value));
  return r?json(r):missing();
 }
 if(a==="projects"&&b&&c==="reset"){await resetProject(u,b);return json({ok:true});}
 if(a==="projects"&&b&&c==="steer"){
  // No turn takes a direction mid-way yet: it is kept as a message, and the next turn reads it with the conversation.
  if(!(await getProject(u,b)))return missing();
  const t=typeof body.message==="string"?body.message.trim():"";
  if(t)await addMessage(u,b,{role:"user",text:typeof body.display==="string"&&body.display?body.display:t,at:Date.now()/1000});
  return json({job:runningFor(u,b)??"",steered:false});
 }
 if(a==="projects"&&b&&c==="notify")return json(EMPTY_GET.notify);
 if(a==="jobs"&&b&&c==="stop")return stopJob(b,u)?json({ok:true}):missing();
 if(a==="game"&&b==="score")return json({you:{name:"You",best:0,total:0,games:0},board:[]});
 if(a==="transcribe")return json({detail:"Voice is not connected in Qooe One's chat yet."},501);
 return missing();
}
