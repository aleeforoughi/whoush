/**
 * A website build, shown as design (the owner, 2026-11-22: "I don't like to see codes. I like to see the design artboard"): the files being written as
 * friendly names with a status, the build's stage in plain words, and nothing technical. Pure; safe in the browser and in tests.
 */
import {S} from "./strings";

/** A written file as people name it: "Home page", "Styles", "Interactions", "Agent"; never a path. */
export function friendlyFile(path:string):string{
 const name=(path.split("/").pop()??path).toLowerCase(),F=S.build.files;
 if(name==="index.html")return F.home;
 if(/\.html?$/.test(name))return F.page(name.replace(/\.html?$/,"").replace(/[-_]+/g," ").replace(/^\w/,c=>c.toUpperCase()));
 if(/agent/.test(name))return F.agent;
 if(/token/.test(name))return F.tokens;
 if(/\.css$/.test(name))return F.styles;
 if(/\.m?js$/.test(name))return F.interactions;
 if(/\.(png|jpe?g|webp|avif|gif|svg)$/.test(name))return F.images;
 if(/\.(mp4|webm|mov)$/.test(name))return F.films;
 if(/\.(woff2?|ttf|otf)$/.test(name))return F.fonts;
 if(/\.json$/.test(name))return F.content;
 return F.other;
}
export type BuildStage="building"|"checking"|"done";
/** The build's stage in plain words: building, checking (the browser check or the jury), or done. */
export function buildStage(stage:string|undefined,ended:boolean):BuildStage{
 if(ended)return "done";
 return stage==="checking"||stage==="reviewing"?"checking":"building";
}
/** What kind of file a name is, for its badge: HTML, CSS, JS, JSON, an image, a film, a font, or other. */
export type DevKind="html"|"css"|"js"|"json"|"image"|"film"|"font"|"other";
export function devKind(name:string):DevKind{
 const n=name.toLowerCase();
 if(/\.html?$/.test(n))return "html";
 if(/\.css$/.test(n))return "css";
 if(/\.(m?js|ts)$/.test(n))return "js";
 if(/\.json$/.test(n))return "json";
 if(/\.(png|jpe?g|webp|avif|gif|svg)$/.test(n))return "image";
 if(/\.(mp4|webm|mov)$/.test(n))return "film";
 if(/\.(woff2?|ttf|otf)$/.test(n))return "font";
 return "other";
}
/** One site file as the dev card tells it: its real name (never a folder), its kind, the lines added and removed over the turn, and the part it touched last. */
export type DevFile={path:string;name:string;kind:DevKind;added:number;removed:number;area?:string;
 /** What the last write changed, in plain words ("font-size, color", "section, h2"). */changes?:string;/** Any write said its line counts (then 0 and 0 reads "no change"). */counted:boolean;/** "new" while it is first written, "edit" once it is changed. */mode:"new"|"edit";writes:number};
type WriteStep={path:string;wrote:boolean;verb?:string;added?:number;removed?:number;area?:string;changes?:string};
const count=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)&&n>0?Math.round(n):0;
/** Every site file written this turn, in the order each was last written (the newest last), with its lines added and removed summed over the turn. */
export function devFiles(steps:readonly WriteStep[]):DevFile[]{
 const by=new Map<string,DevFile>();
 for(const s of steps){
  if(!s.wrote||!/\/site\//.test(s.path))continue;
  const name=s.path.split("/").pop()||s.path,prev=by.get(s.path);
  const area=typeof s.area==="string"&&s.area.trim()?s.area.trim().slice(0,40):prev?.area;
  const changes=typeof s.changes==="string"&&s.changes.trim()?s.changes.trim().slice(0,60):prev?.changes;
  const f:DevFile={path:s.path,name,kind:devKind(name),added:(prev?.added??0)+count(s.added),removed:(prev?.removed??0)+count(s.removed),...(area?{area}:{}),...(changes?{changes}:{}),
   counted:Boolean(prev?.counted)||typeof s.added==="number"||typeof s.removed==="number",
   mode:prev||s.verb==="Edited"?"edit":"new",writes:(prev?.writes??0)+1};
  by.delete(s.path);by.set(s.path,f);
 }
 return [...by.values()];
}
/**
 * The dev card: one file at a time, the one being coded now (the latest site write), how it stands (writing or editing while the build runs, checking,
 * done), and how many site files the turn has touched. Null before the first site write.
 */
export function devCard(steps:readonly WriteStep[],stage:BuildStage):{file:DevFile;status:"new"|"edit"|"checking"|"done";files:number}|null{
 const all=devFiles(steps),file=all.at(-1);
 if(!file)return null;
 return {file,status:stage==="done"?"done":stage==="checking"?"checking":file.mode,files:all.length};
}
