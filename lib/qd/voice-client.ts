/** Browser-side helpers for voice mode (Whoush's lib/voice-client.ts, in English; pure, so they are testable without a microphone). */
import {S} from "./strings";

/** Recording types in preference order: Opus in WebM, Opus in Ogg, then AAC in MP4 (older Safari). */
export const RECORDER_TYPES=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"] as const;
export function pickRecorderType(isSupported:(t:string)=>boolean):string|undefined{
 return RECORDER_TYPES.find(t=>{try{return isSupported(t);}catch{return false;}});
}
/** Elapsed recording time as m:ss. */
export function voiceTimer(ms:number):string{
 const s=Math.max(0,Math.floor(ms/1000));
 return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
}
/** Why the microphone could not start, in everyday English, from the browser's error name. */
export function micError(name:string|undefined):string{
 const m=S.voice.mic;
 if(name==="NotAllowedError"||name==="SecurityError")return m.denied;
 if(name==="NotFoundError"||name==="OverconstrainedError")return m.missing;
 if(name==="NotReadableError")return m.busy;
 if(name==="unsupported")return m.unsupported;
 return m.other;
}
/** Bar lengths (0 to 1) for the round equalizer from analyser frequency data, eased towards their new level so the ring breathes. */
export function equalizerBars(freq:ArrayLike<number>,count:number,prev:readonly number[],ease=0.35):number[]{
 const usable=Math.max(1,Math.floor(freq.length*0.6)),out:number[]=[];
 for(let i=0;i<count;i++){
  const half=Math.ceil(count/2),k=i<half?i:count-1-i,from=Math.floor(k*usable/half),to=Math.max(from+1,Math.floor((k+1)*usable/half));
  let sum=0;for(let j=from;j<to;j++)sum+=freq[j]??0;
  const level=Math.min(1,sum/(to-from)/200),last=prev[i]??0;
  out.push(last+(level-last)*ease);
 }
 return out;
}
