import type {Metadata,Viewport} from "next";
import {Chakra_Petch,Figtree} from "next/font/google";
import {LangReady} from "@/components/qd/lang-ready";
import {LanguagePrompt} from "@/components/qd/language-prompt";
import {Providers} from "@/components/qd/providers";
import {LANG_SCRIPT} from "@/lib/qd/lang-script";
import {S} from "@/lib/qd/strings";
import "../globals.css";
import "../qooler-motion.css";
import "../qooler-touch.css";

export const metadata:Metadata={title:S.app.title,description:S.app.description};
export const viewport:Viewport={width:"device-width",initialScale:1};

/** Dark by default; a saved "light" choice removes the class before first paint (the shared chat's theme key). */
const themeScript=`try{if(localStorage.getItem("qooler-theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}`;
/** Figtree for Latin text; Persian and Arabic fall through to IRANSans in app/fonts.css. */
const figtree=Figtree({subsets:["latin"],variable:"--font-figtree",display:"swap"});
/** The waiting game's numbers (Qooe Design: Chakra Petch Bold, SIL OFL). */
const chakra=Chakra_Petch({subsets:["latin"],variable:"--font-game",display:"swap",weight:["600","700"]});

/**
 * Qooe One's root layout (the shared Qooe Chat Experience). The language is the person's (English by default, پارسی, Finglish and the local one):
 * LANG_SCRIPT sets <html> before paint and LangReady renders the chat in it. Whoush's own pages (/studio, /characters, /neurons, /assets, /welcome)
 * keep their own root layout in app/(whoush).
 */
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 return <html lang="en" dir="ltr" className={"dark "+figtree.variable+" "+chakra.variable} suppressHydrationWarning>
  {/* The person's language (Qooe Chat Experience 1.10.0): lang, dir and the choice on <html> before paint, from the qooe-lang cookies. */}
  <head><script dangerouslySetInnerHTML={{__html:themeScript}}/><script dangerouslySetInnerHTML={{__html:LANG_SCRIPT}}/></head>
  <body>
   <LangReady>
    <a href="#main" className="skip-link rounded-control bg-primary px-control py-control type-label text-primary-foreground">{S.app.skip}</a>
    <Providers>{children}<LanguagePrompt/></Providers>
   </LangReady>
  </body>
 </html>;
}
