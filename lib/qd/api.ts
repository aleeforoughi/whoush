/**
 * The Qooler Studio backend contract (studio/server.py), as the web chat uses it. The browser talks only to this app: next.config.ts proxies /api and /p to
 * the studio on 127.0.0.1:8790.
 */
import {rebase,withBase} from "./base";
import {PRODUCT} from "./product";
/** The engine's API base (lib/product.ts). */
const API=PRODUCT.api;

export type ProjectSummary={id:string;title:string;hasSite:boolean;/** Seconds since the epoch the site was last written, or null. */updated:number|null};
/** A one-tap answer from the front desk (studio/converse.py): `label` is what the button and the conversation show, `send` the full message sent. */
export type QuestionChoice={label:string;send:string;/** "Attach my files": opens the file picker, and the files go with `send` in one message. */attach?:boolean};
export type DeskQuestion={lead:string;question:string;choices:QuestionChoice[];/** The brief before a new brand's first pilots: what they need, then what they have. */brief?:"needs"|"assets"}
/** One pilot as the studio sends it (studio/pilots.py `card`): the PilotCard data plus where it lives in the hub. */
export type PilotData={id:string;letter:string;name:string;idea:string;preview:{kind:"image"|"page";url:string};palette:{name:string;value:string}[];
 type:{display:string;body:string;sample:string};rationale:string[];tradeoffs:{summary?:string;gains:string[];costs:string[]};
 /** "foundation-r<k>" or "template-landing-r<k>": the round. */kind:string;version:number;/** The live specimen (or template skeleton) page. */page:string;status:HubStatus;
 /** "template": a page structure on the approved foundation (studio/templates.py); otherwise a brand foundation. */stage?:PilotStage;
 /** A template's sections in order. */structure?:TemplateSlot[];/** A template's 390px full-page preview. */phone?:string;
 /** Feather's validator on the pilot's brand file (schema and WCAG contrast). */checks?:PilotChecks;
 /** The direction's own revision count (D's fourth version: 4) and its label ("D v4"); `version` is the hub's internal number and is never shown. */revision?:number;label?:string;
 /** What a message writes to refer to it ("#D-v4"). */tag?:string;
 /** The route it was drawn from (its hook shows under the name). */route?:Route};
/** Feather's validator on a pilot's brand file: "ok", or "checked" (recorded internally; never shown as a problem). */
export type PilotChecks={tokens:"ok"|"checked"|string;summary?:string;notes?:string[]};
export type PilotStage="foundation"|"template";
export type TemplateSlot={slot:string;purpose:string};
export type PilotRound={round:number;kind:string;cards:PilotData[];problems?:string[];stage?:PilotStage;/** The letters this job added to the set. */added?:string[];
 /** Whether to show the whole set: a new idea shows alone (only `added`) unless the person asked to compare. Missing: show all. */showAll?:boolean;
 /** A revision or a restore: the card is that one design at its new version, and the rest of the set is not offered. */revised?:boolean;/** How many directions the set has. */setSize?:number};
export type HubStatus="proposed"|"approved"|"chosen"|"rejected"|"deprecated"|"tampered";
/** The studio's approval request (studio/pilots.py `approval_request`); `request` is the ApprovalCard's data. */
export type ApprovalRequestData={subject:string;version:string;summary:string;affects:string[];preview?:{kind:"image"|"page";url:string};why?:string;
 /** What approving costs, in words ("120 Qoins"): paid work starts only from this approval. */price?:string};
export type ApprovalOut={scope:string;kind:string;version:number;status:HubStatus;request:ApprovalRequestData;/** The line's own revision (request.version reads "v3"). */revision?:number;/** Its "#" reference ("full-frame-fv1"). */tag?:string};
export type StoredMessage={role:"user"|"qooler";text:string;/** Seconds since the epoch. */at:number;files?:string[];
 /** On a stopped or failed turn: the request to send to pick up from where it stopped. */resume?:string;
 /** A front-desk reply (no build job), and the question it asked, when it asked one. */quick?:boolean;question?:DeskQuestion;
 /** A round of three pilots. */pilots?:PilotRound;/** A chosen pilot's foundation, waiting for approval. */approval?:ApprovalOut;
 /** One-tap next steps offered with a quick reply. */suggest?:QuestionChoice[];
 /** A widget the person asked to see, shown under the reply. */widget?:{widget:string;ref?:string|Record<string,string>|null;url?:string;reason?:string};
 /** A direction given while Qooler worked, and where the person pointed. */steer?:boolean;target?:Record<string,string>|null;
 /** A foundation or a template approved (from a choice: with its label, name and preview). */approved?:Approved;
 /** A comment pinned on a design: the message is its words with where (the chat shows its chip). */comment?:{id:string;text:string;target:CommentTarget;status:"queued"|"applying"|"done"|"open"};
 /** A design job's story: its brief, research, insights, references, moodboards and chapters, in order (kept with the message; job events are not). */story?:JobEvent[]};
/** What a choice approved: "D v12 · Full Frame". */
export type Approved={scope:"foundation"|"template"|string;version:number;kind?:string;label?:string;name?:string;preview?:string|{kind:"image"|"page";url:string}|null};
/** GET /api/projects/<p>/hub (studio/pilots.py `summary`). */
export type HubSummary={brand:{id:string;name:string;state:string;created?:number}|null;foundation:{version:number;status:HubStatus;name?:string|null}[];
 approved:number|null;pilots:{kind:string;cards:PilotData[]}[];artifacts:{kind:string;version:number;status:HubStatus;note?:string|null}[];
 /** Page templates (studio/templates.py `summary`). */templates?:{kind:string;version:number;status:HubStatus;name?:string|null}[];approved_template?:number|null;
 template_pilots?:{kind:string;cards:PilotData[]}[]};
import type {RefItem} from "./refs";
import type {CommentItem,CommentTarget} from "./comments";
import type {Brief,Insights,Moodboard,ReferenceItem,Route,Story} from "./pipeline";
/** GET /lines: {lines: {id: {scope, kind, latest, versions newest first}}, of: {"scope:kind:v": id}, revision: {"scope:kind:v": n}}. */
export type Lines={lines:Record<string,{scope:string;kind:string;latest:number;versions:number[]}>;of:Record<string,string>;revision?:Record<string,number>};
export type HistoryEntry={version:number;name?:string|null;status:HubStatus;note?:string;created?:number|null;restored_from?:number|null;revision_of?:number|null;
 preview?:string|null;page?:string|null;/** The line's own count and its label ("v4"); `version` is the hub's number. */revision?:number;label?:string};
export type LineHistory={line:string;scope:string;kind:string;latest:number;latestRevision?:number;versions:HistoryEntry[]};
export type ProjectDetail={id:string;messages:StoredMessage[];files:string[];running:string|null;hasSession:boolean};
export type UploadFile={name:string;/** A base64 data URL. */data:string};
export type ChatRequest={message:string;files:UploadFile[];/** What the conversation shows instead of `message` (for example "Carry on"). */display?:string;
 /**
  * "pilots": a first set of directions; "more-pilots": one new direction in the set (Mix, One more); "templates" and "more-templates": the same for page
  * structures; "revise": a change to one direction the person already has (Ask for changes, Comment), refined into its next version; "build": build on what is approved.
  */intent?:ChatIntent;
 /** With intent "revise": exactly which version is refined (studio/revise.py). */revise?:ReviseRef};
export type ChatIntent="pilots"|"templates"|"build"|"more-pilots"|"more-templates"|"revise";
/**
 * The version a revise refines: a chosen direction's foundation ("foundation", "brand", v), a chosen page structure ("template", "landing", v), or one
 * pilot in its set, foundation or template ("pilot", its kind, v).
 */
export type ReviseRef={scope:"foundation"|"template"|"pilot";kind:string;version:number};

/** The build's stages, in Whoush's order of telling (studio/server.py `STAGE_OF`). */
export const TURN_STAGES=["reading","planning","researching","building","checking","reviewing","brief","research","moodboards","drawing","devices","gate"] as const;
export type TurnStageId=(typeof TURN_STAGES)[number];

/** One event of a job's stream (GET /api/jobs/<id>/events). */
export type JobEvent=
 |{type:"session";id:string}
 |{type:"stage";stage:TurnStageId}
 |{type:"triage";mode:"reply"|"ask"|"make"|"show"|"lookup";ms?:number|null}
 |{type:"react";emoji:string}
 |{type:"note";stage:TurnStageId;kind:"story"|"facts";lines:string[]}
 |({type:"question"}&DeskQuestion)
 |{type:"suggest";choices:QuestionChoice[]}
 |{type:"widget";widget:string;ref?:string|Record<string,string>|null;url?:string;reason?:string}
 |{type:"focus";widget:string;ref?:string|Record<string,string>|null;reason:"working"|"direction"|"resuming"}
 |{type:"steer";text:string;target?:Record<string,string>|null}
 |{type:"steer-applying";text:string;target?:Record<string,string>|null}
 /** `current`: a revise's starting point (the design as it is), loaded before any change; not itself a change. */
 |{type:"draft";stage:PilotStage;round:string;letter:string;file:string;url:string;current?:boolean}
 /** A pilot job's first real event: the letters it will draw, and the set made so far when it adds one more. */
 |{type:"pilots-start";stage:PilotStage;round:string;letters:string[];existing?:(string|Partial<PilotData>)[];/** A revise: the name of the direction being refined, on its one artboard. */revising?:string}
 |{type:"media";id:string;letter?:string;slot?:string;kind:"image"|"video";state:"queued"|"generating"|"done"|"failed";progress?:number;estimate?:boolean;url?:string}
 /** The direction pipeline (studio/pipeline.py): a researched site with its screenshot, and each route's moodboard before it is drawn. */
 |({type:"brief"}&Partial<Brief>)
 /** A long step began (the studio's estimate from measured runs) and ended: the waiting game shows while it thinks. */
 |{type:"wait";task:string;stage?:string;estimate_s:number;label:string}
 |{type:"eta";started:number;phases:{id:string;label:string;estimate_s:number}[]}
 |{type:"eta-phase";id:string;at:number}
 |{type:"wait-done";task?:string}
 /** An added direction starts at Drawing: the brief, research and moodboards were done in an earlier round. */
 |{type:"pipeline-stage";stage:"brief"|"research"|"moodboards"|"drawing"|"devices"|"gate"}
 /** The personas' portraits, made after the brief: persona name → image. */
 |{type:"avatars";avatars:Record<string,string>}
 |{type:"browsing";kind:"search"|"page";query?:string;url?:string;name?:string;icon?:string}
 |({type:"story"}&Partial<Story>)
 |({type:"insights"}&Partial<Insights>)
 |{type:"research";category?:string;default_to_beat?:string;patterns?:string[];count?:number}
 |({type:"reference"}&ReferenceItem)
 |({type:"moodboard"}&Moodboard)
 /** Qooler starts fixing one viewport of a direction: the canvas follows it to that letter's Desktop, Tablet or Mobile artboard. */
 |{type:"viewport";letter:string;device:"desktop"|"tablet"|"mobile"}
 /** A comment on a design moved on (queued, being applied, done, or still to do when the job stopped first). */
 |{type:"comment";id:string;status:"queued"|"applying"|"done"|"open";text?:string;target?:CommentTarget}
 /** The live device check (studio/devices): one artboard being measured, what it found (boxes in the page's document pixels), fixed, passed; the review. */
 |{type:"check";letter:string;device:"mobile"|"tablet"|"desktop"|"all";phase:"scan"|"found"|"holds"|"fixing"|"review"|"clear"|"error";round?:string;page?:string;count?:number;issues?:{label:string;box:[number,number,number,number]}[]}
 |{type:"text";text:string}
 /** Web research (Qooe Research): a board of image references or facts; a later event with the same id (or naming it in `replaces`) takes its place. */
 |({type:"refs"}&import("./ref-board").RefBoard&{replaces?:string})
 |{type:"tool";verb:string;path:string;wrote:boolean;refused?:boolean;
  /** A write: lines added and removed, and the part of the page it touches in plain words ("Hero intro", "Whole file" for a new file). */added?:number;removed?:number;area?:string;
  /** What changed, in plain words: up to three names ("font-size, color", "section, h2, button", "open menu"). */changes?:string}
 |{type:"result";text:string;cost?:number|null;ms?:number|null;error?:boolean|null;/** A front-desk reply: no job ran. */quick?:boolean}
 |({type:"pilots"}&PilotRound)
 /** A revised foundation: the approval card of its next version (stored with the reply too). */
 |({type:"approval"}&ApprovalOut)
 |{type:"artifact";kind:string;version:number;status:HubStatus}
 |{type:"stopnote";text:string;resume:string}
 |{type:"error";text:string}
 |{type:"end";status:"done"|"stopped"|"failed";/** Milliseconds to the first step (studio telemetry; not shown). */first_ms?:number|null};
export type ToolEvent=Extract<JobEvent,{type:"tool"}>;

/** The site preview's address for a project. */
export const siteUrl=(project:string)=>withBase("/p/"+encodeURIComponent(project)+"/site/index.html");
/** An uploaded file of a project, as the studio serves it. */
export const uploadUrl=(project:string,name:string)=>withBase(PRODUCT.uploadPath(project,name));

export class ApiError extends Error{constructor(public status:number,message:string){super(message);}}

async function call<T>(url:string,init?:RequestInit):Promise<T>{
 const r=await fetch(withBase(url),{...init,headers:{...(init?.body?{"Content-Type":"application/json"}:{}),...init?.headers},cache:"no-store"});
 const body=await r.json().catch(()=>({})) as {error?:string};
 if(!r.ok)throw new ApiError(r.status,typeof body.error==="string"?body.error:"HTTP "+r.status);
 return rebase(body) as T;
}

export const listProjects=()=>call<{projects:ProjectSummary[];model:string}>(API+"/projects");
export const getProject=(p:string)=>call<ProjectDetail>(API+"/projects/"+encodeURIComponent(p));
/** Voice to text by Qooler, any language (the audio as a data URL); the text comes back to be sent as a message. */
export const transcribe=(audio:string,mime:string)=>call<{text:string}>(API+"/transcribe",{method:"POST",body:JSON.stringify({audio,mime})});
export const createProject=(name:string)=>call<{id:string}>(API+"/projects",{method:"POST",body:JSON.stringify({name})});
export const sendChat=(p:string,req:ChatRequest)=>call<{job:string}>(API+"/projects/"+encodeURIComponent(p)+"/chat",{method:"POST",body:JSON.stringify(req)});
export const stopJob=(job:string)=>call<{ok:boolean}>(API+"/jobs/"+encodeURIComponent(job)+"/stop",{method:"POST",body:"{}"});
/** A comment pinned on a design (POST /comments): queued into the running job (applied first), or it starts one (a revise when the target names a version). */
export const postComment=(p:string,body:{text:string;target:CommentTarget})=>call<{comment:CommentItem;job:string|null;queued:boolean}>(API+"/projects/"+encodeURIComponent(p)+"/comments",{method:"POST",body:JSON.stringify(body)});
/** Every comment of the project with its status (they survive reloads). */
export const getComments=(p:string)=>call<{comments:unknown[]}>(API+"/projects/"+encodeURIComponent(p)+"/comments");
/** A direction while Qooler works (POST /steer): applied at once, or, when nothing runs, the next turn. */
export const steerChat=(p:string,body:{message:string;display?:string;target?:Record<string,string>;files?:{name:string;data:string}[]})=>call<{job:string;steered:boolean;paused_now?:boolean}>(API+"/projects/"+encodeURIComponent(p)+"/steer",{method:"POST",body:JSON.stringify(body)});
export const getHub=(p:string)=>call<HubSummary>(API+"/projects/"+encodeURIComponent(p)+"/hub");
/** Choosing proposes the pilot's foundation as the next foundation version; it does not approve it. */
/** Choosing approves at once (studio, 2026-11-22): it returns what was approved, labelled by the direction's own version ("D v12"); an older studio returned an approval to ask for. */
export const choosePilot=(p:string,kind:string,version:number)=>call<{text:string;approved?:Approved;status?:HubStatus;approval?:ApprovalOut;/** The full website build this choice started (its job id). */build?:string}>(API+"/projects/"+encodeURIComponent(p)+"/pilots/choose",{method:"POST",body:JSON.stringify({kind,version})});
export const approveFoundation=(p:string,version:number,comment?:string)=>call<{text:string;status:HubStatus}>(API+"/projects/"+encodeURIComponent(p)+"/foundation/approve",{method:"POST",body:JSON.stringify({version,...(comment?{comment}:{})})});
export const approveTemplate=(p:string,version:number,comment?:string)=>call<{text:string;status:HubStatus}>(API+"/projects/"+encodeURIComponent(p)+"/template/approve",{method:"POST",body:JSON.stringify({version,...(comment?{comment}:{})})});
export const approveArtifact=(p:string,version:number)=>call<{status:HubStatus}>(API+"/projects/"+encodeURIComponent(p)+"/artifacts/approve",{method:"POST",body:JSON.stringify({version})});
/** The current site is saved as a version first, so nothing is lost. */
export const restoreArtifact=(p:string,version:number)=>call<{text:string;version:number}>(API+"/projects/"+encodeURIComponent(p)+"/artifacts/restore",{method:"POST",body:JSON.stringify({version})});
/** A file of a hub version, as the studio serves it. */
export const hubFile=(p:string,scope:string,kind:string,version:number,name:string)=>withBase("/p/"+encodeURIComponent(p)+"/hub/"+scope+"/"+kind+"/v"+version+"/"+name);
/** Every design's line and its latest version (studio/lineage.py `all_lines`): each card in the chat shows its line's newest. */
export const getLines=(p:string)=>call<Lines>(API+"/projects/"+encodeURIComponent(p)+"/lines");
/** Keeps the chosen references of a research board in the project (POST /research/<id>/save): where they went, in words. */
export const saveRefPicks=(p:string,board:string,ids:readonly string[])=>call<{saved:string[];where:string;board:import("./ref-board").RefBoard}>(API+"/projects/"+encodeURIComponent(p)+"/research/"+encodeURIComponent(board)+"/save",{method:"POST",body:JSON.stringify({ids})});
/** One card's line, newest first, for its version menu. */
export const getHistory=(p:string,scope:string,kind:string,version:number)=>call<LineHistory>(API+"/projects/"+encodeURIComponent(p)+"/history?"+new URLSearchParams({scope,kind,version:String(version)}));
/** Stores an earlier version again as the newest of its line; the conversation gets the act and the reply, like any other hub act. */
export const restoreVersion=(p:string,body:{scope:string;kind:string;version:number})=>call<{text:string;approval?:ApprovalOut;pilots?:PilotRound;lines?:Lines}>(API+"/projects/"+encodeURIComponent(p)+"/restore",{method:"POST",body:JSON.stringify(body)});
/** What a message can refer to with "#" (designs, their pieces, uploads, made images), newest first. */
/** The waiting game's scores in the person's profile (studio/game.py). */
export const getGameScores=()=>call<import("./game").GameScores>(API+"/game/scores");
export const postGameScore=(o:{score:number;level:number;played:number})=>call<import("./game").GameScores>(API+"/game/score",{method:"POST",body:JSON.stringify(o)});
/** Telling the person when work needs them or is ready (studio/notify.py): which channels work here, and what they chose (masked). */
export type NotifyState={channels:{email:boolean;sms:boolean};subscribed:{email?:string;phone?:string}};
export const getNotify=(p:string)=>call<NotifyState>(API+"/projects/"+encodeURIComponent(p)+"/notify");
export const setNotify=(p:string,v:{email?:string;phone?:string})=>call<NotifyState>(API+"/projects/"+encodeURIComponent(p)+"/notify",{method:"POST",body:JSON.stringify(v)});
export const getRefs=(p:string,q="")=>call<{items:RefItem[]}>(API+"/projects/"+encodeURIComponent(p)+"/refs"+(q?"?"+new URLSearchParams({q}):""));
export const resetProject=(p:string)=>call<{ok:boolean}>(API+"/projects/"+encodeURIComponent(p)+"/reset",{method:"POST",body:"{}"});
