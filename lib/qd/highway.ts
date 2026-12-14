/**
 * The waiting game's engine (owner, 2026-11-26): a chase view of a night highway drawn in 2D that reads as 3D. The road runs to a horizon; its stripes
 * and rumble strips rush at the player in perspective, faster as the level rises; a low, wide car of Qooler's own is seen from behind, steered by a
 * spring (it leans into a lane change, overshoots a touch and settles), its tyres' treads turning with the speed. Everything is vector: outlines with
 * soft gradients, purple and white, one hue for the whole scene that moves smoothly to the next at each level (purple, then blue, ...). No images, no
 * libraries, a few kilobytes. The rules (points, levels, lives) are lib/game.ts; the component (components/wait-game.tsx) gives it a canvas.
 */
import {LIVES,cruiseAt,drivePoints,levelOf,multiplierOf,playedAfterCrash,pointsFor,scoreText,worldSpeed} from "./game";
import type {GameSound} from "./game-sound";

/** The scene's hue at each level: purple, blue, cyan, magenta, indigo, violet, azure (degrees). */
export const LEVEL_HUES:readonly number[]=[272,226,192,318,250,292,206];
export const hueFor=(level:number):number=>LEVEL_HUES[(Math.max(1,level)-1)%LEVEL_HUES.length];
/** One step of a hue toward another the short way round the wheel, at `rate` of the gap (0..1). */
export function hueToward(from:number,to:number,rate:number):number{
 let d=((to-from)%360+540)%360-180;if(Math.abs(d)<0.05)return to;
 return (from+d*Math.max(0,Math.min(1,rate))+360)%360;
}

/** World: lanes 1 wide, four of them; depth in lane widths ahead of the camera. */
const LANES=4,ROAD=LANES/2,NEAR=1,PLAYER_D=1.6,FAR=22,DASH=3,DASH_ON=1.3,RUMBLE=1.5;
const laneX=(lane:number)=>lane-ROAD+0.5;

type Car={lane:number;x:number;d:number;target:boolean;born:number;tone:number;kind:number;/** The run's first flashing car, shot for the player to show what a click does. */demo?:boolean;/** Fading away after a crash (seconds left); a fading car never collides. */gone?:number;/** The police car: drawn dark with a light bar. */cop?:boolean};
/**
 * The police (owner, 2026-12-14): from level 3 one police car at a time comes up from behind, drifts alongside and rams the player, which knocks the car
 * a lane over. It gives up after a few rams.
 * A solid car (owner, 2026-12-14: "police car must not overlap the car in same lane when they are in same row ... keep the physics realistic"): the two
 * cars never overlap; touching side by side they push apart and trade speed (equal weight, a little bounce); from behind it brakes, ahead it stays ahead.
 * The knock-out ("shoot it to other lane ... by moving the car 2 lanes at least toward the police ... only when it has one lane space with police, if
 * police side by side they can't shoot the police car out"): only a dash that starts with one empty lane between them and crosses two lanes knocks it a
 * lane over (into a car or off the road it is wrecked for points); pushed from the lane beside, it only bumps. It answers a lane change after a moment's
 * reaction, so that gap can be made.
 * Bullets ("the police cars need to get shoot by bullet 2 times to destroy ... before first shoot they are not flashing like other cars, after first
 * bullet hit they start flashing"): it sometimes pulls ahead to block the player's lane, in the line of fire; the first hit sets it flashing like the
 * other cars to shoot, the second wrecks it.
 */
type Cop={x:number;vx:number;tx:number;d:number;state:"chase"|"pace"|"ram"|"block"|"leave";t:number;next:number;rams:number;born:number;cool:number;
 /** Seconds left in which a shove can wreck it against a car or the road's edge. */shoved:number;/** Wrecked (1) and the seconds since. */wreck:number;wt:number;/** Its roll onto the roof (radians). */spin:number;
 /** Bullets it can still take (2, then 1: flashing). */hp:number;/** A hit's white flash, seconds left. */flash:number;/** Seconds it has seen the player in a new lane (it answers at COP_REACT). */react:number;
 /** Traffic coming in its lane: seconds until it swerves (-1: none coming, 9: it has made its move). */dodge:number};
/** The player's steering: a stiff spring, a touch under-damped (one lane in 0.29 s, two in 0.32 s, a lean and a 2% overshoot); the camera's follow
 * (a third of the car's sideways move at most, so each drawn lane stays in its fixed hot spot); the dead band at a hot spot's edge, in lanes. */
/** The jump (owner, 2026-12-14: "with double click the car jumps and pans 360 in the air and comes down"): seconds in the air, the height at the top
 * (in lane widths on screen) and the part of the arc high enough to clear a car or the police. */
/** Full rolls in a jump (owner, 2026-12-14: "the car spin when jump much faster"). */
const JUMP_TURNS=2;
const JUMP_T=0.95,JUMP_H=1.1,JUMP_CLEAR=0.3,RIFLE_GAP=0.1;
const STEER_K=110,STEER_C=16,CAM_FOLLOW=0.3,STEER_DEAD=0.1;
const COP_REACT=0.7,CAR_W=0.74,CAR_L=0.8,KO_SPEED=6;
const BUSTED="Busted!";
type Bolt={x:number;d:number};
type Spark={x:number;y:number;vx:number;vy:number;life:number;max:number;white:boolean;r:number};
type Pop={x:number;y:number;text:string;sub:string;life:number;y0?:number};
type Ring={x:number;y:number;r:number;life:number};
type Wind={x:number;y:number;d:number;len:number;ph:number};
/** Something beside the road, in the level's style: 0 a city tower, 1 desert (a cactus or a rock), 2 jungle (a palm or a bush). */
type Prop={x:number;d:number;style:number;v:number;w:number;h:number;seed:number};
const STYLE_NAMES=["city","desert","jungle"] as const;
export const styleFor=(level:number)=>STYLE_NAMES[(Math.max(1,level)-1)%STYLE_NAMES.length];
const ease3=(t:number)=>1-Math.pow(1-t,3),easeIO=(t:number)=>t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
/** The level-up dolly: in quickly (0.35 s, ease out), back slowly (1.05 s, ease in and out), as a zoom added to 1. */
export const dollyAt=(age:number)=>age<0?0:age<0.35?0.3*ease3(age/0.35):age<1.4?0.3*(1-easeIO((age-0.35)/1.05)):0;
export type Over={score:number;level:number;played:number};
export type HighwayOpts={font:string;/** The numbers' face (the score, the speed, the points); defaults to `font`. */num?:string;onOver:(o:Over)=>void;best:()=>number;labels:{level:(n:number)=>string;lvl:(n:number)=>string;lifeLeft:string;best:string;kmh:string};
 /** The line shown with the run's opening shot: "Click to shoot" (or "Tap to shoot" on a phone). */hint?:()=>string;
 /** Seconds of play a run starts at (the cards page shows a later level; a real run starts at 0). */startAt?:number;
 /** The game's sound (lib/game-sound.ts), when there is one: told of every event and, each frame, the speed. */sound?:()=>GameSound|null};

/** A seeded random number source (the same ridges and stars every time). */
function seeded(seed:number){let t=seed>>>0;return ()=>{t+=0x6d2b79f5;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return ((r^(r>>>14))>>>0)/4294967296;};}
/** A mountain ridge by midpoint displacement: `n` heights between 0 and 1, rough like real ranges, from a seed. */
export function ridge(seed:number,n=97,rough=0.56):number[]{
 const rnd=seeded(seed),h=new Array<number>(n).fill(0);h[0]=rnd();h[n-1]=rnd();
 const go=(a:number,b:number,amp:number)=>{if(b-a<2)return;const m=(a+b)>>1;h[m]=(h[a]+h[b])/2+(rnd()-0.5)*amp;go(a,m,amp*rough);go(m,b,amp*rough);};
 go(0,n-1,1);const lo=Math.min(...h),hi=Math.max(...h);return h.map(v=>(v-lo)/((hi-lo)||1));
}
const RIDGES=[ridge(7),ridge(19),ridge(43)];
const STARS=(()=>{const r=seeded(5);return Array.from({length:46},()=>({x:r(),y:r(),s:0.5+r()*1.1,p:r()*6.28}));})();

export function createHighway(c:HTMLCanvasElement,opts:HighwayOpts){
 const g=c.getContext("2d")!;
 const snd=()=>opts.sound?.()??null;
 const NONE="rgba(0,0,0,0)";
 const NUM=opts.num||opts.font;
 let W=0,H=0,dpr=1,raf=0,last=performance.now(),stopped=true;
 let active=false,steer:number|null=null,shots=0,shotsSeen=0;
 // Rifle fire (owner, 2026-12-14: "holding the mouse click or screen on mobile keeps shooting bullets like a rifle"): while held, a bolt every RIFLE_GAP.
 let firing=false;
 // The mouse, as a fraction of the view's width (owner, 2026-12-14: the far lanes' hot spots were off the road): it steers to the lane drawn nearest to it
 // at the car's depth, with the camera and the lean of the moment, so each lane's hot spot is the lane itself.
 // Its height counts too (owner, 2026-12-14: "hovering the end of the road needs to be matched with perspective"): the lanes are read at the depth of the
 // road under the mouse, so up the road, where it narrows, each lane's hot spot narrows with it.
 let pointer:number|null=null,pointerV=1;
 // The start screen (owner, 2026-12-14: "an idle animated start screen ... just an ambient animation of the car ready to start"): the car stands on the
 // road with its engine running (a fine shudder, exhaust, the tail lights breathing, the colour drifting slowly through the levels' hues); nothing
 // moves forward, nothing scores, no dashboard. It never starts a run by itself: only setActive(true) does.
 let idle=false;
 // The 3D lean (owner, 2026-12-14: "only game background and objects and cars" tilt, never the dashboard): the wanted lean from the mouse or the phone,
 // and the lean shown, eased toward it every frame.
 const tilt={x:0,y:0,nx:0,ny:0};
 const puffs:{x:number;y:number;vx:number;vy:number;r:number;life:number;max:number;a:number;/** Dark smoke (a wreck). */dark?:boolean}[]=[];
 const fresh=()=>({x:laneX(2),vx:0,tx:laneX(2),camX:0,roll:0,bounce:0,speed:0,played:0,travel:0,t:0,cars:[] as Car[],bolts:[] as Bolt[],sparks:[] as Spark[],
  cop:null as Cop|null,copAt:-1,shoveLock:0,
  // the jump: seconds into it (-1 on the road), the height (0..1 of JUMP_H) and the roll (radians)
  jumpT:-1,lift:0,spinA:0,
  // where the player's current lane change started and its direction (a knock-out needs a two-lane dash)
  moveFrom:2,moveDir:0,
  pops:[] as Pop[],rings:[] as Ring[],winds:[] as Wind[],props:[] as Prop[],nextProp:0,camV:0,dollyAge:9,spawn:1.2,cool:0,crash:0,invuln:0,shake:0,score:0,lives:LIVES,level:1,hue:hueFor(1),
  ...(opts.startAt?{played:opts.startAt}:{}),
  banner:null as null|{text:string;life:number;max?:number},over:false,
  // the road's own points (lib/game.ts: drivePoints), the opening shot (0 to come, 1 its car on the road, 2 done), the speedometer's full scale
  roadLeft:0,demo:0,gaugeMax:280,
  // the dashboard: numbers that count smoothly to their value, a needle on a spring, the score bumping when it grows
  shownScore:0,shownKmh:0,needle:0,needleV:0,bump:0,bumpV:0,dt:0,boost:0,multAt:-9,lostAt:-9});
 let s=fresh();

 const size=()=>{const r=c.getBoundingClientRect();if(!r.width||!r.height)return false;dpr=Math.min(2,window.devicePixelRatio||1);
  const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}W=r.width;H=r.height;return true;};
 // ---- projection: a depth ahead of the camera to the screen
 const hz=()=>H*0.36,s0=()=>W*0.66/ROAD;
 const yAt=(d:number)=>hz()+(H-hz())*NEAR/Math.max(NEAR*0.2,d);
 const kAt=(d:number)=>s0()*NEAR/Math.max(NEAR*0.2,d);
 const xAt=(x:number,d:number)=>W/2+(x-s.camX)*kAt(d);
 // ---- colour, all from the one hue
 const hsl=(l:number,sat=70,a=1,dh=0)=>"hsla("+((s.hue+dh)%360).toFixed(1)+","+sat+"%,"+l+"%,"+a+")";
 const WHITE=(a:number)=>"rgba(255,255,255,"+a+")";

 const burst=(x:number,y:number,n:number,white:boolean,power=1)=>{for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(40+Math.random()*120)*power;
  s.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,life:0.5+Math.random()*0.5,max:1,white:white||Math.random()<0.4,r:1+Math.random()*1.8});}};

 function tick(now:number){
  const dt=Math.min(0.05,(now-last)/1000);last=now;s.dt=dt;
  if(!size()){raf=requestAnimationFrame(tick);return;}
  const on=active&&!s.over;
  if(on&&s.crash<=0)s.played+=dt;
  const cruise=cruiseAt(s.played),level=levelOf(cruise);
  if(level!==s.level){if(level>s.level&&!s.over){s.banner={text:opts.labels.level(level),life:1.6};s.boost=1;s.dollyAge=0;s.multAt=s.t;snd()?.level(level);}s.level=level;}
  s.boost=Math.max(0,s.boost-dt*0.9);s.dollyAge+=dt;
  const target=on?worldSpeed(cruise):s.over?worldSpeed(30)*0.35:0;
  s.speed+=(target-s.speed)*Math.min(1,dt*(on?1.4:2.6));
  s.t+=dt;s.travel+=s.speed*dt;
  s.hue=idle&&!on?hueToward(s.hue,hueFor(1+Math.floor(s.t/7)),dt*0.35):hueToward(s.hue,hueFor(s.level),dt*1.6);
  if(s.jumpT>=0){s.jumpT+=dt;
   if(s.jumpT>=JUMP_T||s.over){s.jumpT=-1;s.lift=0;s.spinA=0;   // down: a thump, a little shake, smoke from the tyres
    if(!s.over){s.shake=Math.max(s.shake,0.28);s.bounce=0;const k=kAt(PLAYER_D),cx=xAt(s.x,PLAYER_D),by=yAt(PLAYER_D);snd()?.lane(0);
     for(let i=0;i<10;i++){const side=i%2?1:-1;puffs.push({x:cx+side*k*(0.2+Math.random()*0.15),y:by-k*0.02,vx:side*k*(0.4+Math.random()*0.5),vy:-k*(0.05+Math.random()*0.1),r:k*0.06,life:0.8,max:0.8,a:0.3});}}}
   else{const u=s.jumpT/JUMP_T;s.lift=4*u*(1-u);s.spinA=Math.PI*2*JUMP_TURNS*ease3(Math.min(1,u/0.85));}}   // the turns come early and fast, upright before it lands
  s.cool=Math.max(0,s.cool-dt);s.crash=Math.max(0,s.crash-dt);s.invuln=Math.max(0,s.invuln-dt);s.shake=Math.max(0,s.shake-dt*2.2);
  if(s.banner){s.banner.life-=dt;if(s.banner.life<=0)s.banner=null;}
  // steering: a spring to the lane under the pointer, a little under-damped, so the car leans, overshoots a touch and settles
  // On the start screen too (owner, 2026-12-14: "if game has not started with mouse move move the car between lanes"), silently.
  s.shoveLock=Math.max(0,s.shoveLock-dt);
  if(pointer!==null&&(on||idle)&&s.shoveLock<=0){
   // the mouse in the world's frame (undoing the lean's scale and shift), then the road's depth at that height, and the lane there
   const wx=(pointer*W-W/2)/1.1+W/2+tilt.nx*W*0.025,wy=(pointerV*H-H/2)/1.1+H/2+tilt.ny*H*0.03;
   const d=wy>hz()+1?Math.max(NEAR*0.2,Math.min(FAR,NEAR*(H-hz())/(wy-hz()))):FAR;
   // Fixed hot spots (owner, 2026-12-14: "switching between the lanes is not smooth ... lags and delays ... doesn't let the user play skillfully"):
   // the lanes are read with the camera at rest, never the moving one. Read through the moving camera, each lane change panned the road under a
   // still mouse and picked another lane (a still mouse ran 1 → 2 → 3; lane 2 could not be held). The camera now pans at most a third of a lane, so
   // every lane as drawn stays inside its own hot spot; a small dead band at each edge keeps a shaky hand from flickering between two lanes.
   const f=(wx-W/2)/kAt(d)+ROAD,cur=laneOf(s.tx);let lane=Math.max(0,Math.min(LANES-1,Math.floor(f)));
   if(lane!==cur&&Math.abs(f-(cur+0.5))<0.5+STEER_DEAD)lane=cur;
   steer=(lane+0.5)/LANES;}
  if(steer!==null&&(on||idle)&&s.shoveLock<=0){const lane=Math.max(0,Math.min(LANES-1,Math.floor(steer*LANES))),tx=laneX(lane);if(tx!==s.tx){const dir=Math.sign(tx-s.tx);if(dir!==s.moveDir||Math.abs(s.x-s.tx)<0.15)s.moveFrom=laneOf(s.x);s.moveDir=dir;if(on)snd()?.lane(dir*(tx/ROAD+0.2));}s.tx=tx;}
  const ax=STEER_K*(s.tx-s.x)-STEER_C*s.vx;s.vx+=ax*dt;s.x+=s.vx*dt;
  s.x=Math.max(-ROAD+0.45,Math.min(ROAD-0.45,s.x));
  s.roll+=(Math.max(-0.09,Math.min(0.09,-s.vx*0.022))-s.roll)*Math.min(1,dt*10);   // a lean on the springs, never a tumble
  s.bounce=Math.sin(s.t*(9+s.speed*0.5))*Math.min(1,s.speed/12)*0.6;
  if(idle&&!on&&s.speed<1){s.bounce+=Math.sin(s.t*29)*0.09+Math.sin(s.t*13.7)*0.05;   // the engine idling: a fine, uneven shudder
   if(Math.random()<dt*7){const k=kAt(PLAYER_D),cx=xAt(s.x,PLAYER_D),by=yAt(PLAYER_D);
    for(const side of [-1,1])puffs.push({x:cx+side*k*0.24,y:by-k*0.07,vx:side*k*0.05*(0.5+Math.random()),vy:-k*(0.12+Math.random()*0.08),r:k*0.035,life:1.4,max:1.4,a:0.28});}}
  // The same soft smoke in a run (owner, 2026-12-14: "the smoke and smoothness is amazing, apply it to the game"): the exhaust streams back past the
  // camera as the road rushes on, and a lane change kicks up tyre smoke on the side the car leaves.
  if(on&&s.crash<=0&&s.speed>1){const k=kAt(PLAYER_D),cx=xAt(s.x,PLAYER_D),by=yAt(PLAYER_D),back=k*(0.35+Math.min(1.2,s.speed*0.012));
   if(Math.random()<dt*9)for(const side of [-1,1])puffs.push({x:cx+side*k*0.24,y:by-k*0.05,vx:side*k*0.06*(0.4+Math.random())-s.vx*k*0.05,vy:back*(0.8+Math.random()*0.4),r:k*0.03,life:0.75,max:0.75,a:0.22});
   tyreSmoke(s.x,PLAYER_D,s.vx,dt);}
  for(const p of puffs){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy*=1-dt*0.8;p.r+=dt*p.r*1.2;p.life-=dt;}
  for(let i=puffs.length-1;i>=0;i--)if(puffs[i].life<=0)puffs.splice(i,1);
  // the camera follows on a critically damped spring, a touch behind the car, so a lane change pans and the depth shows
  {const ca=18*(s.x*CAM_FOLLOW-s.camX)-8.5*s.camV;s.camV+=ca*dt;s.camX+=s.camV*dt;}
  // shots: every click or tap fires (a few queue at most), a bolt from the car's nose into the distance
  if(shots-shotsSeen>4)shotsSeen=shots-4;
  if(!on||s.crash>0)shotsSeen=shots;else if((shots>shotsSeen||firing)&&s.cool<=0){s.bolts.push({x:s.x,d:PLAYER_D+0.2});s.cool=firing?RIFLE_GAP:0.09;if(shots>shotsSeen)shotsSeen++;snd()?.shot();}
  // traffic: slower cars ahead, spawned at the horizon; never a wall across the road
  if(on&&s.crash<=0){s.spawn-=dt*(0.55+s.speed/22);
   if(s.spawn<=0){const near=new Set(s.cars.filter(k=>k.d>FAR-8).map(k=>k.lane)),free=[...Array(LANES).keys()].filter(l=>!near.has(l));
    if(free.length>1){const lane=free[Math.floor(Math.random()*free.length)];s.cars.push({lane,x:laneX(lane),d:FAR,target:Math.random()<0.24,born:s.t,tone:Math.random(),kind:Math.floor(Math.random()*3)});}
    s.spawn=0.7+Math.random()*0.8;}}
  // the road pays a little (owner, 2026-11-28): a point at the level's multiplier for every stretch driven, never during a crash
  if(on&&s.crash<=0){const r=drivePoints(s.roadLeft+s.speed*dt,s.level);s.roadLeft=r.left;s.score+=r.points;}
  // the opening shot (owner, 2026-11-28: "always when start shoot automatically a white car in front to teach them they can shoot with click"): a
  // flashing car comes up ahead in the player's lane and the car fires at it on its own, with the line that says how; then the player shoots
  if(on&&s.crash<=0&&s.demo===0){const lane=Math.max(0,Math.min(LANES-1,Math.round(s.tx+ROAD-0.5)));
   s.cars.push({lane,x:laneX(lane),d:4.6,target:true,demo:true,born:s.t,tone:0.5,kind:2});s.demo=1;}
  if(s.demo===1){const k=s.cars.find(c=>c.demo);
   if(!k||k.gone!==undefined)s.demo=2;
   else if(on&&s.crash<=0&&(s.t-k.born>0.55||k.d<2.8)){s.bolts.push({x:k.x,d:PLAYER_D+0.2});snd()?.shot();s.demo=2;
    const hint=opts.hint?.();if(hint)s.banner={text:hint,life:2.6,max:2.6};}}
  for(const k of s.cars)k.d-=(1.2+s.speed*0.68)*dt;
  for(const b of s.bolts)b.d+=34*dt;
  // hits: a bolt destroys a flashing car (points at the level's multiplier); a plain one just stops it
  for(const b of s.bolts){for(const k of s.cars){if(k.gone===undefined&&Math.abs(b.x-k.x)<0.48&&Math.abs(b.d-k.d)<0.7){
   const px=xAt(k.x,k.d),py=yAt(k.d)-kAt(k.d)*0.3;
   if(k.target){const pts=pointsFor(s.level);s.score+=pts;s.bump=1;snd()?.points(multiplierOf(s.level));s.pops.push({x:px,y:py,text:"+"+scoreText(pts),sub:multiplierOf(s.level)+"×",life:1});
    s.rings.push({x:px,y:py,r:4,life:0.6});burst(px,py,22,true,1.2);s.shake=Math.max(s.shake,0.18);k.d=-9;}
   else burst(px,py,5,false,0.5);
   b.d=FAR+9;break;}}
   const cp=s.cop;if(b.d<FAR+4&&cp&&cp.wreck<=0&&Math.abs(b.x-cp.x)<0.48&&Math.abs(b.d-cp.d)<0.7){b.d=FAR+9;cp.hp--;cp.flash=0.22;
    const k=kAt(cp.d),px=xAt(cp.x,cp.d),py=yAt(cp.d)-k*0.35;
    if(cp.hp<=0){cp.vx=(Math.random()<0.5?-1:1)*2.4;wreckCop(cp,pointsFor(s.level)*3);}
    else{burst(px,py,14,true,0.9);s.rings.push({x:px,y:py,r:4,life:0.5});s.shake=Math.max(s.shake,0.14);snd()?.shot();}}}
  // ---- the police
  if(on&&!s.over&&s.level>=3&&s.copAt<0)s.copAt=s.t+2.5;
  if(on&&s.crash<=0&&!s.over&&!s.cop&&s.copAt>=0&&s.t>=s.copAt){
   const pl=laneOf(s.tx),side=pl<=1?1:-1,lane=Math.max(0,Math.min(LANES-1,pl+side));
   s.cop={x:laneX(lane),vx:0,tx:laneX(lane),d:0.35,state:"chase",t:0,next:1.2,rams:0,born:s.t,cool:0,shoved:0,wreck:0,wt:0,spin:0,hp:2,flash:0,react:0,dodge:-1};}
  if(s.cop)copStep(s.cop,dt,on);
  // the player meets a car: a life goes; the second one ends the game
  if(s.crash<=0&&s.invuln<=0&&!s.over&&s.lift<JUMP_CLEAR)for(const k of s.cars){   // high in a jump it clears them
   if(k.gone===undefined&&k.d>PLAYER_D-0.45&&k.d<PLAYER_D+0.75&&Math.abs(k.x-s.x)<0.74){
   const px=xAt(s.x,PLAYER_D),py=yAt(PLAYER_D)-kAt(PLAYER_D)*0.25;burst(px,py,40,false,1.6);s.rings.push({x:px,y:py,r:8,life:0.8});s.shake=0.6;s.crash=0.9;for(const c of s.cars)c.gone=0.5;s.lives--;s.lostAt=s.t;
   snd()?.crash();
   if(s.lives<=0){s.over=true;snd()?.over();opts.onOver({score:s.score,level:s.level,played:Math.round(s.played*10)/10});}
   else{s.played=playedAfterCrash(s.played);s.invuln=2.2;s.banner={text:opts.labels.lifeLeft,life:1.6};s.demo=2;}
   break;}}
  for(const k of s.cars)if(k.gone!==undefined)k.gone-=dt;
  s.cars=s.cars.filter(k=>k.d>0.3&&(k.gone===undefined||k.gone>0));s.bolts=s.bolts.filter(b=>b.d<FAR+4);
  for(const q of s.sparks){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=160*dt;q.vx*=1-dt*1.5;q.life-=dt;}s.sparks=s.sparks.filter(q=>q.life>0);
  for(const p of s.pops){p.y0??=p.y;p.life-=dt*0.9;p.y=p.y0-46*ease3(1-p.life);}s.pops=s.pops.filter(p=>p.life>0);   // a glide that slows, never a constant climb
  for(const r of s.rings){r.life-=dt;}s.rings=s.rings.filter(r=>r.life>0);
  // wind: thin streams rushing past at the sides, more of them and longer with the speed
  const sp=Math.min(1,s.speed/22);
  if(s.speed>1&&Math.random()<dt*(2+sp*sp*18)){const side=Math.random()<0.5?-1:1;
   s.winds.push({x:side*(0.35+Math.random()*2.4),y:0.08+Math.random()*1.3,d:9+Math.random()*9,len:0.8+sp*2.6+Math.random()*0.8,ph:Math.random()*6.28});}
  for(const w of s.winds)w.d-=s.speed*1.5*dt;s.winds=s.winds.filter(w=>w.d>0.35);
  // the roadside, in the level's style; what was there keeps going by, so one style gives way to the next
  if(s.travel>=s.nextProp){const style=(s.level-1)%3;
   for(const side of [-1,1])if(Math.random()<0.55){const r=Math.random();
    s.props.push({x:side*(ROAD+(style===0?0.7:0.45)+Math.random()*(style===0?1.8:2.4)),d:FAR+1,style,v:Math.floor(r*2),w:style===0?1.0+Math.random()*1.1:0.7+Math.random()*0.7,h:style===0?2.0+Math.random()*3.2:1.3+Math.random()*1.3,seed:Math.random()*1e6|0});}
   s.nextProp=s.travel+(s.level%3===1?2.0:1.6)+Math.random()*1.6;}
  for(const q of s.props)q.d-=s.speed*dt;s.props=s.props.filter(q=>q.d>0.35);
  snd()?.frame(s.speed*12);
  {const e=Math.min(1,dt*4.5);tilt.nx+=(tilt.x-tilt.nx)*e;tilt.ny+=(tilt.y-tilt.ny)*e;}
  draw();
  if(!active&&!idle&&s.speed<0.05&&!s.sparks.length&&!puffs.length&&!s.over){stopped=true;return;}
  raf=requestAnimationFrame(tick);
 }

 const laneOf=(x:number)=>Math.max(0,Math.min(LANES-1,Math.round(x+ROAD-0.5)));
 /** Tyre smoke when a car swerves (the player's and the police car's drift): on the side it leaves, more the harder it swerves. */
 function tyreSmoke(x:number,d:number,vx:number,dt:number){const drift=Math.abs(vx);if(drift<=1.2||Math.random()>=dt*28)return;
  const k=kAt(d),cx=xAt(x,d),by=yAt(d),side=-Math.sign(vx),back=k*(0.35+Math.min(1.2,s.speed*0.012));
  for(const w of [-0.3,0.3])puffs.push({x:cx+w*k+side*k*0.12,y:by-k*0.02,vx:side*k*(0.25+Math.random()*0.3),vy:back*(0.5+Math.random()*0.3),r:k*(0.05+Math.min(0.06,drift*0.012)),life:0.9,max:0.9,a:Math.min(0.32,0.12+drift*0.03)});}
 /** A hit between two cars side by side: sparks where they touch, a ring, a slight shake and a jolt of the camera. */
 function bump(x:number,d:number,dir:number,power=1){const k=kAt(d),px=xAt(x,d),py=yAt(d)-k*0.3;
  burst(px,py,Math.round(18*power),true,0.9*power);burst(px,py,Math.round(8*power),false,0.6*power);s.rings.push({x:px,y:py,r:5,life:0.5});
  s.shake=Math.max(s.shake,0.32*power);s.camV+=dir*1.4*power;snd()?.lane(dir*0.9);}
 function wreckCop(c:Cop,pts:number){const k=kAt(c.d),px=xAt(c.x,c.d),py=yAt(c.d)-k*0.35;
  s.score+=pts;s.bump=1;snd()?.points(multiplierOf(s.level));s.pops.push({x:px,y:py,text:"+"+scoreText(pts),sub:BUSTED,life:1.2});
  burst(px,py,34,false,1.4);burst(px,py,16,true,1);s.rings.push({x:px,y:py,r:8,life:0.7});s.shake=Math.max(s.shake,0.45);c.wreck=1;c.wt=0;c.shoved=0;}
 function copStep(c:Cop,dt:number,on:boolean){
  c.t+=dt;c.cool=Math.max(0,c.cool-dt);c.flash=Math.max(0,c.flash-dt);
  const done=()=>{s.cop=null;s.copAt=s.t+8+Math.random()*6;};
  // Wrecked (owner, 2026-12-14: "destroyed more realistic with smoke, police doesn't fade, just upside down destroyed ... and as the camera is moving fast they
  // get out of screen themselves as they are destroyed upside down and stopped"): it rolls onto its roof the way it was hit, slides on a little and
  // stops on the road; the road, and the wreck with it, rushes back past the camera; black smoke and a few embers rise from it the whole way.
  if(c.wreck>0){c.wt+=dt;const roll=Math.sign(c.vx||(c.x>=s.x?1:-1));
   c.spin=roll*Math.PI*ease3(Math.min(1,c.wt/0.4));c.x+=c.vx*dt;c.vx*=1-dt*3;
   {const u=Math.min(1,c.wt/1.4);c.d-=s.speed*dt*u*u;}   // braking to a stop over 1.4 s, so it is seen on its roof before the road takes it away
   const k=kAt(c.d),px=xAt(c.x,c.d),py=yAt(c.d)-k*0.3;
   if(Math.random()<dt*30)puffs.push({x:px+(Math.random()-0.5)*k*0.4,y:py,vx:(Math.random()-0.5)*k*0.15,vy:-k*(0.7+Math.random()*0.5),r:k*(0.09+Math.random()*0.07),life:1.8,max:1.8,a:0.5,dark:true});
   if(Math.random()<dt*8)burst(px,py,1,false,0.5);
   if(c.d<NEAR*0.35||c.wt>6)done();
   return;}
  if(!on||s.crash>0||s.over)c.state="leave";
  const pl=laneOf(s.tx),cl=laneOf(c.tx);
  // where it drives: alongside the player, in the lane beside it that has no car coming up; behind, when both sides are taken
  const clear=(l:number)=>l>=0&&l<LANES&&!s.cars.some(k=>k.gone===undefined&&laneOf(k.x)===l&&k.d>c.d-0.6&&k.d<c.d+2.4);
  // a driver, not a magnet: a new lane is taken only after it has seen the player there for a moment
  const go=(l:number)=>{if(c.shoved>0)return;if(laneX(l)===c.tx){c.react=Math.min(0,c.react);return;}c.react+=dt;if(c.react>=COP_REACT){c.tx=laneX(l);c.react=0;}};
  let depth=PLAYER_D;
  if(c.state==="leave"){c.d+=dt*(3+c.t*0.6);if(c.d>FAR)return done();}
  else{
   if(c.state==="chase"&&Math.abs(c.d-PLAYER_D)<0.25){c.state="pace";c.t=0;}
   if(c.state==="pace"||c.state==="chase"){const pref=Math.sign(c.x-s.x)||1,a=pl+pref,b=pl-pref;
    const lane=clear(a)?a:clear(b)?b:null;if(lane===null)depth=PLAYER_D-1.1;else go(lane);
    if(c.state==="pace"&&lane!==null&&c.t>=c.next&&Math.abs(c.d-PLAYER_D)<0.3&&Math.abs(c.x-c.tx)<0.15){
     c.state=c.rams>=1&&Math.random()<0.5?"block":"ram";c.t=0;}}
   if(c.state==="ram"){c.tx=s.x;if(c.t>0.8){c.state="pace";c.t=0;c.next=1+Math.random()*0.9;c.rams++;}}
   // the block: it pulls ahead and cuts into the player's lane, in the line of fire; it pulls out again if traffic comes
   if(c.state==="block"){depth=PLAYER_D+2.2;
    if(c.d>PLAYER_D+CAR_L+0.4&&clear(pl))go(pl);
    if(c.t>4||!clear(laneOf(c.x))){c.state="pace";c.t=0;c.next=1.2+Math.random();c.rams++;}}
   if(c.rams>=3||c.t>14)c.state="leave";
   c.d+=(depth-c.d)*Math.min(1,dt*1.8);}
  // the same spring as the player's car: it drifts, overshoots a touch and settles, and its tyres smoke
  const ax=60*(c.tx-c.x)-11*c.vx;c.vx+=ax*dt;c.x+=c.vx*dt;tyreSmoke(c.x,c.d,c.vx,dt);
  // Traffic (owner, 2026-12-14: "polices also can get hit by cars if they miss to change lane, they collide with other cars and destroy"): a car coming
  // down its lane gets a swerve after a reaction (0.2–0.5 s; one time in five it is late, 0.75–1.05 s), into a free lane beside it that is not the player's; too slow, with no lane
  // free, or boxed in by the player, it is hit and wrecked (the player gets a target's points).
  if(c.state!=="leave"){const close=1.2+s.speed*0.68,danger=(l:number)=>s.cars.some(k=>k.gone===undefined&&laneOf(k.x)===l&&k.d>c.d&&(k.d-c.d-CAR_L)/close<1);
   const here=laneOf(c.x);
   if(!danger(here))c.dodge=-1;
   else if(c.dodge<0)c.dodge=Math.random()<0.2?0.75+Math.random()*0.3:0.2+Math.random()*0.3;   // now and then it is late
   else if(c.dodge<9){c.dodge-=dt;if(c.dodge<=0){const free=[here-1,here+1].filter(l=>l>=0&&l<LANES&&l!==laneOf(s.x)&&!danger(l));
    if(free.length){c.tx=laneX(free[Math.floor(Math.random()*free.length)]);c.react=-0.6;}c.dodge=9;}}}
  // solid cars: never overlapping
  const dx=c.x-s.x,dd=c.d-PLAYER_D,ox=CAR_W-Math.abs(dx),od=CAR_L-Math.abs(dd);
  if(ox>0&&od>0&&s.lift<JUMP_CLEAR){
   if(od<ox){c.d=PLAYER_D+(dd<0?-CAR_L:CAR_L);}   // nose to tail: it brakes behind, or stays ahead
   else{const dir=Math.sign(dx)||1,mine=Math.max(0,s.vx*dir),theirs=Math.max(0,-c.vx*dir);
    // apart, half each; the player's car stops at the road's edge and the police car takes the rest
    s.x=Math.max(-ROAD+0.45,Math.min(ROAD-0.45,s.x-dir*ox/2));c.x=s.x+dir*CAR_W;
    const rel=(c.vx-s.vx)*dir;if(rel<0){const j=-(1+0.3)*rel/2;c.vx+=dir*j;s.vx-=dir*j;}   // equal weight, a little bounce
    if(c.cool<=0&&c.state!=="leave"&&s.invuln<=0){c.cool=0.6;
     const ko=mine>=KO_SPEED&&mine>=theirs&&(laneOf(c.x)-s.moveFrom)*dir>=2&&(laneOf(s.tx)-s.moveFrom)*dir>=2;
     if(ko){   // the dash across the empty lane: knocked a lane further out, perhaps into a car or off the road
      bump((s.x+c.x)/2,PLAYER_D,dir,1.3);c.tx=laneX(laneOf(c.x)+dir);c.vx=dir*6.5;c.shoved=0.9;s.vx=-dir*1.2;c.react=-0.8;c.state="pace";c.t=0;c.next=1.6;}
     else if(c.state==="ram"&&theirs>mine){   // it rams the player: a lane over, the steering comes back after a moment
      bump((s.x+c.x)/2,PLAYER_D,-dir,1);const to=pl-dir;
      if(to>=0&&to<LANES){s.tx=laneX(to);s.vx=-dir*5.5;s.shoveLock=0.3;s.moveDir=0;steer=(to+0.5)/LANES;}else s.vx=-dir*2;
      c.vx=dir*2.2;c.tx=laneX(cl);c.state="pace";c.t=0;c.next=1.1+Math.random()*0.8;c.rams++;}
     else{   // side by side: a bump, nobody leaves their lane
      bump((s.x+c.x)/2,PLAYER_D,dir,0.6);if(c.state==="ram"){c.state="pace";c.t=0;c.next=1.2;c.rams++;}}}}}
  // shoved: a car in the lane it is pushed into, or the road's edge, wrecks it
  if(c.shoved>0){c.shoved-=dt;
   const hit=s.cars.find(k=>k.gone===undefined&&Math.abs(k.d-c.d)<0.75&&Math.abs(k.x-c.x)<CAR_W);
   if(hit){hit.gone=0.5;const k=kAt(hit.d);burst(xAt(hit.x,hit.d),yAt(hit.d)-k*0.3,20,false,1.1);wreckCop(c,pointsFor(s.level)*3);}
   else if(Math.abs(c.x)>ROAD-0.05)wreckCop(c,pointsFor(s.level)*2);}
  // hit by traffic on its own
  if(c.wreck<=0&&c.state!=="leave"){const hit=s.cars.find(k=>k.gone===undefined&&Math.abs(k.d-c.d)<0.75&&Math.abs(k.x-c.x)<CAR_W);
   if(hit){hit.gone=0.5;const k=kAt(hit.d);burst(xAt(hit.x,hit.d),yAt(hit.d)-k*0.3,20,false,1.1);c.vx=Math.sign(c.x-hit.x||1)*3;wreckCop(c,pointsFor(s.level));}}
 }

 // ---------------------------------------------------------------- drawing
 function draw(){
  // a clean canvas every frame: nothing of the last one can show through when the view moves
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=hsl(5,40);g.fillRect(0,0,W,H);
  // the lean: the world turns a little toward the mouse or the phone's tilt (a skew and a roll read as a turn in 3D), over-scaled so no edge shows
  {const tx=tilt.nx,ty=tilt.ny;g.translate(W/2,H/2);g.transform(1,tx*0.045,0,1,0,0);g.rotate(tx*0.02);g.scale(1.1,1.1);g.translate(-W/2-tx*W*0.025,-H/2-ty*H*0.03);}
  // the level-up dolly: the whole view moves in on the car and back
  const dz=dollyAt(s.dollyAge);if(dz>0){const fx=xAt(s.x,PLAYER_D),fy=yAt(PLAYER_D)-kAt(PLAYER_D)*0.3;g.translate(fx,fy);g.scale(1+dz,1+dz);g.translate(-fx,-fy);}
  const sh=s.shake>0?s.shake*6:0;g.translate(Math.sin(s.t*47)*sh*0.5,Math.cos(s.t*39)*sh*0.5);   // a smooth wobble, never a jitter
  const Y=hz();
  // sky: a deep gradient, stars that twinkle, a sliced sun low on the horizon (the cyber look), and haze
  let gr=g.createLinearGradient(0,0,0,Y);gr.addColorStop(0,hsl(5,60));gr.addColorStop(0.6,hsl(14,68));gr.addColorStop(1,hsl(30,75));g.fillStyle=gr;g.fillRect(-W,-H,W*3,Y+H);
  for(const st of STARS.slice(0,28)){if(st.y*Y*0.8>Y*0.75)continue;g.globalAlpha=0.22+0.22*Math.sin(s.t*1.2+st.p);g.fillStyle=WHITE(1);g.beginPath();g.arc(st.x*W,st.y*Y*0.7,st.s*0.8,0,Math.PI*2);g.fill();}
  g.globalAlpha=1;
  const sr=Math.min(W,H)*0.17,sx=W/2-s.camX*kAt(FAR)*0.6,sy=Y-H*0.02;
  g.save();g.beginPath();g.arc(sx,sy,sr,Math.PI,0);g.closePath();g.clip();
  gr=g.createLinearGradient(0,sy-sr,0,sy);gr.addColorStop(0,hsl(90,90,0.55));gr.addColorStop(0.45,hsl(80,95,0.45));gr.addColorStop(1,hsl(60,95,0.4));
  g.fillStyle=gr;g.fillRect(sx-sr,sy-sr,sr*2,sr);
  g.globalCompositeOperation="destination-out";for(let k=0;k<6;k++){const yy=sy-sr*0.12-k*sr*0.13,hh=sr*(0.012+k*0.012);g.fillRect(sx-sr,yy,sr*2,hh);}
  g.restore();
  gr=g.createRadialGradient(sx,sy,0,sx,sy,W*0.6);gr.addColorStop(0,hsl(70,95,0.45));gr.addColorStop(1,hsl(40,80,0));g.fillStyle=gr;g.fillRect(0,0,W,Y+2);
  // three mountain ranges, far to near: real ridges with a lit top and a dark base, the near one with a neon rim and a faint wireframe
  const layers=[{amp:0.13,base:0,par:6,top:26,bot:13,rim:0.32,wire:false},{amp:0.095,base:0.004,par:14,top:17,bot:8,rim:0.5,wire:false},{amp:0.065,base:0.008,par:26,top:11,bot:5,rim:0.9,wire:true}];
  layers.forEach((L,li)=>{const hs=RIDGES[li],n=hs.length,span=W*1.4,ox=-W*0.2-s.camX*L.par,pts:[number,number][]=[];
   for(let k=0;k<n;k++)pts.push([ox+k/(n-1)*span,Y+H*L.base-hs[k]*H*L.amp-H*0.01]);
   g.beginPath();g.moveTo(pts[0][0],Y+2);for(const [x,y] of pts)g.lineTo(x,y);g.lineTo(pts[n-1][0],Y+2);g.closePath();
   const peak=Y+H*L.base-H*L.amp-H*0.01;gr=g.createLinearGradient(0,peak,0,Y);gr.addColorStop(0,hsl(L.top,50));gr.addColorStop(1,hsl(L.bot,45));g.fillStyle=gr;g.fill();
   if(L.wire){g.save();g.clip();g.strokeStyle=hsl(75,90,0.06);g.lineWidth=1;for(let k=0;k<n;k+=4){g.beginPath();g.moveTo(pts[k][0],pts[k][1]);g.lineTo(pts[k][0]+(pts[k][0]-W/2)*0.08,Y);g.stroke();}
    for(let yy=Y-H*0.012;yy>peak;yy-=H*0.014){g.globalAlpha=0.5;g.beginPath();g.moveTo(0,yy);g.lineTo(W,yy);g.stroke();}g.globalAlpha=1;g.restore();}
});   // no outline on the ranges: only their gradients
  // haze where the mountains meet the road
  gr=g.createLinearGradient(0,Y-H*0.05,0,Y+H*0.03);gr.addColorStop(0,hsl(40,80,0));gr.addColorStop(0.6,hsl(40,80,0.35));gr.addColorStop(1,hsl(20,60,0));g.fillStyle=gr;g.fillRect(0,Y-H*0.05,W,H*0.08);
  // the ground
  gr=g.createLinearGradient(0,Y,0,H);gr.addColorStop(0,hsl(12,40));gr.addColorStop(1,hsl(4,35));g.fillStyle=gr;g.fillRect(-W,Y,W*3,H*2);
  // the road, as strips from far to near, with rumble strips and lane dashes in perspective
  const quad=(x1:number,y1:number,w1:number,x2:number,y2:number,w2:number,fill:string|CanvasGradient)=>{g.fillStyle=fill;g.beginPath();g.moveTo(x1-w1,y1);g.lineTo(x1+w1,y1);g.lineTo(x2+w2,y2);g.lineTo(x2-w2,y2);g.closePath();g.fill();};
  const ph=s.travel%RUMBLE,SUB=RUMBLE/3;
  for(let d=FAR+RUMBLE-ph;d>NEAR*0.6;d-=RUMBLE){
   const d2=Math.max(NEAR*0.6,d-RUMBLE),y1=yAt(d),y2=yAt(d2),k1=kAt(d),k2=kAt(d2),cx1=xAt(0,d),cx2=xAt(0,d2);
   const fade=Math.min(1,(FAR-d)/6);
   // the road: soft waves of light that roll toward you (a sine, in thirds of a strip), so the speed reads smoothly, never as steps
   for(let q=0;q<3;q++){const da=d-q*SUB,db=Math.max(NEAR*0.6,da-SUB);if(db>=da)continue;
    const w=0.5+0.5*Math.cos(((da-SUB/2+s.travel)/RUMBLE)*Math.PI);
    quad(xAt(0,da),yAt(da)-0.6,ROAD*kAt(da),xAt(0,db),yAt(db)+0.6,ROAD*kAt(db),hsl(11.2+w*2,26,fade));}   // a hair of overlap: no seams
  }
  // the rumble strips, the road's only border: one smooth shape each side, the two shades of the level's colour painted along it as a gradient
  // placed in perspective (stops at each block's screen height, a soft blend between them), so the edges stay clean and anti-aliased
  {const dn=NEAR*0.6,yF=yAt(FAR),yN=yAt(dn),span=yN-yF,band=g.createLinearGradient(0,yF,0,yN),stops:[number,string][]=[];
   for(let d=FAR+RUMBLE-(s.travel%RUMBLE);d>dn;d-=RUMBLE){const alt=Math.round((d+s.travel)/RUMBLE)%2===0,fade=Math.min(1,Math.max(0,(FAR-d)/6));
    const t0=(yAt(d)-yF)/span,t1=(yAt(Math.max(dn,d-RUMBLE))-yF)/span,soft=Math.min(0.004,(t1-t0)*0.2),col=alt?hsl(80,90,fade):hsl(54,85,fade);
    if(t1>0&&t0<1){stops.push([Math.max(0,t0+soft),col],[Math.min(1,t1-soft),col]);}}
   for(const [t,cc] of stops)band.addColorStop(Math.min(1,Math.max(0,t)),cc);
   g.fillStyle=band;
   for(const sd of [-1,1]){const o=sd*(ROAD+0.26),i2=sd*ROAD;g.beginPath();g.moveTo(xAt(o,FAR),yF);g.lineTo(xAt(i2,FAR),yF);g.lineTo(xAt(i2,dn),yN);g.lineTo(xAt(o,dn),yN);g.closePath();g.fill();}}
  g.shadowColor=hsl(70,90,0.9);g.shadowBlur=8;   // the dashes glow
  // lane dashes: they rush at you, faster with the speed (the sense of speed)
  const dph=s.travel%DASH;g.fillStyle=WHITE(0.9);
  for(let l=1;l<LANES;l++){const lx=l-ROAD;
   for(let d=FAR-dph;d>NEAR*0.6;d-=DASH){const d2=Math.max(NEAR*0.6,d-DASH_ON);if(d2>=d)continue;const fade=Math.min(1,(FAR-d)/8);
    g.globalAlpha=fade;quad(xAt(lx,d),yAt(d),0.06*kAt(d),xAt(lx,d2),yAt(d2),0.06*kAt(d2),hsl(88,90,0.95));}}
  g.globalAlpha=1;g.shadowBlur=0;
  // the roadside, far to near
  for(const q of [...s.props].sort((a,b)=>b.d-a.d))prop(q);
  pathLine();
  // wind: each stream a fine curve, faint at both ends, eased in with distance
  g.lineCap="round";g.lineWidth=1;
  const spd=Math.min(1,s.speed/22);
  for(const w of s.winds){const fade=Math.min(1,(18-w.d)/4)*Math.min(1,(w.d-0.35)/0.8);if(fade<=0)continue;
   let px=0,py=0;for(let i=0;i<=6;i++){const u=i/6,d=w.d+u*w.len,x=w.x+Math.sin(w.ph+u*2.4+s.t*2)*0.06,X=xAt(x,d),Yp=yAt(d)-kAt(d)*w.y;
    if(i){g.strokeStyle=WHITE(Math.sin(Math.PI*u)*fade*(0.08+spd*0.2));g.beginPath();g.moveTo(px,py);g.lineTo(X,Yp);g.stroke();}px=X;py=Yp;}}
  g.lineCap="butt";
  // traffic, far to near
  for(const k of [...s.cars].sort((a,b)=>b.d-a.d))carRear(xAt(k.x,k.d),yAt(k.d),kAt(k.d),k);
  // bolts into the distance
  for(const b of s.bolts){const x=xAt(b.x,b.d),y=yAt(b.d),k=kAt(b.d),y0=yAt(Math.max(PLAYER_D,b.d-1.2));
   gr=g.createLinearGradient(0,y0,0,y);gr.addColorStop(0,hsl(80,95,0));gr.addColorStop(1,WHITE(1));g.strokeStyle=gr;g.lineWidth=Math.max(1,k*0.05);
   g.beginPath();g.moveTo(xAt(b.x,Math.max(PLAYER_D,b.d-1.2)),y0-k*0.25);g.lineTo(x,y-k*0.25);g.stroke();}
  // the player
  // exhaust (idling: soft puffs that rise; in a run: a stream that rushes back) and tyre smoke, spreading and fading behind the car
  for(const p of puffs){g.globalAlpha=Math.max(0,p.life/p.max)*p.a;g.fillStyle=p.dark?"rgb(150,148,160)":hsl(80,15);/* wreck smoke: grey, lit by the road's light, so it reads against the night */g.beginPath();g.arc(p.x,p.y,p.r,0,Math.PI*2);g.fill();}
  g.globalAlpha=1;
  const cop=s.cop,drawCop=()=>{if(!cop)return;const x=xAt(cop.x,cop.d),y=yAt(cop.d),k=kAt(cop.d);
   g.save();g.translate(x,y);g.rotate(cop.wreck>0?0:Math.max(-0.1,Math.min(0.1,-cop.vx*0.022)));g.translate(-x,-y);
   const look={target:cop.hp<2&&cop.wreck<=0,born:cop.born,roll:cop.spin,wrecked:cop.wreck>0};player(x,y,k,look);
   if(cop.flash>0){g.globalCompositeOperation="lighter";g.globalAlpha=Math.min(1,cop.flash/0.22);player(x,y,k,look);g.globalCompositeOperation="source-over";}g.globalAlpha=1;
   g.restore();};
  if(cop&&cop.d>=PLAYER_D)drawCop();
  if(!(s.crash>0.6)){g.globalAlpha=s.invuln>0?0.45+0.4*(0.5+0.5*Math.cos(s.invuln*14)):1;{const k=kAt(PLAYER_D),px=xAt(s.x,PLAYER_D),py=yAt(PLAYER_D);
   if(s.lift>0){g.save();g.globalAlpha*=0.5*(1-s.lift*0.6);g.fillStyle="rgba(0,0,0,1)";g.beginPath();g.ellipse(px,py,k*0.5*(1-s.lift*0.35),k*0.07,0,0,Math.PI*2);g.fill();g.restore();}   // its shadow stays on the road
   player(px,py-s.lift*JUMP_H*k*0.62,k);}g.globalAlpha=1;}
  if(cop&&cop.d<PLAYER_D)drawCop();
  // the tail lights breathing while it waits at the start
  if(idle&&!active&&s.speed<1){const k=kAt(PLAYER_D),cx=xAt(s.x,PLAYER_D),cy=yAt(PLAYER_D)-k*0.22,a=0.18+0.14*(0.5+0.5*Math.sin(s.t*2.4));
   const gl=g.createRadialGradient(cx,cy,0,cx,cy,k*0.7);gl.addColorStop(0,hsl(75,95,a));gl.addColorStop(1,hsl(60,95,0));g.fillStyle=gl;g.fillRect(cx-k*0.8,cy-k*0.8,k*1.6,k*1.6);}
  // effects
  for(const r of s.rings){const u=ease3(1-r.life/0.8),rr=r.r+u*150;g.strokeStyle=WHITE(Math.max(0,(1-u)*0.9));g.lineWidth=2*(1-u)+0.5;g.beginPath();g.ellipse(r.x,r.y,rr,rr*0.55,0,0,Math.PI*2);g.stroke();}
  for(const q of s.sparks){g.globalAlpha=Math.max(0,Math.min(1,q.life/q.max*1.4));g.fillStyle=q.white?WHITE(1):hsl(72,95);g.beginPath();g.arc(q.x,q.y,q.r,0,Math.PI*2);g.fill();}
  g.globalAlpha=1;
  g.textAlign="center";
  for(const p of s.pops){const age=1-p.life,pop=age<0.15?1.3-0.3*ease3(age/0.15):1;g.globalAlpha=Math.min(1,p.life*1.8);g.save();g.translate(p.x,p.y);g.scale(pop,pop);g.translate(-p.x,-p.y);g.font="700 17px "+NUM;g.fillStyle=WHITE(1);g.shadowColor=hsl(65,95);g.shadowBlur=10;g.fillText(p.text,p.x,p.y);
   g.font="600 11px "+opts.font;g.fillStyle=hsl(85,95);g.fillText(p.sub,p.x,p.y+14);g.restore();}
  g.globalAlpha=1;g.shadowBlur=0;
  if(s.crash>0){g.fillStyle=WHITE(0.22*Math.max(0,(s.crash-0.5)/0.4));g.fillRect(0,0,W,H);}
  g.setTransform(dpr,0,0,dpr,0,0);   // the dashboard stays flat and still: no lean, no shake, no dolly
  if(!idle||active)hud();   // the start screen has no dashboard
 }

 /** Something beside the road, drawn in its level's style at its depth: soft gradients in the scene's hue only, no outlines, sinking into the haze. */
 function prop(q:Prop){
  const by=yAt(q.d),k=kAt(q.d),cx=xAt(q.x,q.d);if(by<hz()-1)return;
  const fade=Math.min(1,(FAR+1-q.d)/5),W2=q.w*k/2,Hh=q.h*k;if(cx+W2*2<-20||cx-W2*2>W+20)return;
  g.globalAlpha=fade*(0.55+0.45*Math.min(1,(FAR+1-q.d)/(FAR*0.6)));
  const lin=(y0:number,y1:number,stops:[number,string][])=>{const gr=g.createLinearGradient(0,y0,0,y1);for(const [t,c] of stops)gr.addColorStop(t,c);return gr;};
  const near=k>40;   // fine detail only where it can be seen
  if(q.style===0){   // a tower: the face, the side toward the road, floor bands and mullions, lit windows, a lobby, a setback roof, an antenna
   const inner=q.x<0?1:-1,dd=Math.min(1.2,q.w),k2=kAt(q.d+dd),cx2=xAt(q.x,q.d+dd),by2=yAt(q.d+dd),ex=cx+inner*W2,ex2=cx2+inner*q.w*k2/2;
   g.fillStyle=lin(by-Hh,by,[[0,hsl(12,30)],[1,hsl(6,30)]]);g.beginPath();g.moveTo(ex,by);g.lineTo(ex2,by2);g.lineTo(ex2,by2-q.h*k2);g.lineTo(ex,by-Hh);g.closePath();g.fill();
   g.fillStyle=lin(by-Hh,by,[[0,hsl(17,32)],[0.7,hsl(10,30)],[1,hsl(7,30)]]);g.fillRect(cx-W2,by-Hh,W2*2,Hh);
   g.fillStyle=lin(by-Hh,by-Hh+Math.min(Hh,k*0.6),[[0,hsl(45,70,0.32)],[1,hsl(45,70,0)]]);g.fillRect(cx-W2,by-Hh,W2*2,Math.min(Hh,k*0.6));
   const sb=Math.min(Hh*0.12,k*0.4),sw=W2*0.6;g.fillStyle=lin(by-Hh-sb,by-Hh,[[0,hsl(20,32)],[1,hsl(12,30)]]);g.fillRect(cx-sw,by-Hh-sb,sw*2,sb);   // the setback
   if(W2>4){const cols=Math.max(2,Math.round(q.w*4)),rows=Math.max(3,Math.round(q.h*4)),cw=W2*2/cols,rh=Hh/rows;let r=q.seed;
    if(near){g.fillStyle=hsl(4,30,0.55);for(let xx=1;xx<cols;xx++)g.fillRect(cx-W2+xx*cw-0.5,by-Hh,1,Hh*0.92);for(let yy=1;yy<rows;yy++)g.fillRect(cx-W2,by-Hh+yy*rh-0.5,W2*2,1);}
    for(let yy=0;yy<rows-1;yy++)for(let xx=0;xx<cols;xx++){r=(r*1103515245+12345)&0x7fffffff;if(r%100<26){g.fillStyle=hsl(72+(r%12),90,0.4+(r%35)/100);g.fillRect(cx-W2+xx*cw+cw*0.22,by-Hh+yy*rh+rh*0.28,cw*0.56,rh*0.42);}}
    g.fillStyle=lin(by-rh,by,[[0,hsl(70,90,0.55)],[1,hsl(60,90,0.2)]]);g.fillRect(cx-W2*0.8,by-rh*0.85,W2*1.6,rh*0.7);}   // the lit lobby
   const ah=k*0.45;g.fillStyle=hsl(24,30);g.fillRect(cx-0.6,by-Hh-sb-ah,1.2,ah);
   const blink=0.5+0.5*Math.sin(s.t*2.2+q.seed%7);g.fillStyle=hsl(80,95,0.35+blink*0.55);g.shadowColor=hsl(75,95);g.shadowBlur=6*blink;g.beginPath();g.arc(cx,by-Hh-sb-ah,Math.max(1,k*0.025),0,Math.PI*2);g.fill();g.shadowBlur=0;
  }else if(q.style===1){
   if(q.v===0){   // a saguaro: a ribbed trunk, two curved arms, light on one side
    const tw=Math.max(2,k*0.2),body=lin(by-Hh,by,[[0,hsl(30,45)],[1,hsl(14,40)]]);
    const limb=(x0:number,y0:number,dir:number,len:number,up:number)=>{g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(x0+dir*tw*1.4,y0,x0+dir*tw*1.4,y0-tw*0.6);g.lineTo(x0+dir*tw*1.4,y0-up);
     g.lineWidth=tw*0.78;g.lineCap="round";g.strokeStyle=body;g.stroke();void len;};
    limb(cx,by-Hh*0.42,-1,0,Hh*0.3);limb(cx,by-Hh*0.58,1,0,Hh*0.24);
    g.fillStyle=body;g.beginPath();g.roundRect(cx-tw/2,by-Hh,tw,Hh,tw*0.5);g.fill();
    const lit=g.createLinearGradient(cx-tw/2,0,cx+tw/2,0);lit.addColorStop(0,hsl(48,55,0.5));lit.addColorStop(0.5,hsl(40,50,0));g.fillStyle=lit;g.beginPath();g.roundRect(cx-tw/2,by-Hh,tw,Hh,tw*0.5);g.fill();
    if(near){g.strokeStyle=hsl(10,40,0.6);g.lineWidth=0.8;for(const f of [-0.22,0,0.22]){g.beginPath();g.moveTo(cx+f*tw,by-Hh+tw*0.5);g.lineTo(cx+f*tw,by-2);g.stroke();}}
    g.lineCap="butt";
   }else{   // a rock: three faceted tones
    const rw=W2*0.95,rh=Hh*0.36,tip=cx+rw*0.1;
    g.fillStyle=lin(by-rh,by,[[0,hsl(24,30)],[1,hsl(10,28)]]);g.beginPath();g.moveTo(cx-rw,by);g.lineTo(cx-rw*0.75,by-rh*0.55);g.lineTo(tip,by-rh);g.lineTo(cx+rw*0.7,by-rh*0.62);g.lineTo(cx+rw,by);g.closePath();g.fill();
    g.fillStyle=hsl(34,32,0.9);g.beginPath();g.moveTo(cx-rw*0.75,by-rh*0.55);g.lineTo(tip,by-rh);g.lineTo(cx-rw*0.05,by-rh*0.35);g.closePath();g.fill();
    g.fillStyle=hsl(8,28,0.9);g.beginPath();g.moveTo(tip,by-rh);g.lineTo(cx+rw*0.7,by-rh*0.62);g.lineTo(cx+rw,by);g.lineTo(cx+rw*0.2,by);g.closePath();g.fill();
   }
  }else{
   if(q.v===0){   // a palm: a ringed, curving trunk and feathered fronds
    const lean=(q.x<0?1:-1)*k*0.35,tx=cx+lean,ty=by-Hh*1.3,tw=Math.max(1.6,k*0.08);
    g.strokeStyle=lin(ty,by,[[0,hsl(26,35)],[1,hsl(14,32)]]);g.lineWidth=tw;g.lineCap="round";g.beginPath();g.moveTo(cx,by);g.quadraticCurveTo(cx+lean*0.1,by-Hh*0.8,tx,ty);g.stroke();
    if(near){g.strokeStyle=hsl(8,30,0.6);g.lineWidth=0.8;for(let n=1;n<10;n++){const t=n/10,x=(1-t)*(1-t)*cx+2*(1-t)*t*(cx+lean*0.1)+t*t*tx,y=(1-t)*(1-t)*by+2*(1-t)*t*(by-Hh*0.8)+t*t*ty;g.beginPath();g.moveTo(x-tw*0.5,y);g.lineTo(x+tw*0.5,y-1);g.stroke();}}
    for(let f=0;f<8;f++){const a=-Math.PI/2+(f-3.5)*0.5,L=k*(0.6+0.15*Math.cos(f*1.3)),ex=tx+Math.cos(a)*L,ey=ty+Math.sin(a)*L*0.55+L*0.4,mx=(tx+ex)/2+Math.sin(a)*L*0.15,my=(ty+ey)/2-L*0.32;
     g.strokeStyle=hsl(30,50);g.lineWidth=Math.max(1,k*0.02);g.beginPath();g.moveTo(tx,ty);g.quadraticCurveTo(mx,my,ex,ey);g.stroke();
     g.strokeStyle=hsl(36,55,0.9);g.lineWidth=Math.max(0.8,k*0.012);
     for(let n=1;n<9;n++){const t=n/9,px=(1-t)*(1-t)*tx+2*(1-t)*t*mx+t*t*ex,py=(1-t)*(1-t)*ty+2*(1-t)*t*my+t*t*ey,ll=L*0.2*(1-t*0.6);
      g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(a+1.4)*ll,py+Math.sin(a+1.4)*ll+ll*0.6);g.moveTo(px,py);g.lineTo(px+Math.cos(a-1.4)*ll,py+Math.sin(a-1.4)*ll+ll*0.6);g.stroke();}}
    g.fillStyle=hsl(18,40);for(const [ox,oy] of [[-1,0],[1,0.3],[0,0.8]] as const){g.beginPath();g.arc(tx+ox*tw*0.6,ty+tw*0.4+oy*tw*0.4,tw*0.42,0,Math.PI*2);g.fill();}
    g.lineCap="butt";
   }else{   // a bush: layered leaf clusters with a highlight
    const rw=W2*1.2,rh=Hh*0.4;
    for(const [ox,oy,r,l] of [[-0.5,0.1,0.65,14],[0.45,0.05,0.7,16],[0,-0.15,0.95,22],[-0.2,0.25,0.55,12],[0.3,0.3,0.5,13]] as const){
     const gx=cx+ox*rw,gy=by-rh*(0.55-oy*0.4),R=rh*r;g.fillStyle=lin(gy-R,gy+R,[[0,hsl(l+16,50)],[1,hsl(l,40)]]);g.beginPath();g.ellipse(gx,gy,rw*0.5*r,R,0,0,Math.PI*2);g.fill();
     g.fillStyle=hsl(l+30,55,0.35);g.beginPath();g.ellipse(gx-rw*0.12*r,gy-R*0.45,rw*0.22*r,R*0.3,-0.3,0,Math.PI*2);g.fill();}
   }
  }
  g.globalAlpha=1;
 }

 /**
  * The path ahead, as a car's driving screen shows it (owner, 2026-11-26: "like Tesla screen ... a gradient line in front of the car showing the path
  * through the lanes"): a soft ribbon from under the car into the distance, curving smoothly into the lane the car is heading for, bright near the car
  * and fading away, with fine glowing edges.
  */
 function pathLine(){
  if(s.over||s.speed<0.3)return;
  // one smooth shape (no segments, so no lines across it): strong in the level's colour near the car, clearing into the distance
  const N=36,d0=PLAYER_D+0.05,d1=PLAYER_D+5.6,half=0.4,turn=2.2;
  const xAtD=(d:number)=>{const u=Math.min(1,Math.max(0,(d-d0)/turn)),e=u*u*(3-2*u);return s.x+(s.tx-s.x)*e;};
  const L:[number,number][]=[],R:[number,number][]=[];
  for(let i=0;i<=N;i++){const d=d0+(d1-d0)*i/N,x=xAtD(d),y=yAt(d);L.push([xAt(x-half,d),y]);R.push([xAt(x+half,d),y]);}
  const yN=L[0][1],yF=L[N][1],gr=g.createLinearGradient(0,yN,0,yF);
  gr.addColorStop(0,hsl(62,95,0));gr.addColorStop(0.06,hsl(62,95,0.7));gr.addColorStop(0.45,hsl(60,95,0.42));gr.addColorStop(1,hsl(58,95,0));
  g.save();g.fillStyle=gr;g.shadowColor=hsl(62,95,0.6);g.shadowBlur=4;
  g.beginPath();g.moveTo(L[0][0],L[0][1]);for(const [x,y] of L.slice(1))g.lineTo(x,y);for(const [x,y] of R.slice().reverse())g.lineTo(x,y);g.closePath();g.fill();
  g.restore();
 }

 /** A coin: a disc in the level's colour with a bright rim, an inner ring and a facet that catches the light. */
 function coin(x:number,y:number,r:number){
  let gr=g.createLinearGradient(x-r,y-r,x+r,y+r);gr.addColorStop(0,hsl(88,95));gr.addColorStop(0.5,hsl(64,95));gr.addColorStop(1,hsl(44,90));
  g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.strokeStyle=WHITE(0.95);g.lineWidth=1.2;g.stroke();
  g.strokeStyle=WHITE(0.55);g.lineWidth=1;g.beginPath();g.arc(x,y,r*0.66,0,Math.PI*2);g.stroke();
  g.fillStyle=WHITE(0.95);g.beginPath();g.moveTo(x,y-r*0.38);g.lineTo(x+r*0.26,y);g.lineTo(x,y+r*0.38);g.lineTo(x-r*0.26,y);g.closePath();g.fill();
  gr=g.createLinearGradient(x-r,y-r,x,y);gr.addColorStop(0,WHITE(0.5));gr.addColorStop(1,WHITE(0));g.fillStyle=gr;g.beginPath();g.arc(x,y,r*0.92,Math.PI*1.05,Math.PI*1.6);g.lineTo(x,y);g.closePath();g.fill();
 }

 /** A heart for a life: filled while it lasts, an outline once it is gone. */
 function heart(x:number,y:number,r:number,full:boolean){
  g.beginPath();g.moveTo(x,y+r*0.35);g.bezierCurveTo(x,y,x-r,y-r*0.05,x-r,y+r*0.35);g.bezierCurveTo(x-r,y+r*0.8,x-r*0.3,y+r*1.05,x,y+r*1.4);
  g.bezierCurveTo(x+r*0.3,y+r*1.05,x+r,y+r*0.8,x+r,y+r*0.35);g.bezierCurveTo(x+r,y-r*0.05,x,y,x,y+r*0.35);g.closePath();
  if(full){const gr=g.createLinearGradient(0,y,0,y+r*1.4);gr.addColorStop(0,hsl(80,95,1,20));gr.addColorStop(1,hsl(55,90,1,20));g.fillStyle=gr;g.fill();}
  g.strokeStyle=WHITE(full?0.95:0.6);g.lineWidth=1.2;g.stroke();
 }

 /**
  * A tyre seen from behind, as a turning drum: curved shading top to bottom, tread blocks that roll toward the viewer (bunching at the edges, spreading
  * across the middle, the way a cylinder turns), and, when the car sits off the camera's line (`yaw`, -1 left to 1 right), a sliver of the sidewall on
  * the side the camera sees, with a rim whose spokes turn with the speed: the wheel is seen rolling, a slight 3D.
  */
 function tyre(x:number,y:number,w:number,h:number,lw:number,tread:boolean,yaw=0,outer=1){
  const r=Math.min(w,h)*0.3;
  let gr=g.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,"rgba(10,8,16,1)");gr.addColorStop(0.35,"rgba(44,38,60,1)");gr.addColorStop(0.65,"rgba(30,25,42,1)");gr.addColorStop(1,"rgba(8,6,12,1)");
  g.fillStyle=gr;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  gr=g.createLinearGradient(x,0,x+w,0);gr.addColorStop(0,"rgba(0,0,0,0.55)");gr.addColorStop(0.2,"rgba(0,0,0,0)");gr.addColorStop(0.8,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(0,0,0,0.55)");g.fillStyle=gr;g.fill();
  if(tread){g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
   const ph=(s.travel*5.5)%(Math.PI/7),cy=y+h/2;
   for(let n=-1;n<8;n++){const th=-Math.PI/2+n*Math.PI/7+ph;if(th<=-Math.PI/2||th>=Math.PI/2)continue;
    const yy=cy+Math.sin(th)*h/2,c=Math.cos(th);g.strokeStyle=hsl(60,40,0.12+c*0.28);g.lineWidth=Math.max(0.6,c*h*0.07);
    g.beginPath();g.moveTo(x+w*0.1,yy-c*h*0.03);g.lineTo(x+w*0.5,yy+c*h*0.03);g.lineTo(x+w*0.9,yy-c*h*0.03);g.stroke();}
   g.restore();}
  g.strokeStyle=hsl(72,60,0.5);g.lineWidth=lw;g.beginPath();g.roundRect(x,y,w,h,r);g.stroke();   // a faint rim, so a black tyre reads on a dark road
  // the sidewall the camera can see, and its turning rim
  const vis=-Math.sign(yaw)===outer||(yaw!==0&&outer===0)?Math.abs(yaw):0;
  if(vis>0.04){const sw=w*0.9*vis,ex=outer<0?x:x+w,cx=ex+(outer<0?-sw*0.5:sw*0.5),ry=h*0.5;
   gr=g.createLinearGradient(cx-sw,0,cx+sw,0);gr.addColorStop(0,"rgba(16,12,24,1)");gr.addColorStop(0.5,"rgba(40,34,56,1)");gr.addColorStop(1,"rgba(16,12,24,1)");
   g.fillStyle=gr;g.beginPath();g.ellipse(cx,y+ry,sw*0.5+0.5,ry,0,0,Math.PI*2);g.fill();
   const rx=sw*0.34,rr=ry*0.66;gr=g.createRadialGradient(cx,y+ry,0,cx,y+ry,rr);gr.addColorStop(0,hsl(80,40));gr.addColorStop(1,hsl(40,35));
   g.fillStyle=gr;g.beginPath();g.ellipse(cx,y+ry,rx,rr,0,0,Math.PI*2);g.fill();
   g.strokeStyle=hsl(85,60,0.8);g.lineWidth=Math.max(0.6,lw*0.8);const spin=s.travel*3;
   for(let n=0;n<5;n++){const a=spin+n*Math.PI*2/5;g.beginPath();g.moveTo(cx,y+ry);g.lineTo(cx+Math.cos(a)*rx,y+ry+Math.sin(a)*rr);g.stroke();}
   g.beginPath();g.ellipse(cx,y+ry,rx,rr,0,0,Math.PI*2);g.stroke();}
 }

 /**
  * A car ahead, seen from behind, in the same flat-vector style (owner, 2026-11-26, with a reference): a boxy saloon (or a taller SUV, a lower coupé)
  * with a tall tinted rear glass, wide tail lights with a dark band, the plate, a bumper line, one pipe, mirrors, a dark skirt over rolling tyres.
  * A flashing car pulses smoothly between the level's colour and white (owner, 2026-11-28: "make them smoothly flashing with matching color and white"),
  * just over once a second, far under the three flashes a second WCAG 2.3.1 allows.
  */
 function carRear(cx:number,by:number,k:number,car:Car){
  if(by<hz()-1)return;
  const suv=car.kind===1,coupe=car.kind===2,w=k*(suv?0.8:0.76),h=w*(suv?0.86:coupe?0.64:0.72);
  const fade=Math.min(1,(FAR-car.d)/6,(s.t-car.born)/0.3)*(car.gone!==undefined?Math.max(0,car.gone/0.5):1);g.globalAlpha=fade;
  const pulse=car.target?0.5-0.5*Math.cos((s.t-car.born)*Math.PI*2*1.1):0,FL=58+42*pulse,lw=Math.max(0.6,w*0.008),INK=hsl(86,85,0.7),X=(v:number)=>v*w,Y=(v:number)=>v*h;   // light borders in the level's colour
  g.save();g.translate(cx,by);g.lineJoin="round";
  g.save();g.scale(1,0.1);let gr=g.createRadialGradient(0,0,0,0,0,w*0.6);gr.addColorStop(0,"rgba(0,0,0,0.6)");gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.beginPath();g.arc(0,0,w*0.6,0,Math.PI*2);g.fill();g.restore();
  if(car.target){const gl=g.createRadialGradient(0,-h*0.5,0,0,-h*0.5,w*1.05);gl.addColorStop(0,hsl(66+30*pulse,95,0.3+pulse*0.25));gl.addColorStop(1,hsl(70,95,0));g.fillStyle=gl;g.fillRect(-w*1.1,-h-w*0.5,w*2.2,h+w*0.9);}
  const tw=X(0.14),th=Y(0.2);tyre(X(-0.47),-th,tw,th,lw,true);tyre(X(0.47)-tw,-th,tw,th,lw,true);
  g.fillStyle=hsl(5,30);g.beginPath();g.roundRect(X(-0.48),Y(-0.2),X(0.96),Y(0.1),Y(0.02));g.fill();   // the dark skirt over the tyres
  const tone=car.target?FL:car.cop?16:30+car.tone*16,sat=car.target?92:car.cop?18:30+car.tone*18;
  const shell=new Path2D();shell.moveTo(X(-0.47),Y(-0.16));shell.lineTo(X(-0.48),Y(-0.5));shell.quadraticCurveTo(X(-0.47),Y(-0.58),X(-0.4),Y(-0.6));shell.lineTo(X(0.4),Y(-0.6));
  shell.quadraticCurveTo(X(0.47),Y(-0.58),X(0.48),Y(-0.5));shell.lineTo(X(0.47),Y(-0.16));shell.quadraticCurveTo(X(0.45),Y(-0.12),X(0.38),Y(-0.12));shell.lineTo(X(-0.38),Y(-0.12));shell.quadraticCurveTo(X(-0.45),Y(-0.12),X(-0.47),Y(-0.16));shell.closePath();
  gr=g.createLinearGradient(0,Y(-0.6),0,Y(-0.12));gr.addColorStop(0,hsl(Math.min(100,tone+(car.target?4:0)),sat));gr.addColorStop(1,hsl(Math.max(8,tone-16),sat));g.fillStyle=gr;g.fill(shell);g.strokeStyle=car.target?WHITE(0.85):INK;g.lineWidth=lw;g.stroke(shell);
  const roof=suv?-0.98:coupe?-0.9:-0.96,rw=suv?0.36:coupe?0.26:0.31;
  const cab=new Path2D();cab.moveTo(X(-0.42),Y(-0.6));cab.lineTo(X(-rw),Y(roof));cab.quadraticCurveTo(0,Y(roof-0.03),X(rw),Y(roof));cab.lineTo(X(0.42),Y(-0.6));cab.closePath();
  gr=g.createLinearGradient(0,Y(roof),0,Y(-0.6));gr.addColorStop(0,hsl(Math.min(100,tone+6),sat));gr.addColorStop(1,hsl(tone,sat));g.fillStyle=gr;g.fill(cab);g.stroke(cab);
  const glass=new Path2D();glass.moveTo(X(-0.36),Y(-0.63));glass.lineTo(X(-rw+0.05),Y(roof+0.05));glass.quadraticCurveTo(0,Y(roof+0.025),X(rw-0.05),Y(roof+0.05));glass.lineTo(X(0.36),Y(-0.63));glass.closePath();
  gr=g.createLinearGradient(0,Y(roof),0,Y(-0.63));gr.addColorStop(0,hsl(16,35));gr.addColorStop(1,hsl(6,30));g.fillStyle=gr;g.fill(glass);g.stroke(glass);
  g.fillStyle=hsl(70,90,0.85);g.fillRect(X(-0.05),Y(roof+0.06),X(0.1),Y(0.02));
  // wide tail lights with a dark band, the plate, a bumper line
  g.shadowColor=car.target?hsl(FL,95):hsl(72,95);g.shadowBlur=Math.max(2,k*(car.target?0.16:0.07));
  for(const sx of [-1,1]){const tl=new Path2D();const o=sx*0.45,inn=sx*0.22;tl.moveTo(X(o),Y(-0.54));tl.lineTo(X(inn),Y(-0.54));tl.lineTo(X(inn+sx*-0.02),Y(-0.4));tl.lineTo(X(o),Y(-0.4));tl.closePath();
   g.fillStyle=car.target?hsl(Math.min(100,FL+12),95):hsl(74,92);g.fill(tl);g.shadowBlur=0;g.strokeStyle=INK;g.stroke(tl);g.fillStyle=hsl(6,30,0.9);g.fillRect(Math.min(X(o),X(inn)),Y(-0.485),Math.abs(X(o-inn)),Y(0.035));g.shadowBlur=Math.max(2,k*0.07);}
  g.shadowBlur=0;
  g.strokeStyle=hsl(8,40,0.7);g.lineWidth=lw*0.8;g.beginPath();g.moveTo(X(-0.45),Y(-0.3));g.lineTo(X(0.45),Y(-0.3));g.moveTo(X(-0.43),Y(-0.24));g.lineTo(X(0.43),Y(-0.24));g.stroke();
  for(const sx of [-1,1]){g.fillStyle=hsl(8,30);g.beginPath();g.ellipse(X(sx*0.53),Y(-0.62),X(0.05),Y(0.035),0,0,Math.PI*2);g.fill();g.strokeStyle=INK;g.lineWidth=lw;g.stroke();}
  g.fillStyle="rgba(4,3,10,1)";g.beginPath();g.arc(X(0.3),Y(-0.13),X(0.035),0,Math.PI*2);g.fill();g.strokeStyle=hsl(50,40,0.8);g.stroke();
  if(car.cop){   // the police: a white band across the boot, and the light bar flashing red and blue, its glow on the road around it
   g.fillStyle="rgba(255,255,255,0.88)";g.fillRect(X(-0.46),Y(-0.37),X(0.92),Y(0.06));
   const ph=Math.floor(s.t*7)%2,red=ph===0,by=Y(roof)-Y(0.1),bw=X(0.24),bh=Y(0.09);
   for(const [side,col,lit] of [[-1,"255,40,60",red],[1,"40,110,255",!red]] as const){const cx=side*bw*0.5;
    if(lit){const gl=g.createRadialGradient(cx,by,0,cx,by,w*0.9);gl.addColorStop(0,`rgba(${col},0.55)`);gl.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gl;g.fillRect(cx-w*0.9,by-w*0.9,w*1.8,w*1.8);}
    g.fillStyle=`rgba(${col},${lit?1:0.35})`;g.beginPath();g.roundRect(side<0?-bw:0,by,bw,bh,Math.min(bh,bw)*0.3);g.fill();}
   g.strokeStyle=INK;g.lineWidth=lw;g.beginPath();g.roundRect(-bw,by,bw*2,bh,Math.min(bh,bw)*0.3);g.stroke();}
  g.restore();g.globalAlpha=1;
 }

 /**
  * The player's car from behind, drawn path for path from the owner's licensed reference (2026-11-26: "use the exact same path accurate"; the owner
  * holds the licence). Coordinates are the reference's own (an 800 × 800 frame, the car 524 wide, its ground line at y 622), scaled to the car's
  * width on the road; its greys become shades of the level's colour, its lamps the level's light. The tyres roll and the nitrous leaves the pipes.
  */
 /** The player's race car; with `cop`, the same car in police colours (owner, 2026-12-14: "police car needs to be the same shape of the race car but in
  * police color style"): black with a white band and white flares, red tail lights, the light bar on the roof flashing red and blue; once shot it
  * flashes like the cars to shoot. The caller turns and fades it. */
 function player(cx:number,by:number,k:number,cop?:{target:boolean;born:number;/** Its roll (radians, about its middle). */roll?:number;/** Wrecked: the light bar dark. */wrecked?:boolean}){
  const w=k*0.96,h=w*0.62,U=w/524,b=cop?0:s.bounce*k*0.006,lw=Math.max(0.8,w*0.0048);
  const pulse=cop?.target?0.5-0.5*Math.cos((s.t-cop.born)*Math.PI*2*1.1):0,ph=Math.floor(s.t*7)%2;
  const X=(x:number)=>(x-400)*U,Y=(y:number)=>(y-622)*U,INK=cop?(cop.target?`rgba(255,255,255,${0.55+0.45*pulse})`:"rgba(255,255,255,0.5)"):hsl(88,90,0.85);   // light borders in the level's colour
  const path=(f:(q:Path2D)=>void)=>{const q=new Path2D();f(q);return q;};
  const shade=(q:Path2D,top:string,bot:string,y0:number,y1:number)=>{const gg=g.createLinearGradient(0,Y(y0),0,Y(y1));gg.addColorStop(0,top);gg.addColorStop(1,bot);g.fillStyle=gg;g.fill(q);g.strokeStyle=INK;g.lineWidth=lw;g.stroke(q);};
  const rr=(x:number,y:number,ww:number,hh:number,r:number|number[])=>path(q=>q.roundRect(X(x),Y(y),ww*U,hh*U,Array.isArray(r)?r.map(v=>v*U):r*U));
  g.save();g.translate(cx,by+b);{const r=cop?cop.roll??0:s.spinA;if(!cop)g.rotate(s.roll);if(r){g.translate(0,Y(450));g.rotate(r);g.translate(0,-Y(450));}}g.lineJoin="round";   // in a jump it rolls round its middle
  // the underglow and the ground shadow (the reference's own, an ellipse 600 wide)
  g.save();g.translate(0,Y(612));g.scale(1,0.28);let gr=g.createRadialGradient(0,0,0,0,0,w*0.8);if(cop){const col=ph?"40,110,255":"255,40,60";gr.addColorStop(0,`rgba(${col},0.42)`);gr.addColorStop(0.45,`rgba(${col},0.16)`);gr.addColorStop(1,`rgba(${col},0)`);}
  else{gr.addColorStop(0,hsl(64,95,0.45));gr.addColorStop(0.45,hsl(58,95,0.18));gr.addColorStop(1,hsl(50,90,0));}
  g.fillStyle=gr;g.beginPath();g.arc(0,0,w*0.8,0,Math.PI*2);g.fill();g.restore();
  g.save();g.translate(0,Y(622));g.scale(1,0.04);gr=g.createRadialGradient(0,0,0,0,0,300*U);gr.addColorStop(0,"rgba(0,0,0,0.85)");gr.addColorStop(0.85,"rgba(0,0,0,0.6)");gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr;g.beginPath();g.arc(0,0,300*U,0,Math.PI*2);g.fill();g.restore();
  // shot once: the glow of the cars to shoot, pulsing behind it
  if(cop?.target){const gl=g.createRadialGradient(0,Y(450),0,0,Y(450),w*1.05);gl.addColorStop(0,hsl(66+30*pulse,95,0.3+pulse*0.25));gl.addColorStop(1,hsl(70,95,0));g.fillStyle=gl;g.fillRect(-w*1.1,Y(450)-w*1.05,w*2.2,w*2.1);}
  // the tyres, under the flares, rolling
  tyre(X(132),Y(466),82*U,154*U,lw,true);tyre(X(586),Y(466),82*U,154*U,lw,true);   // the tread rolls; no sidewall sliver (it read as a stray object)
  // the body's silhouette: roof, C-pillars, the wide flares, the fender lips over the tyres
  const body=path(q=>{q.moveTo(X(246),Y(314));q.bezierCurveTo(X(320),Y(298),X(480),Y(298),X(554),Y(314));q.quadraticCurveTo(X(566),Y(317),X(569),Y(328));
   q.bezierCurveTo(X(578),Y(362),X(584),Y(384),X(594),Y(396));q.bezierCurveTo(X(622),Y(410),X(642),Y(432),X(649),Y(458));q.bezierCurveTo(X(656),Y(490),X(656),Y(540),X(648),Y(566));
   q.bezierCurveTo(X(640),Y(586),X(616),Y(596),X(590),Y(596));q.lineTo(X(210),Y(596));q.bezierCurveTo(X(184),Y(596),X(160),Y(586),X(152),Y(566));
   q.bezierCurveTo(X(144),Y(540),X(144),Y(490),X(151),Y(458));q.bezierCurveTo(X(158),Y(432),X(178),Y(410),X(206),Y(396));q.bezierCurveTo(X(216),Y(384),X(222),Y(362),X(231),Y(328));
   q.quadraticCurveTo(X(234),Y(317),X(246),Y(314));q.closePath();});
  if(cop)shade(body,cop.target?hsl(Math.min(100,62+42*pulse),92):"rgb(34,40,56)",cop.target?hsl(Math.max(8,46+42*pulse),92):"rgb(10,13,22)",296,600);else shade(body,hsl(88,40),hsl(66,38),296,600);
  // a soft shade along the flares (the reference's grey under the white)
  for(const sx of [-1,1]){const fl=path(q=>{const m=(x:number)=>sx<0?x:800-x;q.moveTo(X(m(152)),Y(470));q.quadraticCurveTo(X(m(150)),Y(540),X(m(172)),Y(584));q.lineTo(X(m(186)),Y(578));q.quadraticCurveTo(X(m(166)),Y(530),X(m(170)),Y(470));q.closePath();});
   g.fillStyle=cop?"rgba(240,244,250,0.92)":hsl(54,30,0.9);g.fill(fl);}
  // the rear window, its frame, the head rests and the third brake light
  const win=rr(250,326,300,68,14);g.fillStyle=hsl(9,22);g.fill(win);
  // the head rests, the third brake light and a glint, kept inside the glass; then the window's border drawn whole, over them
  g.save();g.clip(win);
  for(const x0 of [280,472]){const hr=path(q=>{q.moveTo(X(x0),Y(395));q.bezierCurveTo(X(x0+2),Y(372),X(x0+45),Y(372),X(x0+48),Y(395));q.closePath();});g.fillStyle=hsl(4,20);g.fill(hr);}
  g.fillStyle=hsl(4,20);g.fill(rr(377,338,46,9,4.5));
  g.strokeStyle=hsl(30,25,0.6);g.lineWidth=lw*0.8;g.beginPath();g.moveTo(X(300),Y(332));g.lineTo(X(270),Y(388));g.stroke();
  g.restore();g.strokeStyle=INK;g.lineWidth=lw;g.stroke(win);
  // the ducktail band, the tail panel, the lamps, the plate
  const duck=path(q=>{q.moveTo(X(226),Y(402));q.quadraticCurveTo(X(400),Y(398),X(574),Y(402));q.bezierCurveTo(X(584),Y(404),X(588),Y(420),X(594),Y(438));q.quadraticCurveTo(X(596),Y(444),X(586),Y(444));
   q.lineTo(X(214),Y(444));q.quadraticCurveTo(X(204),Y(444),X(206),Y(438));q.bezierCurveTo(X(212),Y(420),X(216),Y(404),X(226),Y(402));q.closePath();});
  if(cop)shade(duck,"rgb(246,248,252)","rgb(196,204,218)",392,442);else shade(duck,hsl(62,28),hsl(52,26),392,442);
  const panel=rr(193,445,414,72,[14,14,28,28]);g.fillStyle=hsl(5,22);g.fill(panel);g.strokeStyle=INK;g.lineWidth=lw;g.stroke(panel);
  g.shadowColor=cop?"rgb(255,50,60)":hsl(75,95);g.shadowBlur=Math.max(3,k*0.08);
  // full-width lights: one glowing bar right across the tail panel, a softer strip beneath it
  {const bar=g.createLinearGradient(X(208),0,X(592),0);if(cop){bar.addColorStop(0,"rgb(230,30,45)");bar.addColorStop(0.5,"rgb(255,90,90)");bar.addColorStop(1,"rgb(230,30,45)");}else{bar.addColorStop(0,hsl(70,95));bar.addColorStop(0.5,hsl(84,95));bar.addColorStop(1,hsl(70,95));}g.fillStyle=bar;g.fill(rr(208,461,384,15,7.5));}
  g.shadowBlur=Math.max(2,k*0.05);g.fillStyle=cop?"rgba(255,120,120,0.75)":hsl(48,80,0.8);g.fill(rr(212,486,376,10,5));
  g.shadowBlur=0;
  // the lower bumper and the stacked twin pipes
  const bump=path(q=>{q.moveTo(X(182),Y(517));q.lineTo(X(618),Y(517));q.quadraticCurveTo(X(627),Y(518),X(627),Y(530));q.bezierCurveTo(X(628),Y(562),X(620),Y(588),X(590),Y(596));
   q.lineTo(X(210),Y(596));q.bezierCurveTo(X(180),Y(588),X(172),Y(562),X(173),Y(530));q.quadraticCurveTo(X(173),Y(518),X(182),Y(517));q.closePath();});
  if(cop)shade(bump,"rgb(26,31,46)","rgb(11,14,22)",517,600);else shade(bump,hsl(56,26),hsl(44,24),517,600);
  for(const x0 of [250,548])for(const y0 of [562,590]){g.fillStyle="rgba(4,3,10,1)";g.beginPath();g.arc(X(x0),Y(y0),14*U,0,Math.PI*2);g.fill();g.strokeStyle=cop?"rgba(205,212,228,0.85)":hsl(76,60,0.9);g.lineWidth=lw*1.3;g.stroke();
   const inner=g.createRadialGradient(X(x0),Y(y0),0,X(x0),Y(y0),14*U);inner.addColorStop(0,cop?"rgba(255,60,60,0.3)":hsl(70,90,0.35));inner.addColorStop(0.6,cop?"rgba(255,60,60,0)":hsl(60,90,0));g.fillStyle=inner;g.fill();}   // larger pipes, a glow inside
  // the round mirrors
  // sporty mirrors: an aerodynamic teardrop housing in the body's colour on a slim curved stalk, a fine dark edge of glass, a soft highlight
  for(const sx of [-1,1]){const m=(x:number)=>sx<0?x:800-x;
   g.strokeStyle=cop?"rgb(24,28,40)":hsl(60,30);g.lineWidth=Math.max(1.2,5*U);g.lineCap="round";g.beginPath();g.moveTo(X(m(224)),Y(402));g.quadraticCurveTo(X(m(212)),Y(398),X(m(204)),Y(392));g.stroke();g.lineCap="butt";
   const hs=path(q=>{q.moveTo(X(m(208)),Y(384));q.bezierCurveTo(X(m(204)),Y(376),X(m(186)),Y(373),X(m(172)),Y(377));q.bezierCurveTo(X(m(162)),Y(380),X(m(160)),Y(392),X(m(170)),Y(396));
    q.bezierCurveTo(X(m(184)),Y(400),X(m(202)),Y(397),X(m(208)),Y(384));q.closePath();});
   const gg=g.createLinearGradient(0,Y(373),0,Y(399));if(cop){gg.addColorStop(0,"rgb(40,46,62)");gg.addColorStop(1,"rgb(14,17,26)");}else{gg.addColorStop(0,hsl(90,40));gg.addColorStop(1,hsl(62,36));}g.fillStyle=gg;g.fill(hs);g.strokeStyle=INK;g.lineWidth=lw;g.stroke(hs);
   g.strokeStyle=hsl(6,25);g.lineWidth=Math.max(0.8,2.4*U);g.beginPath();g.moveTo(X(m(172)),Y(395));g.quadraticCurveTo(X(m(188)),Y(399),X(m(203)),Y(392));g.stroke();
   g.strokeStyle=hsl(96,60,0.7);g.lineWidth=Math.max(0.6,1.4*U);g.beginPath();g.moveTo(X(m(176)),Y(379));g.quadraticCurveTo(X(m(188)),Y(376),X(m(199)),Y(380));g.stroke();}
  if(!cop)nitro(w,h);
  else{   // the light bar across the roof: red and blue in turn, each lighting the road around it
   const bw=96*U,bh=20*U,y0=Y(284);
   for(const [side,col,lit] of [[-1,"255,40,60",!cop.wrecked&&ph===0],[1,"40,110,255",!cop.wrecked&&ph===1]] as const){const x0=side<0?-bw:0,mx=side*bw*0.5;
    if(lit){const gl=g.createRadialGradient(mx,y0,0,mx,y0,w*0.9);gl.addColorStop(0,`rgba(${col},0.5)`);gl.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gl;g.fillRect(mx-w*0.9,y0-w*0.9,w*1.8,w*1.8);}
    g.fillStyle=`rgba(${col},${lit?1:0.35})`;g.beginPath();g.roundRect(x0,y0,bw,bh,bh*0.35);g.fill();}
   g.fillStyle="rgb(20,24,34)";g.fillRect(-bw*0.85,y0+bh,bw*1.7,10*U);
   g.strokeStyle=INK;g.lineWidth=lw;g.beginPath();g.roundRect(-bw,y0,bw*2,bh,bh*0.35);g.stroke();}
  g.restore();
 }

 /**
  * The nitrous flames: from each pipe toward the viewer, a white-hot core through the level's colour to a shifted-hue tip in a soft halo, added
  * light; longer and wider with the speed (perspective), a smooth flicker, a burst on a level.
  */
 function nitro(w:number,h:number){
  const sp=Math.min(1,s.speed/22);if(sp<0.02)return;
  g.save();g.globalCompositeOperation="lighter";
  for(const [i,px] of [[0,-w*0.2863],[1,w*0.2824]] as const){
   const fl=0.5+0.25*Math.sin(s.t*31+i*1.7)+0.25*Math.sin(s.t*53+i);   // two waves, so it breathes, never strobes
   // it comes toward the screen: longer with the speed and the boost, and wider as it nears the viewer (perspective)
   const L=h*(0.7+sp*1.5+s.boost*1.4)*(0.9+0.1*fl),r0=w*13/524,r1=w*(0.075+sp*0.05+s.boost*0.05),y0=-w*60/524,x1=px*(1.15+sp*0.3);   // out of the upper hole of each pair, as wide as the hole
   const halo=g.createRadialGradient(px,y0+L*0.35,0,px,y0+L*0.35,L*0.7);halo.addColorStop(0,hsl(70,95,0.28));halo.addColorStop(1,hsl(60,95,0));
   g.fillStyle=halo;g.beginPath();g.ellipse(px,y0+L*0.35,r1*2.4,L*0.7,0,0,Math.PI*2);g.fill();
   for(const [rk,lk,core] of [[1.35,1,false],[0.8,0.85,false],[0.34,0.62,true]] as const){
    const len=L*lk,gr=g.createLinearGradient(0,y0,0,y0+len);
    if(core){gr.addColorStop(0,WHITE(1));gr.addColorStop(0.5,WHITE(0.55));gr.addColorStop(1,WHITE(0));}
    else{gr.addColorStop(0,hsl(84,98,rk>1?0.55:0.9));gr.addColorStop(0.4,hsl(64,98,rk>1?0.32:0.6));gr.addColorStop(0.75,hsl(58,95,rk>1?0.16:0.32,55));gr.addColorStop(1,hsl(50,95,0,55));}
    g.fillStyle=gr;g.beginPath();g.moveTo(px-r0*rk,y0);
    g.bezierCurveTo(px-r1*rk,y0+len*0.35,x1-r1*rk*0.8,y0+len*0.75,x1,y0+len);g.bezierCurveTo(x1+r1*rk*0.8,y0+len*0.75,px+r1*rk,y0+len*0.35,px+r0*rk,y0);g.closePath();g.fill();
   }
  }
  g.restore();
 }

 /** The speedometer's top speed (km/h): the car's full speed sits just under it. */
 const GAUGE_MAX=280;
 const kmh=()=>s.speed*12;

 function hud(){
  const dt=s.dt||0.016;
  // smooth counters: the score rolls up to its value, the speed reading follows the car, the needle swings on a damped spring
  s.shownScore+=(s.score-s.shownScore)*Math.min(1,dt*7);if(Math.abs(s.score-s.shownScore)<0.5)s.shownScore=s.score;
  s.shownKmh+=(kmh()-s.shownKmh)*Math.min(1,dt*6);
  s.gaugeMax+=(Math.max(GAUGE_MAX,kmh()*1.15)-s.gaugeMax)*Math.min(1,dt*1.5);   // no top speed: past 280 the scale widens smoothly ahead of the needle
  const want=Math.min(1,kmh()/s.gaugeMax),acc=90*(want-s.needle)-13*s.needleV;s.needleV+=acc*dt;s.needle=Math.max(0,Math.min(1.02,s.needle+s.needleV*dt));
  {const a=-120*s.bump-14*s.bumpV;s.bumpV+=a*dt;s.bump+=s.bumpV*dt;if(Math.abs(s.bump)<0.001&&Math.abs(s.bumpV)<0.01){s.bump=0;s.bumpV=0;}}   // the score's bump settles on a spring
  g.setTransform(dpr,0,0,dpr,0,0);g.textAlign="left";g.textBaseline="top";
  g.shadowColor="rgba(0,0,0,0.6)";g.shadowBlur=6;
  // the score, top left, with a small bump when it grows; one quiet line under it: the level and its multiplier, and the hearts
  // a coin, the score, and the multiplier at the same size in the level's colour
  coin(25,24,10);
  const sc=1+Math.max(-0.04,s.bump)*0.12,st=scoreText(s.shownScore);g.save();g.translate(42,12);g.scale(sc,sc);
  g.font="700 24px "+NUM;g.fillStyle=WHITE(1);g.fillText(st,0,0);const sw=g.measureText(st).width;
  g.strokeStyle=WHITE(0.3);g.lineWidth=1;g.beginPath();g.moveTo(sw+10.5,3);g.lineTo(sw+10.5,21);g.stroke();   // a fine divider
  const ma=s.t-s.multAt,mp=ma<0.6?1+0.35*Math.sin(Math.PI*Math.min(1,ma/0.6))*(1-ma/0.6):1;
  g.save();g.translate(sw+20,12);g.scale(mp,mp);g.translate(0,-12);g.fillStyle=hsl(85,95);g.fillText(multiplierOf(s.level)+"×",0,0);g.restore();g.restore();
  g.shadowBlur=4;g.font="600 10px "+opts.font;g.fillStyle=hsl(85,90,0.85);const lv=opts.labels.lvl(s.level).toUpperCase();g.fillText(lv,14,42);
  const lx=14+g.measureText(lv).width+12,la=s.t-s.lostAt;
  for(let i=0;i<LIVES;i++){heart(lx+8+i*21,38,8,i<s.lives);
   if(i===s.lives&&la<0.5){const u=ease3(la/0.5);g.save();g.globalAlpha=1-u;g.translate(lx+8+i*21,44);g.scale(1+u*0.8,1+u*0.8);g.translate(-(lx+8+i*21),-44);heart(lx+8+i*21,38,8,true);g.restore();}}
  const livesY=54;
  g.shadowBlur=0;
  gauge(livesY+22);
  if(s.banner){const age=(s.banner.max??1.6)-s.banner.life,inn=easeIO(Math.min(1,age/0.35)),out=easeIO(Math.min(1,s.banner.life/0.45)),a=Math.min(inn,out);
   g.globalAlpha=Math.max(0,a);g.textAlign="center";g.textBaseline="top";
   g.font="800 20px "+opts.font;g.fillStyle=WHITE(1);g.shadowColor=hsl(65,95);g.shadowBlur=14;g.fillText(s.banner.text,W/2,H*0.42+(1-inn)*10-(1-out)*6);g.shadowBlur=0;g.globalAlpha=1;}
 }

 /**
  * The speedometer, top left under the score (owner, 2026-11-26: "more minimalistic modern"): a thin 240° arc that fills in the level's colour, a slim
  * needle on a damped spring with a small hub, and the speed counting in the arc's open bottom. No face, no numbered ticks.
  */
 function gauge(top:number){
  const R=Math.max(22,Math.min(30,Math.min(W,H)*0.062)),cx=14+R,cy=top+R;
  const a0=Math.PI*0.75,span=Math.PI*1.5,at=(f:number)=>a0+span*f;
  g.save();g.lineCap="round";
  g.lineWidth=2.5;g.strokeStyle=WHITE(0.1);g.beginPath();g.arc(cx,cy,R,at(0),at(1));g.stroke();
  const f=Math.max(0.002,Math.min(1,s.needle));
  const cg=typeof g.createConicGradient==="function"?g.createConicGradient(a0,cx,cy):null;
  if(cg){cg.addColorStop(0,hsl(48,85));cg.addColorStop(0.75,hsl(78,95,1,30));cg.addColorStop(1,hsl(48,85));}
  g.strokeStyle=cg??hsl(62,95);g.shadowColor=hsl(65,95);g.shadowBlur=8;g.beginPath();g.arc(cx,cy,R,at(0),at(f));g.stroke();g.shadowBlur=0;
  const na=at(Math.min(1.02,s.needle));
  g.strokeStyle=WHITE(0.95);g.lineWidth=1.5;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(na)*R*0.78,cy+Math.sin(na)*R*0.78);g.stroke();
  g.fillStyle=WHITE(1);g.beginPath();g.arc(cx,cy,2.4,0,Math.PI*2);g.fill();
  g.textAlign="center";g.textBaseline="alphabetic";g.shadowColor="rgba(0,0,0,0.6)";g.shadowBlur=6;
  g.font="700 "+Math.round(R*0.82)+"px "+NUM;g.fillStyle=WHITE(1);g.fillText(String(Math.round(s.shownKmh)),cx,cy+R*0.98);
  g.font="600 "+Math.max(8,Math.round(R*0.3))+"px "+opts.font;g.fillStyle=hsl(85,90,0.7);g.fillText(opts.labels.kmh,cx,cy+R*1.36);
  g.shadowBlur=0;g.restore();
 }

 const start=()=>{if(stopped){stopped=false;last=performance.now();raf=requestAnimationFrame(tick);}};
 return {
  setActive(v:boolean){active=v;if(v)start();},
  /** The start screen's idle engine (see `idle`); off: the car settles and the loop rests. */
  setIdle(v:boolean){idle=v;if(v)start();},
  setSteer(v:number|null){steer=v;pointer=null;},
  /** Steer by the mouse: its place across and down the view, 0..1 each; the car takes the lane drawn under it, at that depth of the road. */
  setPointer(u:number,v=1){pointer=Math.max(0,Math.min(1,u));pointerV=Math.max(0,Math.min(1,v));},
  /** The lean, -1..1 each way (mouse position or the phone's tilt); eased in the engine, the dashboard never leans. */
  setTilt(x:number,y:number){tilt.x=Math.max(-1,Math.min(1,x));tilt.y=Math.max(-1,Math.min(1,y));},
  shoot(){shots++;},
  /** Held: a bolt every RIFLE_GAP until released. */
  setFiring(v:boolean){firing=v;},
  /** A jump with a full roll, from the road only. */
  jump(){if(active&&!s.over&&s.crash<=0&&s.jumpT<0){s.jumpT=0;snd()?.lane(0.3);}},
  restart(){const o=s;s=fresh();s.hue=o.hue;s.camX=o.camX;s.travel=o.travel;s.speed=o.speed;s.shownKmh=o.shownKmh;s.needle=o.needle;s.gaugeMax=o.gaugeMax;shotsSeen=shots;start();},   // the road, colour and camera carry on
  /** The scene's hue now (degrees), for the pieces drawn outside the canvas (Game over) to match. */
  hue(){return s.hue;},
  /** Draws one still frame (the road at rest), so the card is never blank before it plays. */
  still(){if(size())draw();},
  destroy(){cancelAnimationFrame(raf);stopped=true;},
 };
}
