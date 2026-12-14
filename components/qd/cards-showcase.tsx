"use client";
import {useState,type ReactNode} from "react";
import {RefBoardCard} from "@/components/qd/ref-board-card";
import type {RefBoard} from "@/lib/qd/ref-board";
import {Mic,Sparkles,Square} from "lucide-react";
import {Button,Icon} from "@aleeforoughi/feather-react";
import {RailShell} from "@/components/qd/studio-rail";
import {ChatEmpty} from "@/components/qd/chat-empty";
import {MessageText,ReplyText} from "@/components/qd/message-text";
import {MessageActions,useNow} from "@/components/qd/message-actions";
import {MessageReactions,toggleReaction,type Reaction} from "@/components/qd/message-reactions";
import {TurnProgress,TurnSteps} from "@/components/qd/type-out";
import {ThinkingWait} from "@/components/qd/thinking-wait";
import {LeaveNote} from "@/components/qd/leave-note";
import {QuestionCard} from "@/components/qd/question-card";
import {FailedCard,StopNoteCard} from "@/components/qd/stop-note-card";
import {SitePreviewCard} from "@/components/qd/preview-card";
import {PilotSet} from "@/components/qd/pilot-card";
import {ApprovalCard,DecidedLine} from "@/components/qd/approval-card";
import {AttachmentCard,SentAttachmentCard} from "@/components/qd/attachment-card";
import {AttachmentTray} from "@/components/qd/attachment-tray";
import {ComposerField} from "@/components/qd/composer-field";
import {InsertMenu} from "@/components/qd/insert-menu";
import {VoiceMode,type Transcribe} from "@/components/qd/voice-mode";
import {WaitingStage} from "@/components/qd/wait-game";
import {GalleryThumbs,GenerationGallery,galleryFocusOn,type GalleryFocus} from "@/components/qd/generation-gallery";
import {MediaViewer,type ViewerItem} from "@/components/qd/media-viewer";
import {WidgetHeader} from "@/components/qd/widget";
import {currentCards,currentStage,currentSteps,doneStages,liveLines,turnSummary} from "@/lib/qd/stages";
import {carryOnPayload} from "@/lib/qd/stopnote";
import {SAMPLE_APPROVAL,SAMPLE_ATTACHMENTS,SAMPLE_GALLERY,SAMPLE_MESSAGES,SAMPLE_PILOTS,SAMPLE_PROJECT,SAMPLE_QUESTION,SAMPLE_SITE,SAMPLE_STOPNOTE,SAMPLE_TURN_DONE,SAMPLE_TURN_RUNNING,SAMPLE_SITE_VERSIONS,SAMPLE_FOUNDATION,SAMPLE_TEMPLATES,SAMPLE_TEMPLATE_APPROVAL,SAMPLE_SUGGEST,SAMPLE_TURN_RESUMED} from "@/lib/qd/sample-data";
import {S} from "@/lib/qd/strings";
import {VersionLine,VersionList,useConfirm} from "@/components/qd/site-versions";
import {FoundationBook} from "@/components/qd/brand-hub";
import {VoiceBarDemo} from "@/components/qd/canvas-replay";
import {changesPrefix,commentPrefix,confirmRestore,suggestionRequest,templatesRequest,oneMoreMessage,withRevisions} from "@/lib/qd/pilots";
import {SuggestionChips} from "@/components/qd/suggestion-chips";
import {BuildReplay,CanvasReplay,WorkReplay} from "@/components/qd/canvas-replay";

/** The showcase's voice demo: no speech-to-text runs; it says how long it heard. */
const demoTranscribe:Transcribe=async audio=>({text:"(Demo) I heard about "+Math.max(1,Math.round(audio.size/4000))+" seconds of audio. The studio has no speech-to-text yet."});

function Block({id,title,source,children}:{id:string;title:string;/** Where it comes from: the Whoush component, or the addition. */source:string;children:ReactNode}){
 return <section aria-labelledby={id} className="flex flex-col gap-4 border-t border-line-tertiary pt-8">
  <div className="flex flex-col gap-1"><h2 id={id} className="type-title text-fg-primary">{title}</h2><p className="type-caption text-fg-secondary">{source}</p></div>
  {children}
 </section>;
}

/**
 * /dev/cards: every card and widget the Qooler chat adopts from Whoush, and every addition to Whoush's system (docs/DESIGN_SYSTEM-additions.md), with
 * realistic sample data. Interactive where it helps to judge them (choices, approval, pilots, viewer, voice), and nothing is sent to the studio: actions
 * show what they would send in the status line at the top.
 */
export function CardsShowcase(){
 const now=useNow();
 const [said,setSaid]=useState("");
 const say=(what:string)=>setSaid(what);
 const [reactions,setReactions]=useState<Reaction[]>([{emoji:"🔥",by:"qooler"}]);
 const [draft,setDraft]=useState("Use the showroom photo for the hero.");
 const [voice,setVoice]=useState(false);
 const {ask,dialog}=useConfirm();
 const restore=(v:number)=>void confirmRestore(v,()=>ask(S.versions.restoreTitle(v),S.versions.restoreBody,S.versions.restore),async ver=>{say("Restore site v"+ver);});
 const [focus,setFocus]=useState<GalleryFocus|null>(null);
 const [viewer,setViewer]=useState<{items:ViewerItem[];index:number}|null>(null);
 const viewItems:ViewerItem[]=SAMPLE_GALLERY.map(g=>({id:g.id,kind:g.kind,name:g.title,url:g.url,caption:g.caption}));
 return <RailShell current="cards">
  <main id="main" className="scrollbar-right min-h-0 flex-1 overflow-y-auto">
   <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 p-4 md:p-8">
    <header className="flex flex-col gap-2">
     <h1 className="type-heading-1 text-fg-primary">{S.cards.title}</h1>
     <p className="type-body-sm text-fg-secondary">{S.cards.intro}</p>
     <p role="status" aria-live="polite" className="min-h-6 type-caption text-(color:--whoush-primary-ink)">{said&&"Would send: "+said}</p>
    </header>

    <Block id="seed" title="Seed: the empty chat" source="Whoush ChatEmpty, with Qooler's starters (addition: Starters).">
     <div className="whoush-widget rounded-card"><ChatEmpty onStarter={t=>say(t)}/></div>
    </Block>

    <Block id="messages" title="Messages, reactions and actions" source="Whoush message bubble, MessageReactions and MessageActions (hover or focus to see the bar); the reply's markdown and Details fold are additions.">
     <div className="group flex flex-col items-start gap-2">
      <div className="whoush-widget max-w-[85%] whitespace-pre-wrap break-words rounded-card px-4 py-3.5 type-body-sm text-fg-primary"><span className="sr-only">{S.chat.you}</span><MessageText text={SAMPLE_MESSAGES[0].text}/></div>
      <MessageReactions reactions={reactions} onToggle={e=>setReactions(r=>toggleReaction(r,e,"user"))}/>
      <div className="-mt-1"><MessageActions edge text={SAMPLE_MESSAGES[0].text} at={SAMPLE_MESSAGES[0].at} now={now} onRerun={()=>say(SAMPLE_MESSAGES[0].text)}/></div>
     </div>
     <div className="group flex flex-col gap-3">
      <ReplyText text={SAMPLE_MESSAGES[1].text} after={<SitePreviewCard project={SAMPLE_PROJECT} src={SAMPLE_SITE} version={1} state="ready" onOpen={()=>say("(opens the preview panel)")} onReload={()=>say("(reloads the preview)")}/>}/>
      <TurnSteps summary={turnSummary(SAMPLE_TURN_DONE)} done={doneStages(SAMPLE_TURN_DONE,false)}/>
      <div className="-mt-2"><MessageActions edge text={SAMPLE_MESSAGES[1].text} at={SAMPLE_MESSAGES[1].at} now={now} meta={{cost:SAMPLE_TURN_DONE.result?.cost,ms:SAMPLE_TURN_DONE.result?.ms}}/></div>
     </div>
    </Block>

    <Block id="canvas" title="Live Canvas: directions being drawn" source="Addition: the Live Canvas, its live caption and Next line, the designer's cursor, and the handover to PilotSet. Replays a realistic pilot job from fixtures in public/samples/drafts/.">
     <CanvasReplay/>
    </Block>

    <Block id="work-chat" title="Work in the chat: widgets, directions and resuming" source="Addition: widget cards, the work card's pause and receipt, pointing, and the FLIP move back to the bottom. A build; the person points at the footer; a section widget opens; a design-system widget for a token change; then Resuming.">
     <WorkReplay/>
    </Block>

    <Block id="build-cursor" title="Live Canvas during a build" source="Addition: the designer's cursor and drawing sweep over the live site preview, a site file written every few seconds.">
     <BuildReplay/>
    </Block>

    <Block id="suggest" title="Suggested next steps" source="Addition: SuggestionChips, Whoush's one-tap suggestion row under a reply. Only on the last message, only while nothing runs; a tap sends the step, shown as its label.">
     <div className="flex flex-col gap-3"><ReplyText text="Lovely. The site is live and the taster books straight from Instagram. Here is what most studios like yours do next."/>
      <SuggestionChips choices={SAMPLE_SUGGEST} onPick={c=>{const r=suggestionRequest(c);say(r.display+" → "+r.message);}}/></div>
    </Block>

    <Block id="progress" title="Live progress: stages, story and steps" source="Whoush TurnProgress, driven by the studio's stage, note and tool events. Open it to see the stages done and the steps under each.">
     <TurnProgress current={currentStage(SAMPLE_TURN_RUNNING)} live={liveLines(SAMPLE_TURN_RUNNING)} steps={currentSteps(SAMPLE_TURN_RUNNING)} cards={currentCards(SAMPLE_TURN_RUNNING)} done={doneStages(SAMPLE_TURN_RUNNING,true)} why={S.progress.why}/>
     <TurnProgress current={currentStage(SAMPLE_TURN_RESUMED)} live={liveLines(SAMPLE_TURN_RESUMED)} done={[]} why={S.progress.why}/>
     <TurnProgress current={S.stages.live.planning} live={SAMPLE_TURN_RUNNING.stages.find(s=>s.stage==="planning")?.story??[]} done={[{text:S.stages.done.reading,details:[]}]} why={S.progress.why}/>
    </Block>

    <Block id="question" title="Question card" source="Whoush AgentQuestion, as Qooler's QuestionCard: the front desk's lead, the question, one-tap answers. A recommended answer and Or I'll decide are shown in the second.">
     <QuestionCard lead={SAMPLE_QUESTION.lead} question={SAMPLE_QUESTION.question} choices={SAMPLE_QUESTION.choices} waiting onChoose={c=>say(c.label+" → "+c.send)}/>
     <QuestionCard question="Shall the product pages keep the dark ground of Signal?" choices={[{label:"Keep it dark",send:"Keep the product pages dark, like the homepage."},{label:"Go light",send:"Make the product pages light."}]}
      recommended="Keep it dark" waiting onChoose={c=>say(c.label)} onDecide={()=>say(S.question.decided)}/>
     <QuestionCard question={SAMPLE_QUESTION.question} waiting={false} answeredWith="Private buyers"/>
    </Block>

    <Block id="pilots" title="Pilot card: three design pilots" source="Addition: PilotSet and PilotCard (after Qooe Tunes' pilot cards and switcher), on Whoush's widget anatomy, with Feather's Tradeoff.">
     <PilotSet pilots={SAMPLE_PILOTS} waiting onChoose={p=>say("Choose "+p.letter+": "+p.name)} onComment={p=>say(commentPrefix(p)+"… (intent: revise, that pilot)")} onMix={text=>say(text+" (intent: pilots)")} onMore={()=>say(oneMoreMessage(SAMPLE_PILOTS.map(p=>p.letter))+" (intent: more-pilots)")}/>
     <PilotSet pilots={SAMPLE_PILOTS} round={2} waiting={false} chosen="c" added={["C"]}/>
     {/* A revise of A: the revision sits next to its original, "A · <name> (revised)", and only it is marked new. */}
     <PilotSet pilots={withRevisions([...SAMPLE_PILOTS,{...SAMPLE_PILOTS[0],id:SAMPLE_PILOTS[0].id+"-r"}])} waiting={false} added={[SAMPLE_PILOTS[0].letter]}/>
    </Block>

    <Block id="templates" title="Template pilots: page structures" source="Addition: PilotSet for templates. The card leads with the structure (a numbered outline), a desktop and phone toggle for the tall preview in a scrolling frame, and the skeleton link; no palette or type, since all three share the foundation.">
     <PilotSet pilots={SAMPLE_TEMPLATES} waiting onChoose={p=>say("Choose template "+p.letter+": "+p.name)} onComment={p=>say(commentPrefix(p)+"… (intent: revise, that structure)")}
      onMix={text=>say(text+" (intent: templates)")} onMore={()=>say(oneMoreMessage(SAMPLE_TEMPLATES.map(p=>p.letter),"template")+" (intent: more-templates)")}/>
     <ApprovalCard request={SAMPLE_TEMPLATE_APPROVAL} waiting onApprove={()=>say("POST template/approve {version:1}")} onRequestChanges={()=>say(changesPrefix(SAMPLE_TEMPLATE_APPROVAL.version)+"… (intent: revise, that template version)")}/>
     <DecidedLine version={1} offer={()=>{const r=templatesRequest();say(r.message+" (intent: "+r.intent+")");}}/>
     <DecidedLine version={1}/>
    </Block>

    <Block id="approval" title="Approval card" source="Addition: ApprovalCard, on Whoush's widget anatomy, with Feather's WhyDisclosure.">
     <ApprovalCard request={SAMPLE_APPROVAL} waiting onApprove={()=>say("Approve "+SAMPLE_APPROVAL.version)} onRequestChanges={()=>say(changesPrefix(SAMPLE_APPROVAL.version)+"… (intent: revise, that foundation version)")}/>
     <ApprovalCard request={{...SAMPLE_APPROVAL,preview:undefined,why:undefined}} waiting={false} decided="approved"/>
     {/* A revise replaced this version: a quiet record. */}
     <ApprovalCard request={SAMPLE_APPROVAL} waiting={false} superseded="v2"/>
    </Block>

    <Block id="versions" title="Site versions" source="Addition: VersionLine (under a reply whose build was saved to the Brand Hub) and VersionList, with Whoush's confirm dialog before Restore.">
     <VersionLine version={4} status="proposed" versions={SAMPLE_SITE_VERSIONS} onApprove={()=>say("Approve site v4")} onRestore={restore}/>
     <VersionLine version={3} status="approved" versions={SAMPLE_SITE_VERSIONS} onRestore={restore}/>
     <div className="whoush-widget rounded-card p-4"><VersionList versions={SAMPLE_SITE_VERSIONS} onRestore={restore}/></div>
    </Block>

    <Block id="hub" title="Brand Hub: the foundation as a brand book" source="Addition: the Brand Hub page (/hub). Here its foundation chapter with sample data.">
     <div className="flex flex-col gap-8"><FoundationBook view={SAMPLE_FOUNDATION}/></div>
    </Block>

    <Block id="stopnote" title="Stop note" source="Addition: StopNoteCard. Carry on sends the studio's resume request, shown as Carry on.">
     <StopNoteCard text={SAMPLE_STOPNOTE} onCarryOn={()=>{const p=carryOnPayload("Carry on from where you stopped. My request was: make the homepage feel like our showroom.");say(p.display+" → "+p.message);}}/>
     <StopNoteCard text={SAMPLE_STOPNOTE} answered/>
    </Block>

    <Block id="failed" title="A job that ended failed" source="Addition: FailedCard. Only after an end with status failed; Try again resends the same request and intent.">
     <FailedCard onTryAgain={()=>say("Try again → the same request, files and intent")}/>
     <FailedCard answered/>
    </Block>

    <Block id="preview" title="Site preview card" source="Whoush PreviewCard, re-pointed at the site: building (Whoush's waiting stage; hover it to play), ready, and no site yet.">
     <SitePreviewCard project={SAMPLE_PROJECT} src={SAMPLE_SITE} version={0} state="building" steps={9} status={S.stages.live.building}/>
     <SitePreviewCard project={SAMPLE_PROJECT} src={SAMPLE_SITE} version={2} state="ready" onOpen={()=>say("(opens the preview panel)")} onReload={()=>say("(reloads the preview)")}/>
     <SitePreviewCard project={SAMPLE_PROJECT} src={SAMPLE_SITE} version={0} state="none"/>
    </Block>

    <Block id="refs" title="Research board" source="Qooe Research: the pictures found for what the person asked, one action to keep the chosen ones, and where each came from in a closed section.">
     <RefBoardCard board={SAMPLE_REFS} onView={()=>say("(opens the picture full screen)")}/>
    </Block>

    <Block id="thinking" title="While a long step thinks" source="Opens after 15 s of a long step: the waiting game with the step, a percentage and about how long is left, from the studio's measured estimate (studio/steptimes.py).">
     <ThinkingWait label="Choosing the directions and their moodboards" estimate={215} note={<LeaveNote/>}/>
    </Block>

    <Block id="wait" title="Waiting stage and game" source="The waiting stage and Qooler's highway game: a chase view, points at the level's multiplier, two lives, Game over with the board. The second card starts a run a level in, to show the colours change.">
     <div className="whoush-widget flex max-w-[36rem] flex-col gap-3 rounded-card p-4"><WaitingStage status="Making the pilots…" percent={42}><span className="whoush-generating pointer-events-none absolute inset-0"/></WaitingStage></div>
     <div className="whoush-widget flex max-w-[36rem] flex-col gap-3 rounded-card p-4" data-game-later=""><WaitingStage status="A run that starts at level 2, to show the level colours" percent={64} startAt={8}><span className="whoush-generating pointer-events-none absolute inset-0"/></WaitingStage></div>
    </Block>

    <Block id="attachments" title="Composer, insert menu and attachment cards" source="Whoush composer frame (MentionTextarea), InsertMenu, AttachmentCard, AttachmentTray; the Stop control is an addition.">
     <AttachmentTray count={SAMPLE_ATTACHMENTS.length} reading={false} problems={[{key:"p",name:"showreel.mov",message:S.attach.tooBig(20)}]} onDismiss={()=>say("(dismisses the note)")}/>
     <ComposerField id="cards-prompt" value={draft} onValueChange={setDraft} placeholder={S.chat.placeholder} labelledBy="cards-prompt-label" onSubmitShortcut={()=>say(draft)}
      startPad="sm:ps-14" startAction={<InsertMenu onPick={i=>say("(opens the file picker for "+i.title+")")}/>}
      top={<ul aria-label={S.attach.listLabel} className="flex items-stretch gap-2 overflow-x-auto pb-2">{SAMPLE_ATTACHMENTS.map(a=><AttachmentCard key={a.id} item={a} onRemove={()=>say("(removes "+a.name+")")} onPreview={a.kind==="image"?()=>setViewer({items:[{id:a.id,kind:a.kind,name:a.name,url:a.previewUrl,tag:a.tag}],index:0}):undefined}/>)}</ul>}
      endPad="sm:pe-24" endAction={<div className="flex items-center gap-1">
       <Button type="button" size="icon" variant="ghost" onClick={()=>setVoice(true)} aria-label={S.voice.label} title={S.voice.label}><Icon icon={Mic} aria-hidden="true"/></Button>
       <Button type="button" size="icon" variant="secondary" aria-label={S.chat.stop} title={S.chat.stop} onClick={()=>say("(stops the turn)")}><Icon icon={Square} aria-hidden="true" className="fill-current"/></Button>
      </div>}/>
     <span id="cards-prompt-label" className="sr-only">{S.chat.promptLabel}</span>
     <ul aria-label={S.attach.sentLabel} className="flex flex-wrap gap-2">{SAMPLE_ATTACHMENTS.slice(0,2).map(a=><SentAttachmentCard key={a.id} item={a}/>)}</ul>
    </Block>

    <Block id="voice" title="Voice in the composer" source="Addition: the Voice bar. The composer turns purple with an equalizer and Stop; spoken words fill the person's bubble (interim lighter) and are sent after a pause. Here with a scripted recogniser. Whoush's VoiceMode stays below for reference.">
     <VoiceBarDemo/>
     <Button type="button" variant="outline" onClick={()=>setVoice(true)} className="self-start"><Icon icon={Mic} aria-hidden="true"/>{S.voice.label}</Button>
     <VoiceMode open={voice} maxSeconds={60} onClose={()=>setVoice(false)} onTranscript={t=>say(t)} transcribe={demoTranscribe}/>
    </Block>

    <Block id="gallery" title="Gallery and full-screen viewer" source="Whoush GenerationGallery, GalleryThumbs and MediaViewer (arrow keys, swipe, zoom).">
     <div className="surface-preview flex h-[32rem] overflow-hidden rounded-card"><GenerationGallery items={SAMPLE_GALLERY} focus={focus} onView={id=>setViewer({items:viewItems,index:viewItems.findIndex(v=>v.id===id)})}/></div>
     <div className="flex items-center gap-3"><GalleryThumbs items={SAMPLE_GALLERY} current={focus?.id??null} onPick={id=>setFocus(galleryFocusOn(id))} className="h-64"/>
      <p className="type-caption text-fg-secondary">The strip on its own, as the studio shows it at the edge while the preview is closed.</p></div>
    </Block>

    <Block id="widget" title="Widget anatomy" source="Whoush WidgetHeader and WidgetActions: every card above is built from these.">
     <div className="whoush-widget flex flex-col gap-4 rounded-card p-4"><WidgetHeader icon={Sparkles} title="A clear title"/><p className="type-body-sm text-fg-primary">The content in the middle, the actions at the very bottom.</p></div>
     <div className="whoush-widget flex flex-col gap-4 rounded-card p-4"><WidgetHeader icon={Sparkles} title="Waiting for you" tone="attention"/></div>
    </Block>
   </div>
  </main>
  {dialog}
  <MediaViewer items={viewer?.items??[]} index={viewer?viewer.index:null} onIndexChange={i=>setViewer(v=>v&&{...v,index:i})} onClose={()=>setViewer(null)}/>
 </RailShell>;
}

/** A sample research board (pictures are flat placeholders: the cards page never talks to the studio). */
const REF_PIC=(c:string)=>"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect width='400' height='300' fill='${c}'/></svg>`);
const SAMPLE_REFS:RefBoard={id:"R-sample",what:"Googoosh in 1970, hair and stage outfit",kind:"character",state:"done",spent:0.08,picks:[
 {id:"a",crop:REF_PIC("#8a6f5a"),image:REF_PIC("#8a6f5a"),note:"Stage portrait, 1971, short bob and high collar",page:"https://commons.wikimedia.org/wiki/File:Example_1.jpg",source:"commons",licence:"CC BY-SA 4.0",relevance:9,use:"look-only"},
 {id:"b",crop:REF_PIC("#5a6f8a"),image:REF_PIC("#5a6f8a"),note:"Magazine cover, 1970",page:"https://commons.wikimedia.org/wiki/File:Example_2.jpg",source:"commons",licence:"Public domain",relevance:8,use:"look-only"},
 {id:"c",crop:REF_PIC("#6f8a5a"),image:REF_PIC("#6f8a5a"),note:"Concert photo, 1972",page:"https://example.com/archive/1972",source:"web",relevance:7,use:"look-only"}]};
