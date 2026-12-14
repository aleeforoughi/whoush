/**
 * Voice in the composer (pure): the bar turns purple while voice is on; what the person says fills a live chat bubble (finals settled, interim lighter);
 * after a final result and about 1.2 s of quiet it is sent as their message, and if they keep talking a new bubble starts. Stop sends what is pending.
 * Results are the browser recogniser's whole list since it started; `from` marks where the next bubble begins.
 */
import {collectResults,type SpeechResultLike} from "./speech";

export const PAUSE_MS=1200;
export type VoiceBar={on:boolean;from:number;bubble:{final:string;interim:string}|null;lastFinalAt:number|null};
export const voiceOff=():VoiceBar=>({on:false,from:0,bubble:null,lastFinalAt:null});
export const voiceStart=():VoiceBar=>({on:true,from:0,bubble:null,lastFinalAt:null});
/** The composer's look: the filled brand surface while voice is on. */
export const barTone=(v:VoiceBar):"voice"|"text"=>v.on?"voice":"text";

/** New results: the bubble shows everything since `from`, the finals settled and the interim words lighter. */
export function voiceResult(v:VoiceBar,results:ArrayLike<SpeechResultLike>,now:number):VoiceBar{
 if(!v.on)return v;
 const slice=Array.from({length:Math.max(0,results.length-v.from)},(_,i)=>results[v.from+i]);
 const {final,interim}=collectResults(slice);
 const hadFinal=v.bubble?.final??"";
 return {...v,bubble:final||interim?{final,interim}:null,lastFinalAt:final&&final!==hadFinal?now:v.lastFinalAt};
}

/** A clock tick: after a final result and 1.2 s with no interim words, the bubble is sent and the next one starts after it. */
export function voiceTick(v:VoiceBar,now:number,resultCount:number):{bar:VoiceBar;send:string|null}{
 const b=v.bubble;
 if(!v.on||!b||!b.final||b.interim||v.lastFinalAt===null||now-v.lastFinalAt<PAUSE_MS)return {bar:v,send:null};
 return {bar:{...v,from:resultCount,bubble:null,lastFinalAt:null},send:b.final};
}

/** Stop: voice goes off; anything pending (settled or not) is sent, unless it is empty. */
export function voiceStop(v:VoiceBar):{bar:VoiceBar;send:string|null}{
 const text=[v.bubble?.final,v.bubble?.interim].filter(Boolean).join(" ").trim();
 return {bar:voiceOff(),send:text||null};
}

/** The equalizer's bars from the microphone's level (0 to 1); without a level, calm idle bars, never invented loudness. */
export function eqBars(level:number|null,count=5,t=0):number[]{
 if(level===null)return Array.from({length:count},(_,i)=>.18+.04*Math.sin(t/600+i));
 const l=Math.max(0,Math.min(1,level));
 return Array.from({length:count},(_,i)=>Math.max(.12,Math.min(1,l*(.6+.4*Math.abs(Math.sin(t/140+i*1.7))))));
}
