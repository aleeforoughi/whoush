import "server-only";
import {createHash,randomBytes} from "node:crypto";
import {BASE} from "@/lib/qd/base";
import {CreativeTurnInputSchema,MAX_HISTORY_CHARS,MAX_HISTORY_TOTAL_CHARS,MAX_HISTORY_TURNS} from "@/lib/creative-plan";
import {orchestrateCreativeTurn,type OrchestratorResult} from "@/lib/orchestrator";
import type {TurnStage} from "@/lib/orchestrator-stages";
import {nearestAspectRatio} from "@/lib/aspect";
import {executeApprovedQuote,isTerminal,moderateAtExecution,pollJob,toPublicJob} from "@/lib/jobs";
import {createQuote,QuoteError} from "@/lib/quotes";
import {addMessage,getProject,updateProject,type QApproval,type QMessage,type QPlan} from "./store";

/**
 * One turn of Qooe One's chat as a job of the Qooe Chat Experience engine contract: POST …/chat starts it, GET jobs/<id>/events streams it (SSE, with
 * `Last-Event-ID` resume), POST jobs/<id>/stop stops it. Underneath it is Whoush's own turn (lib/orchestrator.ts), unchanged: its real stages become
 * `stage` events, its notes `note` events, and its answer a reply, a question card or the plan with its fixed price (in Qoins) as an approval card.
 * Approving the card (approvePlan) makes it: a backend quote for that plan, then Whoush's own execution with its gates, moderation and ledger
 * (lib/jobs.ts), and the picture or video in the chat. Nothing is made or charged before the approval.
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
/**
 * Qooe One shows prices in Qoins, the one credit of all of qooe.ai (owner, 2026-12-14). Whoush still quotes in its own whole Neurons until the
 * chat charges the Qooe Account wallet; a Neuron ($0.176 retail, docs/NEURON_PRICING.md) is worth 15 Qoins (Qooe Account: 1,000 Qoins for $12),
 * so each price is its Neurons × 15, already a whole number (owner: "Convert ×15, round up").
 */
export const QOINS_PER_NEURON=15;
export const toQoins=(neurons:number)=>Math.ceil(neurons*QOINS_PER_NEURON);
type Words={picture:string;video:string;price:string;qoins:(n:number)=>string;make:string;files:string;unread:string;failed:string;
 subject:(video:boolean)=>string;affects:(video:boolean)=>string[];why:string;cost:(n:number)=>string;
 made:string;watch:string;demo:string;notMade:string;refused:string;slow:string;expired:string;busy:string};
const W:Record<Talk,Words>={
 en:{picture:"Picture",video:"Video",price:"Price",qoins:n=>n.toLocaleString("en-US")+" Qoins, fixed before anything is made.",
  make:"Approve it below when you're ready. Nothing is made or charged before that.",
  files:"I kept your files with this conversation. Editing photos and videos isn't in this chat yet, so for now I plan pictures and videos from your words.",
  unread:"That message could not be read. Try it shorter.",failed:"Something went wrong on my side. Please try again.",
  subject:v=>v?"Make this video":"Make this picture",affects:v=>[v?"One video, made from this plan":"One picture, made from this plan","Qoins are taken only when you approve"],
  why:"Every price is fixed before anything is made, so you only pay for what you approve.",cost:n=>n.toLocaleString("en-US")+" Qoins",
  made:"Here it is.",watch:"Watch the video",demo:"Making pictures and videos isn't switched on here yet, so nothing was made and no Qoins were taken.",
  notMade:"It couldn't be made this time, and no Qoins were taken. Try again, or change the request a little.",
  refused:"The model declined this request under its own rules, and no Qoins were taken. Try saying it another way.",
  slow:"It's still being made. It will appear here when it's ready.",expired:"This plan has expired. Send the request again for a new price.",busy:"It is already being made."},
 fa:{picture:"عکس",video:"ویدیو",price:"قیمت",qoins:n=>n.toLocaleString("fa-IR")+" Qoin، ثابت و قبل از ساخت.",
  make:"هر وقت آماده بودی، پایین تأییدش کن. قبل از اون چیزی ساخته یا کم نمی‌شه.",
  files:"فایل‌هات رو کنار این گفت‌وگو نگه داشتم. ویرایش عکس و ویدیو هنوز توی این گفت‌وگو نیست؛ فعلاً از روی حرف‌هات عکس و ویدیو رو برنامه‌ریزی می‌کنم.",
  unread:"این پیام خونده نشد. کوتاه‌ترش کن و دوباره بفرست.",failed:"یه مشکلی سمت من پیش اومد. دوباره امتحان کن.",
  subject:v=>v?"ساخت این ویدیو":"ساخت این عکس",affects:v=>[v?"یه ویدیو، از روی همین برنامه":"یه عکس، از روی همین برنامه","Qoin فقط با تأیید تو کم می‌شه"],
  why:"قیمت هر کار قبل از ساخت ثابت می‌شه، پس فقط برای چیزی که تأیید می‌کنی می‌پردازی.",cost:n=>n.toLocaleString("fa-IR")+" Qoin",
  made:"بفرما، اینم کارت.",watch:"دیدن ویدیو",demo:"ساخت عکس و ویدیو اینجا هنوز روشن نشده؛ پس چیزی ساخته نشد و هیچ Qoinی کم نشد.",
  notMade:"این بار ساخته نشد و هیچ Qoinی کم نشد. دوباره امتحان کن، یا درخواست رو یه کم عوض کن.",
  refused:"مدل این درخواست رو طبق قوانین خودش نپذیرفت و هیچ Qoinی کم نشد. یه جور دیگه بگو.",
  slow:"هنوز داره ساخته می‌شه. هر وقت آماده شد همین‌جا می‌آد.",expired:"این برنامه منقضی شده. درخواست رو دوباره بفرست تا قیمت تازه بگیری.",busy:"داره ساخته می‌شه."},
 fi:{picture:"Aks",video:"Video",price:"Gheymat",qoins:n=>n.toLocaleString("en-US")+" Qoin, sabet va ghabl az sakht.",
  make:"Har vaght amadeh boodi, paeen ta'iidesh kon. Ghabl az oon chizi sakhteh ya kam nemisheh.",
  files:"File-hat ro kenar-e in goftogu negah dashtam. Virayesh-e aks va video hanuz too in goftogu nist; fe'lan az rooye harf-hat aks va video ro barnameh-rizi mikonam.",
  unread:"In payam khoondeh nashod. Kootah-taresh kon va dobareh befrest.",failed:"Ye moshkeli samt-e man pish oomad. Dobareh emtehan kon.",
  subject:v=>v?"Sakht-e in video":"Sakht-e in aks",affects:v=>[v?"Ye video, az rooye hamin barnameh":"Ye aks, az rooye hamin barnameh","Qoin faghat ba ta'iid-e to kam misheh"],
  why:"Gheymat-e har kar ghabl az sakht sabet misheh, pas faghat baraye chizi ke ta'iid mikoni mipardazi.",cost:n=>n.toLocaleString("en-US")+" Qoin",
  made:"Befarma, inam karet.",watch:"Didan-e video",demo:"Sakht-e aks va video inja hanuz roshan nashodeh; pas chizi sakhteh nashod va hich Qoini kam nashod.",
  notMade:"In bar sakhteh nashod va hich Qoini kam nashod. Dobareh emtehan kon, ya darkhast ro ye kam avaz kon.",
  refused:"Model in darkhast ro tebgh-e ghavanin-e khodesh napaziroft va hich Qoini kam nashod. Ye jur-e dige begoo.",
  slow:"Hanuz dare sakhteh misheh. Har vaght amadeh shod hamin-ja miad.",expired:"In barnameh monghazi shodeh. Darkhast ro dobareh befrest ta gheymat-e tazeh begiri.",busy:"Dare sakhteh misheh."},
};

/** The turn's answer as the chat shows it (and stores it). Model ids and providers never appear: only the plan and its price. */
function answer(out:OrchestratorResult,t:Talk):QMessage{
 const at=Date.now()/1000;
 if(out.status==="reply")return {role:"qooler",text:out.message,at,quick:true};
 if(out.status==="needs_input")return {role:"qooler",text:out.message,at,quick:true,question:{lead:out.message,question:out.question,choices:choices(out.choices)}};
 if(out.status==="restricted")return {role:"qooler",text:out.message,at,quick:true,...(out.choices?.length?{suggest:choices(out.choices)}:{})};
 if(out.status==="unsupported")return {role:"qooler",text:out.message,at,quick:true};
 const p=out.proposal,w=W[t],video=p.operation==="generate_video";
 return {role:"qooler",at,quick:true,text:[p.message,"",`**${video?w.video:w.picture}:** ${p.intentSummary}`,"",`**${w.price}:** ${w.qoins(toQoins(p.fixedNeurons))}`,"",w.make].join("\n")};
}

/** The plan a planned turn may be made from: the model Whoush chose for it, at that model's fixed price, with the plan's frame and sound. */
function planOf(out:Extract<OrchestratorResult,{status:"planned"}>,version:number):QPlan{
 const p=out.proposal,s=p.suggestions.find(x=>x.modelId===p.selectedModelId);
 const want=(out.plan as {camera?:{aspectRatio?:string}}).camera?.aspectRatio,aspect=s?.aspectRatios?.length?nearestAspectRatio(want,s.aspectRatios)??undefined:want;
 return {version,turnId:out.turnId,modelId:p.selectedModelId,kind:p.operation==="generate_video"?"video":"image",...(aspect?{aspectRatio:aspect}:{}),
  ...(s?.audio?{audio:p.soundWanted??true}:{}),neurons:s?.neurons??p.fixedNeurons,status:"proposed"};
}
function approvalOf(out:Extract<OrchestratorResult,{status:"planned"}>,plan:QPlan,w:Words):QApproval{
 const video=plan.kind==="video";
 return {scope:"foundation",kind:"media",version:plan.version,status:"proposed",
  request:{subject:w.subject(video),version:String(plan.version),summary:out.proposal.intentSummary,affects:w.affects(video),why:w.why,price:w.cost(toQoins(plan.neurons))}};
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
   if(out.status==="planned"){
    const plan=await updateProject(user,project,pr=>{const pl=planOf(out,(pr.plans?.length??0)+1);(pr.plans??=[]).push(pl);return pl;});
    m.approval=approvalOf(out,plan,w);
   }
   if("reaction" in out&&out.reaction)emit(j,{type:"react",emoji:out.reaction});
   if(m.question)emit(j,{type:"question",...m.question});
   else emit(j,{type:"text",text:m.text});
   if(m.suggest)emit(j,{type:"suggest",choices:m.suggest});
   if(m.approval)emit(j,{type:"approval",...m.approval});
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

/** What the hub shows of the plans: each version and its status (never the model or the private turn). */
export async function planStatuses(user:string,project:string){
 return ((await getProject(user,project))?.plans??[]).map(p=>({version:p.version,status:p.status}));
}

const APPROVING=((globalThis as {__qooeOneApproving?:Set<string>}).__qooeOneApproving??=new Set());
/** The same approval always names the same job (lib/jobs.ts replays it): a second tap or a retried request never makes or charges twice. */
const keyFor=(user:string,project:string,version:number)=>{
 const h=createHash("sha256").update("qooe-one:"+user+":"+project+":"+version).digest("hex");
 return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
};
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
/** How long an approval waits for the result before saying it is still being made (pictures take seconds; a video can take minutes). */
const WAIT_MS=150_000,FOLLOW_MS=30*60_000;

/** The finished job as the chat's reply: the picture or video, or why nothing was made. */
function resultText(j:ReturnType<typeof toPublicJob>,w:Words):string{
 const out=j.outputs??[];
 if(j.state==="completed"&&out.length)return [w.made,"",...out.map(o=>o.kind==="video"?`[${w.watch}](${BASE}${o.url})`:`![](${BASE}${o.url})`)].join("\n");
 if(j.state==="completed_demo"||j.mode==="demo")return w.demo;
 return (j as {refused?:boolean}).refused?w.refused:w.notMade;
}

/**
 * Approves plan `version` of a project and makes it: a quote for exactly that plan (lib/quotes.ts), then Whoush's execution (lib/jobs.ts: its
 * moderation at execution, launch gates and ledger all apply), then the result in the chat. Waits up to WAIT_MS; a longer job is followed in the
 * background and its result added when it is ready. Returns the chat's line and the plan's status.
 */
export async function approvePlan(user:string,project:string,version:number,talk:Talk):Promise<{text:string;status:string}|null>{
 const w=W[talk],pr=await getProject(user,project),plan=pr?.plans?.find(p=>p.version===version);
 if(!pr||!plan)return null;
 const lock=user+"/"+project+"/"+version;
 if(plan.status!=="proposed"||APPROVING.has(lock))return {text:plan.status==="approved"?"":w.busy,status:plan.status};
 APPROVING.add(lock);
 try{
  let quote;
  try{
   const cfg={...(plan.aspectRatio?{aspectRatio:plan.aspectRatio}:{}),...(plan.audio!==undefined?{audio:plan.audio}:{})};
   try{quote=createQuote({modelId:plan.modelId,turnId:plan.turnId,configuration:cfg});}
   catch(e){if(e instanceof QuoteError&&e.code==="invalid_configuration"&&plan.aspectRatio)quote=createQuote({modelId:plan.modelId,turnId:plan.turnId,
    configuration:plan.audio!==undefined?{audio:plan.audio}:{}});else throw e;}
  }catch(e){
   // The plan's private turn is gone (this server restarted) or its price changed: a new request gets a new plan and price.
   if(e instanceof QuoteError){await settle(user,project,version,"rejected",w.expired);return {text:w.expired,status:"rejected"};}
   throw e;
  }
  const job=await executeApprovedQuote({token:quote.token,approved:true,idempotencyKey:keyFor(user,project,version),ownerId:"one:"+user,moderation:moderateAtExecution(quote.token)});
  await updateProject(user,project,p=>{const x=p.plans?.find(y=>y.version===version);if(x){x.status="approved";x.jobId=job.id;}});
  const done=await follow(job.id,user,WAIT_MS);
  if(done){const text=resultText(done,w);await addMessage(user,project,{role:"qooler",text,at:Date.now()/1000});return {text,status:"approved"};}
  await addMessage(user,project,{role:"qooler",text:w.slow,at:Date.now()/1000});
  void follow(job.id,user,FOLLOW_MS).then(async d=>{if(d)await addMessage(user,project,{role:"qooler",text:resultText(d,w),at:Date.now()/1000});}).catch(()=>{});
  return {text:w.slow,status:"approved"};
 }catch(e){
  // A refusal before anything was submitted (moderation, balance, a closed gate): nothing was made or charged.
  const code=(e as {code?:string}).code;
  if(code){await settle(user,project,version,"rejected",w.notMade);return {text:w.notMade,status:"rejected"};}
  throw e;
 }finally{APPROVING.delete(lock);}
}
async function settle(user:string,project:string,version:number,status:"rejected",text:string){
 await updateProject(user,project,p=>{const x=p.plans?.find(y=>y.version===version);if(x)x.status=status;p.messages.push({role:"qooler",text,at:Date.now()/1000});p.updated=Date.now()/1000;});
}
/** Polls the job until it ends or `ms` pass; the public view of the finished job, or null. */
async function follow(id:string,user:string,ms:number){
 const end=Date.now()+ms;
 for(let delay=1500;Date.now()<end;delay=Math.min(delay*1.3,8000)){
  const j=await pollJob(id,"one:"+user);if(!j)return null;
  if(isTerminal(j.state))return toPublicJob(j);
  await sleep(delay);
 }
 return null;
}
