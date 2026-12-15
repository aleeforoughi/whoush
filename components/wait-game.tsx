"use client";
/**
 * While a picture is being made (owner, 2026-11-08): hovering the waiting card grows it to a square (1:1, owner 2026-11-08: 3:4 was too tall) and starts a tiny lo-fi highway game, all in blue.
 * Seen from above, the filled race car follows the cursor from lane to lane, smoothly, through traffic drawn as outlines; flashing white outlines can be shot
 * with a click. It starts slow and gets faster. The percentage shrinks to the top-right corner; leaving the card slows the game to a stop, the frame
 * goes back to its size and the percentage returns to the centre. Whoush's own game: drawn here, no borrowed art or sound. On a phone (owner,
 * 2026-11-08) it plays while the card is in view: a swipe moves the car one lane, each tap shoots at once; scrolling the chat still works.
 */
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {fa} from "@/lib/format";

// The owner's wording (2026-11-08).
export const WAIT_GAME_GUIDE_FA="ویراژ: موس رو تکون بده. | شلیک: کلیک چپ با موس";
export const WAIT_GAME_GUIDE_TOUCH_FA="ویراژ: سوایپ کن. | شلیک: رو صفحه ضربه بزن.";

/** The game's blues, from the stylesheet (app/globals.css `--whoush-game-*`): one blue family, white for the targets. */
const PALETTE=["bg","road","edge","dash","car","car-dim","canopy","bullet","white"] as const;
type Palette=Record<(typeof PALETTE)[number],string>;
const readPalette=(el:Element):Palette=>{const cs=getComputedStyle(el);return Object.fromEntries(PALETTE.map(k=>[k,cs.getPropertyValue("--whoush-game-"+k).trim()||"blue"])) as Palette;};
/** The road is 128 units wide whatever the card's size; everything is drawn smooth and rounded at the screen's sharpness. */
const UNITS=128,LANES=4,START_SPEED=30,MAX_SPEED=150,RAMP=2.2,BOTTOM_ROOM=17;
type Car={lane:number;y:number;target:boolean;born:number};
type Spark={x:number;y:number;vx:number;vy:number;life:number;white:boolean};
type State={x:number;tx:number;tilt:number;speed:number;played:number;dash:number;cars:Car[];bullets:{x:number;y:number}[];sparks:Spark[];spawn:number;crash:number;cool:number;t:number;w:number;h:number};

/** The game: a canvas filling its parent. `active` runs it (and eases it to a stop when false); `steer` is the pointer's x (0–1) or null. */
function HighwayGame({active,steer,shots}:{active:boolean;steer:React.RefObject<number|null>;shots:React.RefObject<number>}){
 const canvas=useRef<HTMLCanvasElement>(null),st=useRef<State|null>(null),activeRef=useRef(active);
 useEffect(()=>{activeRef.current=active;},[active]);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;
  const g=c.getContext("2d");if(!g)return;
  const col=readPalette(c);
  let raf=0,last=performance.now(),shotsSeen=shots.current??0,stopped=false,unit=1;
  const size=()=>{const r=c.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);if(!r.width||!r.height)return;unit=r.width/UNITS;
   const W=Math.round(r.width*dpr),H=Math.round(r.height*dpr),h=r.height/unit;
   if(c.width!==W||c.height!==H){c.width=W;c.height=H;}g.setTransform(dpr*unit,0,0,dpr*unit,0,0);
   const old=st.current;if(old&&Math.abs(old.h-h)>0.01){const k=h/old.h;for(const car of old.cars)car.y*=k;old.h=h;}};
  size();
  st.current??={x:UNITS*0.625,tx:UNITS*0.625,tilt:0,speed:0,played:0,dash:0,cars:[],bullets:[],sparks:[],spawn:0.6,crash:0,cool:0,t:0,w:UNITS,h:c.getBoundingClientRect().height/unit||UNITS*0.75};
  const laneW=UNITS/LANES,cw=Math.round(laneW*0.38),ch=Math.round(cw*1.8),laneX=(lane:number)=>lane*laneW+(laneW-cw)/2;
  // Room under the car for the guide line: at least 52 screen pixels, whatever the card's size.
  const playerY=()=>st.current!.h-ch-Math.max(BOTTOM_ROOM,52/unit);
  const burst=(x:number,y:number,white:boolean,n=16)=>{for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=18+Math.random()*40;st.current!.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0.45+Math.random()*0.35,white});}};
  const tick=(now:number)=>{
   const s=st.current!,dt=Math.min(0.05,(now-last)/1000);last=now;size();
   const on=activeRef.current,py=playerY();
   // Speed: from slow, a little faster every second played; easing to a stop when the pointer leaves.
   if(on&&s.crash<=0)s.played+=dt;
   const cruise=Math.min(MAX_SPEED,START_SPEED+s.played*RAMP),target=on?cruise:0;
   s.speed+=(target-s.speed)*Math.min(1,dt*(on?1.6:3.2));
   s.t+=dt;s.dash=(s.dash+s.speed*dt)%14;s.cool=Math.max(0,s.cool-dt);s.crash=Math.max(0,s.crash-dt);
   // Steering: the lane under the pointer, reached with a smooth glide, the car leaning into the turn.
   const p=steer.current;if(p!==null&&on){const lane=Math.max(0,Math.min(LANES-1,Math.floor(p*LANES)));s.tx=laneX(lane);}
   const dx=(s.tx-s.x)*Math.min(1,dt*6);s.x+=dx;s.tilt+=((Math.max(-1,Math.min(1,dx/(dt*90||1))))*0.14-s.tilt)*Math.min(1,dt*10);
   // Shots: one bullet per click, from the car's nose.
   // Shots: every click or tap fires (quick taps queue up, a few at most), one bullet every 0.06 s from the car's nose.
   const fired=shots.current??0;if(fired-shotsSeen>4)shotsSeen=fired-4;
   if(!on||s.crash>0)shotsSeen=fired;else if(fired>shotsSeen&&s.cool<=0){s.bullets.push({x:s.x+cw/2,y:py-2});s.cool=0.06;shotsSeen++;}
   // Traffic: slower cars ahead come down the road; never a wall of four lanes.
   if(on&&s.crash<=0){s.spawn-=dt*(0.6+s.speed/70);
    if(s.spawn<=0){const near=new Set(s.cars.filter(k=>k.y<ch*3).map(k=>k.lane)),free=[...Array(LANES).keys()].filter(l=>!near.has(l));
     if(free.length>1){const lane=free[Math.floor(Math.random()*free.length)];s.cars.push({lane,y:-ch,target:Math.random()<0.2,born:s.t});}
     s.spawn=0.9+Math.random()*0.7;}}
   for(const k of s.cars)k.y+=s.speed*dt*0.85;
   for(const b of s.bullets)b.y-=170*dt;
   // Hits: a bullet destroys a flashing white car; a blue one stops it.
   for(const b of s.bullets){for(const k of s.cars){const kx=laneX(k.lane);if(b.x>=kx-1&&b.x<=kx+cw+1&&b.y>=k.y&&b.y<=k.y+ch){
    if(k.target){burst(kx+cw/2,k.y+ch/2,true);k.y=s.h+ch;}else burst(b.x,k.y+ch,false,4);
    b.y=-99;break;}}}
   // The player hits a car: a flash, the road clears, and it starts slow again.
   if(s.crash<=0)for(const k of s.cars){const kx=laneX(k.lane);if(s.x+1.5<kx+cw&&s.x+cw-1.5>kx&&py+2<k.y+ch&&py+ch-2>k.y){s.crash=0.9;burst(s.x+cw/2,py+ch/2,false,26);s.cars=[];s.played=0;s.speed=0;break;}}
   s.cars=s.cars.filter(k=>k.y<s.h+ch);s.bullets=s.bullets.filter(b=>b.y>-6);
   for(const q of s.sparks){q.x+=q.vx*dt;q.y+=q.vy*dt+s.speed*dt*0.5;q.life-=dt;}s.sparks=s.sparks.filter(q=>q.life>0);
   draw(s,py);
   if(!on&&s.speed<0.5&&!s.sparks.length){stopped=true;return;}
   raf=requestAnimationFrame(tick);
  };
  /** An everyday car seen from above, as a rounded outline with its two windows. */
  const sedan=(x:number,y:number,stroke:string)=>{
   g.strokeStyle=stroke;g.lineWidth=0.75;g.beginPath();g.roundRect(x,y,cw,ch,cw*0.34);g.stroke();
   g.beginPath();g.moveTo(x+cw*0.18,y+ch*0.3);g.quadraticCurveTo(x+cw/2,y+ch*0.22,x+cw*0.82,y+ch*0.3);g.stroke();
   g.beginPath();g.moveTo(x+cw*0.2,y+ch*0.76);g.quadraticCurveTo(x+cw/2,y+ch*0.82,x+cw*0.8,y+ch*0.76);g.stroke();
   g.beginPath();g.roundRect(x+cw*0.22,y+ch*0.38,cw*0.56,ch*0.3,cw*0.16);g.stroke();
  };
  /** The player's car: a low, sleek racer of Whoush's own, a pointed nose, a dark canopy and swept fins at the back, a glow behind. */
  const racer=(x:number,y:number,tilt:number)=>{
   g.save();g.translate(x+cw/2,y+ch/2);g.rotate(tilt);g.translate(-cw/2,-ch/2);
   const glow=0.55+0.45*Math.sin(st.current!.t*30);
   g.fillStyle=col.bullet;g.globalAlpha=0.35*glow;g.beginPath();g.ellipse(cw/2,ch+1.6,cw*0.2,1.8,0,0,Math.PI*2);g.fill();g.globalAlpha=1;
   g.fillStyle=col["car-dim"];for(const [wx,wy] of [[-0.12,0.16],[0.98,0.16],[-0.14,0.66],[1.0,0.66]] as const){g.beginPath();g.roundRect(cw*wx,ch*wy,cw*0.16,ch*0.17,0.8);g.fill();}
   g.fillStyle=col.car;g.beginPath();g.moveTo(cw/2,0);
   g.quadraticCurveTo(cw*0.86,ch*0.04,cw*0.86,ch*0.26);g.quadraticCurveTo(cw*0.9,ch*0.6,cw*1.12,ch*0.9);g.quadraticCurveTo(cw*1.06,ch,cw*0.8,ch);
   g.lineTo(cw*0.2,ch);g.quadraticCurveTo(-cw*0.06,ch,-cw*0.12,ch*0.9);g.quadraticCurveTo(cw*0.1,ch*0.6,cw*0.14,ch*0.26);g.quadraticCurveTo(cw*0.14,ch*0.04,cw/2,0);g.fill();
   g.fillStyle=col.canopy;g.beginPath();g.ellipse(cw/2,ch*0.5,cw*0.2,ch*0.17,0,0,Math.PI*2);g.fill();
   g.strokeStyle=col["car-dim"];g.lineWidth=0.6;g.beginPath();g.moveTo(cw/2,ch*0.06);g.lineTo(cw/2,ch*0.3);g.moveTo(cw*0.28,ch*0.86);g.lineTo(cw*0.72,ch*0.86);g.stroke();
   g.restore();
  };
  const draw=(s:State,py:number)=>{
   const {w,h}=s;g.fillStyle=col.bg;g.fillRect(0,0,w,h);g.fillStyle=col.road;g.fillRect(2,0,w-4,h);
   g.fillStyle=col.edge;g.fillRect(2,0,0.8,h);g.fillRect(w-2.8,0,0.8,h);
   g.fillStyle=col.dash;for(let l=1;l<LANES;l++){const x=l*w/LANES-0.35;for(let y=-14+s.dash;y<h;y+=14){g.beginPath();g.roundRect(x,y,0.7,7,0.35);g.fill();}}
   for(const k of s.cars){const x=laneX(k.lane);if(k.target){if(Math.floor((s.t-k.born)*7)%2===0)sedan(x,k.y,col.white);}else sedan(x,k.y,col.car);}
   g.fillStyle=col.bullet;for(const b of s.bullets){g.beginPath();g.roundRect(b.x-0.5,b.y,1,3.2,0.5);g.fill();}
   if(s.crash<=0||Math.floor(s.crash*10)%2===0)racer(s.x,py,s.tilt);
   for(const q of s.sparks){g.fillStyle=q.white?col.white:col.car;g.globalAlpha=Math.min(1,q.life*2);g.beginPath();g.arc(q.x,q.y,0.7,0,Math.PI*2);g.fill();}g.globalAlpha=1;
   if(s.crash>0.75){g.fillStyle=col.white;g.globalAlpha=0.18;g.fillRect(0,0,w,h);g.globalAlpha=1;}
  };
  const start=()=>{if(stopped||!raf){stopped=false;last=performance.now();raf=requestAnimationFrame(tick);}};
  start();
  const wake=window.setInterval(()=>{if(activeRef.current&&stopped){raf=0;start();}},120);
  return ()=>{cancelAnimationFrame(raf);window.clearInterval(wake);};
 },[shots,steer]);
 return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full"/>;
}

/**
 * The waiting card's picture area: 16:9 with the percentage and status in the centre; hovered (or in view on a phone), a square frame with the game,
 * the percentage small in the top-right corner and the guide at the bottom centre.
 */
export function WaitingStage({status,percent,children}:{status:string;percent:number;/** The usual waiting look (the sweep and ring), shown when not playing. */children?:React.ReactNode}){
 const box=useRef<HTMLDivElement>(null),steer=useRef<number|null>(null),shots=useRef(0);
 const [play,setPlay]=useState(false),[touch,setTouch]=useState(false),[width,setWidth]=useState(0),[maxH,setMaxH]=useState(9999);
 useEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>{setWidth(el.clientWidth);setMaxH(Math.round(window.innerHeight*0.7));});ro.observe(el);return ()=>ro.disconnect();},[]);
 // A phone has no hover: the game plays while the card is in view (from 60% shown) and stops once it is mostly scrolled away (under 15%).
 useEffect(()=>{
  if(!window.matchMedia("(hover: none)").matches)return;
  const el=box.current;if(!el)return;
  const io=new IntersectionObserver(([e])=>{setTouch(true);if(e.intersectionRatio>=0.6)setPlay(true);else if(e.intersectionRatio<0.15)setPlay(false);},{threshold:[0,0.15,0.6,1]});
  io.observe(el);return ()=>io.disconnect();
 },[]);
 // Grown by the pointer, the frame is kept in view above the chat box (on a phone the user is scrolling: left alone).
 useEffect(()=>{if(!play||touch)return;const t=window.setTimeout(()=>{const el=box.current,form=document.getElementById("whoush-prompt")?.closest("form"),sc=el?.closest(".overflow-y-auto");
  if(!el||!sc)return;const over=el.getBoundingClientRect().bottom-(form?.getBoundingClientRect().top??window.innerHeight)+12;
  if(over>0)sc.scrollBy({top:over,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});},520);return ()=>window.clearTimeout(t);},[play,touch]);
 const height=width?Math.round(play?Math.min(width,maxH):width*9/16):undefined;
 // Playing with the mouse (owner, 2026-11-08: "it stops when the mouse goes past the left or right edge"): the game follows the mouse anywhere
 // across the window, the car staying in the outer lane, and stops only when the mouse goes clearly above or below the card, or leaves the window.
 useEffect(()=>{
  if(!play||touch)return;
  const move=(e:PointerEvent)=>{if(e.pointerType!=="mouse")return;const r=box.current?.getBoundingClientRect();if(!r)return;
   if(e.clientY<r.top-32||e.clientY>r.bottom+32){steer.current=null;setPlay(false);return;}
   steer.current=Math.max(0,Math.min(0.999,(e.clientX-r.left)/r.width));};
  const out=(e:MouseEvent)=>{if(!e.relatedTarget){steer.current=null;setPlay(false);}};
  const away=()=>{steer.current=null;setPlay(false);};
  window.addEventListener("pointermove",move);document.addEventListener("mouseout",out);window.addEventListener("blur",away);
  return ()=>{window.removeEventListener("pointermove",move);document.removeEventListener("mouseout",out);window.removeEventListener("blur",away);};
 },[play,touch]);
 const track=(e:React.PointerEvent)=>{if(e.pointerType!=="mouse")return;const r=box.current!.getBoundingClientRect();steer.current=Math.max(0,Math.min(0.999,(e.clientX-r.left)/r.width));};
 // A swipe left or right moves the car one lane (from where it is), once per swipe.
 const swipe=useRef<{x:number;y:number;done:boolean}|null>(null);
 const laneBy=(d:number)=>{const lane=Math.max(0,Math.min(3,Math.floor((steer.current??0.625)*4)+d));steer.current=(lane+0.5)/4;};
 // The corner: the number small, with even room from the top and the side (owner, 2026-11-08: "nice, appealing spacing").
 const corner:CSSProperties={left:"calc(100% - 1rem)",top:"1rem",transform:"translate(-100%,0) scale(0.5)",transformOrigin:"100% 0"};
 const centre:CSSProperties={left:"50%",top:"50%",transform:"translate(-50%,-75%) scale(1)",transformOrigin:"50% 50%"};
 return <div ref={box} data-playing={play||undefined}
  onPointerEnter={e=>{if(e.pointerType==="mouse"){track(e);setPlay(true);}}}
  onPointerMove={e=>{track(e);const w=swipe.current;if(e.pointerType==="mouse"||!w||w.done)return;const dx=e.clientX-w.x;
   if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(e.clientY-w.y)){w.done=true;laneBy(dx>0?1:-1);}}}
  onPointerDown={e=>{track(e);if(e.pointerType!=="mouse")swipe.current={x:e.clientX,y:e.clientY,done:false};if(play)shots.current++;}}
  onPointerUp={()=>{swipe.current=null;}} onPointerCancel={()=>{swipe.current=null;}}
  style={{height,...(width?{}:{aspectRatio:"16 / 9"})}}
  className={"relative order-2 w-full touch-pan-y select-none overflow-hidden rounded-control bg-surface-hover transition-[height] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none "+(play?"cursor-crosshair":"")}>
  <div aria-hidden="true" className={"absolute inset-0 transition-opacity duration-500 "+(play?"opacity-0":"opacity-100")}>{children}</div>
  <div aria-hidden="true" className={"absolute inset-0 transition-opacity duration-500 "+(play?"opacity-100":"opacity-0")}><HighwayGame active={play} steer={steer} shots={shots}/></div>
  <span role="progressbar" aria-label="پیشرفت تخمینی ساخت" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={"حدود "+fa(percent)+" درصد (تخمینی)"}
   style={play?corner:centre} className="pointer-events-none absolute z-10 whitespace-nowrap type-heading-1 leading-none tabular-nums text-fg-primary [text-shadow:0_1px_6px_rgb(0_0_0/0.5)] transition-[left,top,transform] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none">
   {fa(percent)}٪
  </span>
  <span aria-live="polite" className={"pointer-events-none absolute inset-x-6 top-1/2 z-10 mt-3 line-clamp-2 text-center type-caption text-fg-secondary transition-opacity duration-300 "+(play?"opacity-0":"opacity-100")}>{status}</span>
  <span className={"pointer-events-none absolute inset-x-4 bottom-3 z-10 truncate text-center type-caption text-white/80 transition-opacity duration-500 "+(play?"opacity-100 delay-300":"opacity-0")}>{touch?WAIT_GAME_GUIDE_TOUCH_FA:WAIT_GAME_GUIDE_FA}</span>
 </div>;
}
