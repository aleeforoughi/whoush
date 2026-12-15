/**
 * What Qooler did, as cards a person can read (owner, 2026-11-24: "more organized with larger font and nice spacing, and containers with icons, like
 * Cursor", "add easy to understand title and description", "no need to show failed: if it failed and retried, show the same step once"). Each tool step
 * becomes an activity with a plain title ("Read the brief"), a short description (the search, the page, the file) and an icon kind; consecutive steps of
 * the same kind fold into one card ("Searched the web · 3"); a failed or refused step is dropped, and a retry of the same step is shown once. Internal
 * steps (tool lookups and the like) never show. Pure; safe in the browser and in tests.
 */
import type {TurnStep} from "./stages";

export type ActivityKind="search"|"web"|"read"|"find"|"grep"|"write"|"skill"|"agent"|"check";
export type Activity={kind:ActivityKind;title:string;detail:string;added?:number;removed?:number};
/** One card: a kind, a title (the step's own when it is alone, a count when several), and the lines under it. */
export type ActivityCard={kind:ActivityKind;title:string;lines:string[];count:number;added?:number;removed?:number};

const FAILED=new Set(["Failed","Not allowed"]);
const VISIBLE=new Set(["Searched the web","Read the web page","Read","Looked for","Searched","Wrote","Edited","Used skill","Asked an agent","Bash"]);

const words=(s:string)=>s.replace(/\.[a-z0-9]+$/i,"").replace(/^\d+[-_]/,"").replace(/[-_]+/g," ").trim();
const cap=(s:string)=>s?s[0].toUpperCase()+s.slice(1):s;

/** A project file as people would name it ("the brief", "the guide on creativity and invention"), or null when it has no friendly name. */
export function fileName(path:string):string|null{
 const p=path.replace(/\/+$/,""),base=p.split("/").pop()??p;
 const known:Record<string,string>={"profile.md":"the brand profile","brief.md":"the brief","brief.json":"the brief","decisions.md":"the design decisions",
  "learnings.md":"the house lessons","standards.md":"the design standards","rubric.md":"the scoring rubric","MODEL.md":"how Qooler works","CLAUDE.md":"Qooler's core",
  "orchestration.md":"how work is shared out","research.json":"the research","research.md":"the research","refs.json":"the references","agent.md":"the site's agent",
  "seeds.json":"the first ideas","tokens.css":"the design tokens","tokens.json":"the design tokens","pilot.json":"the direction","index.html":"the page","styles.css":"the styles","site.css":"the styles","app.js":"the page's script","main.js":"the page's script"};
 if(base==="SKILL.md"){const skill=p.split("/").at(-2)??"";return "the "+words(skill)+" method";}
 if(/^\d\d-.+\.md$/.test(base)&&/knowledge\//.test(p))return "the guide on "+words(base);
 if(/^routes-.+\.json$/.test(base))return "the design routes";
 if(/\/refs\/.+\.(png|jpe?g|webp)$/i.test(p))return "a reference screenshot";
 if(known[base])return known[base];
 if(/\.(png|jpe?g|webp|svg|gif)$/i.test(base))return "an image";
 if(/\.(py|ts|tsx|mjs)$/i.test(base))return null;   // the studio's own code: never named to people
 return null;
}

/** A search pattern in plain words: "**\/*.svg" → "SVG files", "*\/profile.md" → "profile files", "**\/*" → "all files". */
export function patternText(pattern:string):string{
 const exts=[...pattern.matchAll(/\.\{?([a-z0-9,]+)\}?$/gi)].flatMap(m=>m[1].split(",")).map(x=>x.toUpperCase());
 const name=/([A-Za-z][\w-]*)\.(md|json)$/.exec(pattern)?.[1];
 if(name&&!/\*/.test(name))return words(name)+" files";
 if(exts.length)return [...new Set(exts.map(x=>x==="JPG"?"JPEG":x))].slice(0,3).join(", ")+" files";
 return "all files";
}

const host=(u:string)=>{try{return new URL(u).hostname.replace(/^www\./,"");}catch{return u.replace(/^https?:\/\//,"").split("/")[0];}};
/** A web page as "site · what the page is about" ("awwwards.com · best award winning websites 2026"). */
export function pageText(url:string):string{
 const h=host(url);
 let slug="";try{slug=new URL(url).pathname.split("/").filter(Boolean).pop()??"";}catch{/* not a URL */}
 const about=words(decodeURIComponent(slug)).replace(/\s+/g," ").slice(0,60);
 return about&&about.toLowerCase()!==h.toLowerCase()?h+" · "+about:h;
}

/** One step as an activity, or null when it is not for people (internal tools, failures, studio code). */
export function activityOf(s:Pick<TurnStep,"verb"|"path"|"wrote"|"added"|"removed"|"area">):Activity|null{
 const v=s.verb,path=(s.path??"").trim();
 if(!VISIBLE.has(v))return null;
 switch(v){
  case "Searched the web":return {kind:"search",title:"Searched the web",detail:path?"“"+path+"”":""};
  case "Read the web page":return {kind:"web",title:"Read a web page",detail:pageText(path)};
  case "Read":{const f=fileName(path);return f?{kind:"read",title:cap("read "+f),detail:""}:null;}
  case "Looked for":return {kind:"find",title:"Looked through the project",detail:patternText(path)};
  case "Searched":return {kind:"grep",title:"Searched the notes",detail:path?"for “"+path.slice(0,60)+"”":""};
  case "Wrote":case "Edited":{
   const f=fileName(path)??"a file";
   const title=cap((v==="Wrote"?"wrote ":"updated ")+f);
   return {kind:"write",title,detail:s.area??"",...(typeof s.added==="number"?{added:s.added}:{}),...(typeof s.removed==="number"?{removed:s.removed}:{})};
  }
  case "Used skill":return {kind:"skill",title:"Followed the "+words(path)+" method",detail:""};
  case "Asked an agent":return {kind:"agent",title:"Asked a specialist",detail:cap(path)};
  case "Bash":return {kind:"check",title:/check\.py/.test(path)||!path?"Checked it on phone, tablet and desktop":"Ran a check",detail:""};
 }
 return null;
}

/**
 * The steps as cards: failures dropped together with the step they belong to (its retry shows instead), repeats of the same step shown once, and runs of
 * the same kind folded into one card whose lines say what each step was.
 */
export function activityCards(steps:Pick<TurnStep,"verb"|"path"|"wrote"|"added"|"removed"|"area">[]):ActivityCard[]{
 // A failure names the path of the step it ends: that step is taken back.
 const kept:typeof steps=[];
 for(const s of steps){
  if(FAILED.has(s.verb)||s.verb.startsWith("Tried to change")){
   const i=kept.findLastIndex(k=>k.path===s.path);
   if(i>=0)kept.splice(i,1);
   continue;
  }
  kept.push(s);
 }
 const seen=new Set<string>(),acts:Activity[]=[];
 for(const s of kept){
  const a=activityOf(s);if(!a)continue;
  const key=a.kind+"|"+a.title+"|"+a.detail;
  if(a.kind!=="write"&&seen.has(key))continue;   // read again, searched again: once is enough
  seen.add(key);acts.push(a);
 }
 const cards:ActivityCard[]=[];
 for(const a of acts){
  const last=cards.at(-1),line=a.kind==="read"||a.kind==="write"||a.kind==="skill"?a.title+(a.detail?" · "+a.detail:""):a.detail;
  if(last&&last.kind===a.kind){
   last.count++;last.lines.push(line);
   if(a.added)last.added=(last.added??0)+a.added;
   if(a.removed)last.removed=(last.removed??0)+a.removed;
   continue;
  }
  cards.push({kind:a.kind,title:a.title,lines:[line],count:1,...(a.added?{added:a.added}:{}),...(a.removed?{removed:a.removed}:{})});
 }
 // A folded card's title says what the run was; a lone card keeps its own title and shows its description.
 return cards.map(c=>{
  if(c.count===1)return {...c,lines:c.kind==="read"||c.kind==="write"||c.kind==="skill"?(c.lines[0].includes(" · ")?[c.lines[0].split(" · ").slice(1).join(" · ")]:[]):c.lines.filter(Boolean)};
  const plural:Record<ActivityKind,string>={search:`Searched the web ${c.count} times`,web:`Read ${c.count} web pages`,read:`Read ${c.count} files`,
   find:"Looked through the project",grep:"Searched the notes",write:`Wrote ${c.count} files`,skill:`Followed ${c.count} methods`,agent:`Asked ${c.count} specialists`,
   check:"Checked it on phone, tablet and desktop"};
  return {...c,title:plural[c.kind],lines:c.lines.filter(Boolean)};
 });
}
