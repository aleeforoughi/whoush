"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {WaitingStage} from "@/components/qd/wait-game";
import {jobProgress,pctText,showWait,stageEstimate,waitProgress} from "@/lib/qd/wait";
import {drawingStarted} from "@/lib/qd/pipeline";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {STAGE_TEXT,designLive,type TurnState} from "@/lib/qd/stages";
import {S} from "@/lib/qd/strings";

/** The waiting game with what is happening, an honest percentage with two decimals, and about how long is left (an estimate). */
function WaitCard({label,percent,left,note,done,onContinue,onStarted}:{label:string;percent:number;left:number|null;note?:ReactNode;done?:boolean;onContinue?:()=>void;onStarted?:(on:boolean)=>void}){
 return <div className="whoush-widget qooler-fade-in flex w-full flex-col gap-3 rounded-card p-4 md:max-w-[36rem]">
  <WaitingStage status={done?label:label+" · "+(left!==null?S.wait.left(left):S.wait.longer)} percent={Math.round(percent)} figure={done?"100%":pctText(percent)}
   done={done} {...(onContinue?{onContinue}:{})} {...(onStarted?{onStarted}:{})}><span className="whoush-generating pointer-events-none absolute inset-0"/></WaitingStage>
  {!done&&note}
 </div>;
}

/** Seconds into a turn before the game opens: a quick reply never flashes it. */
export const GAME_OPEN_S=6;
/** Seconds the live board must stand still before the game comes back (a pause between drafts never flashes it). */
export const BOARD_IDLE_S=20;   // long enough to ride over the agent thinking between steps, so the board and the game never flicker
/**
 * The game is only for a wait with nothing to watch (owner, 2026-12-14, every Qooe service: "we show game only when no progress is showing in live
 * artboard or live film board ... only when there is a waiting and we don't have anything to show, or it needs backend processing that is not
 * visible in live board"). On: the turn is working, it is not a quick reply, nothing is asked of the person, and either the live board is not
 * showing anything yet (research, brief, planning) or it has not moved for BOARD_IDLE_S (a render, a check or an upload running in the back end).
 * Off while the board visibly works (a draft drawing, the cursor moving, a picture or film filling in).
 */
export function gameOn(state:TurnState,elapsed:number,boardIdle=Infinity):boolean{
 if(!working(state,elapsed))return false;
 return !boardHasWork(state)||boardIdle>=BOARD_IDLE_S;
}
/** Writes a product's own live board shows (Qooe Film's film board), when its turn state carries them. */
const boardWrites=(state:TurnState)=>((state as {board?:unknown[]}).board?.length)??0;
/** The live board has something real on it: a drawing started, a live build, or writes on a product's board. */
export function boardHasWork(state:TurnState):boolean{
 return Boolean(state.canvas?drawingStarted(state.pipeline,Boolean(state.canvas.last)):designLive(state))||boardWrites(state)>0;
}
/**
 * One switch for the live board and the waiting game, never both (owner, 2026-12-14: "if we have something to show progress ... we only show
 * artboard widget and we don't show the game"; only backend work or thinking: the game, no artboard). True while the board has work on it and
 * moved in the last BOARD_IDLE_S seconds.
 */
export function useBoardActive(state:TurnState|null):boolean{
 const sig=boardSignature(state),[moved,setMoved]=useState(()=>Date.now()),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{queueMicrotask(()=>setMoved(Date.now()));},[sig]);
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id);},[]);
 return Boolean(state&&!state.end&&boardHasWork(state)&&(now-moved)/1000<BOARD_IDLE_S);
}
/**
 * What the live board visibly shows, as one string: it changes whenever the board moves (a draft or caption, a file written, a picture or film's
 * real progress, a device check). Its age is how long the board has stood still.
 */
export function boardSignature(state:TurnState|null):string{
 if(!state)return "";
 const media=Object.values(state.media??{}).map(m=>m.id+":"+m.state+":"+Math.floor(m.progress??0)).join(",");
 return [state.caption?.seq??"",state.wrote.length,media,state.checks?.seq??"",state.canvas?.seq??"",boardWrites(state)].join("|");
}
/** A real piece of work is going on (not a quick reply, nothing asked of the person): the "you can leave" note applies, game or artboard. */
export function working(state:TurnState,elapsed:number):boolean{
 if(state.end||state.result||state.question||state.approval)return false;
 if(state.triage==="reply"||state.triage==="ask"||state.triage==="lookup"||state.triage==="show")return false;
 return elapsed>=GAME_OPEN_S;
}

/**
 * While a turn works and nothing is drawing yet, the waiting game stays open at the bottom of the turn, the same game the whole time (it is never
 * unmounted between findings, so a run is never reset). Its number is the round's measured timeline when the studio sent one (jobProgress), else the
 * long step's own estimate, else the stage's typical length; it ticks with two decimals so the wait is seen moving, and it never claims done.
 */
export function TurnWait({state,note,turnKey}:{state:TurnState|null;note?:ReactNode;/** The live turn's job: a new one restarts the clocks (the card itself stays, so a run goes on). */turnKey?:string|null}){
 const reduced=useReducedMotion();
 const [now,setNow]=useState(()=>Date.now());
 // When the turn, its current stage and its current long step began (kept in state: read while rendering).
 const [at,setAt]=useState(()=>({turn:Date.now(),stage:Date.now(),wait:Date.now(),board:Date.now()}));
 // A game the person started holds the card after the work is ready (owner, 2026-12-14: "when generation done, do not stop the game or jump"); it goes
 // when they continue or lose the run. This component is mounted outside the live turn (studio.tsx), so the turn ending never unmounts it.
 const [playing,setPlaying]=useState(false),last=useRef<{label:string;percent:number;left:number|null}|null>(null);
 useEffect(()=>{if(turnKey)queueMicrotask(()=>{const t=Date.now();setAt({turn:t,stage:t,wait:t,board:t});});},[turnKey]);
 const stage=state?.stages.at(-1)?.stage,waitSeq=state?.wait?.seq;
 useEffect(()=>{queueMicrotask(()=>setAt(a=>({...a,stage:Date.now()})));},[stage]);
 useEffect(()=>{queueMicrotask(()=>setAt(a=>({...a,wait:Date.now()})));},[waitSeq]);
 const board=boardSignature(state);
 useEffect(()=>{queueMicrotask(()=>setAt(a=>({...a,board:Date.now()})));},[board]);
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),reduced?1000:120);return()=>window.clearInterval(id);},[reduced]);
 const s=(t:number)=>Math.max(0,(now-t)/1000);
 if(!state||state.end||!gameOn(state,s(at.turn),s(at.board))){
  if(playing&&last.current)return <WaitCard {...last.current} done onContinue={()=>{setPlaying(false);last.current=null;}} onStarted={setPlaying}/>;
  return state&&!state.end&&working(state,s(at.turn))&&note?<div className="px-1 md:max-w-[36rem]">{note}</div>:null;   // the artboard shows the work
 }
 let label:string,percent:number,left:number|null;
 if(state.eta){const g=jobProgress(state.eta,now/1000);({percent,left,label}=g);if(state.wait&&g.phase!=="research")label=state.wait.label;}
 else if(state.wait){const g=waitProgress(s(at.wait),state.wait.estimate);({percent,left}=g);label=state.wait.label;}
 else{const g=waitProgress(s(at.stage),stageEstimate(stage));({percent,left}=g);label=(stage?STAGE_TEXT[stage]:S.wait.working).replace(/…$/,"");}
 last.current={label,percent,left};
 return <WaitCard label={label} percent={percent} left={left} note={note} onStarted={setPlaying}/>;
}

/** The same card for one known step (the cards page shows it). */
export function ThinkingWait({label,estimate,note}:{label:string;estimate:number;note?:ReactNode}){
 const [t0]=useState(()=>Date.now()),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),120);return()=>window.clearInterval(id);},[]);
 const s=(now-t0)/1000,g=waitProgress(s,estimate);
 return showWait(s,estimate)?<WaitCard label={label} percent={g.percent} left={g.left} note={note}/>:null;
}
