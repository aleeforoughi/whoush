/**
 * The three-pilot flow in the chat (studio/pilots.py, studio/hub.py), as pure helpers: which round is actionable, which pilot is chosen, which approval
 * still waits, and the exact words Comment, Mix, One more and Ask for changes put in the conversation. Safe in the browser and in tests.
 */
import type {ApprovalOut,ChatIntent,ChatRequest,HubStatus,HubSummary,PilotChecks,PilotData,PilotRound,PilotStage,QuestionChoice,ReviseRef,StoredMessage,UploadFile} from "./api";
export type {PilotStage};
import {S} from "./strings";

/** What Mix can take from each pilot: a foundation's type, palette and layout; a template's first screen, section order and navigation. */
export type MixPart="type"|"palette"|"layout"|"firstScreen"|"order"|"navigation";
export const MIX_PARTS_BY_STAGE:Record<PilotStage,readonly MixPart[]>={foundation:["type","palette","layout"],template:["firstScreen","order","navigation"]};
export const MIX_PARTS:readonly MixPart[]=MIX_PARTS_BY_STAGE.foundation;
export type MixSelection=Partial<Record<MixPart,string>>;

/** Whether a round (or a card) is page templates: by its stage, or by its kind ("template-landing-r1"). */
export const isTemplate=(x:{stage?:PilotStage;kind?:string})=>x.stage==="template"||Boolean(x.kind?.startsWith("template-"));
export const stageOf=(r:Pick<PilotRound,"stage"|"kind">):PilotStage=>isTemplate(r)?"template":"foundation";
/** The intent of a set's new-direction follow-ups (Mix, One more): each adds exactly one direction to the same set. */
export const intentFor=(stage:PilotStage):ChatIntent=>stage==="template"?"more-templates":"more-pilots";

/** What the next typed message carries after a card's follow-up: its intent, and for a revise the exact version it refines. */
export type Follow={intent:ChatIntent;revise?:ReviseRef};
/**
 * Comment on a pilot is a change to THAT pilot, never a new direction: it revises the card's own version, foundation or page structure alike
 * (studio/revise.py).
 */
export function commentFollow(p:Pick<PilotData,"kind"|"version">):Follow{
 return {intent:"revise",revise:{scope:"pilot",kind:p.kind,version:p.version}};
}
/** Ask for changes on an approval refines that exact version (a foundation, or a page template) into its next one, under the same name. */
export function changesFollow(a:Pick<ApprovalOut,"scope"|"kind"|"version">):Follow{
 const template=scopeOf(a.scope)==="template";
 return {intent:"revise",revise:{scope:template?"template":"foundation",kind:a.kind||(template?"landing":"brand"),version:a.version}};
}
/** The chat request for a typed message after a follow-up: the message as typed, with the follow-up's intent and revise reference. */
export function followRequest(message:string,files:UploadFile[],follow:Follow|undefined,display?:string):ChatRequest{
 return {message,files,...(display?{display}:{}),...(follow?{intent:follow.intent}:{}),...(follow?.intent==="revise"&&follow.revise?{revise:follow.revise}:{})};
}
/** The stage a revise draws in: a page template's (a template approval, or a template pilot's kind), else a foundation's. */
export const reviseStage=(ref:ReviseRef):PilotStage=>ref.scope==="template"||(ref.scope==="pilot"&&isTemplate({kind:ref.kind}))?"template":"foundation";
/**
 * The one artboard a revise shows from its first second: the letter and name of what is being refined. A pilot: that card in the conversation.
 * A foundation or template version: its name (the hub's list, else the approval's summary "Halo: …") and the chosen pilot's letter in that stage.
 */
export function reviseBoard(messages:readonly StoredMessage[],hub:HubSummary|null,ref:ReviseRef):{letter:string;name:string}{
 const stage=reviseStage(ref),cards=messages.flatMap(m=>m.pilots&&stageOf(m.pilots)===stage?m.pilots.cards:[]);
 if(ref.scope==="pilot"){const c=cards.findLast(x=>x.kind===ref.kind&&x.version===ref.version);return {letter:c?.letter??"A",name:c?baseName(c.name):""};}
 const statuses=pilotStatuses(hub),summary=messages.findLast(m=>m.approval?.version===ref.version&&scopeOf(m.approval.scope)===stage)?.approval?.request.summary??"";
 const list=stage==="template"?hub?.templates??[]:hub?.foundation??[];
 const name=list.find(f=>f.version===ref.version)?.name||/^([^:]{1,40}):/.exec(summary)?.[1]?.trim()||"";
 const card=cards.findLast(c=>(statuses.get(c.id)??c.status)==="chosen")??cards.findLast(c=>baseName(c.name)===name);
 return {letter:card?.letter??"A",name:name||(card?baseName(card.name):"")};
}

const REVISED=/ \(revised\)$/;
const baseName=(n:string)=>n.replace(REVISED,"");
/** A set with a revised pilot: the original and its revision share a letter; the later one reads "Halo (revised)". Order and ids unchanged. */
export function withRevisions<T extends {letter:string;name:string}>(cards:readonly T[]):T[]{
 return cards.map((c,i)=>cards.slice(0,i).some(x=>x.letter===c.letter)&&!REVISED.test(c.name)?{...c,name:S.pilot.revised(c.name)}:c);
}
/** Whether this job added the card: its letter is in `added`, and it is the newest card of that letter (a revision, not the original). */
export const isAddedCard=(cards:readonly {id:string;letter:string}[],added:readonly string[],c:{id:string;letter:string})=>
 added.includes(c.letter)&&cards.findLast(x=>x.letter===c.letter)?.id===c.id;

/** The pilots' current statuses from the hub (a stored round keeps the status it had when it was made). */
export function pilotStatuses(hub:HubSummary|null):Map<string,HubStatus>{
 const m=new Map<string,HubStatus>();
 for(const r of [...hub?.pilots??[],...hub?.template_pilots??[]])for(const c of r.cards)m.set(c.id,c.status);
 return m;
}
/** The chosen pilot of a round, by the hub's status, else the round's own. */
export function chosenIn(cards:readonly PilotData[],statuses:Map<string,HubStatus>):string|undefined{
 return cards.find(c=>(statuses.get(c.id)??c.status)==="chosen")?.id;
}

export type MessageView=
 |{kind:"pilots";stage:PilotStage;actionable:boolean;chosen?:string}
 |{kind:"approval";scope:PilotStage;waiting:boolean;decided?:"approved";/** A later version of the same scope replaced it: shown quietly, "Replaced by v2." */superseded?:number}
 |{kind:"approved";scope:PilotStage;/** "See page structures": only on the latest foundation approval, until a template is approved or offered. */offerTemplates:boolean}
 |{kind:"plain"};
const scopeOf=(s:string|undefined):PilotStage=>s==="template"?"template":"foundation";
/**
 * How each stored message renders. Only the latest pilot round is actionable, and only while nothing runs and nothing in it is chosen; earlier rounds
 * show quietly with the chosen one marked. An approval waits while its foundation version is still proposed in the hub, it is the latest approval, and
 * nothing runs; once the hub says approved, it shows the decided record.
 */
export function messageViews(messages:readonly StoredMessage[],hub:HubSummary|null,busy:boolean):MessageView[]{
 const statuses=pilotStatuses(hub);
 // The latest round and the latest approval of each stage; the latest foundation approval and the latest template round.
 const lastPilots:Record<PilotStage,number>={foundation:-1,template:-1},lastApproval:Record<PilotStage,number>={foundation:-1,template:-1};
 let lastFoundationApproved=-1;
 messages.forEach((m,i)=>{
  if(m.role!=="qooler")return;
  if(m.pilots?.cards?.length)lastPilots[stageOf(m.pilots)]=i;
  if(m.approval)lastApproval[scopeOf(m.approval.scope)]=i;
  if(m.approved&&scopeOf(m.approved.scope)==="foundation")lastFoundationApproved=i;
 });
 // The newest approval version of each scope: an earlier, unapproved one is superseded by it.
 const newest:Record<PilotStage,number>={foundation:0,template:0};
 for(const m of messages)if(m.role==="qooler"&&m.approval){const sc=scopeOf(m.approval.scope);newest[sc]=Math.max(newest[sc],m.approval.version);}
 const templateApproved=Boolean(hub?.approved_template)||(hub?.templates??[]).some(t=>t.status==="approved")||messages.some(m=>m.approved&&scopeOf(m.approved.scope)==="template");
 return messages.map((m,i)=>{
  if(m.role==="qooler"&&m.pilots?.cards?.length){
   const stage=stageOf(m.pilots),chosen=chosenIn(m.pilots.cards,statuses);
   return {kind:"pilots",stage,actionable:i===lastPilots[stage]&&!busy&&!chosen,...(chosen?{chosen}:{})};
  }
  if(m.role==="qooler"&&m.approval){
   const scope=scopeOf(m.approval.scope);
   const list=scope==="template"?hub?.templates??[]:hub?.foundation??[];
   const st=list.find(f=>f.version===m.approval!.version)?.status??m.approval.status;
   if(st==="approved")return {kind:"approval",scope,waiting:false,decided:"approved"};
   if(newest[scope]>m.approval.version)return {kind:"approval",scope,waiting:false,superseded:newest[scope]};
   return {kind:"approval",scope,waiting:i===lastApproval[scope]&&!busy&&st==="proposed"};
  }
  if(m.role==="qooler"&&m.approved){
   const scope=scopeOf(m.approved.scope);
   return {kind:"approved",scope,offerTemplates:scope==="foundation"&&i===lastFoundationApproved&&!busy&&!templateApproved&&lastPilots.template<i};
  }
  return {kind:"plain"};
 });
}

/** "About pilot B (Night Kiln): ": Comment's prefill. */
export const commentPrefix=(p:{letter:string;name:string;stage?:PilotStage;kind?:string})=>(isTemplate(p)?S.pilot.templateCommentPrefix:S.pilot.commentPrefix)(p.letter,p.name);
/** "Change in v3: ": Ask for changes' prefill. `version` is "v3" or 3. */
export const changesPrefix=(version:string|number)=>S.approval.changesPrefix(String(version).replace(/^v/,""));
/** "One more direction, different from A and B." */
export const oneMoreMessage=(letters:readonly string[],stage:PilotStage="foundation")=>(stage==="template"?S.pilot.oneMoreTemplate:S.pilot.oneMoreMessage)(letters);
/** "See page structures" sends this, with intent "templates". */
export const templatesRequest=()=>({message:S.pilot.showTemplatesMessage,files:[],display:S.pilot.showTemplates,intent:"templates" as const});

/**
 * "Mix: B's type with C's palette and layout": the parts grouped by the pilot they come from, in the order type, palette, layout; the first group leads.
 * Null when every part comes from one pilot (that is choosing it, not mixing).
 */
export function mixMessage(sel:MixSelection,names:Record<string,string>=S.pilot.mixPartNames,parts:readonly MixPart[]=MIX_PARTS):string|null{
 const groups:{letter:string;parts:string[]}[]=[];
 for(const part of parts){const l=sel[part];if(!l)continue;let g=groups.find(x=>x.letter===l);if(!g){g={letter:l,parts:[]};groups.push(g);}g.parts.push(names[part]);}
 if(groups.length<2)return null;
 const list=(xs:string[])=>xs.length<2?xs[0]:xs.slice(0,-1).join(", ")+" and "+xs.at(-1);
 return "Mix: "+groups.map(g=>g.letter+"'s "+list(g.parts)).join(" with ");
}

/**
 * Restore asks first: the exact question, then the restore only on yes. `ask` shows the question and resolves with the answer.
 * Returns the studio's answer, or null when the person said no.
 */
export async function confirmRestore<T>(version:number,ask:(question:string)=>Promise<boolean>,restore:(version:number)=>Promise<T>):Promise<T|null>{
 if(!await ask(S.versions.restoreAsk(version)))return null;
 return restore(version);
}

/** The one-tap next steps to show under message `i`: only on the last message, only while nothing runs (studio/converse.py `suggest`). */
export function suggestionsFor(messages:readonly StoredMessage[],i:number,busy:boolean):QuestionChoice[]{
 const m=messages[i];
 if(busy||i!==messages.length-1||m?.role!=="qooler"||!Array.isArray(m.suggest))return [];
 return m.suggest.filter(c=>c&&c.label&&c.send).slice(0,3);
}
/**
 * What a question's choice does: most send their answer at once; "Attach my files" (attach) opens the file picker instead, and the picked files go
 * with its answer prefilled in the composer, sent in one tap. Cancelling the picker does nothing.
 */
export function choiceAction(c:QuestionChoice):{kind:"send";request:{message:string;files:[];display:string}}|{kind:"attach";prefill:string}{
 return c.attach?{kind:"attach",prefill:c.send}:{kind:"send",request:{message:c.send,files:[],display:c.label}};
}
/** A suggestion as the chat request it sends: `send` as the message, `label` in the conversation. */
export const suggestionRequest=(c:QuestionChoice)=>({message:c.send,files:[],display:c.label});

/**
 * The brand-file check as the person sees it: Qooler fixes problems itself before a pilot is shown, so the card only ever says the quiet good news
 * (`ok`, with a tick) or nothing at all. "checked" and anything else stay internal: no warning, no notes, no failure wording.
 */
export type ChecksView={tone:"ok";summary:string}|null;
export function checksView(c:PilotChecks|undefined):ChecksView{
 return c?.tokens==="ok"?{tone:"ok",summary:c.summary?.trim()||S.pilot.checksOk}:null;
}

/** A choice that started the full website build: the job to follow at once, the same as one the person started (else null). */
export const buildToFollow=(r:{build?:unknown}|null|undefined)=>r&&typeof r.build==="string"&&/^[\w-]+$/.test(r.build)?r.build:null;
