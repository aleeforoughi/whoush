"use client";
import {at} from "@/lib/base-path";
/**
 * «الو!؟» (owner, 2026-11-08: "if Whoush waits for an answer and the user is idle more than 2 minutes, a buzz sticker, bold blue «الو!؟», only once,
 * with a buzz chime and one vibration pulse"). Whoush's own sticker and sound (synthesized for Whoush, no recorded or borrowed audio). With reduced
 * motion the sticker appears without the shake.
 */
export const BUZZ_IDLE_MS=2*60_000;
export const BUZZ_FA="الو!؟";

/** Whoush's own buzz (owner, 2026-11-08: "like the messenger buzz, not a vibration sound; smooth, not electrical"): a soft wobbling hum that rises
 * into a clear bell, in a small room, synthesized for Whoush (scripts/buzz-sound.mjs), about a second. */
export const BUZZ_SOUND_URL=at("/sounds/buzz.wav");
let audio:HTMLAudioElement|undefined,primed=false;
/** iPhone Safari plays a sound only after the page was touched: the first tap or key primes the buzz silently, so it can sound later on its own. */
export function primeBuzz(){
 if(primed||typeof window==="undefined")return;primed=true;
 try{audio??=new Audio(BUZZ_SOUND_URL);audio.preload="auto";audio.muted=true;void audio.play().then(()=>{audio!.pause();audio!.currentTime=0;audio!.muted=false;}).catch(()=>{audio!.muted=false;primed=false;});}catch{primed=false;}
}
/** The buzz sound once, and one vibration pulse where the phone allows it. Silently nothing where audio cannot play. */
export function playBuzz(){
 try{audio??=new Audio(BUZZ_SOUND_URL);audio.muted=false;audio.volume=0.7;audio.currentTime=0;void audio.play().catch(()=>{});}catch{ /* no sound is fine */ }
 // Only after the page was touched (browsers refuse it before, with a console error); iPhone has no vibration for web pages.
 try{if((navigator as Navigator&{userActivation?:{hasBeenActive:boolean}}).userActivation?.hasBeenActive!==false)navigator.vibrate?.(180);}catch{ /* not supported: fine */ }
}

/** The sticker in the chat, under the question that waits: bold blue «الو!؟», popping in with one shake. */
export function BuzzSticker(){
 return <div role="status" aria-live="assertive" className="flex justify-start ps-1">
  <span className="whoush-buzz inline-block select-none text-[2.5rem] font-black leading-none text-primary [text-shadow:0_2px_0_var(--background),0_0_18px_color-mix(in_oklab,var(--primary)_45%,transparent)]">{BUZZ_FA}</span>
 </div>;
}
