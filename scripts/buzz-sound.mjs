// Whoush's own buzz alerts, synthesized sample by sample (no recorded or borrowed audio). 44.1 kHz, 16-bit mono WAV.
// Usage: node scripts/buzz-sound.mjs <folder>  → buzz-D.wav, buzz-E.wav, buzz-F.wav; public/sounds/buzz.wav is the chosen one.
// Smooth, not electrical (owner, 2026-11-08): sine and bell tones only (no square waves), soft envelopes, gentle wobble, and a small room around them.
import {writeFileSync} from "node:fs";
const SR=44100,out=process.argv[2];
const TAU=2*Math.PI;

function wav(f){
 const n=f.length,b=Buffer.alloc(44+n*2);
 b.write("RIFF",0);b.writeUInt32LE(36+n*2,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*2,40);
 let peak=0;for(const x of f)peak=Math.max(peak,Math.abs(x));
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.tanh(f[i]/peak*1.1)/Math.tanh(1.1)*0.8*32767),44+i*2);
 return b;
}
/** A small, soft room (four combs and two all-passes), mixed under the dry sound. */
function room(dry,mix=0.22){
 const combs=[1116,1188,1277,1356].map(d=>({d,buf:new Float32Array(d),i:0,lp:0})),aps=[556,441].map(d=>({d,buf:new Float32Array(d),i:0}));
 const tail=Math.round(SR*0.6),o=new Float32Array(dry.length+tail);
 for(let n=0;n<o.length;n++){
  const x=n<dry.length?dry[n]:0;let y=0;
  for(const c of combs){const v=c.buf[c.i];c.lp=v*0.6+c.lp*0.4;c.buf[c.i]=x+c.lp*0.78;c.i=(c.i+1)%c.d;y+=v;}
  y/=combs.length;
  for(const a of aps){const v=a.buf[a.i];const w=y+v*0.5;a.buf[a.i]=w;y=v-w*0.5;a.i=(a.i+1)%a.d;}
  o[n]=x*(1-mix)+y*mix;
 }
 return o;
}
const env=(t,a,decay)=>t<0?0:t<a?Math.sin(t/a*Math.PI/2):Math.exp(-(t-a)/decay);
function render(len,fn){const f=new Float32Array(Math.round(SR*len));for(let i=0;i<f.length;i++)f[i]=fn(i/SR);return f;}
/** A bell-like tone (two-operator FM): bright at the strike, mellow as it rings. */
function bell(t,f,{ratio=2.01,index=2.2,decay=0.35,a=0.004}={}){
 if(t<0)return 0;const e=env(t,a,decay),idx=index*Math.exp(-t/(decay*0.5));
 return Math.sin(TAU*f*t+idx*Math.sin(TAU*f*ratio*t))*e;
}

// D: «دینگ-دینگ-دینگ»: a small desk bell rung three times fast, a little wobble, warm room.
const D=room(render(0.9,t=>[0,0.11,0.22].reduce((s,at,k)=>s+bell(t-at,[1175,1175,1397][k],{ratio:2.76,index:1.6,decay:0.28})*(k===2?1:0.8),0)*(1+0.12*Math.sin(TAU*6*t))));
// E: «تُک-تُک!»: two soft wooden knocks (like a marimba), the second higher: someone knocking on the screen.
const marimba=(t,f)=>t<0?0:(Math.sin(TAU*f*t)+0.35*Math.sin(TAU*f*4*t)*Math.exp(-t/0.03)+0.15*Math.sin(TAU*f*10*t)*Math.exp(-t/0.01))*env(t,0.003,0.16);
const E=room(render(0.7,t=>marimba(t,523)+marimba(t-0.16,784)*1.1),0.18);
// F: «وووِپ-دینگ»: a smooth wobbling hum that rises (a gentle buzz, no rattle), then a clear bell on top.
const F=room(render(1.0,t=>{
 const hum=t<0.42?Math.sin(TAU*(300+260*Math.pow(t/0.42,1.4))*t+2.2*Math.sin(TAU*9*t))*(0.65+0.35*Math.sin(TAU*18*t))*Math.sin(Math.min(1,t/0.05)*Math.PI/2)*Math.min(1,(0.42-t)/0.08):0;
 return hum*0.6+bell(t-0.4,1319,{ratio:2.0,index:1.2,decay:0.3})*0.9;
}));
for(const [n,f] of [["D",D],["E",E],["F",F]])writeFileSync(out+"/buzz-"+n+".wav",wav(f));
console.log("ok");
