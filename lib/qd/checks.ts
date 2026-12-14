/**
 * The live device check (pure): what the studio's `check` events say about each artboard while it measures a design on phone, tablet and desktop, fixes
 * what it found, and reviews it. Each letter keeps one state per device (scanning, the problems it found with their boxes, fixing, holds, could not
 * check) and whether the whole letter is being reviewed. A new scan of a device replaces that device's outlines; `clear` removes a device or a letter.
 * The boxes are in the page's document pixels at the device's width; `issueMarks` maps them onto the artboard. Safe in the browser and in tests.
 */
import {isLetter,isViewport,VIEWPORTS,type ViewportDevice} from "./canvas";

export type CheckPhase="scan"|"found"|"holds"|"fixing"|"review"|"clear"|"error";
export type CheckIssue={label:string;box:[number,number,number,number]};
export type CheckEvent={type:"check";letter:string;device:ViewportDevice|"all"|string;phase:CheckPhase|string;round?:string;page?:string;count?:number;issues?:CheckIssue[]};
/** One artboard's check: what it is doing now, the problems it found (outlined while found or fixing), and the event that set it (`seq`). */
export type DeviceCheck={phase:"scan"|"found"|"fixing"|"holds"|"error";issues:CheckIssue[];seq:number;/** Problems found, with or without a box (a page too wide or too heavy has none). */count?:number};
/** A letter's checks: per device, and the review of the whole letter (its seq) while it runs. */
export type LetterChecks={devices:Partial<Record<ViewportDevice,DeviceCheck>>;review?:number};
export type ChecksState={letters:Record<string,LetterChecks>;seq:number};

export const emptyChecks=():ChecksState=>({letters:{},seq:0});
/** At most this many outlines per artboard. */
export const MAX_ISSUES=10;

/** The issues as they can be drawn: a short plain label and a box with finite numbers, a size and a place on the page. */
export function cleanIssues(v:unknown):CheckIssue[]{
 if(!Array.isArray(v))return [];
 return v.flatMap(i=>{
  if(!i||typeof i!=="object")return [];
  const {label,box}=i as {label?:unknown;box?:unknown};
  if(typeof label!=="string"||!label.trim()||!Array.isArray(box)||box.length!==4||!box.every(n=>typeof n==="number"&&Number.isFinite(n)))return [];
  const [x,y,w,h]=box as number[];
  if(w<=0||h<=0||x+w<=0||y+h<=0)return [];
  return [{label:label.trim().replace(/\s+/g," ").slice(0,48),box:[x,y,w,h] as [number,number,number,number]}];
 }).slice(0,MAX_ISSUES);
}

/** Folds one check event in. Unknown letters, devices or phases change nothing. */
export function applyCheck(s:ChecksState|undefined,e:CheckEvent):ChecksState{
 const base=s??emptyChecks();
 if(!isLetter(e.letter))return base;
 const all=e.device==="all";
 if(!all&&!isViewport(e.device))return base;
 const devices:ViewportDevice[]=all?[...VIEWPORTS]:[e.device as ViewportDevice];
 const seq=base.seq+1,cur=base.letters[e.letter]??{devices:{}};
 const put=(l:LetterChecks|null):ChecksState=>{const letters={...base.letters};if(l&&(Object.keys(l.devices).length||l.review!==undefined))letters[e.letter]=l;else delete letters[e.letter];return {letters,seq};};
 const set=(f:(d:DeviceCheck|undefined)=>DeviceCheck|null)=>{
  const next={...cur.devices};
  for(const d of devices){const v=f(cur.devices[d]);if(v)next[d]=v;else delete next[d];}
  return {...cur,devices:next};
 };
 switch(e.phase){
  // A new measurement: the device's earlier outlines go.
  case "scan":return put(set(()=>({phase:"scan",issues:[],seq})));
  case "found":{const issues=cleanIssues(e.issues),count=Math.max(issues.length,typeof e.count==="number"?e.count:0);return put(set(()=>count?{phase:"found",issues,seq,count}:{phase:"holds",issues:[],seq}));}
  // Fixing keeps the outlines of what it is fixing.
  case "fixing":return put(set(d=>({phase:"fixing",issues:d?.issues??[],seq,count:d?.count??d?.issues.length??0})));
  case "holds":return put(set(()=>({phase:"holds",issues:[],seq})));
  case "error":return put(set(()=>({phase:"error",issues:[],seq})));
  // The review of the whole letter: a passing or failed device's note gives way to it; work still under way on a device stays.
  case "review":{const d={...cur.devices};for(const k of VIEWPORTS)if(d[k]?.phase==="holds"||d[k]?.phase==="error")delete d[k];return put({devices:d,review:seq});}
  case "clear":return all?put(null):put(set(()=>null));
  default:return base;
 }
}

/** What one artboard shows: its pill (or none), whether it sweeps, how slowly, and the outlines. */
export type ArtboardCheck={pill:{phase:DeviceCheck["phase"]|"review";count:number;seq:number}|null;sweep:"scan"|"review"|null;issues:CheckIssue[]};
export function artboardCheck(l:LetterChecks|undefined,device:ViewportDevice):ArtboardCheck{
 const d=l?.devices[device];
 if(d)return {pill:{phase:d.phase,count:Math.max(d.issues.length,d.count??0),seq:d.seq},sweep:d.phase==="scan"?"scan":null,issues:d.phase==="found"||d.phase==="fixing"?d.issues:[]};
 if(l?.review!==undefined)return {pill:{phase:"review",count:0,seq:l.review},sweep:"review",issues:[]};
 return {pill:null,sweep:null,issues:[]};
}
/** How long a passing or failed device's note stays before it fades, in ms (null: until the next event). */
export const pillLife=(phase:string):number|null=>phase==="holds"?1500:phase==="error"?3000:null;

type Rect={x:number;y:number;w:number;h:number};
/**
 * The outlines on an artboard, in workspace content pixels. The artboard shows the page in an iframe at the device's CSS width, unscaled inside the
 * workspace's layer, so a box in document pixels lands at frame + box - the iframe's scroll offset; the camera then maps content pixels to the screen
 * (screen = view + content × zoom, see `toScreen`). Each ring is clipped to the frame; a box scrolled out of the frame is not visible, and its marker
 * sits at the ring's top-left corner.
 */
export function issueMarks(issues:readonly CheckIssue[],frame:Rect,scroll:{x:number;y:number}={x:0,y:0}){
 return issues.map((i,k)=>{
  const [bx,by,bw,bh]=i.box,x=frame.x+bx-scroll.x,y=frame.y+by-scroll.y;
  const x0=Math.max(frame.x,x),y0=Math.max(frame.y,y),x1=Math.min(frame.x+frame.w,x+bw),y1=Math.min(frame.y+frame.h,y+bh);
  const visible=x1>x0&&y1>y0;
  return {n:k+1,label:i.label,box:{x,y,w:bw,h:bh},ring:visible?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null,visible};
 });
}
/** A content point on the screen, for the camera's view (the workspace's layer: translate, then scale). */
export const toScreen=(p:{x:number;y:number},view:{x:number;y:number;z:number})=>({x:view.x+p.x*view.z,y:view.y+p.y*view.z});
