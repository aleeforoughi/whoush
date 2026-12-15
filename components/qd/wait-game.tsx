"use client";
/**
 * The waiting game (first Whoush's, 2026-11-08; Qooler's own since 2026-11-26). Hovering the waiting card grows it to a square and starts a chase view
 * of a night highway (lib/highway.ts): the player's car follows the pointer from lane to lane, a click fires at the flashing cars for points at the
 * level's multiplier, the speed and the level rise as it plays, two lives a run, then Game over with the board of best players and Play again
 * (owner, 2026-11-26). The percentage moves to the top-right corner while it plays; leaving the card eases the game to a pause. On a phone it plays
 * while the card is in view: a swipe moves the car one lane, each tap fires; scrolling the chat still works. Scores go to the person's profile
 * (studio/game.py).
 */
import {useCallback,useEffect,useRef,useState,type CSSProperties} from "react";
import {Button} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";
import {createHighway,type Over} from "@/lib/qd/highway";
import {createGameSound,type GameSound} from "@/lib/qd/game-sound";
import {CarFront,ChevronsRight,Maximize2,Minimize2,Play,Volume2,VolumeX} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import {hueOf,initials,scoreText,type GameScores} from "@/lib/qd/game";
import {getGameScores,postGameScore} from "@/lib/qd/api";

export const WAIT_GAME_GUIDE=S.wait.guide;
/** The start screen and the end of the wait (owner, 2026-12-14). */
const T=S.waitStage;
export const WAIT_GAME_GUIDE_TOUCH=S.wait.guideTouch;
type Engine=ReturnType<typeof createHighway>;

/** The game's canvas: the engine draws one still frame at once (never a blank card), runs while `active`, and eases to a pause when not. */
function HighwayGame({active,idle,apiRef,onOver,bestRef,startAt,soundRef,touchRef}:{active:boolean;/** The start screen's ambient engine. */idle:boolean;apiRef:React.RefObject<Engine|null>;onOver:(o:Over)=>void;bestRef:React.RefObject<number>;startAt?:number;soundRef:React.RefObject<GameSound|null>;touchRef:React.RefObject<boolean>}){
 const canvas=useRef<HTMLCanvasElement>(null),over=useRef(onOver);
 useEffect(()=>{over.current=onOver;},[onOver]);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;
  const font=getComputedStyle(document.body).fontFamily||"system-ui,sans-serif",num=getComputedStyle(document.documentElement).getPropertyValue("--font-game").trim();
  if(num&&document.fonts)void document.fonts.load("700 24px "+num).catch(()=>{});
  const e=createHighway(c,{font,...(num?{num}:{}),onOver:o=>over.current(o),best:()=>bestRef.current??0,labels:S.wait.game,hint:()=>touchRef.current?S.wait.game.tapHint:S.wait.game.clickHint,...(startAt?{startAt}:{}),sound:()=>soundRef.current});
  apiRef.current=e;e.still();
  const ro=new ResizeObserver(()=>e.still());ro.observe(c);
  return ()=>{ro.disconnect();e.destroy();apiRef.current=null;};
 },[apiRef,bestRef,startAt,soundRef,touchRef]);
 useEffect(()=>{apiRef.current?.setActive(active);soundRef.current?.setActive(active);},[active,apiRef,soundRef]);
 useEffect(()=>{apiRef.current?.setIdle(idle);},[idle,apiRef]);
 return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full"/>;
}

/** A player's avatar on the board: their profile picture when the account has one, else their initials on a gradient in their own colour. */
function Avatar({name,tag,pic}:{name:string;tag?:string;pic?:string}){
 const h=hueOf(tag??name);
 // eslint-disable-next-line @next/next/no-img-element -- the account's own picture, small
 return pic?<img src={pic} alt="" className="size-6 shrink-0 rounded-full object-cover ring-1 ring-white/40"/>
  :<span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-1 ring-white/40"
   style={{background:"linear-gradient(135deg,hsl("+h+" 80% 62%),hsl("+((h+40)%360)+" 75% 42%))"}}>{initials(name)}</span>;
}

/** Game over: a bold title in the level's colour with a cyber glow, the score, a new best, the board (the person highlighted), and Race again. */
function GameOver({score,level,result,error,onAgain,hue,onContinue}:{score:number;level:number;result:GameScores|null;error:boolean;onAgain:()=>void;hue:number;/** The work is ready: back to the chat. */onContinue?:()=>void}){
 const G=S.wait.game,h=Math.round(hue),c=(l:number,a=1)=>"hsl("+h+" 92% "+l+"% / "+a+")",cs=(dh:number,l:number,a:number)=>"hsl("+((h+dh+360)%360)+" 95% "+l+"% / "+a+")";
 return <div className="qooler-fade-in absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/70 p-4 text-center backdrop-blur-sm" onPointerDown={e=>e.stopPropagation()}>
  <p className="q-game-over text-[clamp(1.75rem,7vw,2.5rem)] font-bold uppercase leading-none tracking-[0.08em] [font-family:var(--font-game),var(--font-sans)]"
   style={{color:c(74),textShadow:"0 0 18px "+c(60,0.75)+", 0 0 2px "+c(85,0.9)+", 2px 0 "+cs(40,65,0.55)+", -2px 0 "+cs(-40,65,0.55)}}>{G.over}</p>
  <p className="type-heading-1 font-bold leading-none tabular-nums text-fg-primary [font-family:var(--font-game),var(--font-sans)]">{scoreText(score)}</p>
  <p className="type-caption text-fg-secondary">{G.reached(level)}{result?.newBest?<span className="ms-2 rounded-control px-1.5 py-0.5 font-medium text-white" style={{background:c(52)}}>{G.newBest}</span>:null}</p>
  {result&&result.board.length>0&&<ol aria-label={G.board} className="flex w-full max-w-72 flex-col gap-1 type-caption">
   {result.board.slice(0,5).map((r,i)=><li key={i} className={"flex items-center justify-between gap-3 rounded-control px-2 py-1 tabular-nums "+(r.you?"font-medium text-fg-primary":"text-fg-secondary")} style={r.you?{background:c(55,0.22)}:undefined}>
    <span className="flex min-w-0 items-center gap-2"><span className="w-4 text-end">{i+1}</span><Avatar name={r.name} {...(r.tag?{tag:r.tag}:{})} {...(r.pic?{pic:r.pic}:{})}/>
     <span className="flex min-w-0 flex-col text-start leading-tight"><span className="truncate">{r.you?G.you:r.name}</span>{r.tag&&<span className="text-[10px] text-fg-tertiary">{r.tag}</span>}</span></span>
    <span className="[font-family:var(--font-game),var(--font-sans)] font-bold">{scoreText(r.best)}</span></li>)}
  </ol>}
  <p role="status" className="type-caption text-fg-tertiary">{error?G.notSaved:result?G.saved(result.you.total):G.saving}</p>
  <Button type="button" onClick={onAgain} autoFocus className="gap-2 text-white" style={{background:"linear-gradient(90deg,"+c(48)+","+c(60)+")"}}>
   <Icon icon={CarFront} size={16} aria-hidden="true"/>{G.again}<Icon icon={ChevronsRight} size={16} aria-hidden="true" className="rtl:-scale-x-100"/></Button>
  {onContinue&&<Button type="button" variant="ghost" onClick={onContinue} className="text-fg-primary">{T.ready} {T.cont}</Button>}
 </div>;
}

/**
 * The waiting card's picture area (owner, 2026-12-14). It never starts a game by itself: the start screen is the car on the road with its engine
 * idling (lib/highway.ts `setIdle`), the percentage and what is happening in the centre, and Start game. Started, the frame grows (a square on a
 * computer; on a phone it is 3:4 from the start, so nothing jumps) and the percentage moves to the top-right corner. Full screen plays the same run in
 * the whole screen with the percentage and progress still at the top right. When the work is ready (`done`) the game is never stopped or moved: the
 * corner says "Ready! Continue?"; that, or losing the run, goes back to the chat (`onContinue`). On a phone the game owns its gestures while it plays
 * (touch-action none: a sideways swipe never scrolls the page); before it starts the card scrolls with the chat as usual.
 */
export function WaitingStage({status,percent,figure,children,startAt,done=false,onContinue,onStarted}:{status:string;percent?:number;/** The big number in the centre; defaults to the percentage. */figure?:string;/** Kept for older callers: shown only under reduced motion, instead of the idling car. */children?:React.ReactNode;
 /** The cards page only: a run that starts a few levels in, to show the level colours. */startAt?:number;
 /** The work is ready: the corner offers Continue, the run goes on. */done?:boolean;/** Back to the chat (Continue, or the run lost once the work is ready). */onContinue?:()=>void;
 /** Told when the person starts a game (true) and when it ends (false): the chat keeps the card while it plays. */onStarted?:(on:boolean)=>void}){
 const box=useRef<HTMLDivElement>(null),steer=useRef<number|null>(null),api=useRef<Engine|null>(null),best=useRef(0);
 const [over,setOver]=useState<(Over&{result:GameScores|null;error:boolean;hue:number})|null>(null);
 useEffect(()=>{let live=true;getGameScores().then(r=>{if(live)best.current=r.you.best;}).catch(()=>{});return()=>{live=false;};},[]);
 const onOver=useCallback((o:Over)=>{setOver({...o,result:null,error:false,hue:api.current?.hue()??272});
  postGameScore(o).then(r=>{best.current=r.you.best;setOver(x=>x&&{...x,result:r});}).catch(()=>setOver(x=>x&&{...x,error:true}));},[]);
 const again=()=>{setOver(null);api.current?.restart();};
 const aim=(v:number|null)=>{steer.current=v;api.current?.setSteer(v);};
 const sound=useRef<GameSound|null>(null),[muted,setMuted]=useState(false);
 useEffect(()=>{const snd=createGameSound();sound.current=snd;queueMicrotask(()=>setMuted(snd.muted));return()=>{snd.destroy();sound.current=null;};},[]);
 const touchRef=useRef(false);
 const [started,setStarted]=useState(false),[here,setHere]=useState(true),[seen,setSeen]=useState(true),[full,setFull]=useState(false);
 const [touch,setTouch]=useState(false),[width,setWidth]=useState(0),[maxH,setMaxH]=useState(9999),[reduced,setReduced]=useState(false);
 const play=started&&here&&seen;
 // The Start button wears the road's colour of the moment (owner, 2026-12-14): the idling engine drifts through the level hues.
 const [hue,setHue]=useState(272);
 useEffect(()=>{if(started)return;const t=window.setInterval(()=>{const h=api.current?.hue();if(h!==undefined)setHue(Math.round(h));},200);return()=>window.clearInterval(t);},[started]);
 useEffect(()=>{const t=window.matchMedia("(hover: none)").matches;setTouch(t);touchRef.current=t;setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);},[]);
 useEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>{setWidth(el.clientWidth);setMaxH(Math.round(window.innerHeight*(touch?0.75:0.7)));});ro.observe(el);return ()=>ro.disconnect();},[touch]);
 // In view or not: the idling car and a started run rest while the card is mostly scrolled away (under 15%), and go on from 60% shown.
 useEffect(()=>{const el=box.current;if(!el)return;
  const io=new IntersectionObserver(([e])=>{if(e.intersectionRatio>=0.6)setSeen(true);else if(e.intersectionRatio<0.15)setSeen(false);},{threshold:[0,0.15,0.6,1]});
  io.observe(el);return ()=>io.disconnect();},[]);
 const startGame=()=>{askTilt();setStarted(true);setHere(true);onStarted?.(true);sound.current?.start();};
 const leave=useCallback(()=>{setFull(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});onStarted?.(false);onContinue?.();},[onContinue,onStarted]);
 // Lost once the work is ready: the score shows a moment, then back to the chat.
 useEffect(()=>{if(!over||!done)return;const t=window.setTimeout(leave,2600);return()=>window.clearTimeout(t);},[over,done,leave]);
 // Full screen: the whole screen (the Fullscreen API where the browser has it for an element, else the card fixed over the page); Esc leaves it.
 const toggleFull=()=>{const el=box.current;if(!el)return;
  if(full){setFull(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});return;}
  setFull(true);if(el.requestFullscreen&&!touch)void el.requestFullscreen().catch(()=>{});};
 useEffect(()=>{if(!full)return;const k=(e:KeyboardEvent)=>{if(e.key==="Escape")setFull(false);};const fc=()=>{if(!document.fullscreenElement)setFull(false);};
  window.addEventListener("keydown",k);document.addEventListener("fullscreenchange",fc);document.documentElement.style.overflow="hidden";
  return()=>{window.removeEventListener("keydown",k);document.removeEventListener("fullscreenchange",fc);document.documentElement.style.overflow="";};},[full]);
 // Grown by Start, the frame is kept in view above the chat box.
 useEffect(()=>{if(!started||full)return;const t=window.setTimeout(()=>{const el=box.current,form=document.getElementById("qooler-prompt")?.closest("form"),sc=el?.closest(".overflow-y-auto");
  if(!el||!sc)return;const ov=el.getBoundingClientRect().bottom-(form?.getBoundingClientRect().top??window.innerHeight)+12;
  if(ov>0)sc.scrollBy({top:ov,behavior:reduced?"auto":"smooth"});},520);return ()=>window.clearTimeout(t);},[started,full,reduced]);
 // While it plays the card stays where it is on screen: a card arriving above it or the chat growing would move it, so the chat's scroll takes up the
 // difference (owner, 2026-11-28); the person's own scrolling is theirs.
 useEffect(()=>{
  if(!play||full)return;const el=box.current,sc=el?.closest<HTMLElement>(".overflow-y-auto");if(!el||!sc)return;
  let top=el.getBoundingClientRect().top,raf=0;
  const hold=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const now=el.getBoundingClientRect().top,dy=now-top;if(Math.abs(dy)>0.5)sc.scrollTop+=dy;top=el.getBoundingClientRect().top;});};
  const scrolled=()=>{top=el.getBoundingClientRect().top;};
  const mo=new MutationObserver(hold),ro=new ResizeObserver(hold);
  mo.observe(sc,{childList:true,subtree:true});for(const c of Array.from(sc.children))ro.observe(c);
  sc.addEventListener("scroll",scrolled,{passive:true});
  return ()=>{cancelAnimationFrame(raf);mo.disconnect();ro.disconnect();sc.removeEventListener("scroll",scrolled);};
 },[play,full]);
 // Mouse: once started the car follows the mouse anywhere across the window; the run rests when the mouse goes clearly above or below the card (or
 // leaves the window that way), never when it only goes to the side, and goes on when it comes back over the card.
 useEffect(()=>{
  if(!started||touch)return;
  const move=(e:PointerEvent)=>{if(e.pointerType!=="mouse")return;const r=box.current?.getBoundingClientRect();if(!r)return;
   if(!full&&(e.clientY<r.top-32||e.clientY>r.bottom+32)){aim(null);setHere(false);return;}
   setHere(true);   // back within the game's height, over the card or beside it: the run goes on
   const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;tiltTo(u*2-1,v*2-1);api.current?.setPointer(u,v);};
  // Leaving sideways never rests the run (owner, 2026-12-14: "when the mouse is horizontally out of the card but still in the range of the game's height,
  // don't stop the game; only out of that height range stops it"): the browser says the mouse left the page both past the window's side and over an
  // embedded frame (a preview beside the chat), so it rests only when the mouse left above or below the card's height range.
  const out=(e:MouseEvent)=>{if(e.relatedTarget||full)return;const r=box.current?.getBoundingClientRect();
   if(!r||e.clientY<r.top-32||e.clientY>r.bottom+32){aim(null);setHere(false);}};
  const away=()=>{aim(null);setHere(false);api.current?.setFiring(false);};
  window.addEventListener("pointermove",move);document.addEventListener("mouseout",out);window.addEventListener("blur",away);
  return ()=>{window.removeEventListener("pointermove",move);document.removeEventListener("mouseout",out);window.removeEventListener("blur",away);};
 },[started,touch,full]);
 const track=(e:React.PointerEvent)=>{if(e.pointerType!=="mouse")return;const r=box.current!.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  tiltTo(u*2-1,v*2-1);api.current?.setPointer(u,v);};
 // Touch: a sideways swipe moves the car one lane (from where it is), once per swipe; a tap fires. The game owns the gestures while started.
 const swipe=useRef<{x:number;y:number;done:boolean}|null>(null);
 // Holding fires like a rifle (lib/highway.ts setFiring); two presses close together jump (owner, 2026-12-14).
 const lastDown=useRef<{t:number;x:number;y:number}|null>(null);
 // The 3D tilt (owner, 2026-12-14: "let screen move ... with tilting for both start screen and game itself, give it 3d feeling tilt experience smoothly"):
 // the road, scenery and cars lean toward the mouse, or with the phone's own tilt (lib/highway.ts `setTilt`, eased there); the dashboard and everything
 // over the game stay still. On a phone the tilt also steers: a new lane under the tilt moves the
 // car there (a swipe still works between tilts). Reduced motion: no tilt.
 const tiltLane=useRef<number|null>(null);
 const tiltTo=(x:number,y:number)=>{if(!reduced)api.current?.setTilt(x,y);};
 // The phone's tilt: measured from how it is held when the card first sees it (or when Start is pressed).
 const level=useRef<{g:number;b:number}|null>(null);
 useEffect(()=>{if(!touch||!(seen||full))return;
  const on=(e:DeviceOrientationEvent)=>{if(e.gamma===null||e.beta===null)return;if(!level.current)level.current={g:e.gamma,b:e.beta};
   const x=(e.gamma-level.current.g)/22,y=(e.beta-level.current.b)/22;tiltTo(x,y);
   const lane=Math.max(0,Math.min(3,Math.floor((Math.max(-1,Math.min(0.999,x))+1)*2)));if(lane!==tiltLane.current){tiltLane.current=lane;aim((lane+0.5)/4);}};
  window.addEventListener("deviceorientation",on);return()=>window.removeEventListener("deviceorientation",on);},[touch,seen,full]);
 // iPhone asks once, from a tap, before it shares the tilt.
 const askTilt=()=>{const D=(window as unknown as {DeviceOrientationEvent?:{requestPermission?:()=>Promise<string>}}).DeviceOrientationEvent;
  if(touch&&D?.requestPermission)void D.requestPermission().then(()=>{level.current=null;}).catch(()=>{});else level.current=null;};
 const laneBy=(d:number)=>{const lane=Math.max(0,Math.min(3,Math.floor((steer.current??0.625)*4)+d));aim((lane+0.5)/4);};
 const corner:CSSProperties={left:"calc(100% - 1rem)",top:"1rem",transform:"translate(-100%,0) scale(0.4)",transformOrigin:"100% 0"};
 // At rest the percentage stands large at the top with what is happening under it (owner, 2026-12-14).
 const centre:CSSProperties={left:"50%",top:"1.25rem",transform:"translate(-50%,0) scale(1)",transformOrigin:"50% 0"};
 // Heights: a phone is 3:4 from the start (no jump on Start); a computer is 16:9 at rest and a square when started; full screen is the screen.
 const height=full?undefined:width?Math.round(touch||width<480?Math.min(width*4/3,maxH):started?Math.min(width,maxH):width*9/16):undefined;
 const text=figure??(percent!==undefined?percent.toFixed(2)+"%":"");
 const btn="absolute z-20 flex size-11 items-center justify-center rounded-control text-white/50 motion-hover hover:bg-white/10 hover:text-white focus-visible:text-white focus-visible:outline-2 focus-visible:outline-ring";
 return <div ref={box} data-playing={started||undefined} data-full={full||undefined}
  onPointerEnter={e=>{if(e.pointerType==="mouse"){track(e);if(started)setHere(true);}}}
  onPointerLeave={e=>{if(e.pointerType==="mouse"&&!started)tiltTo(0,0);}}
  onPointerMove={e=>{track(e);const w=swipe.current;if(e.pointerType==="mouse"||!w||w.done)return;const dx=e.clientX-w.x;
   if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(e.clientY-w.y)*0.8){w.done=true;laneBy(dx>0?1:-1);}}}
  onPointerDown={e=>{if(!started)return;track(e);if(e.pointerType!=="mouse")swipe.current={x:e.clientX,y:e.clientY,done:false};box.current?.setPointerCapture(e.pointerId);
   if(play&&!over){sound.current?.start();api.current?.shoot();api.current?.setFiring(true);
    // a second press within 300 ms near the first: a double click (or double tap) jumps
    const t=performance.now(),p=lastDown.current;if(p&&t-p.t<300&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<40){api.current?.jump();lastDown.current=null;}else lastDown.current={t,x:e.clientX,y:e.clientY};}}}
  onPointerUp={()=>{swipe.current=null;api.current?.setFiring(false);}} onPointerCancel={()=>{swipe.current=null;api.current?.setFiring(false);}}
  onLostPointerCapture={()=>api.current?.setFiring(false)}
  style={{...(height!==undefined?{height}:{}),...(width||full?{}:{aspectRatio:"16 / 9"})}}
  className={"select-none overflow-hidden bg-surface-hover motion-reduce:transition-none "+(started?"touch-none overscroll-contain ":"touch-pan-y ")
   +(full?"fixed inset-0 z-[80] h-dvh w-screen":"relative order-2 w-full rounded-control transition-[height] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]")+(play?" cursor-crosshair":"")}>
  {reduced&&!started&&<div aria-hidden="true" className="absolute inset-0">{children}</div>}
  <div aria-hidden="true" className={"absolute inset-0 "+(reduced&&!started?"opacity-0":"")}><HighwayGame active={play} idle={!started&&seen&&!reduced} apiRef={api} onOver={onOver} bestRef={best} startAt={startAt} soundRef={sound} touchRef={touchRef}/></div>
  {/* The start screen: a soft shade so the words read over the idling car, the percentage and status, and Start game. */}
  {!started&&<div className="absolute inset-0 z-10 flex flex-col items-center justify-end gap-2 bg-gradient-to-t from-black/55 via-black/10 to-transparent p-4 pb-5">
   {/* One button style in the game (owner, 2026-12-14: "all buttons have the same corner radius and style"): Feather's Button, the level's gradient. */}
   <Button type="button" onClick={startGame} className="gap-2 text-white" style={{background:`linear-gradient(90deg,hsl(${hue} 78% 48%),hsl(${hue} 78% 60%))`}}>
    <Icon icon={Play} size={16} aria-hidden="true"/>{T.start}</Button>
   <span className="type-caption text-white/70">{T.idle}</span>
  </div>}
  {started&&<button type="button" aria-label={muted?S.wait.game.soundOn:S.wait.game.soundOff} aria-pressed={!muted} title={muted?S.wait.game.soundOn:S.wait.game.soundOff} onPointerDown={e=>e.stopPropagation()} onClick={()=>{const m=!muted;sound.current?.setMuted(m);if(!m)sound.current?.start();setMuted(m);}} className={btn+" bottom-2 end-2"}><Icon icon={muted?VolumeX:Volume2} size={20} aria-hidden="true"/></button>}
  {started&&<button type="button" aria-label={full?T.exitFull:T.full} title={full?T.exitFull:T.full} onPointerDown={e=>e.stopPropagation()} onClick={toggleFull} className={btn+" bottom-2 start-2"}><Icon icon={full?Minimize2:Maximize2} size={20} aria-hidden="true"/></button>}
  {/* Full screen always shows a plain, labelled way out (owner, 2026-12-14: "we need a button for exit full screen"); Esc works too. */}
  {full&&<Button type="button" variant="secondary" onPointerDown={e=>e.stopPropagation()} onClick={toggleFull} className="absolute start-3 top-3 z-30 gap-1.5 shadow-lg">
   <Icon icon={Minimize2} size={16} aria-hidden="true"/>{T.exitFull}</Button>}
  {started&&over&&<GameOver score={over.score} level={over.level} result={over.result} error={over.error} onAgain={again} hue={over.hue} {...(done?{onContinue:leave}:{})}/>}
  {/* The work is ready while a run goes on: the corner says so and takes one tap back to the chat; the run is never stopped or moved. */}
  {started&&done?<Button type="button" onPointerDown={e=>e.stopPropagation()} onClick={leave} aria-label={T.readyLabel} className="absolute end-3 top-3 z-30 gap-1.5 shadow-lg">
    <span className="font-bold">{T.ready}</span><span>{T.cont}</span></Button>
  :<span {...(percent!==undefined?{role:"progressbar","aria-label":S.wait.progress,"aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":percent,"aria-valuetext":S.wait.progressText(percent)}:{"aria-hidden":true})}
   style={started?corner:centre} className={"pointer-events-none absolute z-10 whitespace-nowrap text-[3.25rem] font-bold leading-none tabular-nums [font-family:var(--font-game),var(--font-sans)] sm:text-[4rem] text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)] transition-[left,top,transform] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"}>
   {/* The game's own figures at rest and in play (owner, 2026-12-14); the % sign in the text face. */}
   {text.endsWith("%")?<>{text.slice(0,-1)}<span className="[font-family:var(--font-sans)]">%</span></>:text}
  </span>}
  {/* What is being made, under the percentage while playing; in the centre at rest. */}
  <span aria-hidden="true" className={"pointer-events-none absolute end-4 z-10 line-clamp-2 max-w-[48%] text-end text-[11px] leading-4 text-white/65 [text-shadow:0_1px_4px_rgb(0_0_0/0.6)] transition-opacity duration-500 "+(done?"top-[3.4rem] ":"top-[2.6rem] ")+(started?"opacity-100 delay-200":"opacity-0")}>{status}</span>
  <span aria-live="polite" className={"pointer-events-none absolute inset-x-6 top-[4.9rem] z-10 line-clamp-2 sm:top-[5.6rem] text-center type-caption text-white/80 [text-shadow:0_1px_4px_rgb(0_0_0/0.6)] transition-opacity duration-300 "+(started?"opacity-0":"opacity-100")}>{status}</span>
  <span className={"pointer-events-none absolute inset-x-14 bottom-3 z-10 truncate text-center type-caption text-white/65 transition-opacity duration-500 "+(started&&!over?"opacity-100 delay-300":"opacity-0")}>{touch?WAIT_GAME_GUIDE_TOUCH:WAIT_GAME_GUIDE}</span>
 </div>;
}
