/** Numbers, sizes, times and money in the product's language (lib/lang.ts: Persian digits in fa). Pure. */
import {S} from "./strings";
import {LOCALE} from "./lang";

export const num=(n:number)=>n.toLocaleString(LOCALE);
export const bytes=(b:number)=>b<1024*1024?num(Math.max(1,Math.round(b/1024)))+" "+S.units.kb:Number((b/1024/1024).toFixed(b<10*1024*1024?1:0)).toLocaleString(LOCALE)+" "+S.units.mb;
export const duration=(seconds:number)=>{const s=Math.max(0,Math.round(seconds));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};
/** A time from the studio (seconds since the epoch) or an ISO string, as milliseconds. */
export const toMs=(at:number|string)=>typeof at==="number"?(at<1e12?at*1000:at):Date.parse(at);
export const toIso=(at:number|string)=>{const ms=toMs(at);return Number.isFinite(ms)?new Date(ms).toISOString():"";};
/** "just now", "6 min ago", "2 hours ago", then the date. */
export function relativeTime(at:number|string,now:number):string{
 const ms=toMs(at);if(!Number.isFinite(ms))return "";
 const s=Math.max(0,Math.round((now-ms)/1000));
 if(s<45)return S.time.now;
 const m=Math.round(s/60);if(m<60)return S.time.min(m);
 const h=Math.round(m/60);if(h<24)return S.time.hour(h);
 const d=Math.round(h/24);if(d<7)return S.time.day(d);
 return new Date(ms).toLocaleDateString(LOCALE,{day:"numeric",month:"short",year:"numeric"});
}
/** The full date and time, for the tooltip. */
export function dateTime(at:number|string):string{
 const ms=toMs(at);if(!Number.isFinite(ms))return "";
 try{return new Intl.DateTimeFormat(LOCALE,{dateStyle:"medium",timeStyle:"short"}).format(new Date(ms));}catch{return "";}
}
/** "$0.42": the studio's reported spend for a turn, in US dollars. Under a cent reads "<$0.01". */
export const usd=(v:number)=>v>0&&v<0.01?"<$0.01":"$"+v.toFixed(2);
/** "2 min 14 s", "48 s". */
export const seconds=(ms:number)=>{const s=Math.max(0,Math.round(ms/1000));return s<60?num(s)+" "+S.units.s:num(Math.floor(s/60))+" "+S.units.min+" "+(s%60).toLocaleString(LOCALE,{minimumIntegerDigits:2})+" "+S.units.s;};
