/**
 * When a card's button answers Whoush (owner, 2026-11-08: "if the next step is initiated by AI, don't show a starter bubble on behalf of the user; continue
 * the conversation with progress naturally and confirm the user's choice"), the chat shows no message from the user. Whoush says in one short line what it
 * understood and goes on. The choice itself still goes to the server as the user's turn (its history and brief are unchanged). Pure: safe in the browser.
 */
import {BEAUTIFY_GROUPS,type BeautifyPart} from "./beautify";

const list=(items:readonly string[])=>items.length<2?items.join(""):items.slice(0,-1).join("، ")+" و "+items[items.length-1];

/** «زیباسازی کن» with the switches left on. */
export function beautifyConfirmFa(parts:readonly BeautifyPart[]):string{
 const groups=BEAUTIFY_GROUPS.filter(g=>g.parts.some(p=>parts.includes(p))).map(g=>g.seenFa);
 return groups.length?"باشه، زیباسازی رو شروع می‌کنم: "+list(groups)+"؛ طبیعی و شبیه خودت.":"باشه، زیباسازی رو شروع می‌کنم.";
}
/** «بساز» on an edit card: the areas Whoush marked (`marked`), or the whole photo as asked (0). */
export function editConfirmFa(marked:number):string{
 return marked>0?"باشه، "+(marked===1?"ادیتی":"ادیت‌هایی")+" که علامت زدم رو آماده می‌کنم.":"باشه، همون‌طور که خواستی آماده‌ش می‌کنم.";
}
const CHOICE_CONFIRM_FA:Record<string,string>={drift_skip:"باشه، با بهترین حدسم می‌سازم و سعی می‌کنم شبیه خودت بمونه."};
/** A one-tap answer to Whoush's question. */
export const choiceConfirmFa=(id:string,labelFa:string)=>CHOICE_CONFIRM_FA[id]??"باشه، «"+labelFa+"».";
/** «ادامه» after the photos Whoush asked for. */
export const REFERENCES_CONFIRM_FA="عکس‌ها رسید؛ ادامه می‌دم.";
/** One of the safe ideas Whoush suggested instead of a refused request. */
export const alternativeConfirmFa=(labelFa:string)=>"باشه، این رو آماده می‌کنم: "+labelFa;
/** «آره، اصلاحش کن» and «همین خوبه» on Whoush's own review of a result. */
export const REVIEW_FIX_CONFIRM_FA="باشه، با یه پرامپت تازه یه بار دیگه اصلاحش می‌کنم.";
export const REVIEW_KEEP_CONFIRM_FA="باشه، همین می‌مونه.";
/** «این صحنه رو بساز» on a scene arranged in «بوم»: what changed, as Whoush understood it. */
export const sceneConfirmFa=(tagFa:string,changes:readonly string[])=>"باشه، "+tagFa+" رو با صحنه‌ی جدید آماده می‌کنم:\n"+changes.map(l=>"• "+l).join("\n");
/**
 * A photo with no request of its own whose offer was turned down (owner, 2026-11-08): Whoush does not guess, it asks what to do with it. The marker
 * starts the question, so the studio knows a reply to it is about that photo.
 */
export const PHOTO_WHAT_MARKER_FA="یه عکس گذاشتی";
export const photoWhatFa=(tagFa:string)=>PHOTO_WHAT_MARKER_FA+"؛ می‌خوای با "+tagFa+" چی کار کنم؟";
