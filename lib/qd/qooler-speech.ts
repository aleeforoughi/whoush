/**
 * Qooler's own speech to text for the composer: the microphone is recorded phrase by phrase (a phrase ends at a short pause), and each phrase is
 * transcribed by Qooler (POST /api/transcribe), verbatim, in whatever language or languages were spoken. It speaks the same small interface as the
 * browser's recognizer (lib/speech.ts), so the voice bar's pause-to-send works unchanged; while a phrase is being transcribed it shows as "…".
 * The browser's own recognizer is the fallback where recording is not possible. Audio is never stored.
 */
import {transcribe} from "./api";
import type {SpeechResultLike} from "./speech";

/** Where recording works (the microphone and MediaRecorder): then Qooler hears the person, in any language. */
export function qoolerSpeechAvailable():boolean{
 return typeof window!=="undefined"&&typeof MediaRecorder!=="undefined"&&Boolean(navigator.mediaDevices?.getUserMedia);
}

/** The pause that ends a phrase, the longest phrase, and how long silence alone is kept before it is dropped. */
export const PHRASE_PAUSE_MS=700,PHRASE_MAX_MS=25000,SILENCE_DROP_MS=12000;

export type Vad={heard:boolean;quietSince:number|null;startedAt:number;floor:number};
export const vadStart=(now:number):Vad=>({heard:false,quietSince:null,startedAt:now,floor:0.01});

/**
 * One reading of the microphone's level (RMS, 0 to 1). Speech is a level clearly above the room's noise floor (which follows the quiet parts).
 * "cut": the phrase is over (a pause after speech, or too long); "drop": only silence so far, long enough to throw away; otherwise "keep".
 */
export function vadStep(v:Vad,level:number,now:number):{vad:Vad;act:"keep"|"cut"|"drop"}{
 const loud=level>Math.max(0.02,v.floor*3);
 const floor=loud?v.floor:v.floor*0.95+level*0.05;
 if(loud)return {vad:{...v,heard:true,quietSince:null,floor},act:now-v.startedAt>PHRASE_MAX_MS?"cut":"keep"};
 const quietSince=v.quietSince??now;
 const next={...v,quietSince,floor};
 if(v.heard&&now-quietSince>=PHRASE_PAUSE_MS)return {vad:next,act:"cut"};
 if(!v.heard&&now-v.startedAt>=SILENCE_DROP_MS)return {vad:next,act:"drop"};
 return {vad:next,act:"keep"};
}

const asDataUrl=(b:Blob)=>new Promise<string>((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>no(r.error);r.readAsDataURL(b);});

export class QoolerRecognizer{
 lang="";continuous=true;interimResults=true;
 onresult:((e:{results:ArrayLike<SpeechResultLike>})=>void)|null=null;
 onerror:((e:{error:string})=>void)|null=null;
 onend:(()=>void)|null=null;
 onstart:(()=>void)|null=null;
 private results:SpeechResultLike[]=[];
 private pending=new Set<Promise<void>>();
 private stream:MediaStream|null=null;private ctx:AudioContext|null=null;private rec:MediaRecorder|null=null;
 private chunks:Blob[]=[];private timer=0;private vad:Vad=vadStart(0);private live=false;

 start(){
  this.live=true;
  void navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(s=>{
   if(!this.live){s.getTracks().forEach(t=>t.stop());return;}
   this.stream=s;this.ctx=new AudioContext();
   const an=this.ctx.createAnalyser();an.fftSize=1024;this.ctx.createMediaStreamSource(s).connect(an);
   const buf=new Float32Array(an.fftSize);
   this.record();this.onstart?.();
   this.timer=window.setInterval(()=>{
    an.getFloatTimeDomainData(buf);let sum=0;for(let i=0;i<buf.length;i++)sum+=buf[i]*buf[i];
    const {vad,act}=vadStep(this.vad,Math.sqrt(sum/buf.length),performance.now());this.vad=vad;
    if(act==="cut")this.cut();else if(act==="drop")this.restart();
   },60);
  }).catch(()=>this.onerror?.({error:"not-allowed"}));
 }

 /** A fresh recording for the next phrase. */
 private record(){
  if(!this.stream)return;
  const type=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg"].find(t=>MediaRecorder.isTypeSupported?.(t));
  const rec=new MediaRecorder(this.stream,type?{mimeType:type}:undefined);
  this.chunks=[];rec.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data);};
  rec.start();this.rec=rec;this.vad=vadStart(performance.now());
 }

 /** Silence only: thrown away, recording goes on. */
 private restart(){const r=this.rec;if(r){r.ondataavailable=null;try{r.stop();}catch{ /* stopped */ }}this.record();}

 /** The phrase is over: it is transcribed (shown as "…" meanwhile) and the next phrase starts recording at once. */
 private cut():Promise<void>{
  const r=this.rec;if(!r||!this.vad.heard){return Promise.resolve();}
  const chunks=this.chunks,slot=this.results.length;
  this.results.push({isFinal:false,0:{transcript:"…"}});this.emit();
  const done=new Promise<Blob>(ok=>{r.onstop=()=>ok(new Blob(chunks,{type:r.mimeType||"audio/webm"}));});
  try{r.stop();}catch{ /* stopped */ }
  if(this.live)this.record();else this.rec=null;
  const p=done.then(async blob=>{
   const said=blob.size>800?(await transcribe(await asDataUrl(blob),blob.type).catch(()=>({text:""}))).text:"";
   this.results[slot]=said?{isFinal:true,0:{transcript:said+" "}}:{isFinal:true,0:{transcript:""}};
   this.emit();
  });
  this.pending.add(p);void p.finally(()=>this.pending.delete(p));
  return p;
 }

 private emit(){this.onresult?.({results:this.results.slice()});}

 /** Stop listening, and wait until the last phrase is transcribed (the voice bar sends what was said once this settles). */
 async flush(){
  this.live=false;window.clearInterval(this.timer);
  await this.cut();
  await Promise.all([...this.pending]);
  this.close();
 }
 stop(){void this.flush();}
 abort(){this.live=false;window.clearInterval(this.timer);this.close();}
 private close(){try{this.rec?.stop();}catch{ /* stopped */ }this.rec=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;void this.ctx?.close().catch(()=>{});this.ctx=null;}
}
