import "server-only";
import {randomBytes} from "node:crypto";
import {BASE} from "@/lib/qd/base";
import {CreativeTurnInputSchema,MAX_HISTORY_CHARS,MAX_HISTORY_TOTAL_CHARS,MAX_HISTORY_TURNS} from "@/lib/creative-plan";
import {orchestrateCreativeTurn,type OrchestratorResult} from "@/lib/orchestrator";
import type {TurnStage} from "@/lib/orchestrator-stages";
import {addMessage,getProject,type QMessage} from "./store";

/**
 * One turn of Qooe One's chat as a job of the Qooe Chat Experience engine contract: POST …/chat starts it, GET jobs/<id>/events streams it (SSE, with
 * `Last-Event-ID` resume), POST jobs/<id>/stop stops it. Underneath it is Whoush's own turn (lib/orchestrator.ts), unchanged: its real stages become
 * `stage` events, its notes `note` events, and its answer a reply, a question card or the plan with its fixed Neuron price. Nothing here generates media
 * or charges: a plan is shown, and making it stays in the studio (/studio) with its quote and approval, until the launch gates are met.
 * Jobs live in this server's memory (one machine); a finished job is kept 15 minutes for a late reconnect.
 */
type Ev={id:number;data:Record<string,unknown>};
export type Job={id:string;user:string;project:string;events:Ev[];done:boolean;stopped:boolean;listeners:Set<()=>void>;finished?:number};
const G=globalThis as unknown as {__qooeOneJobs?:Map<string,Job>};
const JOBS=G.__qooeOneJobs??=new Map<string,Job>();

export const getJob=(id:string)=>JOBS.get(id);
export const runningFor=(user:string,project:string)=>[...JOBS.values()].find(j=>j.user===user&&j.project===project&&!j.done)?.id??null;

function emit(j:Job,data:Record<string,unknown>){j.events.push({id:j.events.length+1,data});for(const l of j.listeners)l();}
function finish(j:Job,status:"done"|"stopped"|"failed"){if(j.done)return;emit(j,{type:"end",status});j.done=true;j.finished=Date.now();}
function sweep(){const old=Date.now()-15*60_000;for(const [k,j] of JOBS)if(j.done&&(j.finished??0)<old)JOBS.delete(k);}

/** Whoush's stages, in the chat's words (the chat's own stage list; "pricing" is part of planning there). */
const STAGE:Record<TurnStage,string>={reading:"reading",planning:"planning",researching:"researching",reviewing:"reviewing",checking:"reviewing",pricing:"planning"};

const choices=(c:readonly {labelFa:string;replyFa:string}[]|undefined)=>(c??[]).slice(0,6).map(x=>({label:x.labelFa,send:x.replyFa}));

/** The person's language (the shared chat's `qooe-lang` cookie): this adapter's own lines are in English, پارسی or Finglish; any other is English. */
export type Talk="en"|"fa"|"fi";
export const talkFrom=(cookie:string|undefined):Talk=>cookie==="fa"||cookie==="fi"?cookie:"en";
/** Whoush's studio, under the base path (Next does not prefix a link written in a message). */
const STUDIO=BASE+"/studio";
const W={
 en:{picture:"Picture",video:"Video",price:"Price",neurons:(n:number)=>n.toLocaleString("en-US")+" Neurons, fixed before anything is made.",
  make:`To make it, open the plan in the [Studio](${STUDIO}): it shows the full plan and asks for your approval first.`,
  files:`I kept your files with this conversation. Editing photos and videos still happens in the [Studio](${STUDIO}), where each file is checked first; here I can plan pictures and videos from your words.`,
  unread:"That message could not be read. Try it shorter.",failed:"Something went wrong on my side. Please try again."},
 fa:{picture:"عکس",video:"ویدیو",price:"قیمت",neurons:(n:number)=>n.toLocaleString("fa-IR")+" نورون، ثابت و قبل از ساخت.",
  make:`برای ساختنش، برنامه رو توی [استودیو](${STUDIO}) باز کن: اونجا کل برنامه رو می‌بینی و قبل از هر کاری تأییدت رو می‌پرسه.`,
  files:`فایل‌هات رو کنار این گفت‌وگو نگه داشتم. ویرایش عکس و ویدیو فعلاً توی [استودیو](${STUDIO}) انجام می‌شه، جایی که اول هر فایل بررسی می‌شه؛ اینجا از روی حرف‌هات عکس و ویدیو رو برنامه‌ریزی می‌کنم.`,
  unread:"این پیام خونده نشد. کوتاه‌ترش کن و دوباره بفرست.",failed:"یه مشکلی سمت من پیش اومد. دوباره امتحان کن."},
 fi:{picture:"Aks",video:"Video",price:"Gheymat",neurons:(n:number)=>n.toLocaleString("en-US")+" neuron, sabet va ghabl az sakht.",
  make:`Baraye sakhtanesh, barnameh ro too [Studio](${STUDIO}) baz kon: oonja kol-e barnameh ro mibini va ghabl az har kari ta'iid-et ro miporseh.`,
  files:`File-hat ro kenar-e in goftogu negah dashtam. Virayesh-e aks va video fe'lan too [Studio](${STUDIO}) anjam misheh, jayi ke aval har file barresi misheh; inja az rooye harf-hat aks va video ro barnameh-rizi mikonam.`,
  unread:"In payam khoondeh nashod. Kootah-taresh kon va dobareh befrest.",failed:"Ye moshkeli samt-e man pish oomad. Dobareh emtehan kon."},
};

/** The turn's answer as the chat shows it (and stores it). Model ids and providers never appear: only the plan and its price. */
function answer(out:OrchestratorResult,t:Talk):QMessage{
 const at=Date.now()/1000;
 if(out.status==="reply")return {role:"qooler",text:out.message,at,quick:true};
 if(out.status==="needs_input")return {role:"qooler",text:out.message,at,quick:true,question:{lead:out.message,question:out.question,choices:choices(out.choices)}};
 if(out.status==="restricted")return {role:"qooler",text:out.message,at,quick:true,...(out.choices?.length?{suggest:choices(out.choices)}:{})};
 if(out.status==="unsupported")return {role:"qooler",text:out.message,at,quick:true};
 const p=out.proposal,w=W[t];
 const kind=p.operation==="generate_video"?w.video:w.picture;
 return {role:"qooler",at,quick:true,text:[p.message,"",`**${kind}:** ${p.intentSummary}`,"",`**${w.price}:** ${w.neurons(p.fixedNeurons)}`,"",w.make].join("\n")};
}

/** Starts a turn for `text` in a project; returns the job id. `files` were kept with the message; they are not sent to the turn (see below). */
export async function startTurn(user:string,project:string,text:string,shown:string,files:string[],talk:Talk="en"):Promise<string>{
 const w=W[talk];
 sweep();
 const pr=await getProject(user,project);if(!pr)throw new Error("no such project");
 const history=pr.messages.slice(-MAX_HISTORY_TURNS).map(m=>({role:m.role==="user"?"user" as const:"agent" as const,text:m.text.slice(0,MAX_HISTORY_CHARS)}));
 let total=0;const hist=history.reverse().filter(h=>(total+=h.text.length)<=MAX_HISTORY_TOTAL_CHARS).reverse();
 await addMessage(user,project,{role:"user",text:shown,at:Date.now()/1000,...(files.length?{files}:{})});
 const j:Job={id:randomBytes(9).toString("base64url"),user,project,events:[],done:false,stopped:false,listeners:new Set()};
 JOBS.set(j.id,j);
 void (async()=>{
  emit(j,{type:"session",id:j.id});
  try{
   // A photo or video must pass Whoush's own review (moderation and the face check) before any turn may use it, and that runs in the studio's upload
   // flow; this chat keeps the files but does not send them on unreviewed (CLAUDE.md: uninspected media never reaches a provider).
   if(files.length){
    const m:QMessage={role:"qooler",at:Date.now()/1000,quick:true,text:w.files};
    emit(j,{type:"text",text:m.text});await addMessage(user,project,m);emit(j,{type:"result",text:m.text,quick:true});return finish(j,"done");
   }
   // Whoush writes its own replies in Persian, or in Finglish when asked (uiScript); an English reply is still to come (Whoush plan, after P1).
   const input=CreativeTurnInputSchema.safeParse({text:text.slice(0,4000),...(talk==="fi"?{uiScript:"finglish"}:{}),...(hist.length?{history:hist}:{})});
   if(!input.success){emit(j,{type:"error",text:w.unread});return finish(j,"failed");}
   const t0=Date.now();
   const out=await orchestrateCreativeTurn(input.data,{
    onStage:(s:TurnStage)=>{if(!j.stopped)emit(j,{type:"stage",stage:STAGE[s]??"planning"});},
    onNote:n=>{if(!j.stopped)emit(j,{type:"note",stage:STAGE[n.stage as TurnStage]??"planning",kind:n.kind,lines:n.lines.slice(0,6)});}});
   if(j.stopped)return;
   const m=answer(out,talk);
   if("reaction" in out&&out.reaction)emit(j,{type:"react",emoji:out.reaction});
   if(m.question)emit(j,{type:"question",...m.question});
   else emit(j,{type:"text",text:m.text});
   if(m.suggest)emit(j,{type:"suggest",choices:m.suggest});
   await addMessage(user,project,m);
   emit(j,{type:"result",text:m.text,ms:Date.now()-t0,quick:true});
   finish(j,"done");
  }catch{
   if(j.stopped)return;
   emit(j,{type:"error",text:w.failed});finish(j,"failed");
  }
 })();
 return j.id;
}

export function stopJob(id:string,user:string):boolean{
 const j=JOBS.get(id);if(!j||j.user!==user)return false;
 if(!j.done){j.stopped=true;finish(j,"stopped");}
 return true;
}
