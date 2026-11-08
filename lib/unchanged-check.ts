import "server-only";
/**
 * A result that is the user's own photo back, unchanged (owner, 2026-11-08: "generating the same uploaded image with no change is a HARD NO: the user wasted
 * their money; a red flag"). Before a finished picture is charged, it is compared with the photo it was made from (the «زیباسازی» or brush-edit source,
 * or an uploaded reference of the turn). A near-identical copy is not a result: the job fails, nothing is charged, and the card offers to try again.
 * The comparison is cheap and local (small greyscale thumbnails): a copy re-encoded by the model still matches, any real edit, however small, does not.
 */
import sharp from "sharp";
import {readMedia,MEDIA_ROUTE} from "./media-store";
import {beautifyIsStructural,beautifySourceOf} from "./beauty-check";
import {regionEditFor} from "./region-restore";
import {getTurnReferences} from "./orchestrator";

export const UNCHANGED_FA="تصویر تقریباً بدون تغییر برگشت؛ برای همین نورونی کسر نشد. «دوباره بساز» رو بزن تا یه بار دیگه امتحان کنم.";
// A result that is the photo with only a new colour grade, when the face, skin or camera were to change, is told the same way: nothing was really made.
const SIDE=128,PIXEL_DIFF=24,MAX_CHANGED=6;

const thumb=(bytes:Uint8Array)=>sharp(bytes).rotate().resize(SIDE,SIDE,{fit:"fill"}).greyscale().raw().toBuffer();
/** Whether two pictures are the same picture: fewer than a handful of the 128×128 thumbnail's pixels differ clearly. */
export async function samePicture(a:Uint8Array,b:Uint8Array):Promise<boolean>{
 const [x,y]=await Promise.all([thumb(a),thumb(b)]);
 let changed=0;for(let i=0;i<x.length;i++)if(Math.abs(x[i]-y[i])>PIXEL_DIFF&&++changed>=MAX_CHANGED)return false;
 return true;
}
/**
 * Whether two pictures have the same content once brightness and contrast are set aside: each greyscale thumbnail is scaled to its own mean and spread,
 * then compared in small tiles. A new colour grade or exposure changes every tile a little; a real retouch changes some tiles clearly (a trimmed beard
 * line, a reshaped nose), however small. Calibrated on the live runs (2026-11-08), the most changed tile: a copy 0.09, a grade 0.07; a beard trim 0.25,
 * hair and nose 0.67, a re-shot camera 2.05. The same content: no tile above 0.16.
 */
export async function sameContent(a:Uint8Array,b:Uint8Array):Promise<boolean>{
 const S=256,T=16;
 const z=async(bytes:Uint8Array)=>{const px=await sharp(bytes).rotate().resize(S,S,{fit:"fill"}).greyscale().blur(0.6).raw().toBuffer();let m=0;for(const v of px)m+=v;m/=px.length;
  let sd=0;for(const v of px)sd+=(v-m)**2;sd=Math.sqrt(sd/px.length)||1;return Float32Array.from(px,v=>(v-m)/sd);};
 const [x,y]=await Promise.all([z(a),z(b)]);
 for(let ty=0;ty<S/T;ty++)for(let tx=0;tx<S/T;tx++){
  let sum=0;for(let yy=0;yy<T;yy++)for(let xx=0;xx<T;xx++){const i=(ty*T+yy)*S+tx*T+xx;sum+=Math.abs(x[i]-y[i]);}
  if(sum/(T*T)>0.16)return false;
 }
 return true;
}
/** The photos a turn's result must not simply copy: the source of a «زیباسازی» or brush edit, and the user's uploaded references. */
function sourcesOf(turnId:string):string[]{
 const ids=new Set<string>();
 const b=beautifySourceOf(turnId);if(b)ids.add(b);
 const r=regionEditFor(turnId);if(r)ids.add(r.sourceId);
 for(const ref of getTurnReferences(turnId))if(ref.source==="upload"&&ref.url.startsWith(MEDIA_ROUTE))ids.add(ref.url.slice(MEDIA_ROUTE.length));
 return [...ids];
}
/** True when the turn's first finished image is one of its source photos back, unchanged. False when there is nothing to compare or it cannot be read. */
export async function unchangedResult(turnId:string,outputs:readonly {kind:string;url:string}[]):Promise<boolean>{
 const out=outputs.find(o=>o.kind==="image"&&o.url.startsWith(MEDIA_ROUTE));if(!out)return false;
 const sources=sourcesOf(turnId);if(!sources.length)return false;
 try{
  const res=await readMedia(out.url.slice(MEDIA_ROUTE.length));if(!res)return false;
  // A «زیباسازی» that asked for more than light and colour: a result that is only a new grade of the photo is not a result either.
  const structural=beautifyIsStructural(turnId);
  for(const id of sources){const src=await readMedia(id);if(!src)continue;const a=new Uint8Array(src.bytes),b=new Uint8Array(res.bytes);
   if(await samePicture(a,b)||(structural&&await sameContent(a,b)))return true;}
  return false;
 }catch{return false;}
}
