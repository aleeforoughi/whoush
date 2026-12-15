/**
 * Every word Qooler's web chat says, in one place (Whoush keeps its Persian strings beside each component; Qooler gathers them here so another language
 * can come back later as a second object of the same shape). Plain, warm English: short sentences, the person addressed as "you".
 */
export const en={
 app:{name:"Qooe One",title:"Qooe One",description:"Qooe One: pictures and videos made, edited and finished in one conversation.",skip:"Skip to main content",chatLabel:"Conversation with Qooe One",heading:"Qooe One"},
 theme:{dark:"Dark mode"},
 rail:{nav:"Studio navigation",chat:"Chat",hub:"Studio",cards:"Cards and widgets",newProject:"New project",menu:"Menu",menuTitle:"Qooe One menu",closeMenu:"Close menu",menuDescription:"Projects and settings",home:"Qooe One, home"},
 projects:{title:"Projects",loading:"Loading projects",empty:"No projects yet. Your first message in the chat starts one.",error:"Couldn't load the projects. Please try again.",
  options:(t:string)=>"Options for "+t,fresh:"Start a fresh session",freshDone:"Fresh session: Qooe One starts the next message without this conversation's memory.",
  noSite:"No site yet",site:"Site",
  newTitle:"New project",newDescription:"A short, simple name. It becomes the project's folder, so use letters, numbers and hyphens.",nameLabel:"Project name",create:"Create",cancel:"Cancel",creating:"Creating…",badName:"Choose a new, simple name."},
 time:{now:"just now",min:(n:number)=>n+" min ago",hour:(n:number)=>n+(n===1?" hour ago":" hours ago"),day:(n:number)=>n+(n===1?" day ago":" days ago")},
 empty:{title:"What shall we make today?",subtitle:"Tell me the picture or the video you have in mind. I'll plan the shot, the camera and the light, and give you a fixed price before anything is made.",
  starters:"Ways to start",
  starterList:["A product photo of my perfume on wet black stone","A ten-second video of a café in the rain at night","A portrait in soft window light, shot on 85mm"]},
 chat:{you:"You: ",qooler:"Qooe One: ",opening:"Opening the project…",starting:"Starting the project…",startFailed:"Couldn't start a project for this. Try again, or start one with New project.",
  placeholder:"What are we making?",promptLabel:"Message Qooe One",promptHint:"Enter sends, Shift and Enter starts a new line. Attach files with the plus button.",
  send:"Send",sending:"Sending…",stop:"Stop",stopping:"Stopping…",busy:"Qooe One is still working on this project.",
  error:"Something went wrong",offline:"I couldn't reach Qooe One. Please try again.",
  dropHere:"Drop files here",noReply:"(no reply)",carryOnDisplay:"Carry on"},
 reactions:{label:"Reactions",you:"you",qooler:"Qooe One",and:" and ",from:(e:string,who:string)=>e+" from "+who},
 actions:{copy:"Copy",copied:"Copied",rerun:"Send again",cost:(usd:string)=>usd+" spent",seconds:(s:string)=>s+" thinking",meta:"About this reply"},
 stages:{
  live:{reading:"Reading your message…",planning:"Planning the shot, camera and light…",researching:"Researching and finding free references…",building:"Making it…",checking:"Checking the prompt…",reviewing:"Checking the risks before anything is made…",
   brief:"Reading the brief…",research:"Researching award winners and the category…",moodboards:"Making a route and moodboard for each direction…",drawing:"Drawing the directions…",devices:"Fixing each viewport…",gate:"Reviewing it before you see it…"},
  done:{reading:"Read your message",planning:"Planned the shot, camera and light",researching:"Researched and found free references",building:"Made it",checking:"Checked the prompt",reviewing:"Checked the risks before anything is made",
   brief:"Read the brief",research:"Researched award winners and the category",moodboards:"Made the routes and moodboards",drawing:"Drew the directions",devices:"Fixed each viewport",gate:"Reviewed it"}},
 progress:{
  why:"I plan, research and check first with the fastest, cheapest models, so you don't have to make it twice and waste your Neurons.",
  steps:(n:number)=>n+(n===1?" step":" steps"),wrote:(n:number)=>n+(n===1?" file written":" files written"),
  ranCheck:"Ran the browser check",ran:(what:string)=>"Ran: "+what,turn:"What I did this turn",show:"Show what I did",hide:"Hide what I did",details:"Details",more:(n:number)=>"Show "+n+" more"},
 stopnote:{title:"Paused here",carryOn:"Carry on",kept:"Nothing you have is lost: Carry on picks up from exactly here."},
 preview:{title:"Site preview",open:"Preview",close:"Close preview",newTab:"Open in a new tab",reload:"Reload",panel:"Preview",live:"Live",building:"Building",ready:"Ready",
  none:"No site yet. Ask Qooler to make one, and it appears here as it's written.",waiting:"Building the first version…",frameTitle:(p:string)=>"Preview of "+p,
  steps:(n:number)=>n+(n===1?" step":" steps")},
 wait:{working:"Working on it",left:(s:number)=>{const r=Math.max(5,Math.round(s/5)*5),m=Math.floor(r/60),sec=r%60;return "about "+(m?m+" min"+(sec?" "+sec+" s":""):sec+" s")+" left (estimate)";},
  game:{level:(n:number)=>"Level "+n+" · "+n+"×",lvl:(n:number)=>"Level "+n,lifeLeft:"1 life left",best:"Best",kmh:"km/h",over:"Game over",reached:(n:number)=>"Reached level "+n,newBest:"New best",
   board:"Best players",you:"You",again:"Race again",saving:"Saving your score…",saved:(total:number)=>"Saved to your profile · "+total.toLocaleString("en-US")+" points in all",notSaved:"Couldn't save this score just now.",soundOn:"Turn the game's sound on",soundOff:"Turn the game's sound off",clickHint:"Click to shoot",tapHint:"Tap to shoot"},
  leave:"You can leave this page. Qooe One keeps working, and everything will be here when you come back.",
  notifyAsk:"Tell me when it needs me or is ready",notifyEmail:"Email",notifyPhone:"Mobile number, with country code",notifySave:"Save",notifyChange:"Change",notifyOff:"Stop telling me",
  notifyOn:(how:string)=>"We'll let you know at "+how+" if it needs your answer or approval, and when it's ready.",longer:"a little longer than usual",guide:"Steer: move the mouse. | Shoot: click or hold. | Jump: double-click.",guideTouch:"Steer: swipe. | Shoot: tap or hold. | Jump: double-tap.",progress:"Estimated progress",progressText:(n:number)=>"About "+n+" percent (estimate)"},
 attach:{add:"Add a file",search:"Search…",searchLabel:"Search options",options:"Options",noResults:"Nothing matches",
  count:(n:number,max:number)=>n+" of "+max+" files",reading:"Reading the files…",
  note:"Files are sent with your message and kept with this conversation.",
  remove:(name:string)=>"Remove "+name,view:(tag:string)=>"View "+tag+" full screen",openZip:(name:string)=>"Open "+name+" to see the files inside",insert:(tag:string)=>"Insert "+tag+" into the message",dismiss:(name:string)=>"Dismiss the note about "+name,
  tooBig:(mb:number)=>"Too large. Files can be up to "+mb+" MB.",tooMany:(max:number)=>"Up to "+max+" files per message.",unreadable:"Couldn't read this file.",
  listLabel:"Attachments",sentLabel:"Files in this message"},
 kinds:{image:"Image",video:"Video",audio:"Audio",pdf:"PDF",json:"JSON",md:"Markdown",zip:"Zip",file:"File"},
 insert:{
  image:{title:"Photo or image",hint:"Product shots, references, screenshots"},
  brand:{title:"Logo or brand asset",hint:"Logo files, brand guidelines, colour sheets"},
  video:{title:"Video",hint:"Film for the site, or a screen recording"},
  document:{title:"Document",hint:"PDF, Markdown or JSON: a brief, copy, data"},
  groups:{media:"Media",documents:"Documents"}},
 voice:{dictate:"Dictate",dictating:"Listening… what you say goes into the message.",stopDictating:"Stop and keep the text",noSpeech:"I didn't hear anything. Try again.",label:"Voice message",hint:"Talk, then tap the circle to send.",sending:"Writing down what you said…",starting:"Turning on the microphone…",
  close:"Close and discard the recording",send:"Send voice message",again:"Record again",closeShort:"Close",timer:(t:string)=>"Recording time "+t,left:(t:string)=>t+" until recording stops",
  tapAgain:" Tap the circle to record again.",failed:"I couldn't turn that into text. Try again.",offline:"I couldn't connect. Try again.",
  mic:{denied:"Microphone permission wasn't given. Allow it in your browser settings and try again.",missing:"No microphone found.",busy:"Another app is using the microphone. Close it and try again.",unsupported:"This browser can't record audio.",other:"The microphone didn't start. Try again."}},
 viewer:{label:"Full-screen view",close:"Close",prev:"Previous",next:"Next",counter:(i:number,n:number)=>i+" of "+n,zoomIn:"Zoom in",zoomOut:"Zoom out",zoom:"Zoom",missing:"This file isn't available in this browser.",download:"Download"},
 /** The waiting game's start screen and the end of the wait (owner, 2026-12-14). */
 waitStage:{start:"Start game",ready:"Ready!",cont:"Continue?",readyLabel:"Ready! Continue to the chat",full:"Play full screen",exitFull:"Exit full screen",idle:"Play while you wait"},
 /** Units for sizes and durations (lib/format.ts). */
 units:{kb:"KB",mb:"MB",s:"s",min:"min"},
 /** The zip viewer. */
 zip:{label:(n:string)=>"Files in "+n,close:"Close",back:"All files",search:"Find a file",count:(n:number)=>n===1?"1 file":n+" files",
  loading:"Opening the zip…",bad:"This zip couldn't be opened. It may be damaged.",empty:"This zip has no files.",noMatch:"No file matches.",
  pick:"Choose a file to see it.",reading:"Unpacking…",cant:(why:string)=>"This file can't be shown ("+why+"). Download it to open it.",
  binary:"This file isn't text or media, so it can't be shown here. Download it to open it.",download:(n:string)=>"Download "+n,
  cut:(kb:number)=>"Showing the first "+kb+" KB.",root:"Top level"},
 refBoard:{images:(kind:string)=>kind==="other"?"References":kind[0].toUpperCase()+kind.slice(1)+" references",facts:"From the web",
  working:"Looking on the web",none:"Nothing good enough was found. Try other words.",open:"View full screen",pick:"Choose",picked:"Chosen",
  save:(n:number)=>n?"Keep "+n+" in the project":"Choose the ones to keep",saving:"Keeping…",saved:(w:string)=>"Kept in "+w,
  lookOnly:"Look only: never used as a face",styleOnly:"Style only",whereFrom:"Where these came from",licence:(l:string)=>l||"licence unknown",unknown:"Licence unknown: to look at, not to publish",
  source:"Source",relevance:(n:number)=>"Fits "+n+"/10",spent:(usd:number)=>"$"+usd.toFixed(2),sources:(n:number)=>n===1?"1 source":n+" sources",
  dead:"This link did not answer when checked",failed:"Couldn't keep them. Try again."},
 /** The language menu and the first-visit question (lib/lang.ts). Languages themselves are always shown by their own names. */
 language:{menu:"Language",current:(name:string)=>"Language: "+name,title:"Choose your language",later:"You can change it any time from the language menu."},
 gallery:{label:"Pictures in this conversation",show:(t:string)=>"Show "+t},
 widget:{needsYou:"Needs your answer",answer:"Answer"},
 suggest:{label:"Next steps you could take"},
 pilot:{title:"Directions",choose:"Choose",comment:"Ask for changes",approvedPill:"Approved",mix:"Mix",more:"One more direction",moreTemplate:"One more structure",added:"New",revised:(name:string)=>name+" (revised)",chosen:"Chosen",idea:"The idea",palette:"Palette",type:"Type",why:"Why it fits",tradeoffs:"Tradeoffs",
  details:"Rationale and tradeoffs",preview:(n:string)=>"Preview of "+n,openPreview:(n:string)=>"Open "+n+" in a new tab",
  set:"Design pilots",specimen:(n:string)=>"Open the "+n+" specimen",others:"Other directions",previewButton:"Preview",previewOf:(n:string)=>"Preview "+n+" full screen",openPage:"Open page",current:"Current direction",count:(n:number)=>n===1?"1 direction":n+" directions",countTemplates:(n:number)=>n===1?"1 structure":n+" structures",one:(l:string,name:string)=>l+" · "+name,
  commentPrefix:(letter:string,name:string)=>"About pilot "+letter+" ("+name+"): ",
  templateCommentPrefix:(letter:string,name:string)=>"About template "+letter+" ("+name+"): ",
  oneMoreTemplate:(letters:readonly string[])=>"One more structure, different from "+(letters.length<2?letters.join(""):letters.slice(0,-1).join(", ")+" and "+letters.at(-1))+".",
  checksOk:"Brand file valid; text contrast passes WCAG.",checksLabel:"Brand file check",
  showTemplates:"See page structures",showTemplatesMessage:"Show me page structures for the landing page.",
  templatesTitle:"Page structures",templateSet:"Page template pilots",structure:"Structure",slots:(n:number)=>n+(n===1?" section":" sections"),
  desktop:"Desktop",phone:"Phone",viewAs:"Preview size",skeleton:(n:string)=>"Open the "+n+" skeleton page",tallPreview:(n:string,v:string)=>n+", full page, "+v,
  oneMoreMessage:(letters:readonly string[])=>"One more direction, different from "+(letters.length<2?letters.join(""):letters.slice(0,-1).join(", ")+" and "+letters.at(-1))+".",
  mixTitle:"Take each part from one pilot",mixPartNames:{type:"type",palette:"palette",layout:"layout",firstScreen:"first screen",order:"section order",navigation:"navigation"} as Record<string,string>,
  mixLabels:{type:"Type",palette:"Palette",layout:"Layout",firstScreen:"First screen",order:"Section order",navigation:"Navigation"} as Record<string,string>,
  mixFrom:(part:string,letter:string)=>part+" from "+letter,mixSend:"Send the mix",mixSame:"Pick at least two different pilots.",pick:(n:string)=>"Show "+n,of:(i:number,n:number)=>i+" of "+n,swatch:(name:string,value:string)=>name+", "+value},
 approval:{changesPrefix:(v:string)=>"Change in v"+v+": ",price:(p:string)=>"Costs "+p,title:"Ready for your approval",approve:"Approve",changes:"Ask for changes",version:(v:string)=>"Version "+v,affects:"What this affects",approved:(v:string)=>"Approved "+v+".",
  changesAsked:"Changes asked for. Tell me what to change.",exact:"You are approving exactly this version. Anything newer needs its own approval.",why:"Why now?",
  superseded:(v:string)=>"Replaced by "+v+".",supersededTag:"Earlier version"},
 versions:{saved:(v:number)=>"Saved as version "+v,approve:"Approve",approved:"Approved",earlier:"Earlier versions",title:"Site versions",restore:"Restore",current:"Latest",
  restoreAsk:(v:number)=>"Restore v"+v+"? The current site is kept as a version too.",restoreTitle:(v:number)=>"Restore v"+v+"?",restoreBody:"The current site is kept as a version too, so nothing is lost.",
  none:"No saved versions yet.",status:{proposed:"Proposed",approved:"Approved",chosen:"Chosen",rejected:"Rejected",deprecated:"Earlier choice",earlier:"Earlier choice",tampered:"Changed on disk"} as Record<string,string>,v:(n:number)=>"v"+n},
 hub:{title:"Brand Hub",loading:"Opening the Brand Hub…",empty:"No foundation yet. Ask for design directions in the chat.",toChat:"Open the chat",askPilots:"Ask for directions",
  none:"No brand here yet",noneBody:"The Brand Hub keeps a project's directions, its foundation and its site versions. Start in the chat: your first message makes the project.",overview:"Overview",foundation:"The foundation",history:"Foundation history",rounds:"Pilot rounds",sites:"Site versions",downloads:"Downloads",
  state:(s:string)=>({new:"New brand",partial:"Brand in progress",established:"Established brand"} as Record<string,string>)[s]??s,
  approvedV:(v:number)=>"Foundation v"+v+" approved",noApproved:"No approved foundation yet",count:(n:number,one:string,many:string)=>n+" "+(n===1?one:many),
  palette:"Palette in its roles",typeLadder:"Type ladder",spacing:"Spacing",grid:"Grid",ratio:(r:number)=>"Ratio "+r,columns:(n:number)=>n+" columns",margin:(n:number)=>"Margin "+n+"px",gutter:(n:number)=>"Gutter "+n+"px",maxWidth:(n:number)=>"Max width "+n+"px",
  personality:"Personality",voice:"Voice",goal:"Goal",audience:"Audience",positioning:"Positioning",tokens:"Design tokens (tokens.json)",foundationFile:"Foundation (foundation.json)",specimen:"Specimen page",
  specimenOf:(v:number)=>"Specimen of foundation v"+v,templates:"Page templates",templateOf:(v:number)=>"Landing page template v"+v,templateHistory:"Template history",templateRounds:"Template pilot rounds",
  approvedTemplate:(v:number)=>"Template v"+v+" approved",chosenFrom:(r:string)=>"Chosen in "+r,error:"Couldn't read the Brand Hub. Is the studio running on port 8790?"},
 question:{title:"A question for you",recommended:"Recommended",useThis:"Use this",decide:"Or I'll decide",decided:"I'll decide, and tell you what I chose.",
  answered:(a:string)=>"Answered: "+a,other:"Answer in your own words"},
 refs:{refer:"Refer",kind:{design:"Design",piece:"Piece",reference:"Reference",image:"Image"} as Record<string,string>,remove:(x:string)=>"Reference: "+x+", remove",cards:"Files and references",referTo:(x:string)=>"Refer to "+x+" in chat",open:(x:string)=>"Open "+x+" full screen",search:"Search designs, pieces and files",list:"References",kinds:{design:"Designs",piece:"Pieces",reference:"References",image:"Images"} as Record<string,string>,
  none:"Nothing matches.",loading:"Reading…",count:(n:number)=>n===1?"1 reference":n+" references",hint:"Type # to refer to a design, a piece or a file."},
 build:{files:{home:"Home page",page:(n:string)=>n+" page",styles:"Styles",tokens:"Design tokens",interactions:"Interactions",agent:"Agent",images:"Images",films:"Films",fonts:"Fonts",content:"Content",other:"Other files"},
  stage:{building:"Building",checking:"Checking",done:"Done"} as Record<string,string>,
  card:"What Qooler is working on",
  dev:{noChange:"no change",status:{new:"Writing",edit:"Editing",checking:"Checking",done:"Done"} as Record<string,string>,files:(n:number)=>n===1?"1 file":n+" files",
   badge:{html:"HTML",css:"CSS",js:"JS",json:"JSON",image:"IMG",film:"FILM",font:"FONT",other:"FILE"} as Record<string,string>,
   spoken:(name:string,status:string,area:string|undefined,a:number,r:number)=>status+" "+name+(area?", "+area:"")+(a||r?": "+a+" lines added, "+r+" removed":"")},site:"Site",waiting:"The first screen is on its way…"},
 browser:{label:(n:string)=>"Preview: "+n,close:"Close preview",open:(n:string)=>"Preview "+n},
 phases:{brief:"Brief",whoFor:"Who it's for",personas:"The people",goal:"Goal",context:"Context",need:"Needs first",journey:"Their journey",low:"Low point",aha:"Aha moment",
  sitemap:"Site map",success:"Success",research:"Research",category:"Category",toBeat:"The look to beat",patterns:"What the winners share",references:"References",
  moodboards:"Moodboards",openSite:(n:string)=>"Visit "+n,summary:(refs:number,moods:number,chapters=0)=>"Brief · Research "+refs+(refs===1?" reference":" references")+" · "+moods+(moods===1?" moodboard":" moodboards")+(chapters?" · "+chapters+(chapters===1?" chapter":" chapters"):""),
  looking:"Qooler is looking at…",more:(n:number)=>"More · "+n,less:"Less",decided:"What Qooler decided",galleryTitle:"What the best in this category do",insightsTitle:"What the research shows",
  grounds:(d:number,l:number,m:number)=>d+" dark · "+l+" light · "+m+" in between",groundsTitle:"Dark or light grounds",leansTitle:"What winners lean on",awardsTitle:"Awards in the set",paletteTitle:"Each reference's colours",
  personasTitle:"The people it's for",journeyTitle:"Their journey",sitemapTitle:"The site map",moodTitle:"Moodboards",chartAlt:(t:string,v:string)=>t+": "+v,from:(n:string)=>"From "+n,sources:"Sources",story:"How Qooler got here",
  coming:"Coming next",swipe:"Swipe to see each route"},
 pipeline:{label:"Stages",briefReady:"The brief is ready: who it's for, their journey and the site map.",stage:{brief:"Brief",research:"Research",moodboards:"Moodboards",drawing:"Drawing",devices:"Devices",gate:"Review"} as Record<string,string>,
  now:{brief:"Reading the brief…",research:"Researching award winners and the category…",moodboards:"Making a route and moodboard for each direction…",drawing:"Drawing the directions…",devices:"Fixing each viewport…",gate:"Reviewing it before you see it…"} as Record<string,string>,
  research:"Research",references:(n:number)=>n===1?"1 reference":n+" references",moodboard:(l:string)=>l+" · Moodboard",hook:"Hook",aha:"Aha",openSite:(n:string)=>"Open "+n+" in a new tab",
  shot:(n:string)=>n+", screenshot",noShot:"No screenshot",current:(s:string)=>"Now: "+s,doneStage:(s:string)=>s+", done"},
 lineage:{menu:(v:string)=>v,updated:(v:string)=>"Updated to "+v,earlierDirections:(n:number)=>"Earlier directions · "+n,earlierVersions:(n:number)=>"Earlier versions · "+n,restoredFrom:(v:string)=>"Restored from "+v,menuOld:(v:string)=>"Viewing "+v,label:(v:string,latest:boolean)=>"Versions, showing "+v+(latest?", the latest":""),title:"Versions",latest:"Latest",restore:(v:string)=>"Restore "+v,
  restoring:"Restoring…",back:"Back to latest",viewing:(v:string)=>"Viewing "+v+", an earlier version",loading:"Reading the versions…",none:"No earlier versions.",failed:"Couldn't read the versions. Try again.",
  showAll:(n:number)=>"Show all "+n+" directions",showAllTemplates:(n:number)=>"Show all "+n+" structures",preview:(v:string)=>"Preview of "+v},
 assets:{title:"Assets",waiting:"Waiting",failed:"Couldn't make this one",ready:"Ready",generating:"Generating",percent:(n:number)=>n+"%",about:(n:number)=>"about "+n+"%",
  tile:(label:string,kind:string,state:string)=>label+", "+kind+": "+state,count:(n:number)=>n===1?"1 asset":n+" assets",look:"Look at the assets"},
 media:{failed:(slot?:string)=>"Couldn't make this image"+(slot?" · "+slot:""),generating:"Generating…",loading:"Loading…",missing:"Image missing",image:"Image",video:"Film"},
 widgets:{fileNote:(n:string)=>n+": Qooler is working on it. You'll see it on the design.",page:(n:string)=>"Page · "+n,pageWord:"page",section:(n:string)=>"Section · "+n,designSystem:"Design system",foundation:"Brand foundation",hub:"Brand Hub",
  pilot:(l:string)=>"Direction "+l,versions:"Site versions",work:"The work",pointing:(x:string)=>"Pointing at: "+x,paused:"Paused · resumes after your direction",
  backToWork:"Back to the live work",open:"Open",close:"Fold",path:"Path",loading:"Opening…",missing:"This isn't there yet.",working:"Working here",
  heard:(t:string)=>"Got it: "+t,applying:(t:string)=>"Applying your direction: "+t,tokens:"Tokens in the site's CSS",noTokens:"No design tokens yet.",
  version:(v:number)=>"Version "+v,specimen:"Specimen",history:"History",steer:"Direction",asked:"Shown"},
 calm:{direction:"Checking that direction…",background:"Checking…",failed:"I couldn't finish that one.",tryAgain:"Try again"},
 voiceBar:{on:"Voice on",off:"Voice off",speak:"Listening. Speak, and I'll write it as your message.",listening:"Listening",stop:"Stop",start:"Talk to Qooe One"},
 /** The canvas's tools, Figma style. */
 tools:{label:"Tools",move:"Move",hand:"Hand",comment:"Comment"},
 /** Comments on the artboards and previews, Figma style: plain words; the chip says where. */
 comments:{tool:"Comment",toolOn:"Commenting: click where you mean. Esc to stop",key:"C",placeholder:"Add a comment",send:"Send comment",cancel:"Cancel",
  composer:(where:string)=>"Comment on "+where,pin:(n:number,text:string,status:string)=>"Comment "+n+", "+status+": "+text,site:"Site",design:(_kind?:string,v?:number)=>"Design"+(v?" v"+v:""),
  status:{queued:"to do next",applying:"being applied",done:"applied",open:"still to do"} as Record<string,string>,
  spoken:{queued:"Comment added; Qooler will apply it next.",applying:"Qooler is applying your comment.",done:"Your comment is applied.",open:"Your comment is still to do."} as Record<string,string>,
  chip:(where:string)=>"Show where: "+where,failed:"That comment didn't send. Try again."},
 /** The live device check on the artboards: plain words, never a score. The short forms fit a small artboard (the device shows in its name above). */
 checks:{device:{mobile:"phone",tablet:"tablet",desktop:"desktop"} as Record<string,string>,
  pill:{scan:(d:string)=>"Checking on "+d,found:(n:number,d:string)=>(n===1?"1 thing":n+" things")+" to fix on "+d,fixing:(d:string)=>"Fixing it on "+d,holds:(d:string)=>"Holds on "+d,
   error:(d:string)=>"Couldn't check on "+d,review:"Reviewing it"},
  short:{scan:"Checking",found:(n:number)=>n+" to fix",fixing:"Fixing",holds:"Holds",error:"Not checked",review:"Reviewing"},
  caption:{scan:(l:string,d:string)=>"Checking "+l+" on "+d+"…",found:(l:string,n:number,d:string)=>l+" on "+d+": "+(n===1?"1 thing":n+" things")+" to fix",fixing:(l:string,d:string)=>"Fixing "+l+" on "+d+"…",
   holds:(l:string,d:string)=>l+" holds on "+d,review:(l:string)=>"Reviewing "+l+"…"},
  issue:(n:number,label:string,d:string)=>n+". "+label+", on "+d+". Look closer",found:"Things to fix"},
 canvas:{paused:"The live artboards are paused while Qooler thinks; they open again when the design changes.",reopenLabel:"Open the live artboards full screen",card:{directions:"Drawing the directions",structures:"Drawing the page structures",preparing:"Preparing the directions",refining:(n:string)=>"Refining "+n,build:"Building the site"},readingBrief:"Reading your brief…",revising:(name:string)=>name+" · revising",revisingCaption:(name:string)=>"Revising "+name+"…",label:"Live canvas",desktop:"Desktop 1440",fullscreen:"Full screen",openFull:"Open full screen",closeFullscreen:"Close full screen",follow:"Following Qooler",followOff:"Follow Qooler",fit:"Fit",
  zoomIn:"Zoom in",zoomOut:"Zoom out",zoom:"Zoom",devices:"View at",device:{mobile:"Mobile 390",tablet:"Tablet 768",desktop:"Desktop 1440"} as Record<string,string>,
  deviceShort:{mobile:"Mobile",tablet:"Tablet",desktop:"Desktop"} as Record<string,string>,openPreview:(n:string)=>"Open preview of "+n,frames:"Artboards",layers:"Layers",
  look:(n:string)=>"Look at "+n,workspace:"Workspace: watch Qooler design. Drag to pan, pinch or Ctrl and scroll to zoom.",preview:(n:string)=>"Preview: "+n,site:"Site",artboard:(l:string,name?:string)=>"Artboard "+l+(name?", "+name:""),waiting:"Not started",drawingNow:"Drawing now",settled:"Drawn",
  drawing:(l:string,name:string|undefined,what:string)=>"Drawing "+l+(name?": "+name:"")+" · "+what,justDid:(t:string)=>"Just did: "+t,stillOn:(t:string)=>"Still on it · "+t,
  complete:(l:string,name?:string)=>"Pilot "+l+(name?", "+name+",":"")+" is drawn.",cursor:"Qooler",replay:"Replay",phoneTabs:"Artboards",
  pass:{idea:"the idea",paletteType:"palette and type",structure:"structure",firstScreen:"first screen",sections:"sections",hero:"hero",typeLadder:"type ladder",palette:"palette",components:"components and signature"},
  next:{of:(l:string,what:string)=>"Next: "+l+"'s "+what,idea:"direction",paletteType:"palette and type",structure:"structure",firstScreen:"first screen",sections:"sections",hero:"hero",
   typeLadder:"type ladder",palette:"palette",components:"components and signature",sideBySide:"Next: all the directions side by side",plan:"Next: the plan",building:"Next: building the site",check:"Next: the browser check",jury:"Next: a final review"}},
 cards:{title:"Cards and widgets",intro:"Every card and widget the Qooler chat uses, with sample data. Nothing here talks to the studio.",
  back:"Back to the chat",theme:"Theme"}
} as const;

/* Qooe Chat Experience 1.10.0: one overlay per language on `en` (lib/strings-fa.ts, -fi, -ar, -de, -es, -fr…); `S` is the person's language (lib/lang.ts). */
import {LANG,type Lang} from "./lang";
import {base} from "./strings-base";
import {PRODUCT} from "./product";
import {fa} from "./strings-fa";
import {fi} from "./strings-fi";
import {ar} from "./strings-ar";
import {de} from "./strings-de";
import {es} from "./strings-es";
import {fr} from "./strings-fr";
/** The shape every language fills: `en`'s keys and function signatures, with any text. */
type Widen<T>=T extends string?string:T extends (...a:infer A)=>infer R?(...a:A)=>Widen<R>:T extends readonly (infer U)[]?readonly Widen<U>[]:T extends object?{readonly [K in keyof T]:Widen<T[K]>}:T;
export type Strings=Widen<typeof en>;
/** Any part of the shape: what a language overlay (lib/strings-fa.ts) may give. */
type Overlay<T>={readonly [K in keyof T]?:T[K] extends (...a:never[])=>unknown?T[K]:T[K] extends readonly unknown[]?T[K]:T[K] extends object?Overlay<T[K]>:T[K]};
const isObj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const same=(a:unknown,b:unknown):boolean=>typeof a==="function"&&typeof b==="function"?a.toString()===b.toString():JSON.stringify(a)===JSON.stringify(b);
/**
 * `top` over `bottom`, key by key; words and lists are replaced whole. With `tpl` (the template's English, lib/strings-base.ts), a word of `top` is
 * taken only where `bottom` still says what `tpl` says: an overlay translates the template's words, never a product's own.
 */
const over=<T>(bottom:T,top:unknown,tpl?:unknown):T=>{
 if(top===undefined)return bottom;
 if(!isObj(top)||!isObj(bottom))return tpl===undefined||same(bottom,tpl)?top as T:bottom;
 const out:Record<string,unknown>={...bottom};
 for(const [k,v] of Object.entries(top))out[k]=over(out[k],v,tpl===undefined?undefined:isObj(tpl)?tpl[k]:null);
 return out as T;
};
/** Every language the chat has words for, as an overlay on `en` (lib/strings-<key>.ts). A language is offered only once it is here. */
const OVERLAYS:Partial<Record<Lang,Overlay<Strings>>>={fa,fi,ar,de,es,fr};
export const hasWords=(l:Lang)=>l==="en"||Object.hasOwn(OVERLAYS,l);
/** The product's own words in other languages (lib/product.ts `words`), for what it changed in its slot of `en`. */
const own=(PRODUCT as {words?:Partial<Record<Lang,Overlay<Strings>>>}).words?.[LANG];
/** The person's language (lib/lang.ts): the template's words in it, then the product's own; anything untranslated stays in English. */
export const S:Strings=over(over(en,OVERLAYS[LANG],base),own);
