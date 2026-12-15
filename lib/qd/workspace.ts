/**
 * The full-screen workspace's maths (pure): a view is a translation and a zoom applied to the content as one transform, so panning and zooming never
 * touch layout. Zoom keeps the point under the pointer (or between two fingers) still; Fit frames the content with a margin; the dot grid follows the zoom.
 */
export type View={x:number;y:number;z:number};
export const MIN_ZOOM=.1,MAX_ZOOM=4;
export const clampZoom=(z:number)=>Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,z));

/** Zooms by `factor` around a point in viewport pixels: that point stays where it is. */
export function zoomAt(v:View,px:number,py:number,factor:number):View{
 const z=clampZoom(v.z*factor),k=z/v.z;
 return {x:px-(px-v.x)*k,y:py-(py-v.y)*k,z};
}
/** Pans by a pointer's movement in viewport pixels. */
export const pan=(v:View,dx:number,dy:number):View=>({x:v.x+dx,y:v.y+dy,z:v.z});

/** The view that fits content of size w × h into a viewport of vw × vh, centred, with `pad` pixels around, never above 100%. */
export function fit(w:number,h:number,vw:number,vh:number,pad=48):View{
 const z=clampZoom(Math.min(1,(vw-2*pad)/Math.max(1,w),(vh-2*pad)/Math.max(1,h)));
 return {x:(vw-w*z)/2,y:(vh-h*z)/2,z};
}

/** A pinch: the zoom factor and the midpoint from two fingers now and when they went down. */
export function pinch(a0:{x:number;y:number},b0:{x:number;y:number},a1:{x:number;y:number},b1:{x:number;y:number}){
 const d0=Math.hypot(a0.x-b0.x,a0.y-b0.y)||1,d1=Math.hypot(a1.x-b1.x,a1.y-b1.y);
 return {factor:d1/d0,mid:{x:(a1.x+b1.x)/2,y:(a1.y+b1.y)/2},move:{x:(a1.x+b1.x)/2-(a0.x+b0.x)/2,y:(a1.y+b1.y)/2-(a0.y+b0.y)/2}};
}
/** A wheel step as a zoom factor: smooth for trackpads (small deltas), one notch about 10% for a mouse wheel. */
export const wheelFactor=(deltaY:number)=>Math.exp(-Math.max(-100,Math.min(100,deltaY))*.0025);

/** The dot grid's spacing and offset for a view: 24 content pixels apart, doubled or halved so it stays between 12 and 48 screen pixels. */
export function grid(v:View):{size:number;x:number;y:number}{
 let size=24*v.z;
 while(size<12)size*=2;
 while(size>48)size/=2;
 return {size,x:((v.x%size)+size)%size,y:((v.y%size)+size)%size};
}

/** "50%": the zoom as people read it. */
export const zoomLabel=(z:number)=>Math.round(z*100)+"%";

/**
 * The workspace's frames, in content pixels: each artboard's desktop frame (1440 × 900) in a row, with its phone frame (390 × 844) beside it when
 * `phone`, the label row above each and the property strip below. Shared by the layout and the cursor, so both agree without measuring the DOM.
 */
export const FRAME={w:1440,h:900,phoneW:390,phoneH:844,gap:160,phoneGap:64,label:44,strip:120};
export function frameLayout(count:number,phone:boolean){
 const unit=FRAME.w+(phone?FRAME.phoneGap+FRAME.phoneW:0);
 const boards=Array.from({length:count},(_,i)=>{const x=i*(unit+FRAME.gap);
  return {x,y:FRAME.label,w:FRAME.w,h:FRAME.h,...(phone?{phone:{x:x+FRAME.w+FRAME.phoneGap,y:FRAME.label,w:FRAME.phoneW,h:FRAME.phoneH}}:{}),
   label:{x,y:0,w:FRAME.w,h:FRAME.label},strip:{x,y:FRAME.label+FRAME.h+24,w:FRAME.w,h:FRAME.strip-24}};});
 return {boards,w:count*unit+(count-1)*FRAME.gap,h:FRAME.label+FRAME.h+FRAME.strip};
}

/** The devices an artboard can show, at their true widths. */
export const DEVICES={mobile:{w:390,h:844},tablet:{w:768,h:1024},desktop:{w:1440,h:900}} as const;
export type Device=keyof typeof DEVICES;
export const DEVICE_ORDER:readonly Device[]=["mobile","tablet","desktop"];
/** A board's slot in the workspace: room for its largest device, so switching devices never moves the other boards. */
export const SLOT={w:1440,h:1024,gap:240,label:56,strip:176};

/** The workspace's boards, in content pixels: each one's label row, its frame at its device's size (anchored top-left in its slot) and its strip. */
export function boardLayout(devices:readonly Device[]){
 const boards=devices.map((d,i)=>{const x=i*(SLOT.w+SLOT.gap),dev=DEVICES[d];
  return {x,label:{x,y:0,w:SLOT.w,h:SLOT.label},frame:{x,y:SLOT.label,w:dev.w,h:dev.h},strip:{x,y:SLOT.label+SLOT.h+72,w:SLOT.w,h:SLOT.strip-72},
   slot:{x,y:0,w:SLOT.w,h:SLOT.label+SLOT.h+SLOT.strip}};});
 return {boards,w:Math.max(SLOT.w,devices.length*SLOT.w+(devices.length-1)*SLOT.gap),h:SLOT.label+SLOT.h+SLOT.strip};
}

/**
 * Device artboards (the owner, 2026-11-22: "create artboards for mobile and tablet as well and mirror and fix them separately"): each direction is a
 * group of three frames in a row, Mobile 390 × 844, Tablet 820 × 1180 and Desktop 1440 × 900, each the same draft at its true width. The group's strip
 * (swatches, faces, idea) sits under the group. Groups sit side by side.
 */
export const ARTBOARDS={desktop:{w:1440,h:900},tablet:{w:820,h:1180},mobile:{w:390,h:844}} as const;
/** Mobile first (the owner, 2026-11-22: "always design mobile first"): the phone is drawn first, then tablet, then desktop, and they sit in that order. */
export const ARTBOARD_ORDER:readonly Device[]=["mobile","tablet","desktop"];
export const MIRROR={gap:96,groupGap:320,label:56,h:1180,strip:176};
export type LaidBoard={x:number;label:ContentRect;frame:ContentRect;strip:ContentRect;slot:ContentRect;device:Device;group:number};
/** The mirrored groups, side by side: each direction's Mobile, Tablet and Desktop frames. */
export function mirrorLayout(groups:number):{boards:LaidBoard[];w:number;h:number}{
 const groupW=ARTBOARD_ORDER.reduce((w,d)=>w+ARTBOARDS[d].w,0)+(ARTBOARD_ORDER.length-1)*MIRROR.gap,h=MIRROR.label+MIRROR.h+MIRROR.strip;
 const boards:LaidBoard[]=[];
 for(let g=0;g<groups;g++){
  const x0=g*(groupW+MIRROR.groupGap);let x=x0;
  for(const d of ARTBOARD_ORDER){const a=ARTBOARDS[d];
   boards.push({x,label:{x,y:0,w:a.w,h:MIRROR.label},frame:{x,y:MIRROR.label,w:a.w,h:a.h},strip:{x:x0,y:MIRROR.label+MIRROR.h+72,w:ARTBOARDS.desktop.w,h:MIRROR.strip-72},
    slot:{x:x0,y:0,w:groupW,h},device:d,group:g});
   x+=a.w+MIRROR.gap;}
 }
 return {boards,w:Math.max(ARTBOARDS.desktop.w,groups*groupW+Math.max(0,groups-1)*MIRROR.groupGap),h};
}
/**
 * The Assets board, placed at `x`: a frame of tiles, 480 content pixels wide each, up to three to a row, each as tall as its ratio needs (3:4 by
 * default), with room under each tile for its slot label.
 */
export const ASSETS={tile:480,gap:48,pad:48,caption:56,label:56,cols:3};
export function assetsLayout(x:number,aspects:readonly number[]){
 const cols=Math.max(1,Math.min(ASSETS.cols,aspects.length)),rows=Math.ceil(aspects.length/cols),tiles:ContentRect[]=[];
 let y=ASSETS.label+ASSETS.pad;
 for(let r=0;r<rows;r++){
  const row=aspects.slice(r*cols,r*cols+cols),rh=Math.max(...row.map(a=>ASSETS.tile/a));
  row.forEach((a,i)=>tiles.push({x:x+ASSETS.pad+i*(ASSETS.tile+ASSETS.gap),y,w:ASSETS.tile,h:Math.round(ASSETS.tile/a)}));
  y+=rh+ASSETS.caption+ASSETS.gap;
 }
 const w=2*ASSETS.pad+cols*ASSETS.tile+(cols-1)*ASSETS.gap,h=Math.max(y-ASSETS.gap+ASSETS.pad-ASSETS.label,ASSETS.tile);
 return {x,label:{x,y:0,w,h:ASSETS.label},frame:{x,y:ASSETS.label,w,h},tiles,slot:{x,y:0,w,h:ASSETS.label+h}};
}

export type Region="label"|"strip"|"top"|"bottom"|"whole";
export type ContentRect={x:number;y:number;w:number;h:number};
/** Where on a board a region is, in content pixels: its label, its strip, or the top, the lower part or the whole of its frame. */
export function regionRect(b:{label:ContentRect;frame:ContentRect;strip:ContentRect},r:Region):ContentRect{
 const f=b.frame;
 if(r==="label")return b.label;
 if(r==="strip")return b.strip;
 if(r==="top")return {x:f.x,y:f.y,w:f.w,h:f.h*.55};
 if(r==="bottom")return {x:f.x,y:f.y+f.h*.45,w:f.w,h:f.h*.55};
 return f;
}

/**
 * Which part of a page changed between two drafts, from their section lists (data-slot names, else headings): the first section that is new or
 * different. The first screen is "top"; anything later is "bottom" (a new pass is shown where it landed, at the page's end); no list, the "whole" frame.
 */
export function changedRegion(prev:readonly string[]|undefined,next:readonly string[]|undefined):{region:Region;section?:string}{
 if(!next?.length)return {region:"whole"};
 const i=next.findIndex((s,k)=>prev?.[k]!==s);
 if(i<0)return {region:"bottom",section:next.at(-1)};
 return {region:i===0?"top":"bottom",section:next[i]};
}

/** The camera's timing for one event: ease in on the change, hold while the caption types, ease back out to the whole workspace. */
export const CAMERA={inMs:800,holdMs:1200,outMs:700};
export type CameraPhase="in"|"hold"|"out"|"overview";
export function cameraPhase(elapsed:number):CameraPhase{
 if(elapsed<CAMERA.inMs)return "in";
 if(elapsed<CAMERA.inMs+CAMERA.holdMs)return "hold";
 if(elapsed<CAMERA.inMs+CAMERA.holdMs+CAMERA.outMs)return "out";
 return "overview";
}
/** The view that frames a region with a margin, no closer than `maxZoom`. */
export function focusView(r:ContentRect,vw:number,vh:number,maxZoom=1,pad=40):View{
 const v=fit(r.w,r.h,vw,vh,pad),z=Math.min(maxZoom,v.z);
 return {x:vw/2-(r.x+r.w/2)*z,y:vh/2-(r.y+r.h/2)*z,z};
}
/** Eases between two views (the camera's moves), t from 0 to 1. */
export const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
export function mixView(a:View,b:View,t:number):View{
 const k=ease(Math.min(1,Math.max(0,t)));
 // Zoom eases in log space, so going in and out feel the same speed.
 const z=Math.exp(Math.log(a.z)+(Math.log(b.z)-Math.log(a.z))*k);
 return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z};
}

/** Auto-follow: on, unless the person moved the camera or picked something by hand in the last 8 s (or turned it off until they click it back). */
export const RESUME_MS=8000;
export type Follow={manualAt:number|null;off:boolean};
export const following=(f:Follow,now:number)=>!f.off&&(f.manualAt===null||now-f.manualAt>=RESUME_MS);
export const touched=(f:Follow,now:number):Follow=>({...f,manualAt:now});
export const resume=():Follow=>({manualAt:null,off:false});

/**
 * Devices after a page pass lands: the pass shows on desktop while the camera holds, then on mobile for a beat, then tablet, then desktop again. A
 * manual pick pauses this the same way as auto-follow.
 */
export const DEVICE_BEAT={start:CAMERA.inMs+CAMERA.holdMs,step:1400};
export function deviceAt(elapsedSincePass:number):Device{
 const t=elapsedSincePass-DEVICE_BEAT.start;
 if(t<0)return "desktop";
 if(t<DEVICE_BEAT.step)return "mobile";
 if(t<2*DEVICE_BEAT.step)return "tablet";
 return "desktop";
}

/**
 * The wheel over a canvas: in the chat a plain wheel (or a trackpad's two-finger scroll) always scrolls the conversation; only Ctrl or Cmd with the
 * wheel (a trackpad pinch arrives as Ctrl + wheel) zooms the canvas. In full screen the wheel zooms.
 */
export const wheelAction=(e:{full:boolean;ctrlKey:boolean;metaKey:boolean}):"zoom"|"scroll-chat"=>e.full||e.ctrlKey||e.metaKey?"zoom":"scroll-chat";

/**
 * Auto-scroll to the live work: only while the person is pinned to the end of the chat (they reached it themselves, or never left it) and has not
 * scrolled in the last 3 s. Once they scroll back, never snap them back: the "Back to the live work" pill takes them there when they choose.
 */
export const SCROLL_QUIET_MS=3000;
export function shouldAutoScroll(pinned:boolean,msSinceUserScroll:number):boolean{return pinned&&msSinceUserScroll>=SCROLL_QUIET_MS;}
/** Whether the person is pinned to the end after a scroll: at the end they are; a scroll of their own away from it unpins; anything else keeps it. */
export function pinnedAfterScroll(pinned:boolean,atEnd:boolean,byPerson:boolean):boolean{return atEnd?true:byPerson?false:pinned;}

/** Which of a direction's artboards to look at: the one the person picked, else the one Qooler is fixing, else Mobile (mobile first, on every screen). */
export const viewDevice=(picked:Device|null,fixing:Device|undefined,narrow:boolean):Device=>{void narrow;return picked??fixing??"mobile";};
/**
 * When a frame shows a newer draft: the focused frame at once (it types); the others after a quiet second following the last draft, and off screen
 * after a longer quiet, so every direction fills in live (two letters are drawn at once) while reloads stay few.
 */
export const RELOAD_QUIET_MS=1000,RELOAD_AWAY_MS=2500;
export const reloadDelay=(focused:boolean,inView:boolean):number|null=>focused?0:inView?RELOAD_QUIET_MS:RELOAD_AWAY_MS;
/** Following two directions drawn at once: stay on one letter at least this long, unless the person picks another (no ping-pong). */
export const FOLLOW_HOLD_MS=3000;

/**
 * Centring (the owner, 2026-11-22: "when an artboard or frame is selected, the zoom needs to stay aligned and centered on it"): the view that puts a
 * content rectangle's centre at the centre of the free area (below `top` screen pixels kept for the toolbar or the build card), at zoom `z` (clamped).
 * Computed from the rectangle every time, so any number of zoom steps never drifts.
 */
export function centerOn(r:ContentRect,vw:number,vh:number,z:number,top=0):View{
 const k=clampZoom(z);
 return {x:vw/2-(r.x+r.w/2)*k,y:top+(vh-top)/2-(r.y+r.h/2)*k,z:k};
}
/** The zoom at which a rectangle fits the free area with a margin, never above 100%. */
export const fitZoom=(r:ContentRect,vw:number,vh:number,top=0,pad=24)=>clampZoom(Math.min(1,(vw-2*pad)/Math.max(1,r.w),(vh-top-2*pad)/Math.max(1,r.h)));
/** Where a rectangle's centre sits from the free area's centre, in screen pixels (0, 0 when centred). */
export function centerOffset(v:View,r:ContentRect,vw:number,vh:number,top=0){
 return {dx:v.x+(r.x+r.w/2)*v.z-vw/2,dy:v.y+(r.y+r.h/2)*v.z-(top+(vh-top)/2)};
}
/** Following Qooler from one artboard to the next: one eased move of this length, interruptible. */
export const FOLLOW_MS=420;

/**
 * The part of the artboards area the camera frames into (the owner, 2026-11-22: "artboards are aligned ... shift them up a bit in minimized preview"):
 * the area less the overlay chrome, as insets in screen pixels. Top: below the viewing toolbar with a deliberate margin (the artboards' names start
 * there); bottom: a margin (or the toolbar, when it sits at the bottom on a phone); left: past the dev card when it sits over the top left.
 */
export type Usable={top:number;bottom:number;left:number;right:number};
export function usableInsets(o:{toolbarBottom:number;toolbarAtBottom?:number;corner?:number;margin?:number}):Usable{
 const m=o.margin??12;
 return {top:o.toolbarAtBottom!==undefined?m:o.toolbarBottom+m,bottom:o.toolbarAtBottom!==undefined?o.toolbarAtBottom+m:16,left:o.corner?o.corner+m:0,right:0};
}
/**
 * An artboard framed in the usable part: its whole row's height fits (the tallest artboard beside it, `fitH`), it is centred across, and its TOP sits at
 * the top (its name in the `label` room above it), so the start of the page shows and nothing floats low with a band of empty space above. `z` keeps
 * a given zoom (a wheel or pinch on a selected artboard).
 */
export function frameView(r:ContentRect,vw:number,vh:number,u:Usable,o:{label:number;pad?:number;fitH?:number;z?:number}):View{
 const pad=o.pad??16,w=vw-u.left-u.right,h=vh-u.top-u.bottom-o.label;
 const z=clampZoom(o.z??Math.min(1,(w-2*pad)/Math.max(1,r.w),h/Math.max(1,o.fitH??r.h)));
 return {x:u.left+w/2-(r.x+r.w/2)*z,y:u.top+o.label-r.y*z,z};
}
/** Everything, fitted in the usable part: centred across, its top (the names above the frames) at the usable top. */
export function fitTop(lw:number,lh:number,vw:number,vh:number,u:Usable,pad=16):View{
 const w=vw-u.left-u.right,h=vh-u.top-u.bottom;
 const z=clampZoom(Math.min(1,(w-2*pad)/Math.max(1,lw),h/Math.max(1,lh)));
 return {x:u.left+(w-lw*z)/2,y:u.top,z};
}
