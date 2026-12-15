/**
 * The in-chat widgets (pure): Qooler never sends the person to another page; it brings the place into the conversation. A `widget` event (the person
 * asked to see something) or a `focus` event (Qooler moved to work somewhere, or the person pointed) names a kind and a ref; this resolves them to the
 * renderer that shows exactly that, with a title, a breadcrumb and a source. New kinds are added to WIDGET_KINDS and resolveWidget. Unknown kinds fall
 * back to the best generic view for the ref: a file viewer for a path, else the page.
 */
import {S} from "./strings";

export const WIDGET_KINDS=["file","page","section","design-system","foundation","hub","pilot","versions","work"] as const;
export type WidgetKind=(typeof WIDGET_KINDS)[number];
export type Renderer="image"|"svg"|"pdf"|"file"|"html"|"page"|"section"|"design-system"|"foundation"|"hub"|"pilot"|"versions"|"work";
/** Where the person pointed, or where Qooler works: any of these, as the studio's steer target. */
export type Target={letter?:string;page?:string;slot?:string;selector?:string;text?:string;rect?:string};
export type WidgetRef=string|Target|null|undefined;
export type WidgetSpec={key:string;kind:WidgetKind;renderer:Renderer;title:string;
 /** The file's path in parts, shown inside the widget (never a folder page). */crumbs:string[];
 /** What it loads: the file or page URL. */src?:string;/** A section, a letter: what to point at inside it. */target?:Target;
 /** The code language, for the light tint. */lang?:string;path?:string};

const EXT_IMAGE=/\.(png|jpe?g|gif|webp|avif)$/i;
/** A project path as the person reads it: without "projects/<p>/". */
export const projectPath=(path:string,project?:string|null)=>{
 const p=path.replace(/^\/+/,"");
 const m=/^projects\/[^/]+\/(.+)$/.exec(p);
 return m?m[1]:project&&p.startsWith(project+"/")?p.slice(project.length+1):p;
};
/** The renderer for a file, by its type: images in a sharp viewer, SVG as an image, PDF embedded, HTML live; anything else is named, never shown as code. */
export function fileRenderer(path:string):{renderer:Renderer;lang?:string}{
 const p=path.toLowerCase();
 if(EXT_IMAGE.test(p))return {renderer:"image"};
 if(p.endsWith(".svg"))return {renderer:"svg"};
 if(p.endsWith(".pdf"))return {renderer:"pdf"};
 if(/\.html?$/.test(p))return {renderer:"html"};
 const ext=/\.([a-z0-9]+)$/.exec(p)?.[1]??"txt";
 return {renderer:"file",lang:ext};
}
const asTarget=(ref:WidgetRef):Target|undefined=>{
 if(!ref)return undefined;
 if(typeof ref==="object")return ref;
 if(/^[A-Z]$/.test(ref))return {letter:ref};
 if(/^[#.\[]|\s>\s/.test(ref))return {selector:ref};
 return {slot:ref};
};
const label=(t:Target|undefined)=>t?.slot??t?.text??t?.selector??t?.letter??"";

/**
 * Resolves a widget: `urlFor` turns a project path into its served URL (the studio's /p/<project>/…). `url` is the studio's own, when it sent one.
 */
export function resolveWidget(kind:string,ref:WidgetRef,opts:{url?:string;urlFor:(path:string)=>string;sitePage?:string;project?:string|null}):WidgetSpec{
 const w=S.widgets;
 const pathRef=typeof ref==="string"&&/[/.]/.test(ref)&&!/^[#.\[]/.test(ref)?projectPath(ref,opts.project):null;
 const page=opts.sitePage??"site/index.html";
 const k=(WIDGET_KINDS as readonly string[]).includes(kind)?kind as WidgetKind:null;
 // Unknown kinds: the best generic view for the ref.
 if(!k)return pathRef?resolveWidget("file",pathRef,opts):resolveWidget("page",ref,opts);
 switch(k){
  case "file":{
   const path=pathRef??page,f=fileRenderer(path);
   return {key:"file:"+path,kind:k,renderer:f.renderer,title:path.split("/").pop()||path,crumbs:path.split("/"),src:opts.url??opts.urlFor(path),path,...(f.lang?{lang:f.lang}:{})};
  }
  case "page":{
   const path=pathRef&&/\.html?$/.test(pathRef)?pathRef:page;
   return {key:"page:"+path,kind:k,renderer:"page",title:w.page(path.split("/").pop()??path),crumbs:path.split("/"),src:opts.url??opts.urlFor(path),path};
  }
  case "section":{
   const t=asTarget(ref),path=t?.page?projectPath(t.page,opts.project):page;
   return {key:"section:"+path+"#"+label(t),kind:k,renderer:"section",title:w.section(label(t)||w.pageWord),crumbs:path.split("/"),src:opts.urlFor(path),path,...(t?{target:t}:{})};
  }
  case "design-system":return {key:"design-system",kind:k,renderer:"design-system",title:w.designSystem,crumbs:[]};
  case "foundation":return {key:"foundation",kind:k,renderer:"foundation",title:w.foundation,crumbs:[]};
  case "hub":return {key:"hub",kind:k,renderer:"hub",title:w.hub,crumbs:[]};
  case "pilot":{const t=asTarget(ref);return {key:"pilot:"+(t?.letter??""),kind:k,renderer:"pilot",title:w.pilot(t?.letter??""),crumbs:[],...(t?{target:t}:{})};}
  case "versions":return {key:"versions",kind:k,renderer:"versions",title:w.versions,crumbs:[]};
  default:return {key:"work",kind:"work",renderer:"work",title:w.work,crumbs:[]};
 }
}

/** The steer body: the person's words, what the conversation shows, and where they pointed (only the fields the studio takes, trimmed). */
export function steerBody(message:string,target:Target|null|undefined,display?:string,files?:readonly {name:string;data:string}[]){
 const t=target?Object.fromEntries(Object.entries(target).filter(([k,v])=>["letter","page","slot","selector","text","rect"].includes(k)&&typeof v==="string"&&v.trim()).map(([k,v])=>[k,String(v).trim().slice(0,300)])):{};
 return {message,...(display?{display}:{}),...(Object.keys(t).length?{target:t as Target}:{}),...(files&&files.length?{files:[...files]}:{})};
}
/** "Pointing at: Footer": the label of a pointing target. */
export function pointingLabel(t:Target):string{
 const what=t.slot?humanize(t.slot):t.text?"“"+t.text.slice(0,40)+"”":t.selector??"";
 // On an artboard: "B · Hero"; the artboard alone: "Direction B".
 return S.widgets.pointing(t.letter?(what?t.letter+" · "+what:S.widgets.pilot(t.letter)):what);
}

/**
 * Qooler's selection stays on the element it works on until it moves to another target (the next draft, the next focus, Resuming); only then does the
 * old one fade. Given the current and the next target keys: what shows now, and what is leaving.
 */
export function selectionStep(current:string|null,next:string|null):{show:string|null;leaving:string|null}{
 if(current===next)return {show:current,leaving:null};
 return {show:next,leaving:current};
}
const humanize=(s:string)=>s.replace(/[-_]+/g," ").replace(/^\w/,c=>c.toUpperCase());

/**
 * A short CSS selector for an element, from what it is: its id, else its data-slot, else its tag with up to two classes and its place among siblings,
 * at most three levels. Pure over a minimal element shape, so it is testable without a browser.
 */
export type ElLike={tagName:string;id?:string;classList?:{length:number;[i:number]:string};getAttribute?:(n:string)=>string|null;parentElement?:ElLike|null;
 previousElementSibling?:ElLike|null};
export function shortSelector(el:ElLike|null|undefined):string{
 const parts:string[]=[];
 for(let e=el,depth=0;e&&depth<3&&e.tagName&&!/^(HTML|BODY)$/i.test(e.tagName);e=e.parentElement,depth++){
  const id=e.id,slot=e.getAttribute?.("data-slot");
  if(id){parts.unshift("#"+id);break;}
  if(slot){parts.unshift('[data-slot="'+slot+'"]');break;}
  let n=1;for(let s=e.previousElementSibling;s;s=s.previousElementSibling)if(s.tagName===e.tagName)n++;
  const cls=e.classList?Array.from({length:Math.min(2,e.classList.length)},(_,i)=>"."+e.classList![i]).join(""):"";
  parts.unshift(e.tagName.toLowerCase()+cls+(n>1?":nth-of-type("+n+")":""));
 }
 return parts.join(" > ");
}

/** Design tokens from the site's CSS custom properties, grouped as a living spec: colours, type sizes, spacing, radii and faces. */
export type CssTokens={colors:{name:string;value:string}[];type:{name:string;value:string}[];space:{name:string;value:string}[];radius:{name:string;value:string}[];fonts:{name:string;value:string}[]};
export function parseCssTokens(css:string):CssTokens{
 const out:CssTokens={colors:[],type:[],space:[],radius:[],fonts:[]};
 for(const m of css.matchAll(/--([\w-]+)\s*:\s*([^;}]+)/g)){
  const name=m[1],value=m[2].trim();
  if(/radius|rounded/.test(name))out.radius.push({name,value});
  else if(/font-?family|^font(-display|-body|-mono)?$|^ff-|typeface/.test(name))out.fonts.push({name,value});
  else if(/^(fs|font-size|text|step|type)-|size/.test(name)&&/(px|rem|em|clamp)/.test(value))out.type.push({name,value});
  else if(/space|gap|^sp-|gutter|margin|pad/.test(name)&&/(px|rem|em)/.test(value))out.space.push({name,value});
  else if(/^(#[0-9a-f]{3,8}|rgb|hsl|oklch|oklab|color-mix)/i.test(value))out.colors.push({name,value});
 }
 return out;
}
