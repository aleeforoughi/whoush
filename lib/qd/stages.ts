/**
 * Qooler's live progress, as Whoush tells it (lib/agent-stream.ts STAGE_TEXT and STAGE_DONE_TEXT there): the studio sends a `stage` event as each stage of
 * the turn starts (reading, planning, researching, building, checking, reviewing), a `note` with the plan's story lines while it plans, and every tool step
 * (studio/server.py `simplify`). The stage drives the live line and the expandable "what I did this turn" list; the tool steps are the detail lines under
 * their stage. A stream with no stage events (an older studio) falls back to the stage each step implies. Pure; safe in the browser and in tests.
 */
import {TURN_STAGES,type ApprovalOut,type DeskQuestion,type QuestionChoice,type HubStatus,type JobEvent,type PilotRound,type ToolEvent,type TurnStageId} from "./api";
import {S} from "./strings";
import {applyMedia,type MediaEvent,type MediaInfo} from "./media";
import {activityCards,type ActivityCard} from "./activity";
import {PIPELINE_STAGES,applyAvatars,applyBrief,applyBrowse,applyInsights,applyMoodboard,applyReference,applyResearch,applyStory,emptyPipeline,enterStage,markCanvas,stageFromStep,stageFromText,type PipelineStage,type PipelineState} from "./pipeline";
import {applyCheck,type CheckEvent,type ChecksState} from "./checks";
import type {Eta} from "./wait";
import {startCanvas,applyDraft,applyViewport,buildCaption,draftCaption,emptyCanvas,handoverPlan,nextLine,parseNarration,type CanvasState,type DraftEvent,type Letter} from "./canvas";

/** The live line for each stage, and the ticked line once it is done. */
export const STAGE_TEXT:Record<TurnStageId,string>=S.stages.live;
export const STAGE_DONE_TEXT:Record<TurnStageId,string>=S.stages.done;
export const isStage=(s:unknown):s is TurnStageId=>typeof s==="string"&&(TURN_STAGES as readonly string[]).includes(s);

/** The last two parts of a path, or the text itself when it has no folders (a skill name, a search pattern). */
export const shortPath=(path:string)=>{const p=path.replace(/\/+$/,"");return p.split("/").slice(-2).join("/")||p;};

/** The stage a step implies, the same rule as the studio's `stage_for` (used only when the stream sends no stage events). */
export function stageOf(e:Pick<ToolEvent,"verb"|"path"|"wrote">):TurnStageId{
 const path=e.path??"";
 if(e.verb==="Asked an agent")return "reviewing";
 if(/check\.py/.test(path)||e.verb==="Bash")return "checking";
 if(e.wrote&&/\/site\//.test(path))return "building";
 if(e.wrote)return "planning";
 if(["Used skill","Searched the web","Read the web page"].includes(e.verb))return "researching";
 return "reading";
}

/** A finished step as one plain line: its verb, then what it touched ("Wrote site/index.html", "Asked an agent: judge the homepage"). */
export function doneText(e:Pick<ToolEvent,"verb"|"path">):string{
 const what=e.path?.trim();
 // The shell runs only the browser check in the studio; its "path" is the command or its description.
 if(e.verb==="Bash")return what&&!/check\.py/.test(what)?S.progress.ran(what):S.progress.ranCheck;
 if(!what)return e.verb;
 if(e.verb==="Asked an agent"||e.verb==="Used skill")return e.verb+": "+what;
 return e.verb+" "+(/[/.]/.test(what)?shortPath(what):what);
}

export type TurnStep={verb:string;path:string;wrote:boolean;refused:boolean;text:string;/** A write's lines added and removed, and the part it touched. */added?:number;removed?:number;area?:string;changes?:string};
/** One stage of the turn: its steps (the detail lines) and the story lines the studio sent for it. */
export type StageRun={stage:TurnStageId;steps:TurnStep[];story:string[];facts:string[];/** What Qooler said while this stage ran ("Picking up where we stopped: …"). */said?:string[]};
/** Everything the chat knows about a turn while it runs and after. */
export type TurnState={
 /** Stages in the order they started; the last one is current while the turn runs. */stages:StageRun[];
 narration:string[];
 /** The front desk's decision: reply, ask, make, show, or lookup (a web answer). */triage?:"reply"|"ask"|"make"|"show"|"lookup";
 /** Qooler's reaction to the person's message (Slack-style). */react?:string;
 question?:DeskQuestion;
 /** One-tap next steps offered with a quick reply. */suggest?:QuestionChoice[];
 /** A round of three pilots made this turn. */pilots?:PilotRound;
 /** A revised foundation's next version, waiting for approval. */approval?:ApprovalOut;
 /** The site saved as a hub version at the end of a build. */artifact?:{kind:string;version:number;status:HubStatus};
 result?:{text:string;cost:number|null;ms:number|null;error:boolean;quick:boolean};
 stopnote?:{text:string;resume:string};error?:string;end?:"done"|"stopped"|"failed"|"lost";
 /** Files written this turn (distinct paths): the preview reloads when this grows. */wrote:string[];
 /** Whether the stream has sent stage events (then steps never move the stage themselves). */staged:boolean;
 /** Web research boards made this turn (image references or facts), newest last. */refs?:RefBoard[];
 /** The Live Canvas of a pilot job: the three artboards as the draft events describe them. */canvas?:CanvasState;
 /** The live caption: what Qooler is doing right now (a narration line, else the latest draft, else the stage), and the one before it. */
 caption?:{text:string;letter?:Letter;seq:number};prevCaption?:string;
 /** Images and films being made for the drafts, by id (only real states and real percentages). */media?:Record<string,MediaInfo>;
 /** A direction round's enforced stages (brief, research, moodboards, drawing, devices, gate), its references and its moodboards. */pipeline?:PipelineState;
 /** Where Qooler worked this turn, in order (each focus, with the caption it left behind): the work cards are folded from it. */focusLog?:{widget:string;ref?:unknown;reason:"working"|"direction"|"resuming";caption?:string}[];
 /** A widget the person asked to see (no job). */shown?:{widget:string;ref?:unknown;url?:string};
 /** The live device check on the artboards (the studio's `check` events), by letter; gone once the cards arrive or the turn ends. */checks?:ChecksState;
 /**
  * The design is being changed this turn (designLive): the live artboards open from the first real change and stay open for the turn. Reading,
  * planning, notes and a revise's starting point (`current` drafts) never set it.
  */live?:boolean;
 /** How many times the artboards visibly moved this turn (a change, a viewport): the live view folds when this stops growing for 12 s. */activity?:number;
 /** A long step is thinking: its label and the studio's measured estimate in seconds (seq starts the clock again for each step). */wait?:{task:string;label:string;estimate:number;seq:number};
 /**
  * The round's honest timeline (the studio's measured phases, steptimes.round_eta): when it started (epoch seconds, so a reload keeps the right time),
  * each phase's estimate, and when each phase began. The percentage and time left come from it (lib/wait.ts: jobProgress).
  */eta?:Eta;
 /** Directions given while it worked. */steers?:{text:string;target?:Record<string,string>|null}[]};

export const emptyTurn=():TurnState=>({stages:[],narration:[],wrote:[],staged:false});

/** The stage run for `stage`: the current one when it matches, otherwise a new one started now. */
function enter(t:TurnState,stage:TurnStageId):StageRun[]{
 const last=t.stages.at(-1);
 return last?.stage===stage?t.stages:[...t.stages,{stage,steps:[],story:[],facts:[]}];
}
const patchLast=(stages:StageRun[],f:(r:StageRun)=>StageRun)=>stages.length?[...stages.slice(0,-1),f(stages[stages.length-1])]:stages;

/** Browsing means research has begun (it never moves a later stage back). */
const enterStageIfNew=(p:PipelineState,stage:PipelineStage)=>enterStage(p,stage);
const isPipelineStage=(s:unknown):s is PipelineStage=>typeof s==="string"&&(PIPELINE_STAGES as readonly string[]).includes(s);
/** A direction round moves to a stage (never back); the caption says the new stage when nothing more specific is being said. */
function toStage(t:TurnState,stage:PipelineStage|null,say=true):TurnState{
 if(!stage||!t.pipeline)return t;
 const p=enterStage(t.pipeline,stage);if(p===t.pipeline)return t;
 const u={...t,pipeline:p};return say?caption(u,STAGE_TEXT[stage]):u;
}

/** Folds one event into the turn. Pure: returns a new state. */
export function applyEvent(t:TurnState,e:JobEvent):TurnState{
 const f=fold(t,e),change=changesDesign(e);
 // Movement on the artboards (a change, or Qooler moving to a viewport) is counted: the live view folds when it goes quiet and opens again on the next.
 const moved=change||e.type==="viewport"?{...f,activity:(f.activity??0)+1}:f,u=!moved.live&&change?{...moved,live:true}:moved;
 // The direction pipeline follows what the events show (a stage event, a step, a draft, a viewport, the gate's lines).
 if(!u.pipeline)return u;
 if(e.type==="draft"&&!e.current)return toStage({...u,pipeline:markCanvas(u.pipeline)},"drawing",false);
 if(e.type==="viewport")return toStage({...u,pipeline:markCanvas(u.pipeline)},"devices",false);
 if(e.type==="check")return e.phase==="clear"?u:toStage(u,e.phase==="review"?"gate":"devices",false);
 if(e.type==="text")return toStage(u,stageFromText(e.text),false);
 if(e.type==="tool")return toStage(u,stageFromStep(e.verb));
 return u;
}
function fold(t:TurnState,e:JobEvent):TurnState{
 switch(e.type){
  case "stage":{
   if(!isStage(e.stage))return t;
   if(isPipelineStage(e.stage))return toStage({...t,staged:true,stages:enter(t,e.stage)},e.stage);
   const u={...t,staged:true,stages:enter(t,e.stage)};
   // A build's caption follows its stage until Qooler narrates; a pilot job's follows its drafts.
   return u.canvas?u:caption(u,STAGE_TEXT[e.stage]);
  }
  case "pilots-start":{
   // The canvas from the first second: placeholders for the letters this job draws, the set so far settled; the caption on the stage line.
   // A revise draws one artboard: the direction being refined, under its own name.
   // A revise redraws one direction and goes through the gate; a new round starts at the brief.
   if(e.revising)return caption({...t,pipeline:enterStage(emptyPipeline(),"drawing"),canvas:{...startCanvas(e.stage,e.letters??[],[]),revising:e.revising}},S.canvas.revisingCaption(e.revising));
   const canvas=startCanvas(e.stage,e.letters??[],e.existing??[]);
   return caption({...t,canvas,pipeline:enterStage(t.pipeline??emptyPipeline(),"brief")},S.canvas.readingBrief);
  }
  case "draft":{
   const canvas=applyDraft(t.canvas??emptyCanvas(e.stage),e as DraftEvent);
   // A revise's starting point loads quietly (so the artboards open on the current design); only a real change says "Drawing…".
   if(e.current)return {...t,canvas};
   const line=draftCaption(canvas);
   return caption({...t,canvas},line??t.caption?.text??"",canvas.last?.letter);
  }
  case "viewport":return t.canvas?{...t,canvas:applyViewport(t.canvas,e)}:t;
  case "check":{
   const checks=applyCheck(t.checks,e as CheckEvent);if(checks===t.checks)return t;
   const u={...t,checks},d=S.checks.device[e.device]??"",c=S.checks.caption,n=checks.letters[e.letter]?.devices[e.device as "mobile"]?.issues.length??0;
   // The caption says what the artboards show, so the device check never reads as a pause; a check that could not run stays quiet.
   const line=e.phase==="scan"&&d?c.scan(e.letter,d):e.phase==="found"&&d&&n?c.found(e.letter,n,d):e.phase==="fixing"&&d?c.fixing(e.letter,d):e.phase==="holds"&&d?c.holds(e.letter,d):e.phase==="review"?c.review(e.letter):"";
   return line?caption(u,line,e.letter):u;
  }
  case "triage":return {...t,triage:e.mode};
  case "refs":return e.id?{...t,refs:upsertBoard(t.refs,e)}:t;
  case "react":return e.emoji?{...t,react:e.emoji}:t;
  case "note":{
   if(!isStage(e.stage)||!Array.isArray(e.lines))return t;
   const lines=e.lines.filter(l=>typeof l==="string"&&l.trim()).map(l=>l.trim().slice(0,160)).slice(0,6);
   const i=t.stages.findLastIndex(r=>r.stage===e.stage);
   const stages=i>=0?t.stages:[...t.stages,{stage:e.stage,steps:[],story:[],facts:[]}];
   const at=i>=0?i:stages.length-1,key=e.kind==="facts"?"facts":"story";
   return {...t,stages:stages.map((r,j)=>j===at?{...r,[key]:[...r[key],...lines].slice(0,8)}:r)};
  }
  case "question":return {...t,question:{lead:e.lead??"",question:e.question,choices:(e.choices??[]).filter(c=>c&&c.label&&c.send).slice(0,3)}};
  case "pilots":return Array.isArray(e.cards)&&e.cards.length?{...t,checks:undefined,...(t.canvas?{canvas:handoverPlan(t.canvas,e.cards).canvas}:{}),pilots:{round:e.round,kind:e.kind,cards:e.cards,problems:e.problems??[],...(e.stage?{stage:e.stage}:{}),...(Array.isArray(e.added)?{added:e.added}:{})}}:t;
  // A revised foundation: its next version's approval card takes over from the one artboard.
  case "approval":return e.request&&typeof e.version==="number"?{...t,checks:undefined,...(t.canvas?{canvas:{...t.canvas,done:true,active:null}}:{}),approval:{scope:e.scope,kind:e.kind,version:e.version,status:e.status,request:e.request}}:t;
  case "artifact":return typeof e.version==="number"?{...t,artifact:{kind:e.kind,version:e.version,status:e.status}}:t;
  case "tool":{
   const step:TurnStep={verb:e.verb,path:e.path??"",wrote:Boolean(e.wrote),refused:Boolean(e.refused),text:doneText(e),
    ...(typeof e.added==="number"?{added:e.added}:{}),...(typeof e.removed==="number"?{removed:e.removed}:{}),...(typeof e.area==="string"&&e.area.trim()?{area:e.area.trim()}:{}),...(typeof e.changes==="string"&&e.changes.trim()?{changes:e.changes.trim()}:{})};
   const wrote=e.wrote&&e.path&&!t.wrote.includes(e.path)?[...t.wrote,e.path]:t.wrote;
   const stages=t.staged?(t.stages.length?t.stages:enter(t,"reading")):enter(t,stageOf(e));
   return {...t,wrote,stages:patchLast(stages,r=>({...r,steps:[...r.steps,step]}))};
  }
  case "browsing":{const p=applyBrowse(enterStageIfNew(t.pipeline??emptyPipeline(),"research"),e);return {...t,pipeline:p};}
  case "insights":return {...t,pipeline:applyInsights(t.pipeline??emptyPipeline(),e)};
  case "story":return {...t,pipeline:applyStory(t.pipeline??emptyPipeline(),e)};
  case "brief":return caption({...t,pipeline:applyBrief(t.pipeline??emptyPipeline(),e)},S.pipeline.briefReady);
  case "pipeline-stage":return {...t,pipeline:enterStage(t.pipeline??emptyPipeline(),e.stage)};
  case "avatars":return t.pipeline?{...t,pipeline:applyAvatars(t.pipeline,e.avatars)}:t;
  case "wait":return {...t,wait:{task:e.task,label:e.label,estimate:Math.max(10,Number(e.estimate_s)||120),seq:(t.wait?.seq??0)+1}};
  case "wait-done":return t.wait?{...t,wait:undefined}:t;
  case "eta":return Array.isArray(e.phases)&&Number(e.started)>0?{...t,eta:{started:Number(e.started),phases:e.phases.map(x=>({id:String(x.id),label:String(x.label),estimate:Math.max(0,Number(x.estimate_s)||0)})),at:{[e.phases[0]?.id??"research"]:Number(e.started)}}}:t;
  case "eta-phase":return t.eta&&Number(e.at)>0?{...t,eta:{...t.eta,at:{...t.eta.at,[e.id]:Number(e.at)}}}:t;
  case "research":return caption({...t,pipeline:applyResearch(t.pipeline??emptyPipeline(),e)},STAGE_TEXT.research);
  case "reference":{const p=applyReference(t.pipeline??emptyPipeline(),e);const u={...t,pipeline:p};return t.pipeline?.stage!=="research"&&p.stage==="research"?caption(u,STAGE_TEXT.research):u;}
  case "moodboard":{const p=applyMoodboard(t.pipeline??emptyPipeline(),e);return caption({...t,pipeline:p},S.pipeline.moodboard(e.letter)+(e.name?": "+e.name:""),e.letter);}
  case "media":return {...t,media:applyMedia(t.media??{},e as MediaEvent)};
  case "widget":return {...t,shown:{widget:e.widget,ref:e.ref,...(e.url?{url:e.url}:{})}};
  case "focus":return {...t,focusLog:[...(t.focusLog??[]),{widget:e.widget,ref:e.ref,reason:e.reason,...(t.caption?{caption:t.caption.text}:{})}]};
  case "steer":return caption({...t,steers:[...(t.steers??[]),{text:e.text,target:e.target??null}]},S.widgets.heard(buildCaption(e.text)));
  case "steer-applying":return caption(t,S.widgets.applying(buildCaption(e.text)));
  case "suggest":{const choices=(e.choices??[]).filter(c=>c&&c.label&&c.send).slice(0,3);return choices.length?{...t,suggest:choices}:t;}
  case "text":{
   const said=e.text.trim();if(!said)return t;
   const narr=parseNarration(said);
   // A line for one artboard ("B: …") is that artboard's caption; any other narration is captioned by its first sentence, cut to about 90 characters.
   t=caption(t,narr?narr.text:buildCaption(said),narr?.letter);
   // Narration is the live line of the stage it was said in (a resumed job says "Picking up where we stopped: …" within its first second).
   const stages=t.stages.length?t.stages:enter(t,"reading");
   return {...t,narration:[...t.narration,said],stages:patchLast(stages,r=>({...r,said:[...(r.said??[]),said].slice(-4)}))};
  }
  case "result":return {...t,result:{text:e.text??"",cost:e.cost??null,ms:e.ms??null,error:Boolean(e.error),quick:Boolean(e.quick)}};
  case "stopnote":return {...t,stopnote:{text:e.text,resume:e.resume}};
  // A problem inside the job is Qooler's to fix in the background: the person sees a calm line, not an error (it is kept for the record).
  case "error":return caption({...t,error:e.text},t.canvas?S.calm.direction:S.calm.background);
  // A failed end is final: the calm "Checking…" line would no longer be true, so the last line says it plainly (the card offers Try again).
  case "end":return e.status==="failed"?caption({...t,checks:undefined,end:e.status},S.calm.failed):{...t,checks:undefined,end:e.status};
  default:return t;
 }
}

/** A file of the site's design: its pages, styles, scripts, data and drawings (never the project's notes, profile or decisions). */
export const isDesignFile=(path:string)=>/\/site\/.+\.(html?|css|m?js|json|svg)$/i.test(path);
/**
 * Whether an event is a change to the design that the artboards can show: a direction or revision file written (not a revise's starting point), a
 * site file of the design written, an image or film being made for a design, or the device check (visible work on the artboards).
 */
export function changesDesign(e:JobEvent):boolean{
 switch(e.type){
  case "draft":return !e.current;
  case "tool":return Boolean(e.wrote&&e.path&&isDesignFile(e.path));
  case "media":return true;
  case "check":return e.phase!=="clear";
  default:return false;
 }
}
/**
 * Whether the live artboards are open for this turn (the owner, 2026-11-22: "only when there is a design change that can show progress of design live in
 * artboard it opens that"): from the first change to the design on, never before, never closing again within the turn.
 */
export const designLive=(t:TurnState)=>Boolean(t.live);

/** Replaces the caption with a new line (the old one becomes "Just did"); the same line again changes nothing. */
function caption(t:TurnState,text:string,letter?:Letter):TurnState{
 if(!text||t.caption?.text===text)return t;
 return {...t,caption:{text,...(letter?{letter}:{}),seq:(t.caption?.seq??0)+1},...(t.caption?{prevCaption:t.caption.text}:{})};
}
/** The Next line: from the pilots' pass order on the canvas, else the build's stage order; null when not known. */
export const turnNext=(t:TurnState)=>t.canvas?nextLine(t.canvas):nextLine(null,t.stages.at(-1)?.stage??null);

/** All steps of the turn, in order. */
export const allSteps=(t:TurnState)=>t.stages.flatMap(r=>r.steps);
/** The live line: the current stage's text, or "Reading your message…" before the first event. */
export const currentStage=(t:TurnState)=>STAGE_TEXT[t.stages.at(-1)?.stage??"reading"];
/**
 * The lines that cycle under the live stage line (Whoush's TurnProgress `live`): the current stage's story lines from the studio (the plan story, shown one
 * after another), then what it found. A stage with none shows its own line ("Building the site…").
 */
export function liveLines(t:TurnState):string[]{
 const r=t.stages.at(-1);if(!r)return [];
 if(r.story.length||r.facts.length)return [...r.story,...r.facts];
 const said=r.said?.at(-1);
 return said?[firstSentence(said)]:[];
}
/** The first sentence of a narration, at most 140 characters, for the one-line status. */
export function firstSentence(s:string):string{
 const line=s.split("\n").find(x=>x.trim())?.trim()??"";
 const first=/^(.+?[.!?])(\s|$)/.exec(line)?.[1]??line;
 return first.length>140?first.slice(0,139)+"…":first;
}
/** The current stage's steps so far: the detail lines under it in the open list. */
export const currentSteps=(t:TurnState,edits=true)=>t.stages.at(-1)?.steps.filter(s=>edits||!s.wrote).map(s=>s.text)??[];
/** The stages already finished, for the expandable list: ticked, each with its steps as details. While the turn runs, the last stage is current, not done. */
export function doneStages(t:TurnState,running:boolean,edits=true):{text:string;details:string[];story:string[];cards:ActivityCard[]}[]{
 const done=running?t.stages.slice(0,-1):t.stages;
 // Without `edits`, the files written show only as friendly names in the build card (people never see code).
 return done.map(r=>{const steps=r.steps.filter(s=>edits||!s.wrote);
  return {text:STAGE_DONE_TEXT[r.stage],details:[...r.story,...steps.map(s=>s.text)],story:r.story,cards:activityCards(steps)};});
}
/** The current stage's steps as activity cards (titles and descriptions people can read; failures dropped, a retry shown once). */
export const currentCards=(t:TurnState,edits=true):ActivityCard[]=>activityCards(t.stages.at(-1)?.steps.filter(s=>edits||!s.wrote)??[]);
/** "12 steps · 3 files written": the summary line of a finished turn. */
export function turnSummary(t:TurnState):string{
 const n=allSteps(t).length;
 return [S.progress.steps(n),t.wrote.length?S.progress.wrote(t.wrote.length):""].filter(Boolean).join(" · ");
}

/**
 * A build reply begins with one to three short sentences, then a line `---`, then the details (studio/server.py). The part above is the message; the rest
 * folds under "Details". A reply with no such line is all message.
 */
export function splitReply(text:string):{lead:string;details:string}{
 const m=/^[ \t]*-{3,}[ \t]*$/m.exec(text);
 if(!m)return {lead:text.trim(),details:""};
 const lead=text.slice(0,m.index).trim(),details=text.slice(m.index+m[0].length).trim();
 return lead?{lead,details}:{lead:details,details:""};
}

/** A stored message's story (the design job's brief, research, insights, references, moodboards and chapters, in order) as the pipeline the cards read. */
export function pipelineFromStory(events:readonly unknown[]|undefined):PipelineState|null{
 if(!Array.isArray(events)||!events.length)return null;
 let t:TurnState={...emptyTurn(),pipeline:emptyPipeline()};
 for(const e of events)if(e&&typeof e==="object"&&typeof (e as {type?:unknown}).type==="string")t=applyEvent(t,e as JobEvent);
 return t.pipeline??null;
}
// Qooe Research boards (the `refs` event); at the end so the products' own import slots above stay apart.
import {upsertBoard,type RefBoard} from "./ref-board";
