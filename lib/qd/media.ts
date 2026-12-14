/**
 * Images and films inside a draft (pure): the honest state of each media box (studio/server.py `media` events when generation exists; otherwise just
 * whether its file has loaded), the chip it shows, and the order its reveal tiles settle in. A percentage shows only when the studio sent one.
 */
import {S} from "./strings";

export type MediaKind="image"|"video";
export type MediaState="queued"|"generating"|"done"|"failed";
export type MediaEvent={type:"media";id:string;letter?:string;slot?:string;kind:MediaKind;state:MediaState;progress?:number;
 /** The percentage is estimated from the model's measured time, not reported by it. */estimate?:boolean;url?:string};
export type MediaInfo={id:string;kind:MediaKind;state:MediaState;progress?:number;estimate?:boolean;url?:string;slot?:string;letter?:string;
 /** The order it was first seen in (the Assets board lists tiles in event order). */seq?:number};

/** Folds a media event in. A finished or failed box never goes back to generating; progress only moves forward and stays within 0 to 100. */
export function applyMedia(all:Record<string,MediaInfo>,e:MediaEvent):Record<string,MediaInfo>{
 if(!e.id)return all;
 const was=all[e.id];
 if(was&&(was.state==="done"||was.state==="failed")&&e.state!=="done"&&e.state!=="failed")return all;
 const p=typeof e.progress==="number"&&Number.isFinite(e.progress)?Math.max(0,Math.min(100,Math.round(e.progress))):undefined;
 const progress=p===undefined?(e.state==="done"?undefined:was?.progress):Math.max(p,was?.progress??0);
 return {...all,[e.id]:{id:e.id,kind:e.kind,state:e.state,...(progress!==undefined?{progress}:{}),...(e.url??was?.url?{url:e.url??was?.url}:{}),
  ...(e.slot??was?.slot?{slot:e.slot??was?.slot}:{}),...(e.letter??was?.letter?{letter:e.letter??was?.letter}:{}),
  ...(e.estimate??was?.estimate?{estimate:Boolean(e.estimate??was?.estimate)}:{}),seq:was?.seq??Object.keys(all).length}};
}

/** What a box shows: loading or generating with its real percentage (or none), ready, or failed. `loaded` is whether its own file has arrived. */
export type MediaView={phase:"pending"|"ready"|"failed";chip:string|null;progress:number|null;url?:string;/** The file is missing: a small corner chip, never a panel over the page. */missing?:boolean};
export function mediaView(info:MediaInfo|undefined,loaded:boolean,slot?:string,broken=false):MediaView{
 if(info?.state==="failed")return {phase:"failed",chip:S.media.failed(info.slot??slot),progress:null};
 // A file that failed to load and that nothing is making: an honest "Image missing", never "Loading…" forever.
 if(broken&&!loaded&&info?.state!=="generating"&&info?.state!=="queued")return {phase:"failed",chip:S.media.missing,progress:null,missing:true};
 if(info?.state==="done"||(!info&&loaded))return {phase:"ready",chip:null,progress:null,...(info?.url?{url:info.url}:{})};
 if(loaded&&info?.state!=="generating"&&info?.state!=="queued")return {phase:"ready",chip:null,progress:null};
 if(info&&typeof info.progress==="number")return {phase:"pending",chip:info.progress+"%",progress:info.progress};
 return {phase:"pending",chip:info?S.media.generating:S.media.loading,progress:null};
}

/** The reveal: a 6 × 4 grid of tiles that settle in a diagonal wave from the top-left over about 900 ms. Each tile's delay, in reading order. */
export const TILES={cols:6,rows:4,ms:900,tileMs:300};
export function tileDelays(cols=TILES.cols,rows=TILES.rows,total=TILES.ms-TILES.tileMs):number[]{
 const max=cols+rows-2;
 return Array.from({length:cols*rows},(_,i)=>Math.round(((i%cols)+Math.floor(i/cols))/max*total));
}
/** How much motion: with reduced motion no sweep and no tiles, a static tint then a quick fade. */
export const mediaMotion=(reduced:boolean)=>reduced?{sweep:false,tiles:false,fadeMs:120}:{sweep:true,tiles:true,fadeMs:300};

/**
 * The Assets board (the owner, 2026-11-22: "consider a section on artboard for assets and show the images are generating with gradient effect and
 * percentage"): one tile per media id, in the order the events first named them. A tile is 3:4 unless its slot names a ratio ("hero 16:9"); it waits,
 * generates (a sweep, and the percentage once there is one, "about" when it is estimated), shows the made file, or says calmly that it failed.
 */
export type AssetPhase="waiting"|"generating"|"done"|"failed";
export type AssetTile={id:string;kind:MediaKind;letter?:string;/** The slot without its ratio, else "Image" or "Film". */label:string;/** Width over height. */aspect:number;
 phase:AssetPhase;/** 0 to 100 while generating with progress, else null. */percent:number|null;/** What the tile shows as text: "42%", "Waiting", the failure line, or null. */shown:string|null;
 /** The tile for screen readers: "shelf photo, image: about 42%". */spoken:string;url?:string};
const RATIO=/\b(\d{1,2}(?:\.\d+)?)\s*[:x×/]\s*(\d{1,2}(?:\.\d+)?)\b/;
/** A slot's ratio as width over height ("16:9" → 1.78), else 3:4. */
export function slotAspect(slot?:string):number{
 const m=slot?RATIO.exec(slot):null,w=m?Number(m[1]):0,h=m?Number(m[2]):0;
 return w>0&&h>0&&w/h>=.25&&w/h<=4?w/h:3/4;
}
/** A slot's words without its ratio: "hero 16:9" → "hero". */
export const slotLabel=(slot:string|undefined,kind:MediaKind)=>(slot??"").replace(RATIO,"").replace(/\s{2,}/g," ").replace(/^[\s·,-]+|[\s·,-]+$/g,"")||(kind==="video"?S.media.video:S.media.image);
export function assetTiles(media:Record<string,MediaInfo>|undefined):AssetTile[]{
 const A=S.assets;
 return Object.values(media??{}).map((m,i)=>({m,o:m.seq??i})).sort((a,b)=>a.o-b.o).map(({m})=>{
  const label=slotLabel(m.slot,m.kind),kind=m.kind==="video"?S.media.video:S.media.image;
  const phase:AssetPhase=m.state==="queued"?"waiting":m.state,percent=phase==="generating"&&typeof m.progress==="number"?m.progress:null;
  const shown=phase==="waiting"?A.waiting:phase==="failed"?A.failed:percent!==null?A.percent(percent):null;
  const said=phase==="waiting"?A.waiting:phase==="failed"?A.failed:phase==="done"?A.ready:percent!==null?(m.estimate?A.about(percent):A.percent(percent)):A.generating;
  return {id:m.id,kind:m.kind,...(m.letter?{letter:m.letter}:{}),label,aspect:slotAspect(m.slot),phase,percent,shown,spoken:A.tile(label,kind.toLowerCase(),said),...(m.url&&phase==="done"?{url:m.url}:{})};
 });
}
/** How a tile moves: the sweep only while it waits or generates and motion is allowed; the reveal is a soft fade, instant with reduced motion. */
export const assetMotion=(phase:AssetPhase,reduced:boolean)=>({sweep:!reduced&&(phase==="generating"||phase==="waiting"),revealMs:reduced?0:420});
/** Finished media per letter: a draft's pending boxes are filled after its design step, so its artboards reload as each one lands. */
export function filledByLetter(media:Record<string,MediaInfo>|undefined):Record<string,number>{
 const out:Record<string,number>={};
 for(const m of Object.values(media??{}))if(m.letter&&m.state==="done")out[m.letter]=(out[m.letter]??0)+1;
 return out;
}
/** A page's shown revision with its filled media folded in, so each fill reloads (and cache-busts) its artboards: rev 3 with 2 fills → 302. */
export const pageRev=(rev:number,fills:number)=>rev*100+Math.min(99,fills);
