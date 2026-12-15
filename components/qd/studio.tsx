"use client";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type ClipboardEvent,type DragEvent,type FormEvent,type CSSProperties} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {ArrowUp,BadgeCheck,ChevronLeft,CircleAlert,ExternalLink,Eye,Hash,Info,LoaderCircle,MapPin,Mic,RotateCw,Square,Upload as UploadIcon,X} from "lucide-react";
import {Alert,AlertDescription,AlertTitle,Button,Icon,Label} from "@aleeforoughi/feather-react";
import {RailShell} from "@/components/qd/studio-rail";
import {refreshProjects,useProjects} from "@/components/qd/projects-section";
import {ChatEmpty} from "@/components/qd/chat-empty";
import {MessageText,ReplyText} from "@/components/qd/message-text";
import {MessageActions,useNow,type ReplyMeta} from "@/components/qd/message-actions";
import {MessageReactions,toggleReaction,type Reaction} from "@/components/qd/message-reactions";
import {ComposerField,type ComposerHandle} from "@/components/qd/composer-field";
import {AttachmentCard,RefCard,SentAttachmentCard} from "@/components/qd/attachment-card";
import {AttachmentTray,type AttachmentProblem} from "@/components/qd/attachment-tray";
import {InsertMenu} from "@/components/qd/insert-menu";
import {StepDetails,TurnSteps} from "@/components/qd/type-out";
import {TurnWait,useBoardActive} from "@/components/qd/thinking-wait";
import {LeaveNote} from "@/components/qd/leave-note";
import {SitePreviewCard} from "@/components/qd/preview-card";
import {FailedCard,StopNoteCard} from "@/components/qd/stop-note-card";
import {QuestionCard} from "@/components/qd/question-card";
import {MediaViewer,type ViewerItem} from "@/components/qd/media-viewer";
import {ZipViewer} from "@/components/qd/zip-viewer";
import {PilotSet} from "@/components/qd/pilot-card";
import {ApprovalCard,ApprovedCard,DecidedLine} from "@/components/qd/approval-card";
import {RefBoardCard} from "@/components/qd/ref-board-card";
import {boardsOf,type RefBoard} from "@/lib/qd/ref-board";
import {VersionMenu,type Peek,type VersionsApi} from "@/components/qd/version-menu";
import {RefPopup,RefSearch,RefsProvider,ThumbActions,useRefs,type RefsApi} from "@/components/qd/refs";
import {referencedItems,removeTag,retag} from "@/lib/qd/refs";
import {announceHub,onHubChange} from "@/lib/qd/hub-sync";
import type {RefItem} from "@/lib/qd/refs";
import {currentChoice,roundView} from "@/lib/qd/versions";
import {EarlierRow,VersionLine,useConfirm,type SiteVersion} from "@/components/qd/site-versions";
import {LiveVoiceBubble,VoiceBarControls,useSpeechAvailable,useVoiceBar} from "@/components/qd/voice-bar";
import {PausedHeader,WidgetCard,WidgetView,type HoverReport,type Pointing,type WidgetContext} from "@/components/qd/widgets";
import {FlipList} from "@/components/qd/flip-list";
import {ResearchFold} from "@/components/qd/research-cards";
import {hasResearch} from "@/lib/qd/pipeline";

import {CaptionBar} from "@/components/qd/live-caption";
import {pointingLabel,resolveWidget,steerBody,type Target,type WidgetSpec} from "@/lib/qd/widgets";
import {cardsFromLog,ordered} from "@/lib/qd/workcards";
import {CommentToolButton,CommentsProvider,PreviewComments,type CommentsApi} from "@/components/qd/comments";
import {applyCommentEvent,commentChip,commentSpoken,commentsFrom,dropComment,localComment,mergeComments,reconcile,type CommentItem,type CommentTarget} from "@/lib/qd/comments";
import {projectNameCandidates} from "@/lib/qd/project-name";
import {createProject,getComments,postComment,getHistory,getRefs,restoreVersion,steerChat,ApiError,approveArtifact,approveFoundation,approveTemplate,choosePilot,getHub,getProject,restoreArtifact,sendChat,siteUrl,stopJob,uploadUrl,type ChatIntent,type ApprovalOut,type Approved,type ChatRequest,type HubStatus,type HubSummary,type PilotRound,type QuestionChoice,type StoredMessage} from "@/lib/qd/api";
import {buildToFollow,changesFollow,changesPrefix,commentFollow,commentPrefix,confirmRestore,followRequest,intentFor,messageViews,reviseBoard,reviseStage,stageOf,suggestionRequest,suggestionsFor,templatesRequest,oneMoreMessage,choiceAction,withRevisions,type Follow} from "@/lib/qd/pilots";
import {SuggestionChips} from "@/components/qd/suggestion-chips";
import {followJob} from "@/lib/qd/sse";
import {withBase} from "@/lib/qd/base";
import {designLive,pipelineFromStory,allSteps,applyEvent,currentCards,currentStage,currentSteps,doneStages,emptyTurn,turnNext,turnSummary,type TurnState} from "@/lib/qd/stages";
import {BrowserPreview,type PreviewTarget} from "@/components/qd/browser-preview";
import {BuildLive,LiveCanvas,LivePilot,CanvasHandover,useCanvasView} from "@/components/qd/live-canvas";
import {emptyCanvas,livePilotBoard,reviseCanvas,seedCanvas} from "@/lib/qd/canvas";
import {pinnedAfterScroll,shouldAutoScroll} from "@/lib/qd/workspace";
import {useReducedMotion} from "@/components/qd/use-reduced-motion";
import {carryOnPayload,failedOutcome,retryRequest} from "@/lib/qd/stopnote";
import {ATTACHMENT_ACCEPT,attachProblem,displayTag,isVisual,isZip,kindOf,opens,nextTag,readDataUrl,type LocalAttachment} from "@/lib/qd/attachments";
import {S} from "@/lib/qd/strings";

/** A live turn: its job and what its events have told so far. */
type LiveTurn={jobId:string;state:TurnState};
/** Kept per project in this browser: finished turns (by the reply's time) and reactions (by the message's time), so a reload keeps them. */
type Memory={turns:Record<string,TurnState>;reactions:Record<string,Reaction[]>};
const memKey=(p:string)=>"qooler-chat:"+p;
const readMemory=(p:string):Memory=>{try{const v=JSON.parse(window.sessionStorage.getItem(memKey(p))??"null") as Memory|null;return v&&v.turns&&v.reactions?v:{turns:{},reactions:{}};}catch{return {turns:{},reactions:{}};}};
const writeMemory=(p:string,m:Memory)=>{try{window.sessionStorage.setItem(memKey(p),JSON.stringify(m));}catch{ /* private mode: kept for this page only */ }};
const keyOf=(m:Pick<StoredMessage,"role"|"at">)=>m.role[0]+":"+m.at;
const hasFiles=(e:DragEvent)=>Array.from(e.dataTransfer.types).includes("Files");
/** Sent files as cards: served from the project's uploads. */
const sentFiles=(p:string,m:StoredMessage):LocalAttachment[]=>(m.files??[]).map((name,i)=>{const kind=kindOf(name,"");return {id:keyOf(m)+":"+i,name,kind,mime:"",bytes:0,tag:kind+"-"+(i+1),previewUrl:uploadUrl(p,name)};});

/** After a broken stream: the project's running round (the same one reconnected, or the one the studio resumed after a restart), or null. */
async function rejoin(p:string,lost:string,signal:AbortSignal):Promise<string|null>{
 for(let i=0;i<30&&!signal.aborted;i++){
  await new Promise(r=>window.setTimeout(r,3000));
  try{const d=await getProject(p);if(d.running)return d.running;if(i>=3&&!d.running)return null;}catch{ /* the studio is still starting */ }
 }
 return null;
}
/** The full step list of a running turn, for the Details disclosure under the caption. */
const stepDetails=(t:TurnState,project?:string|null)=><div className="flex min-w-0 flex-col gap-2">
 <StepDetails done={doneStages(t,true,false)} current={currentStage(t)} steps={currentSteps(t,false)} cards={currentCards(t,false)}/>
</div>;
/** An approved design's preview image address (stored as {kind,url}; older messages a plain URL); none when the preview is a live page. */
const approvedImage=(p:Approved["preview"])=>typeof p==="string"?p:p&&p.kind==="image"?p.url:undefined;
/** The latest site file written this turn and how many so far: the designer's cursor over the live preview follows it. */
const lastSiteWrite=(t:TurnState)=>{const w=t.wrote.filter(x=>/\/site\//.test(x));return w.length?{path:w[w.length-1],n:w.length}:undefined;};

/** The version line of one saved build, with the hub's current status for it. */
function SiteVersionLine({artifact:a,versions,acting,restoring,busy,onApprove,onRestore,onOpen}:{artifact:{version:number;status:HubStatus};versions:SiteVersion[];acting:string|null;restoring:number|null;busy:boolean;
 onApprove:(v:number)=>void;onRestore:(v:number)=>void;onOpen:()=>void}){
 const st=versions.find(x=>x.version===a.version)?.status??a.status;
 return <VersionLine version={a.version} status={st} versions={versions} approving={acting==="artifact:"+a.version} restoring={restoring}
  onApprove={busy?undefined:()=>onApprove(a.version)} onRestore={busy?undefined:onRestore} onOpenVersions={onOpen}/>;
}

/** An approval card with its version menu: the line of the foundation or template it approves, an earlier version previewed in place, and Restore. */
function VersionedApproval({api,approval:a,...rest}:{api?:VersionsApi;approval:ApprovalOut}&React.ComponentProps<typeof ApprovalCard>){
 const [peek,setPeek]=useState<Peek>(null),[full,setFull]=useState<PreviewTarget|null>(null),refs=useRefs();
 const page=peek?peek.entry.page:a.request.preview?.kind==="page"?a.request.preview.url:null,image=peek?peek.entry.preview:a.request.preview?.kind==="image"?a.request.preview.url:null;
 const label=a.request.subject+" "+(peek?.label??a.request.version);
 const open=page?()=>setFull({url:page,title:a.request.subject+" "+(peek?.label??a.request.version),comment:{scope:a.scope,kind:a.kind,version:peek?.entry.version??a.version}}):image&&refs?.view?()=>refs.view!({id:"approval:"+a.kind+a.version,url:image,kind:"image",name:label}):undefined;
 const tag=a.tag&&peek?.entry.revision?retag(a.tag,peek.entry.revision):a.tag;
 return <><ApprovalCard {...rest} peek={peek} thumb={<ThumbActions tag={tag} label={label} onOpen={open} openId={"approval:"+a.kind+a.version}/>}
  menu={api?<VersionMenu api={api} scope={a.scope} kind={a.kind} version={a.version} shown={a.request.version} peek={peek} onPeek={setPeek} tag={a.tag} name={a.request.subject}/>:undefined}/><BrowserPreview target={full} onClose={()=>setFull(null)}/></>;
}

/**
 * Qooler's chat, Whoush's studio (components/studio.tsx there) re-pointed at Qooler Studio: the rail with the projects, the conversation with its cards,
 * the glass composer floating over it, and the site preview beside it. A message goes to POST /api/projects/<p>/chat; the job's event stream drives Whoush's
 * live progress (stages, the plan's story lines, the steps under them), the front desk's quick replies and questions, the preview reloads whenever a file
 * is written, and a stopped turn leaves its note with Carry on.
 */
export function Studio(){
 const project=useSearchParams().get("project");
 // Each project gets a fresh conversation state (Whoush resets its studio on a project switch the same way).
 return <StudioFor key={project??""} project={project}/>;
}

function StudioFor({project}:{project:string|null}){
 const router=useRouter();
 const {projects}=useProjects();
 const [messages,setMessages]=useState<StoredMessage[]>([]);
 const [files,setFiles]=useState<string[]>([]);
 const [loading,setLoading]=useState(Boolean(project));
 const [turn,setTurn]=useState<LiveTurn|null>(null);
 const [memory,setMemory]=useState<Memory>({turns:{},reactions:{}});
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [draft,setDraft]=useState("");
 const [attachments,setAttachments]=useState<LocalAttachment[]>([]);
 const [problems,setProblems]=useState<AttachmentProblem[]>([]);
 const [reading,setReading]=useState(false);
 const [previewOpen,setPreviewOpen]=useState(false);
 const [version,setVersion]=useState(0);
 const [stopping,setStopping]=useState(false);
 /** The first message with no project yet: the project it names is being made, then the message goes to it. */
 const [starting,setStarting]=useState(false);
 const [dragging,setDragging]=useState(false);
 const [compact,setCompact]=useState(false);
 const [composerH,setComposerH]=useState(0);
 const [edges,setEdges]=useState({start:true,end:true});
 const [viewer,setViewer]=useState<{items:ViewerItem[];index:number}|null>(null);
 const [zip,setZip]=useState<{name:string;src:string}|null>(null);
 /** The Brand Hub's state (pilots' statuses, foundation versions, site versions), read on open and after every hub act. */
 const [hub,setHub]=useState<HubSummary|null>(null);
 /** What the next typed message carries: Comment and Ask for changes revise that exact version (a direction or a page structure). */
 const [intent,setIntent]=useState<Follow|undefined>(undefined);
 /** A hub act on its way ("choose:<id>", "approve:<v>", "artifact:<v>"), or a restore. */
 const [acting,setActing]=useState<string|null>(null);
 const [restoring,setRestoring]=useState<number|null>(null);
 const speech=useSpeechAvailable();
 const reduced=useReducedMotion();
 const canvasView=useCanvasView(turn?.state.canvas);
 const {ask,dialog:confirmDialog}=useConfirm();
 const now=useNow();
 const promptRef=useRef<ComposerHandle|null>(null),formRef=useRef<HTMLFormElement>(null),fileInput=useRef<HTMLInputElement>(null);
 const scrollRef=useRef<HTMLDivElement>(null),composerRef=useRef<HTMLDivElement>(null),endRef=useRef<HTMLDivElement>(null);
 const follow=useRef<AbortController|null>(null),dragDepth=useRef(0),lastTop=useRef(0),reloadTimer=useRef(0);
 /** The key of the person's message as sent (its time on this device); the stored copy has the studio's time, so its reactions move over at the end. */
 const pendingUser=useRef<string|null>(null);
 /** The request behind the latest job, as sent (files and intent too): Try again on a failed job resends exactly this. */
 const lastReq=useRef<ChatRequest|null>(null);
 const projectRef=useRef(project);
 useLayoutEffect(()=>{projectRef.current=project;},[project]);
 const busy=Boolean(turn&&!turn.state.end);
 /** Comments pinned on the designs (the studio keeps them; statuses move with the jobs' `comment` events), a chip's ask to show one, and what to announce. */
 const [comments,setComments]=useState<CommentItem[]>([]),[commentFocus,setCommentFocus]=useState<{id:string;n:number}|null>(null),[commentSaid,setCommentSaid]=useState("");
 const [pinPreview,setPinPreview]=useState<PreviewTarget|null>(null);
 const loadComments=useCallback(async(p:string)=>{try{const r=await getComments(p);if(projectRef.current===p)setComments(cs=>mergeComments(cs,commentsFrom(r.comments)));}catch{ /* an older studio: no comments yet */ }},[]);

 // No project chosen: open the most recent one (automate what can be inferred).
 useEffect(()=>{if(!project&&projects?.length)router.replace("/?project="+encodeURIComponent(projects[0].id));},[project,projects,router]);

 const remember=useCallback((f:(m:Memory)=>Memory)=>{setMemory(m=>{const next=f(m);if(projectRef.current)writeMemory(projectRef.current,next);return next;});},[]);

 /** Reads the project again (its stored conversation is the record); `finished` is the turn that just ended, kept with its reply. */
 const reload=useCallback(async(p:string,finished?:TurnState)=>{
  const d=await getProject(p);
  if(projectRef.current!==p)return d;
  setMessages(d.messages);setFiles(d.files);
  if(finished){
   const reply=[...d.messages].reverse().find(m=>m.role==="qooler"),mine=[...d.messages].reverse().find(m=>m.role==="user"),was=pendingUser.current;pendingUser.current=null;
   remember(m=>{
    const reactions={...m.reactions};
    if(was&&mine&&was!==keyOf(mine)&&reactions[was]){reactions[keyOf(mine)]=reactions[was];delete reactions[was];}
    return {...m,reactions,turns:reply?{...m.turns,[keyOf(reply)]:finished}:m.turns};
   });
  }
  return d;
 },[remember]);

 /** Follows a job's stream into the live turn; at its end the stored conversation is read again. */
 const track=useCallback((p:string,jobId:string,seed?:TurnState)=>{
  follow.current?.abort();
  const ctl=new AbortController();follow.current=ctl;
  let state=seed??emptyTurn();
  setTurn({jobId,state});
  void followJob(jobId,{signal:ctl.signal,onEvent:e=>{
   state=applyEvent(state,e);
   setTurn(t=>t&&t.jobId===jobId?{...t,state}:t);
   if(e.type==="comment"){setComments(cs=>applyCommentEvent(cs,e));setCommentSaid(commentSpoken(e.status));}
   if(e.type==="tool"&&e.wrote){window.clearTimeout(reloadTimer.current);reloadTimer.current=window.setTimeout(()=>setVersion(v=>v+1),600);}
   if(e.type==="react"&&e.emoji)setMessages(ms=>{const u=[...ms].reverse().find(m=>m.role==="user");if(u)remember(m=>({...m,reactions:{...m.reactions,[keyOf(u)]:toggleReaction((m.reactions[keyOf(u)]??[]).filter(r=>r.by!=="qooler"),e.emoji,"qooler")}}));return ms;});
  }}).then(async status=>{
   if(ctl.signal.aborted)return;
   // The stream broke (the studio restarted, the network dropped): the studio resumes the round from its saved stages, so look for it and
   // rejoin live, for up to 90 s, before saying anything is wrong (owner, 2026-11-24: "if the page refreshes it needs to get back on live").
   if(status==="lost"){
    const next=await rejoin(p,jobId,ctl.signal);
    if(ctl.signal.aborted)return;
    if(next){trackRef.current(p,next);return;}
    state={...state,end:"lost",error:state.error??S.chat.offline};
   }
   try{await reload(p,state);}catch{ /* the stream's own record stays on screen */ }
   void loadComments(p);
   void getHub(p).then(h=>{if(projectRef.current===p)setHub(h);}).catch(()=>{});
   announceHub(p);
   if(projectRef.current!==p)return;
   // Only what the person must act on is shown as an error (the connection was lost); a job's own problem ends calmly, with its stop note.
   setTurn(t=>t&&t.jobId===jobId?null:t);
   if(state.end==="lost")setError(S.chat.offline);
   setStopping(false);refreshProjects();
  });
 },[reload,remember,loadComments]);

 // `track` changes identity whenever remembered state changes (right after a send). Depending on it re-ran the effect below,
 // whose cleanup aborted the live stream mid-turn, so the effect reads it through a ref and depends on the project only.
 const trackRef=useRef(track);
 useEffect(()=>{trackRef.current=track;},[track]);

 // Opening a project reads it (which also warms the studio's front desk) and picks up a turn that is still running.
 useEffect(()=>{
  if(!project)return;
  let alive=true;
  getProject(project).then(d=>{
   if(!alive)return;
   setMemory(readMemory(project));setMessages(d.messages);setFiles(d.files);
   if(d.running)trackRef.current(project,d.running);
  }).catch(e=>{if(alive)setError(e instanceof ApiError&&e.status===404?S.projects.error:S.chat.offline);}).finally(()=>{if(alive)setLoading(false);});
  getHub(project).then(h=>{if(alive)setHub(h);}).catch(()=>{ /* no hub yet: the cards fall back to their stored state */ });
  getComments(project).then(r=>{if(alive)setComments(cs=>mergeComments(cs,commentsFrom(r.comments)));}).catch(()=>{ /* an older studio: no comments yet */ });
  return()=>{alive=false;follow.current?.abort();};
 },[project]);

 /**
  * A pilot job's canvas from its first second: a new set shows its two artboards waiting; a "one more" keeps the set made so far, drawn and settled,
  * with one artboard waiting at the end for the new direction.
  */
 const seedFor=useCallback((intent?:ChatIntent,revise?:ChatRequest["revise"]):TurnState|undefined=>{
  if(!intent||intent==="build")return undefined;
  // A revise: one artboard, the direction being refined, "Halo · revising".
  if(intent==="revise"){if(!revise)return undefined;const b=reviseBoard(messages,hub,revise);return {...emptyTurn(),canvas:reviseCanvas(b.letter,b.name,reviseStage(revise))};}
  const stage=intent==="templates"||intent==="more-templates"?"template":"foundation";
  if(intent==="pilots"||intent==="templates")return {...emptyTurn(),canvas:emptyCanvas(stage)};
  const last=[...messages].reverse().find(m=>m.pilots&&stageOf(m.pilots)===stage)?.pilots;
  return last?{...emptyTurn(),canvas:seedCanvas(stage,last.cards)}:{...emptyTurn(),canvas:emptyCanvas(stage)};
 },[messages,hub]);
 /**
  * No project yet: the first message starts one (automate what can be inferred). It is named from the message, the message is sent to it,
  * and the project opens with that turn already running (opening a project picks up its running job).
  */
 const startWith=useCallback(async(req:ChatRequest)=>{
  if(starting)return false;
  setError("");setStarting(true);
  const mine:StoredMessage={role:"user",text:req.display||req.message,at:Date.now()/1000,files:req.files.map(f=>f.name)};
  setMessages(ms=>[...ms,mine]);
  try{
   let id:string|null=null;
   for(const name of projectNameCandidates(req.message)){
    try{id=(await createProject(name)).id;break;}catch(e){if(!(e instanceof ApiError&&e.status===400))throw e;}
   }
   if(!id)throw new Error(S.chat.startFailed);
   await sendChat(id,req);
   refreshProjects();
   router.replace("/?project="+encodeURIComponent(id));
   return true;
  }catch(e){
   setMessages(ms=>ms.filter(m=>m!==mine));setStarting(false);
   setError(e instanceof ApiError?e.message:e instanceof Error&&e.message===S.chat.startFailed?e.message:S.chat.offline);
   return false;
  }
 },[starting,router]);
 /** Sends a message (typed, a starter, a card's choice, Carry on). */
 const send=useCallback(async(req:ChatRequest)=>{
  const p=projectRef.current;if(busy)return false;
  if(!p)return startWith(req);
  setError("");
  const at=Date.now()/1000,mine:StoredMessage={role:"user",text:req.display||req.message,at,files:req.files.map(f=>f.name)};
  setMessages(ms=>[...ms,mine]);pendingUser.current=keyOf(mine);
  try{
   const r=await sendChat(p,req);
   lastReq.current=req;
   track(p,r.job,seedFor(req.intent,req.revise));
   return true;
  }catch(e){
   setMessages(ms=>ms.filter(m=>m!==mine));
   setError(e instanceof ApiError?(e.status===409?S.chat.busy:e.status===413?"That's too large to send (the limit is 100 MB). Try a smaller file.":req.files.length?"Your files didn't send: "+e.message+". They're still attached, so you can try again.":e.message):S.chat.offline);
   return false;
  }
 },[busy,track,seedFor,startWith]);

 // ---- the places Qooler works in, as widgets in the chat; directions while it works ----
 /** The element under the person's pointer in a live widget, and the moment it was there. */
 const hover=useRef<{key:string;target:Target;box:{x:number;y:number;w:number;h:number};at:number}|null>(null);
 const onHover=useCallback<HoverReport>((key,target,box)=>{hover.current={key,target,box,at:performance.now()};},[]);
 /** Where the person is pointing while they write a direction: what was under their pointer when they started (a ring, no handles). */
 const [pointing,setPointing]=useState<Pointing|null>(null);
 const startPointing=()=>{const h=hover.current;setPointing(h&&performance.now()-h.at<20000?{key:h.key,target:h.target,box:h.box}:null);};
 const urlFor=useCallback((path:string)=>withBase(project?"/p/"+encodeURIComponent(project)+"/"+path.replace(/^\/+/,""):"/"+path),[project]);
 const resolveSpec=useCallback((widget:string,ref:unknown,url?:string):WidgetSpec=>resolveWidget(widget,ref as never,{urlFor,project,...(url?{url}:{})}),[urlFor,project]);
 /** A direction while Qooler works: sent as a steer with where they point; if nothing runs any more, it simply starts the next turn. */
 const steer=useCallback(async(text:string,files:{name:string;data:string}[]=[])=>{
  const p=projectRef.current;if(!p)return false;
  const shown=text||files.map(f=>f.name).join(", ");
  const target=pointing?.target??null,mine:StoredMessage={role:"user",text:shown,at:Date.now()/1000,steer:true,files:files.map(f=>f.name),...(target?{target:target as Record<string,string>}:{})};
  setMessages(ms=>[...ms,mine]);
  try{const r=await steerChat(p,steerBody(text||S.attach.note,target,text?undefined:shown,files));if(!r.steered){lastReq.current=null;track(p,r.job);}setPointing(null);return true;}
  catch(e){setMessages(ms=>ms.filter(m=>m!==mine));setError(e instanceof ApiError?e.message:S.chat.offline);return false;}
 },[pointing,track]);
 const busyRef=useRef(busy);
 useEffect(()=>{busyRef.current=busy;},[busy]);
 /**
  * A comment pinned on a design: its pin shows at once as queued and the person's message (its words, with a chip saying where) joins the chat; the
  * studio queues it into the running job (applied first) or starts one. The local pin takes the studio's id when it answers.
  */
 const addComment=useCallback(async(text:string,target:CommentTarget)=>{
  const p=projectRef.current;if(!p)return;
  const at=Date.now()/1000,local=localComment(text,target,at);
  const mine:StoredMessage={role:"user",text,at,...(busyRef.current?{steer:true}:{}),comment:{id:local.id,text,target,status:"queued"}};
  setComments(cs=>[...cs,local]);setMessages(ms=>[...ms,mine]);setCommentSaid(commentSpoken("queued"));setError("");
  try{
   const r=await postComment(p,{text,target});
   const id=r.comment?.id??local.id;
   setComments(cs=>reconcile(cs,local.id,{...r.comment,id}));
   setMessages(ms=>ms.map(m=>m===mine?{...m,comment:{...m.comment!,id,status:r.comment?.status??"queued"}}:m));
   if(!r.queued&&r.job){lastReq.current=null;track(p,r.job);}
  }catch(e){setComments(cs=>dropComment(cs,local.id));setMessages(ms=>ms.filter(m=>m!==mine));setError(e instanceof ApiError?e.message:S.comments.failed);}
 },[track]);
 const commentsApi=useMemo<CommentsApi|null>(()=>project?{items:comments,add:(t,target)=>void addComment(t,target),focus:commentFocus}:null,[project,comments,addComment,commentFocus]);
 /** A chat chip: the comment's artboard while the work is live (its pin brought into view), otherwise its design in the browser preview, at its spot. */
 const showComment=(c:{id:string;target:CommentTarget})=>{
  const t=c.target,live=busy&&(t.site?!turn?.state.canvas:Boolean(t.letter&&turn?.state.canvas?.letters.includes(t.letter)));
  if(live){setCommentFocus(f=>({id:c.id,n:(f?.n??0)+1}));return;}
  if(t.url)setPinPreview({url:t.url,title:commentChip(t),...(t.device?{device:t.device}:{}),comment:t.site?{site:"1"}:t.scope?{scope:t.scope,kind:t.kind,version:t.version}:{letter:t.letter,round:t.round}});
 };
 const [panelComment,setPanelComment]=useState(false),panelFrame=useRef<HTMLIFrameElement>(null),[panelW,setPanelW]=useState(1024);

 async function submit(e?:FormEvent){
  e?.preventDefault();
  const text=draft.trim();
  const sent=attachments;
  const clearSent=()=>{setDraft("");setAttachments([]);setProblems([]);sent.forEach(a=>{if(a.previewUrl?.startsWith("blob:"))URL.revokeObjectURL(a.previewUrl);});};
  // While Qooler works, a message (with or without files) is a direction: it goes with its attachments, and the composer clears once sent.
  if(busy&&(text||sent.length)){if(reading)return;if(await steer(text,sent.flatMap(a=>a.data?[{name:a.name,data:a.data}]:[])))clearSent();return;}
  if((!text&&!attachments.length)||busy||reading||starting)return;
  const ok=await send(followRequest(text||S.attach.note,sent.flatMap(a=>a.data?[{name:a.name,data:a.data}]:[]),intent,text?undefined:sent.map(a=>a.name).join(", ")));
  if(ok){setIntent(undefined);clearSent();}
 }
 /** "Attach my files": the answer waiting for the picked files (the composer is prefilled with it once they are chosen). */
 const attachAnswer=useRef<string|null>(null);
 // Voice in the composer: spoken words become the person's bubble and are sent after a pause, as soon as Qooler is free to take them.
 const voice=useVoiceBar({onSend:text=>void (busyRef.current?steer(text):send({message:text,files:[]})),canSend:Boolean(project)});
 const choose=(c:QuestionChoice)=>{
  const a=choiceAction(c);
  if(a.kind==="send"){void send(a.request);return;}
  attachAnswer.current=a.prefill;pickFiles(ATTACHMENT_ACCEPT,true);
 };

 // ---- the three-pilot flow and the Brand Hub (studio/pilots.py, studio/hub.py) ----
 // This component is keyed by the project (Studio), so `project` is fixed for its life.
 const refreshHub=useCallback(async()=>{if(!project)return;try{setHub(await getHub(project));}catch{ /* keep what is shown */ }},[project]);
 // Cards show each design's latest version from the hub: read it again whenever the window comes back, and when the Brand Hub changes it.
 useEffect(()=>onHubChange(project,()=>void refreshHub()),[project,refreshHub]);
 /** Runs a hub act: one at a time, refusals and "still working" shown as the error, then the conversation and the hub read again. */
 const hubAct=useCallback(async(key:string,act:(p:string)=>Promise<unknown>)=>{
  const p=project;if(!p||busy||acting)return;
  setActing(key);setError("");
  try{await act(p);await reload(p);await refreshHub();announceHub(p);}
  catch(e){setError(e instanceof ApiError?(e.status===409?S.chat.busy:e.message):S.chat.offline);}
  finally{setActing(null);}
 },[project,busy,acting,reload,refreshHub]);
 /** Prefills the field and focuses it; the message, when sent, carries the follow-up's intent (and the version a revise refines). */
 const prefill=(text:string,next:Follow)=>{setDraft(text);setIntent(next);requestAnimationFrame(()=>{const t=document.getElementById("qooler-prompt") as HTMLTextAreaElement|null;t?.focus();t?.setSelectionRange(text.length,text.length);});};
 /** Each card's version menu: its line from the hub, and Restore (stored again as the newest of its line; the conversation and the hub are read again). */
 const versionsApi=useMemo<VersionsApi|undefined>(()=>project?{load:(scope,kind,v)=>getHistory(project,scope,kind,v),
  restore:async(scope,kind,v)=>{await hubAct("line:"+scope+kind+v,p=>restoreVersion(p,{scope,kind,version:v}));}}:undefined,[project,hubAct]);
 /** "#" references: what can be referred to (designs, pieces, uploads, made images), read on open, after each job and each hub act. */
 const [refItems,setRefItems]=useState<RefItem[]>([]),[refOpen,setRefOpen]=useState(false);
 const loadRefs=useCallback(async(q:string)=>{if(!project)return [];const r=await getRefs(project,q);if(!q)setRefItems(r.items);return r.items;},[project]);
 useEffect(()=>{if(!project||busy)return;const id=window.setTimeout(()=>void loadRefs("").catch(()=>{ /* an older studio: no references yet */ }),0);return()=>window.clearTimeout(id);},[project,busy,messages.length,hub,loadRefs]);
 /** The draft's "#" references that the studio knows, as cards beside the attached files. */
 const refCards=useMemo(()=>referencedItems(draft,refItems),[draft,refItems]);
 const refsApi=useMemo<RefsApi|null>(()=>project?{items:refItems,load:loadRefs,refer:tag=>promptRef.current?.insertTag(tag),view:m=>setViewer({items:[{id:m.id,kind:m.kind,name:m.name,url:m.url}],index:0})}:null,[project,refItems,loadRefs]);
 /** Pilots messages whose whole set the person opened ("Show all N directions"). */
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const pilotSet=(r:PilotRound,actionable:boolean,chosenIn?:string,key="live")=>{const stage=stageOf(r),follow=intentFor(stage);
  const rounds=stage==="template"?hub?.template_pilots:hub?.pilots,set=rounds?.find(x=>x.kind===r.kind)?.cards;
  // One choice at a time: a card is marked Chosen only when it is the hub's current choice (an earlier choice is not).
  const cur=rounds?currentChoice(rounds):null,chosen=chosenIn&&(!rounds||chosenIn===cur)?chosenIn:undefined;
  const {cards,hidden}=roundView(r,set,Boolean(expanded[key]));
  return <PilotSet key={key+cards.map(c=>c.id).join()} pilots={withRevisions(cards)} round={r.round} added={r.added} showAll={r.showAll} waiting={actionable} chosen={chosen} busy={acting!==null}
  versions={versionsApi} hidden={hidden} onShowAll={()=>setExpanded(x=>({...x,[key]:true}))} others={cards.length===1&&set&&set.length>1?withRevisions(set):undefined}
  onChoose={actionable?pl=>{const c=[...cards,...(set??[])].find(x=>x.id===pl.id);if(!c||!project)return;
   // Choosing approves at once and starts the full website build: its live view begins under the approved card, nothing to tap or type.
   let build:string|null=null;
   void hubAct("choose:"+c.id,async p=>{const r=await choosePilot(p,c.kind,c.version);build=buildToFollow(r);return r;}).then(()=>{if(build)track(project,build);});}:undefined}
  onComment={actionable?pl=>{const c=[...cards,...(set??[])].find(x=>x.id===pl.id);if(c)prefill(commentPrefix(pl),commentFollow(c));}:undefined}
  onMix={actionable?text=>void send({message:text,files:[],intent:follow}):undefined}
  onMore={actionable?()=>void send({message:oneMoreMessage((set??cards).map(c=>c.letter),stage),files:[],intent:follow}):undefined}/>;};
 const restore=(v:number)=>void confirmRestore(v,()=>ask(S.versions.restoreTitle(v),S.versions.restoreBody,S.versions.restore),async ver=>{
  setRestoring(ver);
  try{await hubAct("restore:"+ver,p=>restoreArtifact(p,ver));setVersion(x=>x+1);}finally{setRestoring(null);}
 });
 const siteVersions=(hub?.artifacts??[]).filter(a=>a.kind==="site");
 const approveSite=(v:number)=>void hubAct("artifact:"+v,p=>approveArtifact(p,v));
 const versionLine=(a:{version:number;status:HubStatus})=><SiteVersionLine artifact={a} versions={siteVersions} acting={acting} restoring={restoring} busy={busy}
  onApprove={approveSite} onRestore={restore} onOpen={refreshHub}/>;
 const views=useMemo(()=>messageViews(messages,hub,busy),[messages,hub,busy]);
 /** The newest pilots message of each kind of set: open; earlier sets fold. */
 const latestSets=useMemo(()=>{const last=new Map<string,number>();messages.forEach((m,i)=>{if(m.role==="qooler"&&m.pilots?.cards?.length)last.set(m.pilots.kind,i);});
  const newest=new Map<string,number>();for(const [kind,i] of last){const st=kind.startsWith("template")?"t":"f";if((newest.get(st)??-1)<i)newest.set(st,i);}return new Set(newest.values());},[messages]);

 const stop=async()=>{if(!turn||stopping)return;setStopping(true);try{await stopJob(turn.jobId);}catch{setStopping(false);}};

 // ---- files ----
 async function addFiles(list:File[]){
  if(!list.length)return;
  setReading(true);
  const added:LocalAttachment[]=[],issues:AttachmentProblem[]=[];
  let count=attachments.length,total=attachments.reduce((n,a)=>n+a.bytes,0);
  const used=[...attachments.map(a=>a.tag)];
  for(const f of list){
   const problem=attachProblem(f,count,total);
   if(problem){issues.push({key:crypto.randomUUID(),name:f.name,message:problem});continue;}
   try{
    const data=await readDataUrl(f),kind=kindOf(f.name,f.type),tag=nextTag(kind,used);used.push(tag);
    added.push({id:crypto.randomUUID(),name:f.name,kind,mime:f.type,bytes:f.size,tag,data,...(opens(kind)?{previewUrl:URL.createObjectURL(f)}:{})});
    count++;total+=f.size;
   }catch{issues.push({key:crypto.randomUUID(),name:f.name,message:S.attach.unreadable});}
  }
  setAttachments(a=>[...a,...added]);setProblems(p=>[...p,...issues]);setReading(false);
  requestAnimationFrame(()=>promptRef.current?.focus());
 }
 const removeAttachment=(id:string)=>setAttachments(list=>{const a=list.find(x=>x.id===id);if(a?.previewUrl?.startsWith("blob:"))URL.revokeObjectURL(a.previewUrl);return list.filter(x=>x.id!==id);});
 const pickFiles=(accept:string,forAnswer=false)=>{if(!forAnswer)attachAnswer.current=null;const i=fileInput.current;if(!i)return;i.accept=accept;i.click();};
 const onPaste=(e:ClipboardEvent<HTMLTextAreaElement>)=>{const fs=Array.from(e.clipboardData.files);if(fs.length){e.preventDefault();void addFiles(fs);}};
 function onDrop(e:DragEvent){if(!hasFiles(e))return;e.preventDefault();dragDepth.current=0;setDragging(false);void addFiles(Array.from(e.dataTransfer.files));}
 /** A research board (Qooe Research): its pictures open full screen together; Keep copies the chosen ones into the project. */
 const refBoard=(b:RefBoard)=><RefBoardCard key={"refs:"+b.id} board={b}
  onView={p=>{const items=(b.picks??[]).map(x=>({id:"refs:"+b.id+":"+x.id,kind:"image" as const,name:x.note||b.what,url:withBase(x.image||x.crop)}));setViewer({items,index:Math.max(0,(b.picks??[]).findIndex(x=>x.id===p.id))});}}/>;
 const openViewer=(list:LocalAttachment[],a:LocalAttachment)=>{if(isZip(a.kind)){if(a.previewUrl)setZip({name:a.name,src:a.previewUrl});return;}const items=list.filter(x=>isVisual(x.kind)).map(x=>({id:x.id,kind:x.kind,name:x.name,url:x.previewUrl,tag:x.tag}));const index=items.findIndex(x=>x.id===a.id);if(index>=0)setViewer({items,index});};

 // ---- layout ----
 useLayoutEffect(()=>{const el=composerRef.current;if(!el)return;const ro=new ResizeObserver(()=>setComposerH(el.offsetHeight));ro.observe(el);return()=>ro.disconnect();},[]);
 // Whether the person is pinned to the end, and when they last scrolled themselves (wheel, touch, keys): auto-scroll never fights them.
 const pinned=useRef(true),userScrollAt=useRef(-1e9);
 useEffect(()=>{
  const s=scrollRef.current;if(!s)return;
  const mark=()=>{userScrollAt.current=performance.now();};
  const keys=(e:KeyboardEvent)=>{if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(e.key))mark();};
  s.addEventListener("wheel",mark,{passive:true});s.addEventListener("touchmove",mark,{passive:true});s.addEventListener("keydown",keys);s.addEventListener("pointerdown",mark,{passive:true});
  return()=>{s.removeEventListener("wheel",mark);s.removeEventListener("touchmove",mark);s.removeEventListener("keydown",keys);s.removeEventListener("pointerdown",mark);};
 },[]);
 // New messages and live progress keep the conversation at its end, only while the person is pinned there and not scrolling; the chat's own
 // scroll only (scrollTo), never scrollIntoView.
 const live=turn?allSteps(turn.state).length+(turn.state.result?1:0)+(turn.state.stages.length)+(turn.state.focusLog?.length??0)*100:0;
 useEffect(()=>{
  const s=scrollRef.current;if(!s||!shouldAutoScroll(pinned.current,performance.now()-userScrollAt.current))return;
  if(s.querySelector("[data-playing]"))return;   // a game in play holds its place (components/wait-game.tsx); the end can wait
  s.scrollTo({top:s.scrollHeight,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 },[messages.length,live]);
 function onChatScroll(){
  const s=scrollRef.current;if(!s)return;
  const top=s.scrollTop,end=s.scrollHeight-top-s.clientHeight<8;
  pinned.current=pinnedAfterScroll(pinned.current,end,performance.now()-userScrollAt.current<400);
  // Only a real change re-renders the chat: a render per scroll event re-ran every card (and the live canvas) while the person scrolled.
  setEdges(e=>e.start===top<8&&e.end===end?e:{start:top<8,end});
  // Phones: scrolling back folds the composer's toolbar and slides the top bar away; at the end they come back (Whoush).
  if(end)setCompact(false);else if(top<lastTop.current-24)setCompact(true);else if(top>lastTop.current+24)setCompact(false);
  lastTop.current=top;
 }

 // The live board or the waiting game, never both (owner, 2026-12-14): the board only while it really shows work moving.
 const boardActive=useBoardActive(turn?.state??null);
 const hasSite=files.includes("index.html")||Boolean(projects?.find(x=>x.id===project)?.hasSite)||Boolean(turn?.state.wrote.some(w=>/\/site\//.test(w)));
 const showPreview=hasSite&&previewOpen;
 const site=project?siteUrl(project):"";
 const lastReply=useMemo(()=>{for(let i=messages.length-1;i>=0;i--)if(messages[i].role==="qooler")return i;return -1;},[messages]);
 const previewToggle=(size:"sm"|"default")=><Button type="button" variant="outline" size={size} onClick={()=>setPreviewOpen(o=>!o)} aria-expanded={showPreview} aria-controls="qooler-preview" className="shrink-0">
  <Icon icon={showPreview?ChevronLeft:Eye} aria-hidden="true"/>{showPreview?S.preview.close:S.preview.open}</Button>;
 const reloadPreview=()=>setVersion(v=>v+1);
 // A turn's reply types in the moment it arrives; the stored copy that replaces it at the end shows at once, so nothing is typed twice.

 const widgetCtx:WidgetContext={project,urlFor,rev:version,onHover,pointing,onRestore:restore,
  // A pilot widget during a running pilot job is the live artboard; after the job, the stored card.
  livePilot:letter=>busy&&canvasView&&turn&&designLive(turn.state)&&livePilotBoard(canvasView,letter,busy)?<LivePilot view={canvasView} letter={letter} media={turn?.state.media}/>:null};
 // The turn's cards: the work card first, then each place Qooler moved to; whatever is worked on is last, just above the composer.
 const workSpec:WidgetSpec={key:"work",kind:"work",renderer:"work",title:turn?.state.canvas?S.canvas.label:S.widgets.work,crumbs:[]};
 // During a build or a design job, Qooler's own focus (a page, a file, "working here") only moves its pointer and Follow on the artboards and the
 // build card: it never opens a card of its own (that paused the live view and showed raw code). A place the person points at still opens.
 const log=(turn?.state.focusLog??[]).filter(f=>f.reason==="direction"&&!["file","page","work"].includes(f.widget));
 const cards=turn&&!turn.state.result&&!turn.state.end?ordered(cardsFromLog(workSpec,log,(w,r)=>resolveSpec(w,r))):[];
 return <RefsProvider value={refsApi}><CommentsProvider value={commentsApi}><RailShell current="chat" activeProjectId={project} onProjectCreated={id=>router.push("/?project="+encodeURIComponent(id))} onNotice={setNotice}
  mobileAction={hasSite?previewToggle("sm"):undefined} floatingMobileHeader mobileHeaderHidden={compact}>
  <main id="main" className="flex min-h-0 flex-1 flex-col md:flex-row">
   <h1 className="sr-only">{S.app.heading}</h1>
   {/* The preview: after the chat on desktop (md:order-last), covering it on a phone until closed; it grows in and out (Whoush's flex-grow transition). */}
   <section id="qooler-preview" aria-label={S.preview.panel} inert={!showPreview||undefined} aria-hidden={!showPreview||undefined}
    className={(showPreview?"flex":"hidden")+" surface-preview min-h-0 flex-1 flex-col max-md:pt-14 md:order-last md:flex md:min-w-0 md:basis-0 md:overflow-hidden md:transition-[flex-grow,opacity] md:duration-300 md:ease-out motion-reduce:transition-none "+(showPreview?"md:grow md:opacity-100":"md:grow-0 md:opacity-0")}>
    <div className="flex items-center gap-2 border-b border-line-tertiary px-4 py-2">
     <span className="min-w-0 flex-1 truncate type-label text-fg-primary">{S.preview.title}</span>
     <CommentToolButton on={panelComment} onToggle={()=>setPanelComment(c=>!c)}/>
     <Button type="button" variant="ghost" size="icon" onClick={reloadPreview} aria-label={S.preview.reload} title={S.preview.reload}><Icon icon={RotateCw} aria-hidden="true"/></Button>
     {hasSite&&<Button variant="ghost" size="icon" render={<a href={site} target="_blank" rel="noreferrer"/>} nativeButton={false} aria-label={S.preview.newTab} title={S.preview.newTab}><Icon icon={ExternalLink} aria-hidden="true"/></Button>}
     <Button type="button" variant="ghost" size="icon" onClick={()=>{setPreviewOpen(false);requestAnimationFrame(()=>promptRef.current?.focus());}} aria-label={S.preview.close} title={S.preview.close} className="max-md:hidden"><Icon icon={X} aria-hidden="true"/></Button>
    </div>
    {showPreview&&<div className="relative flex min-h-0 flex-1" ref={el=>{if(el&&el.clientWidth&&el.clientWidth!==panelW)queueMicrotask(()=>setPanelW(el.clientWidth));}}
     onKeyDown={e=>{if(e.key==="Escape"&&panelComment){e.preventDefault();setPanelComment(false);}}}>
     <iframe ref={panelFrame} key={version} src={site+"?v="+version} title={S.preview.frameTitle(project??"")} className="min-h-0 w-full flex-1 border-0 bg-background"/>
     <PreviewComments frame={()=>panelFrame.current} scale={1} identity={{site:"1"}} width={panelW} on={panelComment} onDone={()=>setPanelComment(false)}/>
    </div>}
   </section>
   <section aria-label={S.app.chatLabel} className={(showPreview?"hidden md:flex":"flex")+" relative min-h-0 flex-1 flex-col border-line-tertiary md:min-w-0 md:basis-[22rem] md:transition-[flex-grow] md:duration-300 md:ease-out motion-reduce:transition-none lg:basis-[26rem] "+(showPreview?"md:grow-0 md:border-e":"md:grow")}
    onDragEnter={e=>{if(!hasFiles(e))return;e.preventDefault();dragDepth.current+=1;setDragging(true);}}
    onDragOver={e=>{if(hasFiles(e))e.preventDefault();}}
    onDragLeave={e=>{if(!hasFiles(e))return;dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setDragging(false);}}
    onDrop={onDrop}>
    {dragging&&<div aria-hidden="true" className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-card border border-dashed border-primary bg-surface-base/90 type-title text-fg-primary">
     <Icon icon={UploadIcon} size={32} aria-hidden="true"/>{S.chat.dropHere}
    </div>}
    <div role="status" aria-live="polite" className="sr-only">{dragging?S.chat.dropHere:""}</div>
    {hasSite&&<div className="hidden border-b border-line-tertiary px-4 py-2 md:block">
     <div className="mx-auto flex w-full max-w-3xl items-center justify-end gap-3">{previewToggle("default")}</div>
    </div>}
    {notice&&<div className="border-b border-line-tertiary px-4 py-3 max-md:pt-16"><Alert role="status"><Icon icon={Info} aria-hidden="true"/><AlertDescription className="flex items-start gap-2"><span className="min-w-0 flex-1">{notice}</span>
     <button type="button" onClick={()=>setNotice("")} aria-label={S.rail.closeMenu} className="hit-area rounded-control text-fg-secondary hover:text-fg-primary"><Icon icon={X} size={16} aria-hidden="true"/></button></AlertDescription></Alert></div>}
    {/* Native scrolling (Whoush: momentum, and no script running on every frame under the glass bars). */}
    <div ref={scrollRef} onScroll={onChatScroll} className="scrollbar-right min-h-0 flex-1 overflow-y-auto overscroll-contain">
     <div role="log" aria-live="polite" aria-label={S.app.chatLabel} style={{paddingBottom:composerH+56}} className={"mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 p-4"+(notice?"":" max-md:pt-24")}>
      {/* No project yet is the same empty view: the first message starts the project. */}
      {!messages.length&&!loading&&!turn&&(project||projects?.length===0)&&<ChatEmpty onStarter={t=>void send({message:t,files:[]})} disabled={busy||starting}/>}
      {starting&&<p role="status" className="type-body-sm text-fg-secondary">{S.chat.starting}</p>}
      {loading&&<p role="status" className="type-body-sm text-fg-secondary">{S.chat.opening}</p>}
      {/* The person's messages: at the start, in a filled bubble with their files above it as cards. Qooler's: full-width text, then its cards. */}
      {messages.map((m,i)=>{
       const k=keyOf(m),last=i===messages.length-1;
       if(m.role==="user"){
        const sent=project?sentFiles(project,m):[];
        return <div key={k+i} className="group flex flex-col items-start gap-2">
         {sent.length>0&&<ul aria-label={S.attach.sentLabel} className="flex max-w-full flex-wrap gap-2">{sent.map(a=><SentAttachmentCard key={a.id} item={a} onPreview={()=>openViewer(sent,a)}/>)}</ul>}
         {m.steer&&!m.comment&&<span className="type-caption text-(color:--whoush-primary-ink)">{S.widgets.steer}{m.target?" · "+pointingLabel(m.target as Target):""}</span>}
         {m.comment&&<CommentChip comment={m.comment} status={comments.find(c=>c.id===m.comment!.id)?.status??m.comment.status} onShow={()=>showComment(m.comment!)}/>}
         <div className="whoush-widget max-w-[85%] whitespace-pre-wrap break-words rounded-card px-4 py-3.5 type-body-sm text-fg-primary"><span className="sr-only">{S.chat.you}</span><MessageText text={m.comment?m.comment.text:m.text}/></div>
         <MessageReactions reactions={memory.reactions[k]} onToggle={e=>remember(mm=>({...mm,reactions:{...mm.reactions,[k]:toggleReaction(mm.reactions[k],e,"user")}}))}/>
         <div className="-mt-1"><MessageActions edge={edges.start||edges.end} text={m.text} at={m.at} now={now} onRerun={()=>void send({message:m.text,files:[]})} rerunDisabled={busy||loading}/></div>
        </div>;
       }
       const done=memory.turns[k],meta:ReplyMeta|undefined=done?.result?{cost:done.result.cost,ms:done.result.ms}:undefined;
       const stopnote=m.resume?.trim(),view=views[i],failed=failedOutcome(done);
       const card=view?.kind==="pilots"&&m.pilots
        ?<div className="flex flex-col gap-3"><ReplyText text={m.text||S.chat.noReply}/>{latestSets.has(i)?pilotSet(m.pilots,view.actionable,view.chosen,k)
          // An earlier set folds behind one quiet row; it opens in place.
          :<EarlierRow label={S.lineage.earlierDirections(m.pilots.cards.length)}>{pilotSet(m.pilots,view.actionable,view.chosen,k)}</EarlierRow>}</div>
        :view?.kind==="approval"&&m.approval
        ?<div className="flex flex-col gap-3"><ReplyText text={m.text||S.chat.noReply}/>
          <VersionedApproval api={versionsApi} approval={m.approval} key={m.approval.version+(view.decided??"")} request={m.approval.request} waiting={view.waiting&&!acting} decided={view.decided}
           onApprove={view.waiting?()=>{const v=m.approval!.version;void hubAct("approve:"+view.scope+v,p=>view.scope==="template"?approveTemplate(p,v):approveFoundation(p,v));}:undefined}
           onRequestChanges={view.waiting?()=>prefill(changesPrefix(m.approval!.version),changesFollow(m.approval!)):undefined}
           superseded={view.superseded?"v"+view.superseded:undefined}/></div>
        :view?.kind==="approved"&&m.approved
        ?<div className="flex flex-col gap-2"><ReplyText text={m.text}/>
          {m.approved.label&&<ApprovedCard label={m.approved.label} name={m.approved.name} preview={m.approved.preview}
           thumb={<ThumbActions tag={m.approved.label.replace(/\s+v(\d+)$/,"-v$1")} label={m.approved.label+(m.approved.name?" · "+m.approved.name:"")}
            onOpen={approvedImage(m.approved.preview)?()=>setViewer({items:[{id:"approved:"+m.at,kind:"image",name:m.approved!.label!,url:approvedImage(m.approved!.preview)!}],index:0}):undefined} openId={"approved:"+m.at}/>}/>}
          <DecidedLine version={m.approved.version} label={m.approved.label} offer={view.offerTemplates?()=>void send(templatesRequest()):undefined}/></div>
        // A job that ended failed: said plainly, with Try again resending the same request (the studio's own note stays in the record).
        :failed
        ?<FailedCard answered={!last} busy={busy} onTryAgain={last&&!busy?()=>{const r=retryRequest(lastReq.current,messages[i-1]);if(r)void send(r);}:undefined}/>
        :stopnote
        ?<StopNoteCard text={m.text} answered={!last} busy={busy} onCarryOn={last&&!busy?()=>void send(carryOnPayload(m.resume!)):undefined}/>
        :m.question
         ?<QuestionCard lead={m.question.lead} question={m.question.question} choices={m.question.choices} waiting={last&&!busy} onChoose={choose}
           answeredWith={!last?messages[i+1]?.text:undefined} onAnswer={()=>promptRef.current?.focus()}/>
         :null;
       const preview=project&&(done?.wrote.some(w=>/\/site\//.test(w))||(i===lastReply&&hasSite&&!turn))
        ?<SitePreviewCard project={project} src={site} version={version} state="ready" onOpen={()=>setPreviewOpen(true)} onReload={reloadPreview}/>:null;
       return <div key={k+i} className="group flex flex-col gap-3">
        {card??<ReplyText text={m.text||S.chat.noReply} after={preview}/>}
        {/* "Show me the footer": exactly that place, here in the conversation. */}
        {m.widget&&(()=>{const sp=resolveSpec(m.widget.widget,m.widget.ref,m.widget.url);return <WidgetCard spec={sp}><WidgetView spec={sp} ctx={widgetCtx}/></WidgetCard>;})()}
        <SuggestionChips choices={suggestionsFor(messages,i,busy)} onPick={c=>void send(suggestionRequest(c))}/>
        {/* The round's research phases, folded: the same cards it showed while it worked, from the stored message (else this browser's record of the turn). */}
        {(()=>{const sp=pipelineFromStory(m.story)??(done?.pipeline??null);return sp&&hasResearch(sp)?<ResearchFold pipeline={sp}/>:null;})()}
        {boardsOf(m).map(b=>refBoard(b))}
        {done&&<TurnSteps summary={turnSummary(done)} done={doneStages(done,false,false)}/>}
        {done?.artifact&&versionLine(done.artifact)}
        <div className="-mt-2"><MessageActions edge={edges.start||edges.end} text={m.text} at={m.at} now={now} meta={meta}/></div>
       </div>;
      })}
      {/* The turn in progress: Whoush's live progress until the reply arrives, then the reply (or the front desk's question) at once. */}
      {turn&&!(turn.state.end&&(!turn.state.error||failedOutcome(turn.state)))&&<div className="flex flex-col gap-3">
       {turn.state.result&&!turn.state.result.error
        ?turn.state.question
         ?<QuestionCard lead={turn.state.question.lead} question={turn.state.question.question} choices={turn.state.question.choices} waiting={false}/>
         :turn.state.pilots&&turn.state.canvas&&designLive(turn.state)
          ?<CanvasHandover canvas={turn.state.canvas}><div className="flex flex-col gap-3"><ReplyText text={turn.state.result.text} animate/>{pilotSet(turn.state.pilots,false)}</div></CanvasHandover>
          :<><ReplyText text={turn.state.result.text} animate/>{turn.state.pilots&&pilotSet(turn.state.pilots,false)}{turn.state.approval&&<ApprovalCard request={turn.state.approval.request} waiting={false}/>}{turn.state.artifact&&versionLine(turn.state.artifact)}
           {turn.state.shown&&(()=>{const sp=resolveSpec(turn.state.shown.widget,turn.state.shown.ref,turn.state.shown.url);return <WidgetCard spec={sp}><WidgetView spec={sp} ctx={widgetCtx}/></WidgetCard>;})()}</>
        :!turn.state.end&&<FlipList className="flex flex-col gap-3">{cards.map(c=>c.id==="work"
         ?(c.state==="active"
          ?<div key="work" className="flex flex-col gap-3">{turn.state.canvas&&boardActive
           // A pilot job: the Live Canvas is the progress view; the step list folds under Details.
           ?<LiveCanvas opened={designLive(turn.state)} activity={turn.state.activity??0} canvas={turn.state.canvas} view={canvasView} media={turn.state.media} pipeline={turn.state.pipeline} checks={turn.state.checks} onHover={onHover} pointing={pointing} caption={turn.state.caption??null} prevCaption={turn.state.prevCaption} next={turnNext(turn.state)} details={stepDetails(turn.state,project)}/>
           // A build: the real site as Mobile, Tablet and Desktop artboards, live, with the build card; a quick reply or a question: the caption alone.
           :project&&!turn.state.result?.quick&&turn.state.triage!=="reply"&&turn.state.triage!=="ask"&&turn.state.triage!=="lookup"&&turn.state.triage!=="show"&&designLive(turn.state)&&boardActive
            ?<BuildLive caption={turn.state.caption??{text:currentStage(turn.state),seq:0}} prevCaption={turn.state.prevCaption} next={turnNext(turn.state)} typing={!reduced} details={stepDetails(turn.state,project)}
              site={site} title={project} version={version} activity={turn.state.activity??0} writes={lastSiteWrite(turn.state)?.n??0} steps={allSteps(turn.state)} stage={turn.state.stages.at(-1)?.stage} ended={Boolean(turn.state.end)}/>
            :<CaptionBar caption={turn.state.caption??{text:currentStage(turn.state),seq:0}} prev={turn.state.prevCaption} next={turnNext(turn.state)} typing={!reduced} live={!turn.state.end} details={stepDetails(turn.state,project)}/>}</div>
          :<PausedHeader key="work" title={turn.state.canvas?S.canvas.label:S.widgets.work}/>)
         // A place Qooler moved to (or the person pointed at): the active one carries the caption; one it has finished with is a receipt line.
         :<WidgetCard key={c.id} spec={c.spec} state={c.state==="active"?"active":"receipt"} receipt={c.receipt}
           top={c.state==="active"?<CaptionBar caption={turn.state.caption??null} prev={turn.state.prevCaption} next={turnNext(turn.state)} typing={!reduced} live={!turn.state.end} details={stepDetails(turn.state,project)}/>:undefined}>
           <WidgetView spec={c.spec} ctx={widgetCtx}/></WidgetCard>)}</FlipList>}
       {turn.state.stopnote&&<StopNoteCard text={turn.state.stopnote.text} answered/>}
       {turn.state.refs?.map(b=>refBoard(b))}
      </div>}
      {voice.bar.bubble&&<LiveVoiceBubble final={voice.bar.bubble.final} interim={voice.bar.bubble.interim}/>}
      {/* The waiting game sits here, outside the live turn, so a run the person started goes on when the work is ready (owner, 2026-12-14). */}
      <TurnWait state={turn?.state??null} turnKey={turn?.jobId??null} note={<LeaveNote project={project}/>}/>
      <div ref={endRef}/>
     </div>
    </div>
    {/* The tray and the composer float over the chat as glass (Whoush) and scroll together; the chat scrolls under them. */}
    <div ref={composerRef} data-composer="" onFocusCapture={()=>setCompact(false)} onPointerDown={()=>setCompact(false)} className="whoush-glass whoush-glass-bottom pointer-events-none absolute inset-x-0 bottom-0 z-20 flex max-h-[64dvh] min-h-0 flex-col [&_form]:pointer-events-auto [&_[role=alert]]:pointer-events-auto">
     {error&&<div className="mx-auto w-full max-w-3xl px-4 pb-2"><Alert variant="destructive" role="alert">
      <Icon icon={CircleAlert} aria-hidden="true"/><AlertTitle>{S.chat.error}</AlertTitle><AlertDescription>{error}</AlertDescription>
     </Alert></div>}
     <div className="scrollbar-right flex min-h-0 flex-col overflow-y-auto">
      <form ref={formRef} onSubmit={e=>void submit(e)} className="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-3 p-4">
       <AttachmentTray count={attachments.length} problems={problems} reading={reading} onDismiss={key=>setProblems(list=>list.filter(p=>p.key!==key))}/>
       <input ref={fileInput} type="file" multiple hidden accept={ATTACHMENT_ACCEPT} onChange={e=>{const fs=Array.from(e.target.files??[]);e.target.value="";e.target.accept=ATTACHMENT_ACCEPT;
        // Picked for "Attach my files": the answer is prefilled, so one tap sends the files with it. A cancelled picker fires nothing and changes nothing.
        const answer=attachAnswer.current;attachAnswer.current=null;if(fs.length&&answer)setDraft(answer);void addFiles(fs);}}/>
       <Label className="sr-only" id="qooler-prompt-label">{S.chat.promptLabel}</Label>
       {/* Voice on: the bar itself turns the brand's filled surface, with the equalizer and Stop; what is said becomes the person's bubble above. */}
       <p className="sr-only" aria-live="polite">{voice.said}</p>
       {voice.bar.on?<div className="rounded-control bg-primary text-primary-foreground"><VoiceBarControls level={voice.level} onStop={voice.stop}/></div>:
       <ComposerField compact={compact} id="qooler-prompt" handleRef={promptRef} value={draft} onValueChange={v=>{if(busy&&!draft.trim()&&v.trim())startPointing();if(!v.trim()){setIntent(undefined);setPointing(null);}setDraft(v);}} onPaste={onPaste} placeholder={S.chat.placeholder}
        labelledBy="qooler-prompt-label" describedBy="qooler-prompt-hint" maxLength={20000}
        onSubmitShortcut={()=>{if((draft.trim()||attachments.length)&&!busy&&!reading&&!starting)formRef.current?.requestSubmit();}}
        startPad="sm:ps-24" startAction={<div className="flex items-center gap-1"><InsertMenu disabled={reading||starting} onPick={item=>pickFiles(item.accept)}/>
         {/* "#": the same references list as typing "#", with a search field; a pick drops the tag at the caret. */}
         <RefPopup open={refOpen} onOpenChange={setRefOpen} trigger={<button type="button" disabled={!project} aria-label={S.refs.list} title={S.refs.hint}
           className="hit-area flex size-9 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"><Icon icon={Hash} aria-hidden="true"/></button>}>
          {refOpen&&<RefSearch onClose={()=>setRefOpen(false)} onPick={x=>{setRefOpen(false);requestAnimationFrame(()=>promptRef.current?.insertTag(x.tag));}}/>}
         </RefPopup></div>}
        top={attachments.length>0||refCards.length>0?<ul aria-label={refCards.length?S.refs.cards:S.attach.listLabel} className="flex items-stretch gap-2 overflow-x-auto pb-2">
         {attachments.map(a=><AttachmentCard key={a.id} item={a} onRemove={()=>removeAttachment(a.id)} onPreview={()=>openViewer(attachments,a)} onMention={()=>promptRef.current?.insertText(displayTag(a.tag)+" ")}/>)}
         {/* The message's "#" references, after the files, in text order; ✕ takes the tag out of the text. */}
         {refCards.map(x=><RefCard key={x.tag} item={x} onRemove={()=>setDraft(d=>removeTag(d,x.tag))}
          onOpen={x.preview||x.url?()=>setViewer({items:[{id:"ref:"+x.tag,kind:"image",name:x.label,url:(x.preview??x.url)!}],index:0}):undefined}/>)}
        </ul>:undefined}
        endPad={speech?"sm:pe-24":"sm:pe-14"}
        // The primary button sends; while Qooler works it stops the turn (docs/DESIGN_SYSTEM-additions.md: Stop).
        endAction={<div className="flex items-center gap-1">
         {/* The browser's own speech recognition, where it exists (no key, no server): the words go into the field live. */}
         {speech&&<button type="button" disabled={starting} onClick={voice.start} aria-label={S.voiceBar.start} title={S.voiceBar.start}
          className="hit-area flex size-9 shrink-0 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"><Icon icon={Mic} aria-hidden="true"/></button>}
         {busy&&draft.trim()&&<Button type="submit" size="icon" aria-label={S.chat.send} title={S.chat.send}><Icon icon={ArrowUp} aria-hidden="true"/></Button>}
         {busy
         ?<Button type="button" size="icon" variant="secondary" onClick={()=>void stop()} disabled={stopping} aria-busy={stopping||undefined} aria-label={stopping?S.chat.stopping:S.chat.stop} title={S.chat.stop}>
          <Icon icon={stopping?LoaderCircle:Square} aria-hidden="true" className={stopping?"animate-spin motion-reduce:animate-none":"fill-current"}/></Button>
         :<Button type="submit" size="icon" disabled={reading||starting||(!project&&projects===null)||(!draft.trim()&&!attachments.length)} aria-label={S.chat.send} title={S.chat.send}>
          <Icon icon={ArrowUp} aria-hidden="true"/></Button>}</div>}/>}
       <p id="qooler-prompt-hint" className="sr-only">{S.chat.promptHint}</p>
      </form>
     </div>
    </div>
   </section>
   {zip&&<ZipViewer key={zip.src} open name={zip.name} src={zip.src} onClose={()=>setZip(null)}/>}
   <MediaViewer items={viewer?.items??[]} index={viewer?viewer.index:null} onIndexChange={i=>setViewer(v=>v&&{...v,index:i})} onClose={()=>setViewer(null)}
    restoreFocusTo={item=>document.querySelector<HTMLElement>('[data-viewer-open="'+CSS.escape(item.id)+'"]')}/>
   {confirmDialog}
   <p className="sr-only" aria-live="polite">{commentSaid}</p>
   <BrowserPreview target={pinPreview} onClose={()=>setPinPreview(null)}/>
  </main>
 </RailShell></CommentsProvider></RefsProvider>;
}

/** A comment's chip above the person's message: where it is ("A · Mobile · Hero") and how it stands; a tap shows it on its design. */
function CommentChip({comment:c,status,onShow}:{comment:{id:string;target:CommentTarget};status:CommentItem["status"];onShow:()=>void}){
 const where=commentChip(c.target);
 return <button type="button" onClick={onShow} aria-label={S.comments.chip(where)+", "+S.comments.status[status]} data-status={status}
  className="q-comment-chip inline-flex max-w-full items-center gap-1.5 rounded-control px-2 py-1 text-sm motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
  <Icon icon={MapPin} size={16} aria-hidden="true" className="size-4 shrink-0"/><span className="min-w-0 truncate">{where}</span>
  <span className="shrink-0 text-fg-tertiary">· {S.comments.status[status]}</span></button>;
}
