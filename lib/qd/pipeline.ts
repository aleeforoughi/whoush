/**
 * The direction pipeline on the canvas (studio/pipeline.py; the owner, 2026-11-22: the process is enforced and must be seen): every round runs brief →
 * research → routes and moodboards → drawing → devices → the independent Award gate. The studio streams `reference` events (one per researched site,
 * with its screenshot) and `moodboard` events (one per route, before it is drawn); the gate speaks in narration lines. Here: folding those in, which
 * stage the round is at, and the gate's badge. Pure; safe in the browser and in tests.
 */
import {S} from "./strings";

export const PIPELINE_STAGES=["brief","research","moodboards","drawing","devices","gate"] as const;
export type PipelineStage=(typeof PIPELINE_STAGES)[number];
export type ReferenceItem={id:string;name?:string|null;url?:string|null;award?:string|null;why?:string|null;move?:string|null;shot?:string|null};
export type ReferenceEvent={type:"reference"}&ReferenceItem;
export type Moodboard={letter:string;name?:string|null;territory?:string|null;hook?:string|null;aha?:string|null;
 refs:{id?:string|null;move?:string|null;name?:string|null;url?:string|null;shot?:string|null}[];palette:{name?:string;value:string;role?:string}[];
 typeface:{display?:string;body?:string;sizes?:string};imagery?:string|null;motion?:string|null;signature?:string|null};
export type MoodboardEvent={type:"moodboard"}&Moodboard;
export type Route={name?:string;territory?:string;hook?:string;aha?:string;why?:string};

export type Persona={name?:string;goal?:string;context?:string;need?:string;/** Their portrait, from the avatar template (studio/personas.py). */avatar?:string};
export type JourneyStep={phase?:string;question?:string;feeling?:string;low?:boolean;aha?:boolean};
export type SitemapItem={section?:string;priority?:string;why?:string};
export type Brief={for?:string;expression?:string;success?:string;personas:Persona[];journey:JourneyStep[];sitemap:SitemapItem[]};
export type BriefEvent={type:"brief"}&Partial<Brief>;
export type ResearchSummary={category?:string;defaultToBeat?:string;patterns:string[];count?:number};
export type ResearchEvent={type:"research";category?:string;default_to_beat?:string;patterns?:string[];count?:number};
export type Browse={kind:"search";query:string}|{kind:"page";url:string;name?:string;icon?:string};
export type StoryImage={url:string;alt?:string;caption?:string;link?:string;credit?:string};
export type StorySource={name?:string;url:string;icon?:string};
export type Story={stage:string;title:string;lead?:string;bullets:string[];images:StoryImage[];sources:StorySource[]};
export type Insights={references:{id:string;name?:string;shot?:string|null;colors:string[];lightness?:number}[];grounds:{dark:number;light:number;mid:number};leans:Record<string,number>;awards:Record<string,number>};
export type PipelineState={stage:PipelineStage|null;/** What the research shows, for the charts. */insights?:Insights;/** What Qooler is looking at now, newest last (a few at most), and the job's story in chapters. */browsing?:Browse[];stories?:Story[];/** The brief (who it is for, their journey, the site map) and the research summary, as the studio sends them. */brief?:Brief;summary?:ResearchSummary;/** Stages finished, in order. */done:PipelineStage[];research:ReferenceItem[];moodboards:Record<string,Moodboard>;
 /** The latest research or moodboard event, for the camera (`seq` counts them). */last?:{kind:"research"|"mood";letter?:string;seq:number};
 /** `last.seq` when the canvas last moved on its own (a draft or a viewport): a pipeline event after it takes the camera. */canvasMark?:number};
export const emptyPipeline=():PipelineState=>({stage:null,done:[],research:[],moodboards:{}});
const bump=(p:PipelineState,kind:"research"|"mood",letter?:string)=>({...p,last:{kind,...(letter?{letter}:{}),seq:(p.last?.seq??0)+1}});

/** Moves to a stage: everything before it in the order is done; a stage never goes back (a late reference does not reopen research). */
export function enterStage(p:PipelineState,stage:PipelineStage):PipelineState{
 const at=PIPELINE_STAGES.indexOf(stage),cur=p.stage?PIPELINE_STAGES.indexOf(p.stage):-1;
 if(at<=cur)return p;
 return {...p,stage,done:PIPELINE_STAGES.slice(0,at)};
}
/** The brief, as a card: who it is for, their personas, their journey, the site map; the round is at the brief. */
export function applyBrief(p:PipelineState,e:Partial<Brief>):PipelineState{
 const arr=<T,>(x:T[]|undefined)=>Array.isArray(x)?x:[];
 return enterStage({...p,brief:{...(e.for?{for:e.for}:{}),...(e.expression?{expression:e.expression}:{}),...(e.success?{success:e.success}:{}),
  personas:arr(e.personas).slice(0,4),journey:arr(e.journey).slice(0,7),sitemap:arr(e.sitemap).slice(0,14)}},"brief");
}
/** The personas' portraits, when they arrive after the brief (one matched series): each set on its persona by name. */
export function applyAvatars(p:PipelineState,avatars:Record<string,string>|undefined):PipelineState{
 if(!p.brief||!avatars)return p;
 return {...p,brief:{...p.brief,personas:p.brief.personas.map(x=>x.name&&typeof avatars[x.name]==="string"?{...x,avatar:avatars[x.name]}:x)}};
}
/** The research summary: the category, the look to beat, the patterns winners share, and how many references are coming. */
export function applyResearch(p:PipelineState,e:Omit<ResearchEvent,"type">):PipelineState{
 return enterStage({...p,summary:{...(e.category?{category:e.category}:{}),...(e.default_to_beat?{defaultToBeat:e.default_to_beat}:{}),
  patterns:Array.isArray(e.patterns)?e.patterns.slice(0,8):[],...(typeof e.count==="number"?{count:e.count}:{})}},"research");
}
/** Whether a round has started drawing: then the turn moves from the research cards to the artboards. */
export const drawingStarted=(p:PipelineState|undefined,anyDraft:boolean)=>anyDraft||Boolean(p?.stage&&PIPELINE_STAGES.indexOf(p.stage)>=PIPELINE_STAGES.indexOf("drawing"));
/** Whether there is anything to show as research cards. */
export const hasResearch=(p:PipelineState|undefined)=>Boolean(p&&(p.brief||p.summary||p.research.length||Object.keys(p.moodboards).length||p.stories?.length));
/** By priority: P0 to P2 lead (highlighted); the rest follow, muted. */
export function sitemapGroups(items:readonly SitemapItem[]):{priority:string;lead:boolean;items:SitemapItem[]}[]{
 const order=(x:string)=>{const m=/P(\d)/i.exec(x);return m?Number(m[1]):9;};
 const groups:{priority:string;lead:boolean;items:SitemapItem[]}[]=[];
 for(const it of [...items].sort((a,b)=>order(a.priority??"")-order(b.priority??""))){
  const key=(it.priority??"").toUpperCase()||"—",g=groups.find(x=>x.priority===key);
  if(g)g.items.push(it);else groups.push({priority:key,lead:order(key)<=2,items:[it]});
 }
 return groups;
}

/** What the research shows: each reference's colours and lightness, how many grounds are dark or light, what winners lean on, the award mix. */
export function applyInsights(p:PipelineState,e:Partial<Insights>):PipelineState{
 const num=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)?Math.max(0,x):0,counts=(o:unknown)=>Object.fromEntries(Object.entries(o&&typeof o==="object"?o:{}).map(([k,v])=>[k,num(v)]).filter(([,v])=>(v as number)>0));
 const refs=(Array.isArray(e.references)?e.references:[]).filter(r=>r&&r.id).map(r=>({...r,colors:(r.colors??[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).slice(0,5)})).slice(0,16);
 return enterStage({...p,insights:{references:refs,grounds:{dark:num(e.grounds?.dark),light:num(e.grounds?.light),mid:num(e.grounds?.mid)},leans:counts(e.leans),awards:counts(e.awards)}},"research");
}
/** A count map as bars, largest first (at most `max`), each with its share of the largest. */
export const bars=(o:Record<string,number>,max=6)=>{const list=Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,max),top=list[0]?.[1]||1;return list.map(([label,n])=>({label,n,share:n/top}));};
/**
 * The story's cards, one idea each, in the order they are told: the brief, what Qooler decided, the people, their journey, the site map, the research
 * gallery, what the research shows, the world of the brand, the moodboards, why each route. Only cards with something in them. (Scores stay in the studio.)
 */
export type StoryCardKey={key:string;kind:"brief"|"chapter"|"personas"|"journey"|"sitemap"|"gallery"|"insights"|"moodboards";chapter?:Story};
export function storyCards(p:PipelineState):StoryCardKey[]{
 const out:StoryCardKey[]=[],ch=(stage:string)=>storyFor(p,stage).map(c=>({key:"c:"+c.stage+":"+c.title,kind:"chapter" as const,chapter:c}));
 if(p.brief&&(p.brief.for||p.brief.success))out.push({key:"brief",kind:"brief"});
 out.push(...ch("brief"));
 if(p.brief?.personas.length)out.push({key:"personas",kind:"personas"});
 if(p.brief?.journey.length)out.push({key:"journey",kind:"journey"});
 if(p.brief?.sitemap.length)out.push({key:"sitemap",kind:"sitemap"});
 if(p.summary||p.research.length)out.push({key:"gallery",kind:"gallery"});
 if(p.insights&&(p.insights.references.length||Object.keys(p.insights.leans).length))out.push({key:"insights",kind:"insights"});
 out.push(...ch("research"));
 if(Object.keys(p.moodboards).length)out.push({key:"moodboards",kind:"moodboards"});
 out.push(...ch("moodboards"));
 return out;
}
/** Where a moodboard fragment is cropped from a full screenshot: varied focal points (a type detail, an image corner, a button, a texture). */
export const CROPS=[{pos:"8% 6%",scale:2.4},{pos:"86% 14%",scale:1.9},{pos:"22% 68%",scale:2.2},{pos:"62% 44%",scale:3},{pos:"92% 88%",scale:2},{pos:"40% 22%",scale:1.6},{pos:"72% 78%",scale:2.6}] as const;
/** A search or a page Qooler is looking at: a small trail of the last six, a repeat moving to the end. */
export function applyBrowse(p:PipelineState,e:{kind?:string;query?:string;url?:string;name?:string;icon?:string}):PipelineState{
 const item:Browse|null=e.kind==="search"&&e.query?{kind:"search",query:e.query.slice(0,120)}:e.kind==="page"&&e.url?{kind:"page",url:e.url,...(e.name?{name:e.name.slice(0,60)}:{}),...(e.icon?{icon:e.icon}:{})}:null;
 if(!item)return p;
 const same=(x:Browse)=>x.kind===item.kind&&(x.kind==="search"?x.query===(item as {query:string}).query:x.url===(item as {url:string}).url);
 return {...p,browsing:[...(p.browsing??[]).filter(x=>!same(x)),item].slice(-6)};
}
/** A chapter of the progress story: in order; one with the same stage and title replaces it (the studio may tell it again, fuller). */
export function applyStory(p:PipelineState,e:Partial<Story>):PipelineState{
 if(!e.title)return p;
 const st:Story={stage:String(e.stage??""),title:e.title.slice(0,140),...(e.lead?{lead:e.lead.slice(0,300)}:{}),bullets:(Array.isArray(e.bullets)?e.bullets:[]).filter(x=>typeof x==="string").slice(0,8),
  images:(Array.isArray(e.images)?e.images:[]).filter(x=>x&&typeof x.url==="string").slice(0,8),sources:(Array.isArray(e.sources)?e.sources:[]).filter(x=>x&&typeof x.url==="string").slice(0,8)};
 const list=p.stories??[],i=list.findIndex(x=>x.stage===st.stage&&x.title===st.title);
 return {...p,stories:i<0?[...list,st]:list.map((x,k)=>k===i?st:x)};
}
/** The host of a URL ("restaurantgem.com"), to match a page being looked at with its reference. */
export const hostOf=(u:string)=>{try{return new URL(u).hostname.replace(/^www\./,"");}catch{return u;}};
/**
 * One story, not two: a chapter is told with the card for its stage, never repeating it. A chapter whose title is a card's own section ("Who it's
 * for" with the brief) is left out, and images the cards already show (reference and moodboard screenshots) are dropped from a chapter.
 */
export function storyFor(p:PipelineState,stage:string):Story[]{
 const shown=new Set([...p.research.map(r=>r.shot),...Object.values(p.moodboards).flatMap(m=>m.refs.map(r=>r.shot))].filter(Boolean) as string[]);
 const stageOf=(x:string)=>x==="routes"?"moodboards":x;
 return (p.stories??[]).filter(x=>stageOf(x.stage)===stage).filter(x=>!(stage==="brief"&&p.brief&&/who it'?s for/i.test(x.title))).map(x=>({...x,images:x.images.filter(i=>!shown.has(i.url))}));
}

/** A reference: added once by id (a repeat updates it), and the round is at least at research. */
export function applyReference(p:PipelineState,e:ReferenceItem):PipelineState{
 if(!e.id)return p;
 const i=p.research.findIndex(x=>x.id===e.id),item:ReferenceItem={id:e.id,name:e.name??null,url:e.url??null,award:e.award??null,why:e.why??null,move:e.move??null,shot:e.shot??null};
 const research=i<0?[...p.research,item]:p.research.map((x,k)=>k===i?item:x);
 return enterStage(bump({...p,research},"research"),"research");
}
/** A route's moodboard, before its artboard is drawn: one per letter (a newer one replaces it). Palette values must be hex. */
export function applyMoodboard(p:PipelineState,e:Moodboard):PipelineState{
 if(!/^[A-Z]$/.test(e.letter??""))return p;
 const m:Moodboard={...e,refs:(e.refs??[]).slice(0,5),palette:(e.palette??[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c?.value??"")).slice(0,6),typeface:e.typeface??{}};
 return enterStage(bump({...p,moodboards:{...p.moodboards,[e.letter]:m}},"mood",e.letter),"moodboards");
}
/** Which stage a narration line or a step says the round is at: the gate's lines, a web search, or none. */
export function stageFromText(text:string):PipelineStage|null{
 if(/award gate|awwwards jury|the jury scored/i.test(text))return "gate";
 if(/^\s*[A-Z]\s*[:·-]\s*(desktop|tablet|mobile)\b/i.test(text))return "devices";
 return null;
}
export const stageFromStep=(verb:string):PipelineStage|null=>verb==="Searched the web"||verb==="Read the web page"?"research":null;

/** A draft or a viewport moved the canvas: the pipeline's own events before it no longer hold the camera. */
export const markCanvas=(p:PipelineState):PipelineState=>({...p,canvasMark:p.last?.seq??0});

