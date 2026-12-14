/**
 * When the live artboards are open (the owner, 2026-11-22: "avoid opening the artboard when Qooler is not showing any live changes with cursor, opening
 * the live artboard when no demo or movement is showing is just making user bored"). Pure, time in and state out: closed until the first visible change
 * to the design; folded after 12 s with nothing moving on the artboards; open again on the next movement. After it opens it stays open at least 12 s
 * (so short bursts never make it flap). Opened by hand, it holds until there has been new movement and then 12 s of quiet; full screen always holds.
 */
export const FOLD_IDLE_MS=12000;
export type FoldState={open:boolean;/** It has opened at least once this turn. */ever:boolean;lastActivity:number|null;openedAt:number|null;
 /** Opened by hand at this time: no folding until movement after it, then quiet. */manualAt:number|null;/** Full screen is open: never fold. */held:boolean};
export const initialFold=():FoldState=>({open:false,ever:false,lastActivity:null,openedAt:null,manualAt:null,held:false});
export type FoldEvent={type:"activity";at:number}|{type:"tick";at:number;/** Something keeps moving with no events (the review's sweep and pointer). */moving?:boolean}|{type:"open";at:number}|{type:"hold";on:boolean};
export function foldStep(s:FoldState,e:FoldEvent):FoldState{
 switch(e.type){
  case "activity":return s.open?{...s,lastActivity:e.at}:{...s,open:true,ever:true,lastActivity:e.at,openedAt:e.at,manualAt:null};
  case "open":return {...s,open:true,ever:true,openedAt:s.open?s.openedAt:e.at,manualAt:e.at};
  case "hold":return s.held===e.on?s:{...s,held:e.on};
  case "tick":{
   if(e.moving&&s.ever)return foldStep(s,{type:"activity",at:e.at});
   if(!s.open||s.held||s.lastActivity===null)return s;
   // Opened by hand and nothing has moved since: it stays.
   if(s.manualAt!==null&&s.lastActivity<=s.manualAt)return s;
   const quiet=e.at-s.lastActivity,shown=e.at-(s.openedAt??e.at);
   return quiet>=FOLD_IDLE_MS&&shown>=FOLD_IDLE_MS?{...s,open:false,manualAt:null}:s;
  }
 }
}
