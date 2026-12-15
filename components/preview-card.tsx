"use client";
import {WaitingStage} from "@/components/wait-game";
import {CHAT_MEDIA_MAX_H,CHAT_MEDIA_W,chatMediaStyle} from "@/components/chat-picture";
import {useState} from "react";
import {TagText} from "@/components/message-text";
import {SAVE_AGAIN_FA,useSaveFromUrl} from "@/components/share-actions";
import {BadgeCheck,Lightbulb,Brush,Clapperboard,Download,Image as ImageIcon,Maximize2,RotateCcw,Shuffle,TriangleAlert,VolumeX,Wand2,Check,LoaderCircle} from "lucide-react";
import {Badge,Button,Icon} from "@aleeforoughi/feather-react";
import {displayTag} from "@/lib/attachments";
import {jobStateFa} from "@/lib/projects";
import {fa} from "@/lib/format";
import {useJobLive} from "@/components/generation-preview";
import type {JobView} from "@/lib/studio-types";

/** «زیباسازی»'s self-check on the card. */
export const BEAUTY_READY_FA="آماده‌ی انتشار:",BEAUTY_NOT_READY_FA="هنوز آماده‌ی انتشار نیست:";
/** Whoush's own review of a result: the question after its words, and the two answers. */
export const REVIEW_ASK_FA="یه بار دیگه با پرامپت جدید اصلاحش کنم یا همین خوبه؟",REVIEW_FIX_FA="آره، اصلاحش کن",REVIEW_KEEP_FA="همین خوبه";
export const OPEN_PREVIEW_FA="نمایش",CLOSE_PREVIEW_FA="بستن نمایش";
/** Shown when a plan cannot be run again because the server no longer has it (a restart). */
/** The «زیباسازی» package's card while it works between and inside its generations (one job, as far as the user is concerned). */
export const PKG_WORKING_FA="دارم زیباسازی رو کامل می‌کنم…";
export const PKG_FINAL_FA="دارم نسخه‌ی نهایی رو با ژست مدلینگ می‌سازم…";
export const PKG_FINAL_LABEL_FA="نسخه‌ی نهایی",PKG_RETOUCH_LABEL_FA="بدون ژست";
/** The package could not go on (its model is no longer offered for the next picture): it stops there; nothing more is charged. */
/** A «زیباسازی» step came back unchanged (not charged) and is being tried once more on the same card. */
export const PKG_RETRY_FA="بار اول تقریباً همون عکس برگشت؛ نورونی کسر نشد. دارم یه بار دیگه امتحان می‌کنم…";
/** A «زیباسازی» step that came back unchanged twice is skipped (owner, 2026-11-09: "skip it, continue"): nothing is charged for it, and the package goes on. */
export const PKG_SKIP_FA="تغییر زیادی لازم نداشت؛ نورونی براش کسر نشد. می‌رم سراغ مرحله‌ی بعد…";
export const PKG_SKIPPED_FA="زیباسازی آماده‌ست. این مرحله تغییر زیادی لازم نداشت و نورونی براش کسر نشد:";
/** The step's name in front of a skip line: «چهره و پوست»: … */
export const pkgSkipFa=(titleFa:string)=>"«"+titleFa+"»: "+PKG_SKIP_FA;
export const pkgSkippedFa=(titleFa:string)=>PKG_SKIPPED_FA+" «"+titleFa+"»";
export const PKG_STOPPED_FA="زیباسازی کامل نشد؛ بیشتر از چیزی که ساخته شد نورونی کسر نشد. یه بار دیگه امتحان کن.";
export const RERUN_GONE_FA="این برنامه دیگه روی سرور نیست؛ درخواستت رو یه بار دیگه بفرست تا از نو بسازمش.";
/** The states a generation can be run again from: it stopped without an output. */
export const RETRY_STATES=["failed","canceled","released","lost"];
export type PreviewOutput={kind:"image"|"video";url:string};

/**
 * A finished picture at the card's full width and its own shape (owner, 2026-11-08: "the generated image card is stretching the image"). The ratio the
 * plan asked for only reserves the height until the picture loads; then the picture's real size decides. A locked edit comes back at the photo's own
 * shape (3:2) even when the model was asked for a 4:5 close-up, and forcing the planned box squeezed it.
 */
function OutputImage({url,ratio,onSize}:{url:string;ratio?:string;onSize:(url:string,w:number,h:number)=>void}){
 const read=(img:HTMLImageElement|null)=>{if(img?.complete&&img.naturalWidth&&img.naturalHeight)onSize(url,img.naturalWidth,img.naturalHeight);};
 // eslint-disable-next-line @next/next/no-img-element -- a provider output URL shown as the card's preview
 return <img ref={read} src={url} alt="" onLoad={e=>read(e.currentTarget)} style={ratio?{aspectRatio:ratio}:undefined} className={"block h-auto w-full rounded-control object-contain "+CHAT_MEDIA_MAX_H}/>;
}


/**
 * A generation's preview as a card in the conversation. On top, full width inside the card (16:9): the output, an image (a button that opens the preview panel)
 * or a video with its own player controls, or the kind's icon while there is no output yet. Under it, «پیش‌نمایش #تولید-۱», the job state and the message, as a
 * button that opens the preview panel on this generation. Shown for every generation with a preview, so the panel can always be brought back from the chat.
 */
export function PreviewCard({tag,state,messageFa,job,model,output:jobOutput,video,onOpen,onEdit,onView,onRetry,onSwitch,retryNeurons,aspect,onFix,onKeep,fixing,busy}:{tag?:string;state:string;messageFa:string;
 /** «آره، اصلاحش کن» and «همین خوبه» on Whoush's own review of the result; `fixing` while the fix is being quoted and started; `busy` while Whoush works on another turn. */onFix?:()=>void;onKeep?:()=>void;fixing?:boolean;busy?:boolean;
 /** The job, for its live status line while it works (the same line as the preview panel). */job?:JobView;model?:string;
 output?:PreviewOutput;video?:boolean;onOpen:()=>void;
 /** Full screen (the viewer): a tap on the image, or the corner button on a video. */onView?:()=>void;
 /** «ویرایش با قلم» on a finished image. */onEdit?:()=>void;
 /** «دوباره بساز» on a generation that stopped without an output (owner, 2026-11-07), with its price when known. */onRetry?:()=>void;retryNeurons?:number;
 /** A refused generation on the other model the server suggests (`job.alternative`). */onSwitch?:()=>void;
 /** The ratio asked for («9:16»): the picture's box is reserved before it loads, so the chat does not jump when it arrives (Safari has no scroll anchoring). */aspect?:string}){
 const live=useJobLive(job??{state,messageFa},video?"video":"image",model);
 // The «زیباسازی» package (owner, 2026-11-08: one card, one price, only the retouched and the final pictures): while it runs, its first picture is never
 // shown; the card shows one progress over the whole package, then the retouched picture while the last one is made; at the end, the final picture with
 // the retouched one beside it.
 const pkg=job?.pkg,pkgRunning=Boolean(pkg&&pkg.done<pkg.steps&&!RETRY_STATES.includes(state)),alt=job?.altOutputs?.find(o=>o.kind==="image");
 const stepPct=live.active?(live.percent??0):state==="completed"?100:0,pkgPercent=pkg?Math.max(1,Math.min(99,Math.round((pkg.done+stepPct/100)/pkg.steps*100))):0;
 const [showAlt,setShowAlt]=useState(false);
 const output=pkgRunning?(alt?{kind:"image" as const,url:alt.url}:undefined):showAlt&&alt?{kind:"image" as const,url:alt.url}:jobOutput;
 const line=pkgRunning?PKG_WORKING_FA:live.active?live.status:messageFa;
 const planned=aspect&&/^\d{1,2}:\d{1,2}$/.test(aspect)?aspect.split(":").map(Number):undefined;
 // The output's real shape once it loads (a locked edit comes back at the photo's own shape); the planned one reserves the space until then.
 const [real,setReal]=useState<{url:string;w:number;h:number}|null>(null);
 const onSize=(url:string,w:number,h:number)=>{if(real?.url!==url||real.w!==w||real.h!==h)setReal({url,w,h});};
 const size=output&&real?.url===output.url?[real.w,real.h]:planned&&planned[0]&&planned[1]?planned:undefined;
 const ratio=size?size[0]+" / "+size[1]:undefined;
 const label=OPEN_PREVIEW_FA+(tag?" "+displayTag(tag):"");
 // «دانلود» (owner, 2026-11-08): on a phone, the share sheet with «Save Image» / «Save Video»; elsewhere a download (components/share-actions.tsx).
 const saveOutput=useSaveFromUrl(output?.url??"",{name:"output",mime:output?.kind==="video"?"video/mp4":"image/png",kind:output?.kind==="video"?"video":"image",tag:tag??"generation1"});
 // While it works (no output yet): the same sweep and progress foot as the preview panel (owner, 2026-11-07).
 const working=(pkgRunning&&!output)||(live.active&&!output&&live.percent!==null);
 // A generation that stopped without an output: the card turns red with the reason and a rerun button (owner, 2026-11-07).
 const failed=!output&&RETRY_STATES.includes(state);
 // The placeholder keeps a 16:9 frame; a real output sets its own frame, so the whole image or video shows at its own ratio (never cropped to fill).
 // An output fills the card's width and takes the height of its own ratio (owner, 2026-11-08): never cut, no empty space around it. The ratio reserves
 // that height before the picture loads, so the chat does not jump.
 const frame="relative flex w-full items-center overflow-hidden rounded-control text-fg-secondary",media=frame+(output?" justify-start":" aspect-video justify-center bg-surface-hover");
 return <div data-preview-card={tag??""} data-failed={failed||undefined} style={chatMediaStyle(output&&size?size[0]/size[1]:undefined,260)} className={"flex flex-col gap-3 rounded-card p-3 "+CHAT_MEDIA_W+" "+(failed?"bg-destructive/10":"whoush-widget")}>
  {/* The card reads top to bottom (owner, 2026-11-08): its title, the picture, the description, then «ادیت» and «دانلود». The full-screen button sits on
      the picture's top-left corner (the end side in Persian). */}
  {output?.kind==="video"
   ?<span className="relative order-2 block w-full">{onView&&<button type="button" onClick={onView} aria-label={"نمایش تمام‌صفحه"+(tag?" "+displayTag(tag):"")} title="نمایش تمام‌صفحه"
     className="absolute end-1.5 top-1.5 z-10 flex size-7 items-center justify-center rounded-[4px] bg-background/85 text-fg-primary shadow-sm backdrop-blur-sm motion-hover hover:bg-surface-pressed"><Icon icon={Maximize2} size={16} aria-hidden="true"/></button>}<video src={output.url+"#t=0.1"} controls playsInline preload="metadata" onLoadedMetadata={e=>{const v=e.currentTarget;if(v.videoWidth&&v.videoHeight)onSize(output.url,v.videoWidth,v.videoHeight);}} aria-label={"ویدیوی "+(tag?displayTag(tag):"پیش‌نمایش")} className={"block h-auto w-full rounded-control bg-background "+CHAT_MEDIA_MAX_H}/></span>
   :working
    // Waiting (owner, 2026-11-08): hover the frame to play a tiny highway game until the picture is ready (components/wait-game.tsx). The title row
    // above still opens the preview panel.
    ?<WaitingStage status={pkgRunning?(live.active?live.status:PKG_WORKING_FA):live.status} percent={pkgRunning?pkgPercent:live.percent!}><span className="whoush-generating pointer-events-none absolute inset-0"/></WaitingStage>
   :<span className="group relative order-2 block w-full">{output&&onView&&<button type="button" onClick={onView} tabIndex={-1} aria-hidden="true"
     className="absolute end-1.5 top-1.5 z-10 flex size-7 items-center justify-center rounded-[4px] bg-background/85 text-fg-primary shadow-sm backdrop-blur-sm motion-hover hover:bg-surface-pressed"><Icon icon={Maximize2} size={16} aria-hidden="true"/></button>}<button type="button" onClick={output&&onView?onView:onOpen} aria-label={output&&onView?"نمایش تمام‌صفحه"+(tag?" "+displayTag(tag):""):label} className={media+" motion-hover not-disabled:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"}>
    {output
     ?<><OutputImage url={output.url} ratio={ratio} onSize={onSize}/>
      {/* The retouched picture while the package's last picture is made: its progress along the bottom. */}
      {pkgRunning&&<span role="status" className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-background/75 px-3 py-2 type-caption text-fg-primary backdrop-blur-sm">
       <Icon icon={LoaderCircle} size={16} aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none"/>
       <span className="min-w-0 flex-1 truncate">{PKG_FINAL_FA}</span><span className="tabular-nums">{fa(pkgPercent)}٪</span>
       <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" style={{width:pkgPercent+"%"}}/>
      </span>}</>
     :<Icon icon={failed?TriangleAlert:video?Clapperboard:ImageIcon} size={32} aria-hidden="true" className={failed?"text-destructive":undefined}/>}
   </button></span>}
  {failed&&<span role="alert" className="order-4 px-1 type-caption text-destructive">{messageFa}</span>}
  {/* The package's final picture, and its retouched one beside it (before the modelling pose): one tap switches. */}
  {pkg&&!pkgRunning&&alt&&jobOutput&&!failed&&<div role="group" aria-label="نسخه‌ها" className="order-3 flex gap-2">
   {[{alt:false,label:PKG_FINAL_LABEL_FA,url:jobOutput.url},{alt:true,label:PKG_RETOUCH_LABEL_FA,url:alt.url}].map(v=><button key={v.label} type="button" aria-pressed={showAlt===v.alt} onClick={()=>setShowAlt(v.alt)}
    className={"flex min-h-12 flex-1 items-center gap-2 rounded-control p-1.5 text-start type-caption motion-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(showAlt===v.alt?"bg-primary/15 text-fg-primary":"text-fg-secondary hover:bg-surface-hover")}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a Whoush-owned output */}
    <img src={v.url} alt="" className="size-9 shrink-0 rounded-[4px] object-cover"/>{v.label}</button>)}
  </div>}
  {/* Card buttons (owner, 2026-11-08): the full card width, split evenly, at least 48px tall with generous padding. */}
  {failed&&(onRetry||(onSwitch&&job?.alternative))&&<div className="order-4 flex gap-2">
   {/* Refused by the model's own rules (owner, 2026-11-08): the same request on a model with other rules comes first. */}
   {onSwitch&&job?.alternative&&<Button type="button" size="sm" variant="destructive" onClick={onSwitch} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={Shuffle} aria-hidden="true"/>با {job.alternative.name} بساز<span className="type-caption opacity-80">{fa(job.alternative.neurons)} نورون</span></Button>}
   {onRetry&&<Button type="button" size="sm" variant={onSwitch&&job?.alternative?"outline":"destructive"} onClick={onRetry} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={RotateCcw} aria-hidden="true"/>دوباره بساز{retryNeurons?<span className="type-caption opacity-80">{fa(retryNeurons)} نورون</span>:null}</Button>}
  </div>}
  {/* «زیباسازی»'s self-check (owner, 2026-11-08): would you share it for likes, is it beautiful and still you? Ready, or the one thing still holding it back. */}
  {output?.kind==="image"&&job?.beauty&&<p className="order-4 flex items-start gap-1.5 px-1 type-caption text-fg-secondary">
   <Icon icon={job.beauty.shareReady?BadgeCheck:Lightbulb} size={16} aria-hidden="true" className={"mt-0.5 size-4 shrink-0 "+(job.beauty.shareReady?"text-primary":"text-fg-secondary")}/>
   <span><span className="font-medium text-fg-primary">{job.beauty.shareReady?BEAUTY_READY_FA:BEAUTY_NOT_READY_FA}</span> {job.beauty.verdictFa}</span>
  </p>}
  {/* What Whoush would still fix, in its own voice (owner, 2026-11-08: «باید پوست رو طبیعی نگه دارم، ابرو رو برگردونم. یه بار دیگه با پرامپت جدید اصلاح
      کنم اینا رو یا همین خوبه؟»): fix it once more (a new request with its own price) or keep it. Once settled, its words stay and the buttons are gone. */}
  {output?.kind==="image"&&job?.review&&<div className="order-4 flex flex-col gap-2.5 px-1">
   <p className="flex items-start gap-1.5 type-body-sm text-fg-primary"><Icon icon={Lightbulb} size={16} aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary"/>
    <span>{job.review.sayFa} {REVIEW_ASK_FA}</span></p>
   {!job.reviewDone&&(onFix||onKeep)&&<div className="flex gap-2">
    {onFix&&<Button type="button" onClick={onFix} disabled={fixing||busy} aria-busy={fixing||undefined} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={fixing?LoaderCircle:Wand2} aria-hidden="true" className={fixing?"animate-spin motion-reduce:animate-none":undefined}/>{REVIEW_FIX_FA}</Button>}
    {onKeep&&<Button type="button" variant="outline" onClick={onKeep} disabled={fixing||busy} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={Check} aria-hidden="true"/>{REVIEW_KEEP_FA}</Button>}
   </div>}
  </div>}
  {/* A silent video says why (its soundtrack failed the check and was removed): calm, never an error. */}
  {output?.kind==="video"&&job?.audioNoteFa&&<p className="order-4 flex items-center gap-1.5 px-1 type-caption text-fg-secondary"><Icon icon={VolumeX} size={16} aria-hidden="true" className="size-3.5 shrink-0"/>{job.audioNoteFa}</p>}
  {/* In the chat (owner, 2026-11-06): «ادیت» and «دانلود» as action buttons under the picture, not on hover. */}
  {output&&<div className="order-6 flex gap-2">
   {onEdit&&output.kind!=="video"&&<Button type="button" size="sm" variant="secondary" onClick={onEdit} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={Brush} aria-hidden="true"/>ادیت</Button>}
   <Button type="button" size="sm" variant="outline" onClick={()=>void saveOutput.save()} className="h-auto min-h-12 flex-1 px-4 py-3"><Icon icon={Download} aria-hidden="true"/>{saveOutput.again?SAVE_AGAIN_FA:"دانلود"}</Button>
  </div>}
  <button type="button" onClick={onOpen} aria-label={label+": "+jobStateFa(state)}
   className="group/preview order-1 flex w-full items-center gap-2 rounded-control px-1 py-0.5 text-start motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <span className="flex min-w-0 flex-1 flex-col gap-1">
    <span className="flex flex-wrap items-center gap-2">
     <span className="type-label text-fg-primary">پیش‌نمایش{tag?" "+displayTag(tag):""}</span>
     <Badge variant="outline">{jobStateFa(state)}</Badge>
    </span>
   </span>
  </button>
  {!working&&!failed&&<p aria-live={live.active?"polite":undefined} className="order-5 line-clamp-2 px-1 type-caption text-fg-secondary"><TagText text={line}/></p>}
 </div>;
}
