/**
 * The waiting game's sound (owner, 2026-11-26: "nice sound effects ... the voice of car consistent with speed and changing lanes, ambient music, sound
 * effects for points and events and game over and level up, but all sounds satisfying not annoying, modern cyber style ambient, relaxing"). Everything
 * is synthesised live with Web Audio: no files, nothing to download. A warm engine whose pitch and brightness follow the speed; a soft whoosh that
 * pans to the lane taken; a slow ambient bed (pads, a gentle arpeggio through an echo, a low bass) in A minor that opens up as the levels rise; a chime
 * for points that rises with the multiplier; a shimmer for a level; a soft low thud for a lost life; a falling phrase for game over; a tiny tick for a
 * shot. Quiet by design. Browsers only allow sound after a click, so it starts on the first shot; muting is one press and remembered.
 */
type Ctx=AudioContext;
const A4=440,midi=(n:number)=>A4*Math.pow(2,(n-69)/12);
/** Am9, Fmaj7, Cmaj7, Em7: two bars each, slow, open and a little wistful (the cyber-ambient bed). */
const CHORDS=[[57,60,64,67,71],[53,57,60,64,69],[48,55,59,64,67],[52,55,59,62,67]];
const BPM=76,BEAT=60/BPM,BAR=BEAT*4;

export type GameSound=ReturnType<typeof createGameSound>;

export function createGameSound(){
 let ctx:Ctx|null=null,master:GainNode,music:GainNode,sfx:GainNode,echo:DelayNode,verb:ConvolverNode,noise:AudioBuffer;
 let eng:{a:OscillatorNode;b:OscillatorNode;f:BiquadFilterNode;g:GainNode;rumble:GainNode}|null=null;
 let muted=false,active=false,level=1,timer=0,nextBar=0,bar=0,nextStep=0,step=0;
 try{muted=localStorage.getItem("qooler-game-sound")==="off";}catch{ /* private mode: sound on */ }

 const build=()=>{
  const AC=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!AC)return false;
  ctx=new AC();const c=ctx;
  master=c.createGain();master.gain.value=0;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;master.connect(comp).connect(c.destination);
  music=c.createGain();music.gain.value=0.22;music.connect(master);
  sfx=c.createGain();sfx.gain.value=0.5;sfx.connect(master);
  // a soft hall, made once from decaying noise, and a dotted-eighth echo
  verb=c.createConvolver();const len=Math.round(c.sampleRate*2.6),ir=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
  verb.buffer=ir;const vg=c.createGain();vg.gain.value=0.5;verb.connect(vg).connect(master);
  echo=c.createDelay(1);echo.delayTime.value=BEAT*0.75;const fb=c.createGain();fb.gain.value=0.34;const el=c.createBiquadFilter();el.type="lowpass";el.frequency.value=2400;
  echo.connect(el).connect(fb).connect(echo);el.connect(verb);el.connect(music);
  noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const nd=noise.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  // the engine: two saws a fifth apart through a low-pass, and a road rumble
  const a=c.createOscillator(),b=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
  a.type="sawtooth";b.type="sawtooth";b.detune.value=702;f.type="lowpass";f.Q.value=2;g.gain.value=0;
  a.connect(f);b.connect(f);f.connect(g).connect(master);a.start();b.start();
  const n=c.createBufferSource();n.buffer=noise;n.loop=true;const nf=c.createBiquadFilter();nf.type="lowpass";nf.frequency.value=180;const rumble=c.createGain();rumble.gain.value=0;
  n.connect(nf).connect(rumble).connect(master);n.start();
  eng={a,b,f,g,rumble};
  nextBar=c.currentTime+0.1;nextStep=nextBar;
  timer=window.setInterval(schedule,60);
  return true;
 };

 /** A pad voice: a detuned pair through a slow filter, swelling in and out. */
 const pad=(freq:number,t:number,dur:number,bright:number)=>{const c=ctx!;const f=c.createBiquadFilter();f.type="lowpass";f.Q.value=0.8;
  // the filter drifts slowly open and closed over the chord, the way an analogue pad breathes
  f.frequency.setValueAtTime(420+bright*500,t);f.frequency.linearRampToValueAtTime(1100+bright*700,t+dur*0.55);f.frequency.linearRampToValueAtTime(520+bright*500,t+dur+0.4);
  const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.026,t+2.2);g.gain.setValueAtTime(0.026,t+dur-1.6);g.gain.linearRampToValueAtTime(0,t+dur+0.9);
  for(const dt of [-11,0,11]){const o=c.createOscillator();o.type=dt?"sawtooth":"triangle";o.frequency.value=freq;o.detune.value=dt;o.connect(f);o.start(t);o.stop(t+dur+1);}
  f.connect(g);g.connect(music);g.connect(verb);};
 /** A low drone under it all, gliding to each chord's root. */
 let drone:{o:OscillatorNode;g:GainNode}|null=null;
 const droneTo=(freq:number,t:number)=>{const c=ctx!;if(!drone){const o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.value=freq;g.gain.value=0;o.connect(g).connect(music);o.start();drone={o,g};}
  drone.o.frequency.setTargetAtTime(freq,t,0.6);drone.g.gain.setTargetAtTime(0.07,t,1.5);};
 /** A soft breath of filtered noise swelling and fading, every few bars. */
 const breath=(t:number)=>{const c=ctx!;const src=c.createBufferSource();src.buffer=noise;src.loop=true;const f=c.createBiquadFilter();f.type="bandpass";f.Q.value=0.7;
  f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(1400,t+3);f.frequency.linearRampToValueAtTime(700,t+6);
  const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.022,t+3);g.gain.linearRampToValueAtTime(0,t+6.5);src.connect(f).connect(g);g.connect(verb);g.connect(music);src.start(t);src.stop(t+7);};
 /** A soft pluck, into the echo. */
 const pluck=(freq:number,t:number,vol:number,dest?:AudioNode)=>{const c=ctx!;const o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),g2=c.createGain();
  o.type="sine";o.frequency.value=freq;o2.type="sine";o2.frequency.value=freq*2.005;g2.gain.value=0.18;   // a glassy second partial
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+0.9);
  o.connect(g);o2.connect(g2).connect(g);g.connect(dest??echo);g.connect(music);o.start(t);o2.start(t);o.stop(t+0.95);o2.stop(t+0.95);};
 const bass=(freq:number,t:number,dur:number)=>{const c=ctx!;const o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.value=freq;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.1,t+0.3);g.gain.setTargetAtTime(0.0001,t+dur*0.6,dur*0.3);o.connect(g).connect(music);o.start(t);o.stop(t+dur+0.4);};
 const tick=(t:number,vol:number)=>{const c=ctx!;const src=c.createBufferSource();src.buffer=noise;const f=c.createBiquadFilter();f.type="highpass";f.frequency.value=7000;
  const g=c.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.05);src.connect(f).connect(g).connect(music);src.start(t,Math.random()*0.5,0.06);};

 /** The ambient bed, scheduled a little ahead: a chord every two bars, an eighth-note arpeggio, a bass on each bar; a soft hat from level 3. */
 function schedule(){
  const c=ctx;if(!c||!active)return;const ahead=c.currentTime+0.25;
  while(nextBar<ahead){const ch=CHORDS[Math.floor(bar/2)%CHORDS.length];
   if(bar%2===0){for(const n of ch.slice(0,4))pad(midi(n),nextBar,BAR*2,Math.min(1,(level-1)/5));droneTo(midi(ch[0]-24),nextBar);}
   if(bar%4===1)breath(nextBar);
   bass(midi(ch[0]-24),nextBar,BAR);bar++;nextBar+=BAR;}
  while(nextStep<ahead){const ch=CHORDS[Math.floor(step/16)%CHORDS.length],tones=[...ch,ch[1]+12,ch[2]+12];
   const pattern=[0,2,4,1,3,5,2,6];if(step%4===0||(level>=2&&step%2===0)||level>=4)pluck(midi(tones[pattern[step%8]%tones.length]+12),nextStep,0.034);
   if(level>=3&&step%2===1)tick(nextStep,0.025);step++;nextStep+=BEAT/2;}
 }

 const fadeTo=(v:number,s=0.4)=>{if(ctx)master.gain.setTargetAtTime(v,ctx.currentTime,s/3);};
 const now=()=>ctx!.currentTime;
 return {
  /** On the first shot (a click or a tap, which browsers require before sound). */
  start(){if(!ctx&&!build())return;void ctx!.resume();if(active&&!muted)fadeTo(0.9);},
  setActive(on:boolean){active=on;if(!ctx)return;if(on&&!muted){void ctx.resume();nextBar=Math.max(nextBar,now()+0.05);nextStep=Math.max(nextStep,now()+0.05);fadeTo(0.9);}else fadeTo(0,0.6);},
  get muted(){return muted;},
  setMuted(m:boolean){muted=m;try{localStorage.setItem("qooler-game-sound",m?"off":"on");}catch{ /* not kept */ }if(ctx)fadeTo(m||!active?0:0.9,0.3);},
  /** Every frame: the engine follows the speed (km/h). */
  frame(kmh:number){if(!eng||!ctx)return;const t=now(),f=36+kmh*0.3;eng.a.frequency.setTargetAtTime(f,t,0.08);eng.b.frequency.setTargetAtTime(f,t,0.08);
   eng.f.frequency.setTargetAtTime(240+kmh*9,t,0.1);eng.g.gain.setTargetAtTime(kmh>1?0.028+kmh/264*0.03:0,t,0.15);eng.rumble.gain.setTargetAtTime(Math.min(0.08,kmh/264*0.08),t,0.2);},
  /** A lane change: a soft whoosh that pans to where the car goes. */
  lane(dir:number){if(!ctx||muted)return;const t=now(),src=ctx.createBufferSource();src.buffer=noise;const f=ctx.createBiquadFilter();f.type="bandpass";f.Q.value=1.2;
   f.frequency.setValueAtTime(500,t);f.frequency.exponentialRampToValueAtTime(1800,t+0.22);const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.09,t+0.06);g.gain.exponentialRampToValueAtTime(0.0001,t+0.3);
   const p=ctx.createStereoPanner();p.pan.value=Math.max(-0.8,Math.min(0.8,dir*0.6));src.connect(f).connect(g).connect(p).connect(sfx);src.start(t,Math.random()*0.5,0.32);},
  shot(){if(!ctx||muted)return;const t=now(),o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(1300,t);o.frequency.exponentialRampToValueAtTime(620,t+0.07);
   g.gain.setValueAtTime(0.05,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.08);o.connect(g).connect(sfx);o.start(t);o.stop(t+0.1);},
  /** Points: a bright two-note chime, a step higher for each multiplier. */
  points(mult:number){if(!ctx||muted)return;const t=now(),base=76+Math.min(6,mult-1)*2;pluck(midi(base),t,0.12,verb);pluck(midi(base+7),t+0.07,0.1,verb);pluck(midi(base+12),t+0.14,0.06,verb);},
  /** A level: a gear change in the engine and a rising shimmer. */
  level(l:number){level=l;if(!ctx||muted)return;const t=now();[0,4,7,11,14].forEach((n,i)=>pluck(midi(69+n+(l-1)%3*2),t+i*0.07,0.07,verb));
   if(eng){eng.a.frequency.setTargetAtTime(eng.a.frequency.value*0.72,t,0.03);eng.b.frequency.setTargetAtTime(eng.b.frequency.value*0.72,t,0.03);}},
  /** A lost life: a soft low thud and a falling breath of noise, never harsh. */
  crash(){if(!ctx||muted)return;const t=now(),o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(45,t+0.4);
   g.gain.setValueAtTime(0.32,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.55);o.connect(g).connect(sfx);o.start(t);o.stop(t+0.6);
   const src=ctx.createBufferSource();src.buffer=noise;const f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.setValueAtTime(2200,t);f.frequency.exponentialRampToValueAtTime(200,t+0.6);
   const ng=ctx.createGain();ng.gain.setValueAtTime(0.12,t);ng.gain.exponentialRampToValueAtTime(0.0001,t+0.7);src.connect(f).connect(ng).connect(sfx);src.start(t,0,0.75);},
  /** Game over: a gentle falling phrase; the bed calms. */
  over(){level=1;if(!ctx||muted)return;const t=now();[76,72,69,64].forEach((n,i)=>pluck(midi(n),t+0.15+i*0.22,0.09,verb));},
  destroy(){window.clearInterval(timer);if(ctx){const c=ctx;master.gain.setTargetAtTime(0,c.currentTime,0.05);window.setTimeout(()=>void c.close(),300);}ctx=null;eng=null;},
 };
}
