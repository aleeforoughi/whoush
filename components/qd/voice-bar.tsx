"use client";
import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from "react";
import {Square} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {barTone,eqBars,voiceOff,voiceResult,voiceStart,voiceStop,voiceTick,type VoiceBar} from "@/lib/qd/voice-bar";
import {speechRecognition,type SpeechResultLike} from "@/lib/qd/speech";
import {QoolerRecognizer,qoolerSpeechAvailable} from "@/lib/qd/qooler-speech";
import {S} from "@/lib/qd/strings";

/**
 * The composer in voice mode (new; docs/DESIGN_SYSTEM-additions.md: Voice bar): the bar itself turns the brand's filled primary surface, with an
 * equalizer driven by the real microphone level (the bars' height is a transform; with no level, calm idle bars), what is happening in words, and a
 * clear Stop. The rest of the chat stays as it is. Reduced motion: a steady "Listening" with one subtle level bar.
 */
export function VoiceBarControls({level,onStop}:{/** The microphone level, 0 to 1, or null when none is available. */level:React.RefObject<number|null>;onStop:()=>void}){
 const reduced=useReducedMotion(),bars=useRef<(HTMLSpanElement|null)[]>([]),one=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  let raf=0;
  const tick=(t:number)=>{
   const l=level.current;
   if(reduced){if(one.current)one.current.style.transform="scaleX("+Math.max(.08,l??0)+")";}
   else eqBars(l,5,t).forEach((v,i)=>{const b=bars.current[i];if(b)b.style.transform="scaleY("+v+")";});
   raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(raf);
 },[level,reduced]);
 return <div className="flex min-h-13 items-center gap-3 px-3 py-2">
  {reduced
   ?<span aria-hidden="true" className="relative h-1 w-16 overflow-hidden rounded-full bg-primary-foreground/30"><span ref={one} className="absolute inset-0 origin-left bg-primary-foreground"/></span>
   :<span aria-hidden="true" className="flex h-7 items-center gap-1">{[0,1,2,3,4].map(i=><span key={i} ref={el=>{bars.current[i]=el;}} className="block h-7 w-1 origin-center rounded-full bg-primary-foreground" style={{transform:"scaleY(.2)"}}/>)}</span>}
  <span className="min-w-0 flex-1 truncate type-body-sm font-medium text-primary-foreground">{reduced?S.voiceBar.listening:S.voiceBar.speak}</span>
  <Button type="button" variant="secondary" size="sm" onClick={onStop} aria-label={S.voiceBar.stop}><Icon icon={Square} aria-hidden="true" className="fill-current"/>{S.voiceBar.stop}</Button>
 </div>;
}

/** The person's words as their chat bubble while they speak: settled words, then the interim ones lighter. Visual only; the sent message is announced once. */
export function LiveVoiceBubble({final,interim}:{final:string;interim:string}){
 return <div aria-hidden="true" className="flex flex-col items-start gap-2">
  <div className="whoush-widget max-w-[85%] whitespace-pre-wrap break-words rounded-card px-4 py-3.5 type-body-sm text-fg-primary ring-1 ring-primary/40">
   {final}{final&&interim?" ":""}{interim&&<span className="text-fg-secondary">{interim}</span>}<span className="qooler-caret ms-0.5 inline-block h-[1em] w-0.5 bg-current align-middle"/>
  </div>
 </div>;
}

/** The microphone's level from the same stream the browser listens to (Web Audio); null when it cannot be read. Opened only on the tap. */
export function useMicLevel(on:boolean){
 const level=useRef<number|null>(null);
 const [ok,setOk]=useState(false);
 useEffect(()=>{
  if(!on){level.current=null;return;}
  let stream:MediaStream|null=null,ctx:AudioContext|null=null,raf=0,alive=true;
  void navigator.mediaDevices?.getUserMedia({audio:true}).then(s=>{
   if(!alive){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;ctx=new AudioContext();const an=ctx.createAnalyser();an.fftSize=256;ctx.createMediaStreamSource(s).connect(an);
   const buf=new Uint8Array(an.frequencyBinCount);setOk(true);
   const read=()=>{an.getByteFrequencyData(buf);let sum=0;for(let i=0;i<buf.length*.6;i++)sum+=buf[i];level.current=Math.min(1,sum/(buf.length*.6)/140);raf=requestAnimationFrame(read);};
   read();
  }).catch(()=>{level.current=null;});
  return()=>{alive=false;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());void ctx?.close().catch(()=>{});level.current=null;setOk(false);};
 },[on]);
 return {level,ok};
}

/** Whether this browser has the Web Speech API (false on the server and where it does not exist, so the microphone is hidden there). */
export function useSpeechAvailable():boolean{
 return useSyncExternalStore(()=>()=>{},()=>qoolerSpeechAvailable()||speechRecognition()!==null,()=>false);
}

type Recognizer={lang:string;continuous:boolean;interimResults:boolean;start():void;stop():void;abort():void;
 onresult:((e:{results:ArrayLike<SpeechResultLike>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;onstart:(()=>void)|null;
 /** Qooler's recognizer: stops and resolves once the last phrase is transcribed. */flush?:()=>Promise<void>};

/**
 * Voice in the composer: the browser's speech recognition (lib/speech.ts) fills the live bubble; after a pause the bubble is sent as the person's
 * message (when Qooler is free to take it), and a new one starts. Stop (or Esc) sends what is pending. The microphone is asked for only on the tap.
 * `recognizer` replaces the browser's (the /dev/cards replay scripts one).
 */
export function useVoiceBar({onSend,canSend,recognizer}:{onSend:(text:string)=>void;canSend:boolean;recognizer?:()=>Recognizer}){
 const [bar,setBar]=useState<VoiceBar>(voiceOff()),[said,setSaid]=useState("");
 const barRef=useRef(bar),rec=useRef<Recognizer|null>(null),count=useRef(0),sendRef=useRef(onSend),can=useRef(canSend);
 useEffect(()=>{barRef.current=bar;sendRef.current=onSend;can.current=canSend;});
 const {level}=useMicLevel(bar.on&&!recognizer);
 const update=(b:VoiceBar)=>{barRef.current=b;setBar(b);};
 const stop=useCallback(()=>{
  const r=rec.current;rec.current=null;
  const finish=()=>{const {bar:b,send}=voiceStop(barRef.current);update(b);setSaid(S.voiceBar.off);if(send)sendRef.current(send);};
  if(r?.flush){void r.flush().catch(()=>{}).then(finish);return;}   // the last phrase is still being transcribed: send it with the rest
  try{r?.stop();}catch{ /* stopped */ }
  finish();
 },[]);
 const start=useCallback(()=>{
  // Qooler hears the person wherever recording works (any language, mixed languages too); the browser's recognizer is the fallback.
  const Ctor=recognizer||qoolerSpeechAvailable()?null:speechRecognition();
  const r:Recognizer|null=recognizer?recognizer():qoolerSpeechAvailable()?new QoolerRecognizer():Ctor?new Ctor():null;if(!r)return;
  r.lang=typeof navigator!=="undefined"&&navigator.language?navigator.language:"en-GB";r.continuous=true;r.interimResults=true;
  r.onresult=e=>{count.current=e.results.length;update(voiceResult(barRef.current,e.results,performance.now()));};
  // The browser ends a session after a long silence: what is pending is sent, and listening goes on with a fresh list.
  r.onend=()=>{if(rec.current!==r||!barRef.current.on)return;const b=barRef.current,text=[b.bubble?.final,b.bubble?.interim].filter(Boolean).join(" ").trim();
   update({...b,from:0,bubble:null,lastFinalAt:null});count.current=0;if(text)sendRef.current(text);try{r.start();}catch{stop();}};
  r.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"||e.error==="audio-capture")stop();};
  rec.current=r;count.current=0;update(voiceStart());setSaid(S.voiceBar.on);
  try{r.start();}catch{stop();}
 },[recognizer,stop]);
 // The pause that sends: checked a few times a second; while Qooler is busy the bubble waits.
 useEffect(()=>{
  if(!bar.on)return;
  const id=window.setInterval(()=>{if(!can.current)return;const {bar:b,send}=voiceTick(barRef.current,performance.now(),count.current);if(send){update(b);sendRef.current(send);}},200);
  const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")stop();};
  window.addEventListener("keydown",esc);
  return()=>{window.clearInterval(id);window.removeEventListener("keydown",esc);};
 },[bar.on,stop]);
 useEffect(()=>()=>{try{rec.current?.abort();}catch{ /* gone */ }},[]);
 return {bar,start,stop,level,said,tone:barTone(bar)};
}
