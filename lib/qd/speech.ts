/**
 * Speech to text in the browser (the Web Speech API: SpeechRecognition or webkitSpeechRecognition): no key and no server. Interim words show in the
 * field as they come; finals are appended after what was already typed. Pure helpers plus the constructor lookup.
 */
import {S} from "./strings";

/** The parts of a SpeechRecognitionResultList the chat reads. */
export type SpeechResultLike={isFinal:boolean;0:{transcript:string}};

/** Splits a continuous session's results into the final text so far and the interim tail. */
export function collectResults(results:ArrayLike<SpeechResultLike>):{final:string;interim:string}{
 let final="",interim="";
 for(let i=0;i<results.length;i++){const r=results[i],t=r[0]?.transcript??"";if(r.isFinal)final+=t;else interim+=t;}
 return {final:tidy(final),interim:tidy(interim)};
}
const tidy=(s:string)=>s.replace(/\s+/g," ").trim();

/**
 * The field's text while dictating: what was typed before the microphone opened, then the finals, then the interim words, each joined by one space (a
 * new line before the dictation when the typed text ends with one). Nothing typed before is ever changed.
 */
export function mergeTranscript(base:string,final:string,interim:string):string{
 const spoken=[final,interim].filter(Boolean).join(" ");
 if(!spoken)return base;
 if(!base.trim())return spoken;
 return base.endsWith("\n")||base.endsWith(" ")?base+spoken:base+" "+spoken;
}

/** Why dictation stopped, in plain words, from the API's error name. */
export function speechError(name:string|undefined):string{
 const m=S.voice.mic;
 if(name==="not-allowed"||name==="service-not-allowed")return m.denied;
 if(name==="audio-capture")return m.missing;
 if(name==="no-speech")return S.voice.noSpeech;
 if(name==="network")return S.voice.offline;
 return m.other;
}

type RecognitionCtor=new()=>SpeechRecognitionLike;
export type SpeechRecognitionLike={lang:string;continuous:boolean;interimResults:boolean;start():void;stop():void;abort():void;
 onresult:((e:{results:ArrayLike<SpeechResultLike>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;onstart:(()=>void)|null};
/** The browser's recognizer, or null where the API does not exist (then the microphone is hidden). */
export function speechRecognition():RecognitionCtor|null{
 if(typeof window==="undefined")return null;
 const w=window as unknown as {SpeechRecognition?:RecognitionCtor;webkitSpeechRecognition?:RecognitionCtor};
 return w.SpeechRecognition??w.webkitSpeechRecognition??null;
}
