"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {Mic,Play} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {BuildLive,LiveCanvas,CanvasHandover,useCanvasView} from "@/components/qd/live-canvas";
import {emptyCanvas,seedCanvas} from "@/lib/qd/canvas";
import {PilotSet} from "@/components/qd/pilot-card";
import {ReplyText} from "@/components/qd/message-text";
import {StepDetails} from "@/components/qd/type-out";
import {SitePreviewCard} from "@/components/qd/preview-card";
import {LiveVoiceBubble,VoiceBarControls,useVoiceBar} from "@/components/qd/voice-bar";
import type {SpeechResultLike} from "@/lib/qd/speech";
import {designLive,allSteps,applyEvent,currentCards,currentStage,currentSteps,doneStages,emptyTurn,turnNext,type TurnState} from "@/lib/qd/stages";
import {PausedHeader,WidgetCard,WidgetView,type WidgetContext} from "@/components/qd/widgets";
import {FlipList} from "@/components/qd/flip-list";
import {CaptionBar} from "@/components/qd/live-caption";
import {pointingLabel,resolveWidget,type Target,type WidgetSpec} from "@/lib/qd/widgets";
import {cardsFromLog,ordered} from "@/lib/qd/workcards";
import type {JobEvent} from "@/lib/qd/api";
import {SAMPLE_BUILD_STEPS,SAMPLE_CANVAS_SCRIPT,SAMPLE_MORE_SCRIPT,SAMPLE_PROJECT,SAMPLE_SITE} from "@/lib/qd/sample-data";
import {S} from "@/lib/qd/strings";
import {CommentsProvider,type CommentsApi} from "@/components/qd/comments";
import {applyCommentEvent,commentSpoken,localComment,type CommentItem} from "@/lib/qd/comments";

/**
 * Comments on the replays: pinned on the artboards and previews exactly as in the chat, against a stand-in studio that queues each one, applies it a few
 * seconds later and marks it done, so every pin state can be seen. Nothing is sent anywhere.
 */
function useDemoComments():{api:CommentsApi;said:string}{
 const [items,setItems]=useState<CommentItem[]>([]),[said,setSaid]=useState("");
 const api=useMemo<CommentsApi>(()=>({items,add:(text,target)=>{
  const c={...localComment(text,target,Date.now()/1000),local:false};c.id="demo-"+c.id;
  setItems(cs=>[...cs,c]);setSaid(commentSpoken("queued"));
  window.setTimeout(()=>{setItems(cs=>applyCommentEvent(cs,{type:"comment",id:c.id,status:"applying"}));setSaid(commentSpoken("applying"));},2500);
  window.setTimeout(()=>{setItems(cs=>applyCommentEvent(cs,{type:"comment",id:c.id,status:"done"}));setSaid(commentSpoken("done"));},7000);
 }}),[items]);
 return {api,said};
}

/**
 * /dev/cards: the Live Canvas replaying a realistic pilot job from fixtures (lib/sample-data.ts SAMPLE_CANVAS_SCRIPT), through the same reducer as the
 * chat, ending in the handover to the real PilotSet. Replay starts it again; nothing talks to the studio.
 */
export function CanvasReplay(){
 const demo=useDemoComments();
 const [t,setT]=useState<TurnState>(emptyTurn()),[run,setRun]=useState(0),[phase,setPhase]=useState<"new"|"more">("new"),timer=useRef(0);
 const view=useCanvasView(t.canvas);
 useEffect(()=>{
  if(!run)return;
  let i=0,script=SAMPLE_CANVAS_SCRIPT,state:TurnState={...emptyTurn(),canvas:emptyCanvas("foundation")};
  queueMicrotask(()=>{setPhase("new");setT(state);});
  const next=()=>{
   if(i>=script.length){
    if(script===SAMPLE_MORE_SCRIPT)return;
    // After a pause on the cards: "One more direction" adds C to the same set.
    timer.current=window.setTimeout(()=>{script=SAMPLE_MORE_SCRIPT;i=0;state={...emptyTurn(),canvas:seedCanvas("foundation",state.pilots?.cards??[])};setPhase("more");setT(state);next();},3500);
    return;
   }
   const [wait,e]=script[i++];
   timer.current=window.setTimeout(()=>{state=applyEvent(state,e);setT(state);next();},wait);
  };
  next();
  return()=>window.clearTimeout(timer.current);
 },[run]);
 const details=<StepDetails done={doneStages(t,true)} current={currentStage(t)} steps={currentSteps(t)} cards={currentCards(t)}/>;
 return <CommentsProvider value={demo.api}><p className="sr-only" aria-live="polite">{demo.said}</p><div className="flex flex-col gap-4" data-phase={phase}>
  <Button type="button" variant="outline" onClick={()=>setRun(n=>n+1)} className="self-start" data-replay=""><Icon icon={Play} aria-hidden="true"/>{S.canvas.replay}</Button>
  {t.pilots&&t.canvas
   ?<CanvasHandover canvas={view??t.canvas}><div className="flex flex-col gap-3">{t.result&&<ReplyText text={t.result.text}/>}<PilotSet pilots={t.pilots.cards} added={t.pilots.added} waiting/></div></CanvasHandover>
   :t.canvas?<LiveCanvas opened={designLive(t)} activity={t.activity??0} canvas={t.canvas} view={view} media={t.media} pipeline={t.pipeline} checks={t.checks} caption={t.caption??null} prevCaption={t.prevCaption} next={turnNext(t)} details={details}/>
   :run?<p className="type-body-sm text-fg-secondary">{t.caption?.text??S.stages.live.reading}</p>:null}
 </div></CommentsProvider>;
}

/**
 * A build replay: the real site written file by file (the order of a real alee-me build), as the build canvas shows it: Mobile, Tablet and Desktop
 * artboards reloading, Qooler's cursor on what changed, the build card's files and caption, then the check with its seconds, then done.
 */
export function BuildReplay(){
 const demo=useDemoComments();
 const [n,setN]=useState(1);
 useEffect(()=>{const id=window.setInterval(()=>setN(x=>x>=SAMPLE_BUILD_STEPS.length+3?1:x+1),2600);return()=>window.clearInterval(id);},[]);
 const k=Math.min(n,SAMPLE_BUILD_STEPS.length),steps=SAMPLE_BUILD_STEPS.slice(0,k).map(b=>b.step);
 const stage=n<=SAMPLE_BUILD_STEPS.length?"building":n<=SAMPLE_BUILD_STEPS.length+2?"checking":"done";
 return <CommentsProvider value={demo.api}><p className="sr-only" aria-live="polite">{demo.said}</p>
  <BuildLive caption={{text:SAMPLE_BUILD_STEPS[k-1].say,seq:k}} next={k<SAMPLE_BUILD_STEPS.length?"Next: "+SAMPLE_BUILD_STEPS[k].say.replace(/\.$/,""):null} prevCaption={k>1?SAMPLE_BUILD_STEPS[k-2].say:undefined} typing site={SAMPLE_SITE} title={SAMPLE_PROJECT} version={k} writes={k} steps={steps} stage={stage} ended={stage==="done"}/></CommentsProvider>;
}

/**
 * The Voice bar replay: a scripted recogniser says two sentences with a pause between them, through the same hook as the chat; each pause sends its
 * bubble (shown here as sent lines), and Stop ends it.
 */
export function VoiceBarDemo(){
 const [sent,setSent]=useState<string[]>([]);
 const script=useMemo(()=>()=>{
  const lines:[number,string,boolean][]=[[600,"Make the hero",false],[1300,"Make the hero calmer",true],[4200,"and the",false],[4800,"and the type larger",false],[5500,"and the type larger",true]];
  const r={lang:"",continuous:true,interimResults:true,onresult:null as null|((e:{results:ArrayLike<SpeechResultLike>})=>void),onerror:null,onend:null,onstart:null,
   timers:[] as number[],start(){const out:SpeechResultLike[]=[];
    lines.forEach(([at,text,fin])=>r.timers.push(window.setTimeout(()=>{
     const first=text.startsWith("and")?1:0;out[first]={isFinal:fin,0:{transcript:(first?" ":"")+text}};out.length=first+1;r.onresult?.({results:out});},at)));},
   stop(){r.timers.forEach(t=>window.clearTimeout(t));},abort(){r.stop();}};
  return r;
 },[]);
 const v=useVoiceBar({onSend:t=>setSent(s=>[...s,t]),canSend:true,recognizer:script});
 return <div className="flex flex-col gap-3">
  {sent.map((t,i)=><div key={i} className="whoush-widget max-w-[85%] self-start rounded-card px-4 py-3.5 type-body-sm text-fg-primary">{t}</div>)}
  {v.bar.bubble&&<LiveVoiceBubble final={v.bar.bubble.final} interim={v.bar.bubble.interim}/>}
  {v.bar.on?<div className="rounded-control bg-primary text-primary-foreground"><VoiceBarControls level={v.level} onStop={v.stop}/></div>
   :<Button type="button" variant="outline" className="self-start" data-voice-demo="" onClick={()=>{setSent([]);v.start();}}><Icon icon={Mic} aria-hidden="true"/>{S.voiceBar.start}</Button>}
  <p className="sr-only" aria-live="polite">{v.said}</p>
 </div>;
}

/**
 * The work-in-the-chat replay: a build working on the page; the person says "go to the footer and fix this" while pointing at it; the footer opens as
 * a section widget at the bottom and the build card pauses above; a design-system widget opens for a token change; "Resuming", and the work card glides
 * back to the bottom while the widgets collapse to receipts. Same reducer and cards as the chat, against fixtures in public/samples/.
 */
const SAMPLE_URL=(path:string)=>path==="site/index.html"?"/samples/site.html":path.startsWith("site/")?"/samples/"+path.slice(5):"/samples/"+path;
const WORK_SCRIPT:[number,JobEvent|{type:"you";text:string;target?:Target}][]=[
 [300,{type:"stage",stage:"reading"}],[900,{type:"stage",stage:"building"}],
 [900,{type:"text",text:"Setting the collection grid in two columns, with room to breathe."}],
 [1400,{type:"tool",verb:"Edited",path:"projects/atelier/site/index.html",wrote:true}],
 [2200,{type:"you",text:"Go to the footer and fix this: the hours are hard to read.",target:{slot:"footer",page:"site/index.html"}}],
 [400,{type:"steer",text:"Go to the footer and fix this: the hours are hard to read.",target:{slot:"footer",page:"site/index.html"}}],
 [200,{type:"focus",widget:"section",ref:{slot:"footer",page:"site/index.html"},reason:"direction"}],
 [900,{type:"steer-applying",text:"Go to the footer and fix this: the hours are hard to read.",target:{slot:"footer"}}],
 [1600,{type:"text",text:"Footer: raising the hours to 16px on ground, 7:1 contrast."}],
 [1400,{type:"tool",verb:"Edited",path:"projects/atelier/site/index.html",wrote:true}],
 [1800,{type:"focus",widget:"design-system",ref:"projects/atelier/site/css/tokens.css",reason:"working"}],
 [600,{type:"text",text:"Primary is now a deep navy, so links read on the light ground."}],
 [1400,{type:"tool",verb:"Edited",path:"projects/atelier/site/css/tokens.css",wrote:true}],
 [2400,{type:"text",text:"Resuming: back to the collection grid."}],[100,{type:"focus",widget:"work",reason:"resuming"}],
 [1600,{type:"tool",verb:"Edited",path:"projects/atelier/site/index.html",wrote:true}]];
export function WorkReplay(){
 const [t,setT]=useState<TurnState>(emptyTurn()),[mine,setMine]=useState<{text:string;target?:Target}[]>([]),[run,setRun]=useState(0),timer=useRef(0);
 useEffect(()=>{
  if(!run)return;
  let i=0,state=emptyTurn();
  queueMicrotask(()=>{setT(state);setMine([]);});
  const next=()=>{if(i>=WORK_SCRIPT.length)return;const [wait,e]=WORK_SCRIPT[i++];
   timer.current=window.setTimeout(()=>{if(e.type==="you")setMine(m=>[...m,{text:e.text,...(e.target?{target:e.target}:{})}]);else{state=applyEvent(state,e as JobEvent);setT(state);}next();},wait);};
  next();
  return()=>window.clearTimeout(timer.current);
 },[run]);
 const writes=t.wrote.length?allSteps(t).filter(x=>x.wrote).length:0;
 const work:WidgetSpec={key:"work",kind:"work",renderer:"work",title:S.widgets.work,crumbs:[]};
 const cards=run?ordered(cardsFromLog(work,t.focusLog??[],(w,r)=>resolveWidget(w,r as never,{urlFor:SAMPLE_URL,project:"atelier"}))):[];
 const ctx:WidgetContext={project:null,urlFor:SAMPLE_URL,rev:writes};
 const details=<StepDetails done={doneStages(t,true)} current={currentStage(t)} steps={currentSteps(t)} cards={currentCards(t)}/>;
 return <div className="flex flex-col gap-4">
  <Button type="button" variant="outline" onClick={()=>setRun(n=>n+1)} className="self-start" data-work-replay=""><Icon icon={Play} aria-hidden="true"/>{S.canvas.replay}</Button>
  {mine.map((m,i)=><div key={i} className="flex flex-col items-start gap-1">
   <span className="type-caption text-(color:--whoush-primary-ink)">{S.widgets.steer}{m.target?" · "+pointingLabel(m.target):""}</span>
   <div className="whoush-widget max-w-[85%] rounded-card px-4 py-3.5 type-body-sm text-fg-primary">{m.text}</div></div>)}
  <FlipList className="flex flex-col gap-3">{cards.map(c=>c.id==="work"
   ?(c.state==="active"
    ?<div key="work" className="flex flex-col gap-3"><CaptionBar caption={t.caption??null} prev={t.prevCaption} next={turnNext(t)} typing details={details}/>
     <SitePreviewCard project={SAMPLE_PROJECT} src={SAMPLE_SITE} version={writes} state="building" status={currentStage(t)} lastWrite={writes?{path:"projects/atelier/site/index.html",n:writes}:undefined}/></div>
    :<PausedHeader key="work" title={S.widgets.work}/>)
   :<WidgetCard key={c.id} spec={c.spec} state={c.state==="active"?"active":"receipt"} receipt={c.receipt}
     top={c.state==="active"?<CaptionBar caption={t.caption??null} prev={t.prevCaption} next={turnNext(t)} typing details={details}/>:undefined}><WidgetView spec={c.spec} ctx={ctx}/></WidgetCard>)}</FlipList>
 </div>;
}

