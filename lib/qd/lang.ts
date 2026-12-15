/**
 * The interface language, chosen by the person at run time (Qooe Chat Experience 1.10.0; owner 2026-12-14, Whoush plan D8/P10):
 * - "always english default, with always Persian and Fingilish in the list + location ip language": the menu is English, پارسی and Finglish, plus the
 *   local language of the visitor's country when Qooe Account offers one (Dubai → العربية) and the chat has its words;
 * - "first time ever an ip opens the qooe, it asks with a modal": components/language-prompt.tsx;
 * - "make sure languages like arabic and persian are RTL, as same as other languages that are RTL": every right-to-left language here is `dir:"rtl"`, and
 *   the chat's layout is logical (start/end) throughout, so it mirrors;
 * - "never mention FA or EN or intialis for languages, instead use their wording": a language is shown only by `name`, its own name in its own script.
 *   The keys below are for the code only (cookie, headers, <html lang>), never shown.
 *
 * How it flows: the choice is the `qooe-lang` cookie on qooe.ai (path /), so it holds across every Qooe product; Qooe Account sets `qooe-lang-offer` to
 * the visitor's local language. lib/lang-script.ts, in the product's <head>, puts both on <html> before paint. This module reads them once, when it
 * loads in the browser, so every string the chat takes from lib/strings.ts is already in the person's language; changing it sets the cookie and
 * reloads. On the server it is English (the chat renders in the browser: components/lang-ready.tsx).
 */
export type LangInfo={/** Its own name, in its own script: all the interface ever shows. */name:string;dir:"ltr"|"rtl";/** For <html lang>. */html:string;
 /** For Intl (numbers, dates). */locale:string;/** "Continue in …", in the language itself (the first-visit question). */cont:string;
 /** "Which language would you like?", in the language itself. */ask:string};

export const LANGS={
 en:{name:"English",dir:"ltr",html:"en",locale:"en-GB",cont:"Continue in English",ask:"Which language would you like?"},
 fa:{name:"پارسی",dir:"rtl",html:"fa",locale:"fa-IR",cont:"ادامه به پارسی",ask:"با چه زبانی ادامه می‌دی؟"},
 fi:{name:"Finglish",dir:"ltr",html:"fa-Latn",locale:"en-GB",cont:"Edameh be Finglish",ask:"Ba che zabani edameh midi?"},
 ar:{name:"العربية",dir:"rtl",html:"ar",locale:"ar",cont:"المتابعة بالعربية",ask:"بأي لغة تودّ المتابعة؟"},
 zh:{name:"中文",dir:"ltr",html:"zh-Hans",locale:"zh-CN",cont:"继续使用中文",ask:"您想使用哪种语言？"},
 es:{name:"Español",dir:"ltr",html:"es",locale:"es",cont:"Continuar en español",ask:"¿En qué idioma quieres seguir?"},
 hi:{name:"हिन्दी",dir:"ltr",html:"hi",locale:"hi-IN",cont:"हिन्दी में जारी रखें",ask:"आप किस भाषा में जारी रखना चाहेंगे?"},
 fr:{name:"Français",dir:"ltr",html:"fr",locale:"fr",cont:"Continuer en français",ask:"Dans quelle langue voulez-vous continuer ?"},
 pt:{name:"Português",dir:"ltr",html:"pt",locale:"pt",cont:"Continuar em português",ask:"Em que idioma quer continuar?"},
 ru:{name:"Русский",dir:"ltr",html:"ru",locale:"ru",cont:"Продолжить на русском",ask:"На каком языке продолжить?"},
 bn:{name:"বাংলা",dir:"ltr",html:"bn",locale:"bn",cont:"বাংলায় চালিয়ে যান",ask:"কোন ভাষায় চালিয়ে যেতে চান?"},
 ja:{name:"日本語",dir:"ltr",html:"ja",locale:"ja",cont:"日本語で続ける",ask:"どの言語で続けますか？"},
 de:{name:"Deutsch",dir:"ltr",html:"de",locale:"de",cont:"Auf Deutsch fortfahren",ask:"In welcher Sprache möchtest du weitermachen?"},
 tr:{name:"Türkçe",dir:"ltr",html:"tr",locale:"tr",cont:"Türkçe devam et",ask:"Hangi dilde devam etmek istersin?"},
 ur:{name:"اردو",dir:"rtl",html:"ur",locale:"ur",cont:"اردو میں جاری رکھیں",ask:"آپ کس زبان میں جاری رکھنا چاہیں گے؟"},
 id:{name:"Bahasa Indonesia",dir:"ltr",html:"id",locale:"id",cont:"Lanjutkan dalam Bahasa Indonesia",ask:"Ingin lanjut dalam bahasa apa?"},
 ko:{name:"한국어",dir:"ltr",html:"ko",locale:"ko",cont:"한국어로 계속",ask:"어떤 언어로 계속할까요?"},
 it:{name:"Italiano",dir:"ltr",html:"it",locale:"it",cont:"Continua in italiano",ask:"In quale lingua vuoi continuare?"},
 vi:{name:"Tiếng Việt",dir:"ltr",html:"vi",locale:"vi",cont:"Tiếp tục bằng tiếng Việt",ask:"Bạn muốn tiếp tục bằng ngôn ngữ nào?"},
 th:{name:"ไทย",dir:"ltr",html:"th",locale:"th",cont:"ดำเนินการต่อเป็นภาษาไทย",ask:"ต้องการใช้ภาษาใดต่อ?"},
 pl:{name:"Polski",dir:"ltr",html:"pl",locale:"pl",cont:"Kontynuuj po polsku",ask:"W jakim języku chcesz kontynuować?"},
 nl:{name:"Nederlands",dir:"ltr",html:"nl",locale:"nl",cont:"Doorgaan in het Nederlands",ask:"In welke taal wil je verder?"},
 uk:{name:"Українська",dir:"ltr",html:"uk",locale:"uk",cont:"Продовжити українською",ask:"Якою мовою продовжити?"},
 he:{name:"עברית",dir:"rtl",html:"he",locale:"he",cont:"המשך בעברית",ask:"באיזו שפה תרצה להמשיך?"},
} as const satisfies Record<string,LangInfo>;
export type Lang=keyof typeof LANGS;
/** Always in the menu, in this order; English is the default. */
export const ALWAYS:readonly Lang[]=["en","fa","fi"];
export const DEFAULT_LANG:Lang="en";
export const LANG_COOKIE="qooe-lang";
/** Set by Qooe Account from the visitor's country (DB-IP Lite): the local language to offer, when it is not English, پارسی or Finglish. */
export const OFFER_COOKIE="qooe-lang-offer";
export const isLang=(v:unknown):v is Lang=>typeof v==="string"&&Object.hasOwn(LANGS,v);

/** The language this page was rendered in (<html data-lang>, set by the product's layout), read once in the browser; English on the server. */
function readPage():{lang:Lang;offer:Lang|null}{
 if(typeof document==="undefined")return {lang:DEFAULT_LANG,offer:null};
 const el=document.documentElement,l=el.dataset.lang,o=el.dataset.langOffer;
 return {lang:isLang(l)?l:DEFAULT_LANG,offer:isLang(o)?o:null};
}
const page=readPage();
export const LANG:Lang=page.lang;
/** The visitor's local language, when Qooe Account offered one (never one of ALWAYS). */
export const OFFER:Lang|null=page.offer&&!ALWAYS.includes(page.offer)?page.offer:null;
export const DIR=LANGS[LANG].dir;
/** For Intl: digits and month names in the person's language. */
export const LOCALE=LANGS[LANG].locale;
/** The languages the menu lists: English, پارسی, Finglish, then the local one. */
export const MENU:readonly Lang[]=OFFER?[...ALWAYS,OFFER]:ALWAYS;

/** Qooe Account's answer to "which local language for this visitor?" (it sets OFFER_COOKIE, "none" when there is none), asked once per browser. */
export const OFFER_URL="/account/lang";
/** Whether Qooe Account was already asked (the offer cookie is set, a language or "none"). */
export function offerAsked():boolean{
 return typeof document!=="undefined"&&document.cookie.split(";").some(c=>c.trim().startsWith(OFFER_COOKIE+"="));
}
/** Whether the person has chosen yet (the cookie); the first-visit question asks only when not. */
export function hasChosen():boolean{
 return typeof document!=="undefined"&&document.cookie.split(";").some(c=>c.trim().startsWith(LANG_COOKIE+"="));
}
/** Choose a language: a year-long cookie for all of this site, then a reload so every word is in it. */
export function chooseLang(l:Lang,reload=true){
 document.cookie=LANG_COOKIE+"="+l+"; path=/; max-age=31536000; samesite=lax"+(location.protocol==="https:"?"; secure":"");
 if(reload&&l!==LANG)location.reload();
}
