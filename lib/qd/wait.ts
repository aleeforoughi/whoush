/**
 * How far along a long step is, from the studio's measured estimate (studio/steptimes.py): honest, never a promise. Up to the estimate the bar
 * follows the time (capped at 95%); past it, it creeps toward 99% and says it is taking a little longer than usual. Pure; safe in tests.
 */
export const WAIT_SHOW_AFTER_S=15;   // a step that ends sooner never opens the game
export const WAIT_MIN_ESTIMATE_S=45; // a step expected to be quick never opens it either
export function waitProgress(elapsed:number,estimate:number):{percent:number;left:number|null}{
 const e=Math.max(10,estimate),f=share(elapsed,e);
 return {percent:pct(f),left:elapsed<e?Math.ceil(e-elapsed):null};
}

/**
 * How much of a phase is done from its elapsed time and measured estimate (the owner, 2026-11-26: "accurate and honest percentage"): the time's share
 * up to 97% of the estimate; past the estimate it keeps creeping toward, never reaching, the end, so the number never stalls and never claims done.
 */
export function share(elapsed:number,estimate:number):number{
 if(estimate<=0)return 1;
 const r=Math.max(0,elapsed)/estimate;
 return r<=.97?r:.97+.0299*(1-Math.exp(-(r-.97)*2));
}
/** A share as a percentage with two decimals (86.56), between 0.01 and 99.99 while work is going on. */
export const pct=(f:number)=>Math.min(99.99,Math.max(.01,Math.floor(f*10000)/100));
/** How a percentage reads: always two decimals, so it is seen moving. */
export const pctText=(p:number)=>p.toFixed(2)+"%";

/** A round's timeline from the studio (steptimes.round_eta): phases with measured estimates, and when each began (epoch seconds). */
export type Eta={started:number;phases:{id:string;label:string;estimate:number}[];at:Record<string,number>};
/**
 * The whole round's progress at `now` (epoch seconds): finished phases count in full, the current one by its share of its own estimate; time left is
 * the rest of the current phase plus the phases after it, or null once the current phase runs past its estimate (it says "a little longer").
 */
export function jobProgress(eta:Eta,now:number):{percent:number;left:number|null;phase:string;label:string}{
 const total=eta.phases.reduce((t,p)=>t+p.estimate,0)||1;
 let cur=0;eta.phases.forEach((p,i)=>{if(eta.at[p.id]!==undefined)cur=i;});
 const ph=eta.phases[cur],since=now-(eta.at[ph.id]??eta.started);
 const before=eta.phases.slice(0,cur).reduce((t,p)=>t+p.estimate,0),after=eta.phases.slice(cur+1).reduce((t,p)=>t+p.estimate,0);
 const f=(before+share(since,ph.estimate)*ph.estimate)/total;
 return {percent:pct(f),left:since<=ph.estimate?Math.ceil(ph.estimate-since+after):null,phase:ph.id,label:ph.label};
}
export const showWait=(elapsed:number,estimate:number)=>elapsed>=WAIT_SHOW_AFTER_S&&estimate>=WAIT_MIN_ESTIMATE_S;

/** Typical seconds per stage (measured on the rounds of 2026-11-24), for those quiet gaps: an estimate, never a promise. */
export const STAGE_ESTIMATE_S:Record<string,number>={reading:60,planning:240,researching:90,building:480,checking:300,reviewing:150,
 brief:150,research:90,moodboards:240,drawing:480,devices:180,gate:150};
export const stageEstimate=(stage?:string)=>STAGE_ESTIMATE_S[stage??""]??240;
