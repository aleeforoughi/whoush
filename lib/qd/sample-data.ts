/**
 * Realistic sample data for /dev/cards, so every card and widget can be seen without the studio. The pilots' palettes are the work being shown (sample
 * brand colours), never interface colours. Nothing here is sent anywhere.
 */
import type {Route} from "./pipeline";
import type {Pilot} from "@/components/qd/pilot-card";
import type {ApprovalRequest} from "@/components/qd/approval-card";
import type {GalleryItem} from "@/components/qd/generation-gallery";
import type {DeskQuestion,JobEvent,QuestionChoice,StoredMessage} from "./api";
import type {LocalAttachment} from "./attachments";
import {applyEvent,emptyTurn,type TurnState} from "./stages";
import {foundationView} from "./hub-view";
import type {SiteVersion} from "@/components/qd/site-versions";

export const SAMPLE_PROJECT="atelier";
export const SAMPLE_SITE="/samples/site.html";

export const SAMPLE_PILOTS:Pilot[]=[
 {id:"a",letter:"A",name:"Quiet Atelier",idea:"A gallery's calm: one piece per screen, the maker's words beside it, nothing else asking for attention.",
  preview:{kind:"image",url:"/samples/pilot-a.svg"},
  palette:[{name:"Ink",value:"#0E0E10"},{name:"Linen",value:"#F4EFE6"},{name:"Terracotta",value:"#C8553D"},{name:"Stone",value:"#8A7F72"}],
  type:{display:"Fraunces",body:"Inter",sample:"Quiet rooms, made by hand."},
  rationale:["The brand sells slow, made-to-order furniture: a gallery pace says that before any copy does.","One terracotta accent marks the one action per screen, so the work leads."],
  tradeoffs:{summary:"Calm and premium, at the cost of density.",gains:["The work is seen large, one piece at a time","Reads as the most premium of the three"],costs:["Fewer products above the fold","Browsing the full range takes more scrolling"]},
  checks:{tokens:"ok",summary:"Brand file valid; text contrast passes WCAG."}},
 {id:"b",letter:"B",name:"Field Notes",idea:"The workshop's notebook: process photos, sketches and measurements laid out like pages you leaf through.",
  preview:{kind:"image",url:"/samples/pilot-b.svg"},
  palette:[{name:"Paper",value:"#F7F3EA"},{name:"Navy",value:"#1F3A5F"},{name:"Brass",value:"#E3B23C"},{name:"Graphite",value:"#3B3B3B"}],
  type:{display:"Instrument Serif",body:"IBM Plex Sans",sample:"Every joint, measured twice."},
  rationale:["Interviews say buyers trust the brand for its process; this route puts the process first.","Annotations double as the product facts, so detail never needs its own page."],
  tradeoffs:{summary:"Warm and credible, but busier.",gains:["Shows craft and proof together","Strong story for press and partners"],costs:["More content to produce and keep current","Busier screens need careful hierarchy on phones"]},
  checks:{tokens:"checked",summary:"Brand file checked."}},
 {id:"c",letter:"C",name:"Signal",idea:"A bold, modern storefront: large product cut-outs on dark, fast filters, and a configurator up front.",
  preview:{kind:"image",url:"/samples/pilot-c.svg"},
  palette:[{name:"Night",value:"#101820"},{name:"Mint",value:"#2DE1C2"},{name:"White",value:"#F2F2F2"}],
  type:{display:"Space Grotesk",body:"Inter",sample:"Configure yours in a minute."},
  rationale:["For the growth goal: shortest path from landing to a configured order.","Dark ground makes the cut-outs pop and keeps the configurator legible."],
  tradeoffs:{summary:"Fastest to buy, least like the brand today.",gains:["Shortest path to purchase","Scales to a large catalogue"],costs:["Departs most from the current brand","Risks reading as any modern store"]},
  checks:{tokens:"ok",summary:"Brand file valid; text contrast passes WCAG."}}
];

export const SAMPLE_APPROVAL:ApprovalRequest={subject:"Homepage, desktop and phone",version:"v3",
 summary:"The hero now leads with the configurator, the collection grid is one column on phones, and the footer carries the showroom hours.",
 affects:["site/index.html and site/css/tokens.css become the approved baseline","The brand profile records Signal as the chosen route","Later changes are proposed against v3, not v2"],
 preview:{kind:"page",url:SAMPLE_SITE},why:"v3 passed the browser check at 360, 768 and 1440px with no floor failures. Approving it lets me build the product pages on it."};

export const SAMPLE_QUESTION:DeskQuestion={lead:"Love that. Before I build, one thing decides the whole layout.",question:"Who should the homepage speak to first?",
 choices:[{label:"Private buyers",send:"Speak to private buyers first: people furnishing their own home."},{label:"Interior designers",send:"Speak to interior designers first: trade buyers who specify for clients."},{label:"You decide",send:"You decide who the homepage speaks to first, and tell me why."}]};

/** Fixed times (22 Nov 2026), so the server and the browser render the same sample. */
const now=1795330000;
export const SAMPLE_MESSAGES:StoredMessage[]=[
 {role:"user",text:"Make the homepage feel more like our showroom.",at:now-900},
 {role:"qooler",text:"Done: the homepage now opens on one piece at a time, the way the showroom does. It passed the browser check at all three sizes.\n\n---\n\n## What changed\n- **Hero:** one full-bleed piece with the maker's line beside it\n- **Grid:** two columns on desktop, one on phones\n\n| Viewport | Check |\n|---|---|\n| 360px | Pass |\n| 1440px | Pass |\n\nNext step: shall I bring the same pace to the product pages?",at:now-600}
];

/** A realistic event sequence from the studio: the stages, the plan's story, steps under each, then the reply. */
export const SAMPLE_EVENTS:JobEvent[]=[
 {type:"stage",stage:"reading"},
 {type:"triage",mode:"make",ms:1430},
 {type:"react",emoji:"🔥"},
 {type:"note",stage:"planning",kind:"story",lines:["Starting from the showroom photos you shared","The hero becomes one piece at a time, like walking in","Terracotta stays the only accent, for the one action","Checking it holds at 360px before the jury sees it"]},
 {type:"stage",stage:"planning"},
 {type:"tool",verb:"Read",path:"projects/atelier/profile.md",wrote:false},
 {type:"tool",verb:"Read",path:"projects/atelier/decisions.md",wrote:false},
 {type:"stage",stage:"researching"},
 {type:"tool",verb:"Used skill",path:"design-process",wrote:false},
 {type:"stage",stage:"building"},
 {type:"tool",verb:"Wrote",path:"projects/atelier/site/css/tokens.css",wrote:true,added:48,removed:0,area:"Whole file"},
 {type:"tool",verb:"Edited",path:"projects/atelier/site/index.html",wrote:true,added:42,removed:6,area:"Hero intro"},
 {type:"stage",stage:"checking"},
 {type:"tool",verb:"Bash",path:"python3 studio/check.py atelier",wrote:false}
];
/**
 * A build replay (the order of a real alee-me build): each site write as the studio sends it, with the lines it added and removed and the part of the
 * page it touched, and what Qooler said as it wrote it. The dev card shows one file at a time, its numbers summed over the turn.
 */
export const SAMPLE_BUILD_STEPS:{step:{verb:string;path:string;wrote:true;added:number;removed:number;area:string;changes?:string};say:string}[]=[
 {step:{verb:"Wrote",path:"projects/atelier/site/css/site.css",wrote:true,added:186,removed:0,area:"Whole file"},say:"Setting the type and the colours for the first screen."},
 {step:{verb:"Wrote",path:"projects/atelier/site/index.html",wrote:true,added:124,removed:0,area:"Whole file"},say:"Putting your portrait first, full height, with the starters under it."},
 {step:{verb:"Edited",path:"projects/atelier/site/index.html",wrote:true,added:42,removed:6,area:"Hero intro",changes:"section, h1, p"},say:"Giving the hero one line, and the starters room."},
 {step:{verb:"Wrote",path:"projects/atelier/site/js/site.js",wrote:true,added:58,removed:0,area:"Portrait push-in",changes:"push in, on scroll"},say:"Making the portrait push in when you ask."},
 {step:{verb:"Edited",path:"projects/atelier/site/css/site.css",wrote:true,added:18,removed:11,area:"Answer styles",changes:"font-size, border, margin"},say:"Giving the answer the title's place, without a border."},
 {step:{verb:"Edited",path:"projects/atelier/site/index.html",wrote:true,added:9,removed:2,area:"AI line under the input",changes:"p, small"},say:"Adding the AI line under the input, small and calm."},
 {step:{verb:"Edited",path:"projects/atelier/site/manifest.json",wrote:true,added:0,removed:0,area:"Whole file"},say:"Checking the app name reads the same on a phone."},
 {step:{verb:"Wrote",path:"projects/atelier/site/agent.json",wrote:true,added:64,removed:0,area:"Whole file",changes:"voice, starters, answers"},say:"Teaching the agent to answer in your voice."}];
const fold=(events:JobEvent[])=>events.reduce<TurnState>(applyEvent,emptyTurn());
/** A turn still running (at the check). */
export const SAMPLE_TURN_RUNNING:TurnState=fold(SAMPLE_EVENTS);
/** The same turn, finished. */
export const SAMPLE_TURN_DONE:TurnState=fold([...SAMPLE_EVENTS,{type:"stage",stage:"reviewing"},{type:"tool",verb:"Asked an agent",path:"Judge the homepage as an Awwwards juror",wrote:false},
 {type:"result",text:SAMPLE_MESSAGES[1].text,cost:0.84,ms:214000,error:false},{type:"end",status:"done"}]);

export const SAMPLE_STOPNOTE="You stopped me after 9 steps. Kept so far: tokens.css, index.html. Carry on picks up from exactly here.";

export const SAMPLE_ATTACHMENTS:LocalAttachment[]=[
 {id:"s1",name:"showroom.svg",kind:"image",mime:"image/svg+xml",bytes:184_000,tag:"image-1",previewUrl:"/samples/upload-1.svg"},
 {id:"s2",name:"brand-guidelines.pdf",kind:"pdf",mime:"application/pdf",bytes:2_400_000,tag:"pdf-1"},
 {id:"s3",name:"copy.md",kind:"md",mime:"text/markdown",bytes:6_200,tag:"md-1"}
];

export const SAMPLE_GALLERY:GalleryItem[]=SAMPLE_PILOTS.map(p=>({id:p.id,title:p.letter+": "+p.name,kind:"image",url:p.preview.url,caption:p.type.display}));

export const SAMPLE_SITE_VERSIONS:SiteVersion[]=[{version:1,status:"proposed",note:"first build"},{version:2,status:"proposed",note:"hero and grid"},{version:3,status:"approved",note:"passed the check at 360, 768 and 1440"},{version:4,status:"proposed",note:"product pages"}];

/** A foundation as the hub stores it (foundation.json and tokens.json), for the brand-book chapter. */
export const SAMPLE_FOUNDATION=foundationView(
 {colors:{primary:"#C8553D",background:"#F4EFE6",text:"#0E0E10"},typography:{fontFamily:{display:"Fraunces",body:"Inter"}}},
 {goal:"Sell made-to-order furniture to people furnishing a home slowly.",audience:"Private buyers, 30 to 55, who visit the showroom before they buy.",positioning:"The calm of a gallery, the honesty of a workshop.",
  personality:["Calm","Exact","Warm"],voice:["Plain","Unhurried"],
  palette_roles:{ink:"#0E0E10 text and rules",linen:"#F4EFE6 ground",terracotta:"#C8553D the one action",stone:"#8A7F72 captions"},
  type_hierarchy:{ratio:1.333,sizes:[72,54,40,30,22,16],families:["Fraunces","Inter"]},spacing:[4,8,16,24,40,64,96],grid:{columns:12,margin:64,gutter:24,max_width:1280}},
 {name:"Quiet Atelier",type:{sample:"Quiet rooms, made by hand."}},"Atelier");

/** Three page templates on one approved foundation: they differ in structure only (studio/templates.py). */
const tpl=(id:string,letter:string,name:string,idea:string,structure:{slot:string;purpose:string}[],rationale:string[],tradeoffs:Pilot["tradeoffs"]):Pilot=>({id:"template-landing-r1/v"+id,kind:"template-landing-r1",stage:"template",
 letter,name,idea,preview:{kind:"image",url:"/samples/template-"+letter.toLowerCase()+".svg"},phone:"/samples/template-"+letter.toLowerCase()+"-phone.svg",page:SAMPLE_SITE,
 palette:[],type:{display:"",body:"",sample:""},structure,rationale,tradeoffs});
export const SAMPLE_TEMPLATES:Pilot[]=[
 tpl("1","A","Long Story","One long scroll, each section a full-height scene with one action.",
  [{slot:"Hero",purpose:"The studio in one line and Book a taster"},{slot:"Taster class",purpose:"What two hours on the wheel feel like"},{slot:"Four-week course",purpose:"Dates, price, what you take home"},{slot:"Gift cards and shop",purpose:"Buy without leaving the page"},{slot:"Visit",purpose:"Hours and the map"},{slot:"FAQ",purpose:"The five questions people DM"}],
  ["Visitors arrive from Instagram on a phone and scroll; a story keeps them moving.","One action per scene keeps booking in reach."],{summary:"Calm and persuasive, but long.",gains:["Strong first impression","Booking always one tap away"],costs:["The FAQ is far down","Repeat visitors scroll past the story"]}),
 tpl("2","B","Index","Everything listed on the first screen as a numbered index; each line opens its section.",
  [{slot:"Index",purpose:"All eleven things as numbered lines"},{slot:"Book a taster",purpose:"The primary action, first in the list"},{slot:"Course",purpose:"Details on one screen"},{slot:"Shop",purpose:"Six pieces and a link"},{slot:"Gift cards",purpose:"Amounts and send"},{slot:"Hours, map, FAQ",purpose:"Practical answers together"},{slot:"Follow",purpose:"Instagram, TikTok, newsletter"}],
  ["Mira asked for everything on the homepage so nobody has to look; an index does exactly that."],{summary:"Nothing hidden, less mood.",gains:["Every item visible at once","Fastest for returning visitors"],costs:["Less atmosphere on the first screen"]}),
 tpl("3","C","Ask First","A conversation-first page: the studio's own agent answers, and answers arrive as scenes.",
  [{slot:"Ask the studio",purpose:"One field and four starters"},{slot:"Answers as scenes",purpose:"Prepared scenes for the top questions"},{slot:"Book",purpose:"The taster, always in the bar"},{slot:"Visit",purpose:"Hours and map"}],
  ["People DM the same questions; answering them in place removes the hunt."],{summary:"Most novel, needs the agent to be good.",gains:["Answers in place","Feels personal"],costs:["Relies on the agent","Least familiar pattern"]})
];
export const SAMPLE_TEMPLATE_APPROVAL:ApprovalRequest={subject:"Landing page template",version:"v1",
 summary:"Index: its sections, their order and its slots become the structure the landing page is built in.",
 affects:["The landing page's structure, section order and slots","Built on foundation v1","Later structure changes become a new template version"],
 preview:{kind:"image",url:"/samples/template-b.svg"},why:"The structure decides what visitors find first; one look now saves rebuilding the page later."};

/** A quick reply's one-tap next steps (studio/converse.py `suggest`). */
export const SAMPLE_SUGGEST:QuestionChoice[]=[{label:"Logo and pot labels",send:"Design a logo and labels for the pots."},{label:"Weekly Instagram posts",send:"Plan a week of Instagram posts for the studio."},{label:"Plant care cards",send:"Design care cards that go home with each pot."}];
/** A resumed job's first second: the studio says where it picks up. */
export const SAMPLE_TURN_RESUMED:TurnState=fold([{type:"stage",stage:"reading"},{type:"text",text:"Picking up where we stopped: make the homepage feel like our showroom."}]);

/**
 * Two realistic pilot jobs, replayed on /dev/cards against small fixture drafts in public/samples/drafts/: a new set (A and B: for each, the idea, the
 * brand file, then the specimen written four times with Qooler's narration between passes; A's later passes add images and a film whose media events
 * show real progress, no progress and a failure), then a "one more" job adding C to the same set. Each entry: the wait before it, in ms, and the event.
 */
const draftsFor=(l:string,say:string[]):[number,JobEvent][]=>{
 const d="/samples/drafts/"+l+"/",out:[number,JobEvent][]=[[900,{type:"text",text:say[0]}],[1400,{type:"draft",stage:"foundation",round:"r1",letter:l,file:"pilot.json",url:d+"pilot.json"}],
  [1500,{type:"draft",stage:"foundation",round:"r1",letter:l,file:"tokens.json",url:d+"tokens.json"}],[900,{type:"text",text:say[1]}]];
 for(let i=1;i<=4;i++){
  out.push([i===1?1600:3200,{type:"draft",stage:"foundation",round:"r1",letter:l,file:"specimen.html",url:d+"specimen-"+i+".html"}]);
  if(i===2)out.push([1200,{type:"text",text:say[2]}]);
  // Qooler moves to one viewport at a time: the canvas follows it to that artboard.
  if(i===3)out.push([600,{type:"viewport",letter:l,device:"mobile"}]);
  if(i===4)out.push([600,{type:"viewport",letter:l,device:"tablet"}]);
  if(l==="A"&&i===3)out.push(
   // The full-bleed hero portrait being made, at 30%: its headline and button over it stay visible.
   [300,{type:"media",id:"A-hero",letter:"A",slot:"hero portrait",kind:"image",state:"generating",progress:30,estimate:true}],
   [300,{type:"media",id:"studio-photo",letter:"A",slot:"hands at the wheel",kind:"image",state:"queued"}],
   [900,{type:"media",id:"shelf",letter:"A",slot:"shelf photo",kind:"image",state:"generating",progress:0,estimate:true}],
   [500,{type:"media",id:"wheel-film",letter:"A",kind:"video",state:"generating"}],
   [700,{type:"media",id:"shelf",letter:"A",kind:"image",state:"generating",progress:35,estimate:true}],
   [700,{type:"media",id:"studio-photo",letter:"A",slot:"hands at the wheel",kind:"image",state:"failed"}],
   [700,{type:"media",id:"shelf",letter:"A",kind:"image",state:"generating",progress:72}],
   [800,{type:"media",id:"shelf",letter:"A",kind:"image",state:"done",progress:100,url:"/samples/pilot-a.svg"}],
   [900,{type:"media",id:"wheel-film",letter:"A",kind:"video",state:"done",url:"/samples/drafts/film.webm"}]);
 }
 return out;
};
const ROUTES:Record<string,{route:Route}>={A:{route:{name:"Quiet Atelier",hook:"The shelf is the homepage"}},B:{route:{name:"Field Notes",hook:"A workshop notebook, numbered"}}};
/** Two directions' events in one stream, alternating (each wait halved, so the pair takes about as long as one). */
const interleave=(a:[number,JobEvent][],b:[number,JobEvent][]):[number,JobEvent][]=>{const out:[number,JobEvent][]=[];for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])out.push([Math.round(a[i][0]/2),a[i][1]]);if(b[i])out.push([Math.round(b[i][0]/2),b[i][1]]);}return out;};
const cardsFor=(letters:string[])=>SAMPLE_PILOTS.filter(p=>letters.includes(p.letter)).map((p,i)=>({...p,...ROUTES[p.letter],id:"foundation-r1/v"+(i+1),kind:"foundation-r1",version:i+1,page:"/samples/drafts/"+p.letter+"/specimen-4.html",status:"proposed" as const,stage:"foundation" as const}));
const SAY:Record<string,string[]>={
 A:["A: starting from the showroom photos, a gallery's calm.","A: setting the type ladder in Fraunces, for warmth.","A: terracotta only for the one action."],
 B:["B: a workshop notebook, numbered like a cut list.","B: Instrument Serif over Plex for the annotations.","B: brass marks what to do next."],
 C:["C: a dark storefront that sells in a minute.","C: Space Grotesk, large, for the cut-outs.","C: mint for the configurator, nothing else."]};
/** The direction pipeline before drawing (studio/pipeline.py): research with real screenshots, then a route and moodboard per letter. */
const REFS=[["kinfolk","Kinfolk","Awwwards SOTD","Quiet editorial grid","/samples/pilot-a.svg"],["aesop","Aesop","FWA of the Day","One warm accent on stone","/samples/pilot-b.svg"],
 ["ceramica","Ceramica Studio","Awwwards Honorable Mention","Product shots on raw clay","/samples/pilot-c.svg"],["atelier-noir","Atelier Noir",null,"Type set like a catalogue",null]] as const;
const BRIEF:JobEvent={type:"brief",for:"Locals and visitors who find the studio on Instagram, on a phone, between other things.",expression:"Calm, handmade, warm",success:"A taster booked in under a minute",
 personas:[{name:"The curious local",goal:"I want to try the wheel once before I commit",context:"On a phone, on the bus, from an Instagram post",need:"The next taster date and the price",avatar:"/samples/persona-1.jpg"},
  {name:"The gift buyer",goal:"I need a present that feels personal",context:"A week before a birthday, on a laptop at lunch",need:"Gift cards, sent today",avatar:"/samples/persona-2.jpg"}],
 journey:[{phase:"Discover",question:"What is this place?",feeling:"Curious"},{phase:"Decide",question:"Is it for a beginner like me?",feeling:"Unsure",low:true},
  {phase:"Book",question:"When can I come?",feeling:"Keen",aha:true},{phase:"Return",question:"What can I make next?",feeling:"Proud"}],
 sitemap:[{section:"Hero and Book a taster",priority:"P0",why:"The one action"},{section:"Taster class",priority:"P1",why:"What two hours feel like"},{section:"Gift cards",priority:"P2",why:"A quick second sale"},
  {section:"Four-week course",priority:"P3",why:"For the returning"},{section:"Visit and hours",priority:"P4",why:"Practical"},{section:"FAQ",priority:"P5",why:"The five DM questions"}]};
const FAV=(h:string)=>"/samples/upload-1.svg#"+h;
const RESEARCH_SCRIPT:[number,JobEvent][]=[[1200,BRIEF],
 [600,{type:"story",stage:"brief",title:"What Qooler decided, and why",lead:"Three decisions the rest of the work follows.",bullets:["Phone first: most visitors arrive from an Instagram post.","One action, Book a taster, on every screen.","Real hands and clay in the first photo, never stock."],images:[],sources:[]}],
 [500,{type:"browsing",kind:"search",query:"pottery studio website award"}],[500,{type:"browsing",kind:"page",url:"https://example.com/kinfolk",name:"Kinfolk",icon:FAV("k")}],
 [500,{type:"browsing",kind:"page",url:"https://example.com/aesop",name:"Aesop",icon:FAV("a")}],[600,{type:"stage",stage:"research"}],
 [900,{type:"research",category:"Small pottery studios that sell classes and pieces",default_to_beat:"A beige grid of product shots with a booking widget bolted on",patterns:["One warm accent on a quiet ground","Real hands and clay in the first photo","Booking reachable from every screen"],count:4}],[500,{type:"tool",verb:"Searched the web",path:"awwwards ceramics studio site of the day",wrote:false}],
 ...REFS.map(([id,name,award,move,shot]):[number,JobEvent]=>[700,{type:"reference",id,name,url:"https://example.com/"+id,award,why:"Category leader",move,shot}]),
 [600,{type:"insights",references:[{id:"kinfolk",name:"Kinfolk",colors:["#F3EEE6","#1E1B18","#C9A27E","#8A8178"],lightness:.86},{id:"aesop",name:"Aesop",colors:["#2B2A27","#E8E1D3","#B08D3C"],lightness:.24},
  {id:"ceramica",name:"Ceramica Studio",colors:["#1D1B19","#C4572F","#F2EDE4","#6B6B6B"],lightness:.3},{id:"atelier-noir",name:"Atelier Noir",colors:["#0E0E0E","#F5F5F0","#9C8F7A"],lightness:.12}],
  grounds:{dark:2,light:1,mid:1},leans:{"Big type":3,"Real photography":4,"One accent colour":3,"Slow motion":2},awards:{"Awwwards SOTD":2,"FWA":1,"Honorable Mention":1}}],
 [700,{type:"story",stage:"research",title:"The world of this brand",lead:"What a slow, handmade studio looks and feels like.",bullets:["Raw clay and daylight, not white seamless backdrops.","Numbers and dates written by hand."],
  images:[{url:"/samples/template-a.svg",alt:"A long story page",caption:"A long scroll, one scene at a time",credit:"Sample"},{url:"/samples/template-b.svg",alt:"An index page",caption:"Everything on the first screen",credit:"Sample"}],
  sources:[{name:"Awwwards",url:"https://www.awwwards.com",icon:FAV("aw")},{name:"Kinfolk",url:"https://example.com/kinfolk",icon:FAV("k")}]}]];
const mood=(letter:string,name:string,hook:string,aha:string,palette:[string,string,string][],display:string,body:string):[number,JobEvent]=>[1400,{type:"moodboard",letter,name,territory:"A studio that sells slowly, from the showroom photos.",hook,aha,
 refs:REFS.slice(0,3).map(([id,n,,move,shot])=>({id,move,name:n,url:"https://example.com/"+id,shot})),palette:palette.map(([n,value,role])=>({name:n,value,role})),typeface:{display,body,sizes:"16/24/40/96"},imagery:"Daylight on clay",motion:"A slow 600 ms settle",signature:"Kiln-mark numbering"}];
const MOODS:[number,JobEvent][]=[[600,{type:"stage",stage:"moodboards"}],
 mood("A","Quiet Atelier","The shelf is the homepage","Booking a taster from the photo itself",[["Clay","#C9A27E","ground"],["Ink","#1E1B18","text"],["Kiln","#B5502F","action"],["Linen","#F3EEE6","surface"]],"Fraunces","Inter"),
 mood("B","Field Notes","A workshop notebook, numbered","Every class reads like a cut list",[["Paper","#F6F1E7","ground"],["Graphite","#2B2B2B","text"],["Brass","#B08D3C","action"]],"Instrument Serif","IBM Plex Sans")];
/**
 * The device check, live on the artboards (the studio's `check` events): every artboard measured at once, B and A's tablet hold, A's phone
 * finds three things (boxes in specimen-4's document pixels at 390px: the header's links, the headline running past the first screen, the button below
 * it) and the desktop two (the header's links, the intro line), Qooler fixes them, measures again and they hold; then the review sweeps both directions, and the overlays clear.
 */
const chk=(letter:string,device:"mobile"|"tablet"|"desktop"|"all",phase:"scan"|"found"|"holds"|"fixing"|"review"|"clear"|"error",issues?:{label:string;box:[number,number,number,number]}[]):JobEvent=>({type:"check",letter,device,phase,round:"r1",...(issues?{issues}:{})});
const DEVICES_SCRIPT:[number,JobEvent][]=[[900,{type:"stage",stage:"devices"}],
 [400,chk("A","mobile","scan")],[250,chk("A","tablet","scan")],[250,chk("A","desktop","scan")],[300,chk("B","mobile","scan")],[200,chk("B","tablet","scan")],[200,chk("B","desktop","scan")],
 [1800,chk("A","tablet","holds")],[300,chk("B","mobile","holds")],[300,chk("B","tablet","holds")],[300,chk("B","desktop","holds")],
 [700,chk("A","mobile","found",[{label:"Too small to tap",box:[184,614,126,21]},{label:"A word breaks",box:[80,783,230,192]},{label:"Cut off",box:[80,1120,152,59]}])],
 [500,chk("A","desktop","found",[{label:"Too small to tap",box:[1234,448,126,21]},{label:"Too small to read",box:[80,869,498,54]}])],
 [3600,{type:"viewport",letter:"A",device:"mobile"}],[100,chk("A","mobile","fixing")],[200,chk("A","desktop","fixing")],
 [2200,{type:"draft",stage:"foundation",round:"r1",letter:"A",file:"specimen.html",url:"/samples/drafts/A/specimen-4.html"}],
 [1500,chk("A","mobile","scan")],[200,chk("A","desktop","scan")],[2200,chk("A","mobile","holds")],[500,chk("A","desktop","holds")]];
const GATE:[number,JobEvent][]=[[800,{type:"stage",stage:"gate"}],[300,chk("A","all","review")],[200,chk("B","all","review")],[7000,chk("A","all","clear")],[100,chk("B","all","clear")]];
/** The first job: a new set of two. */
export const SAMPLE_CANVAS_SCRIPT:[number,JobEvent][]=[[200,{type:"pilots-start",stage:"foundation",round:"r1",letters:["A","B"]}],[300,{type:"stage",stage:"brief"}],...RESEARCH_SCRIPT,...MOODS,[700,{type:"stage",stage:"drawing"}],
 // Directions are drawn at the same time (a fast parallel round): A's and B's drafts interleave.
 ...interleave(draftsFor("A",SAY.A),draftsFor("B",SAY.B)),
 // After the design step, the images a draft asked for are made and filled in: no new draft event, so B's artboards reload as the fill lands.
 [600,{type:"media",id:"B-hero-portrait",letter:"B",slot:"hero-portrait 16:9",kind:"image",state:"generating",progress:20,estimate:true}],
 [900,{type:"media",id:"B-hero-portrait",letter:"B",slot:"hero-portrait 16:9",kind:"image",state:"generating",progress:64,estimate:true}],
 [900,{type:"media",id:"B-hero-portrait",letter:"B",slot:"hero-portrait 16:9",kind:"image",state:"done",url:"/samples/pilot-b.svg"}],
 ...DEVICES_SCRIPT,
 // Qooler thinks for a while with nothing moving on the artboards: the live view folds after 12 s, then opens again when the review starts.
 [600,{type:"text",text:"Weighing the two directions against the brief before the review."}],[14000,{type:"text",text:"Ready for the review."}],
 ...GATE,
 [1400,{type:"pilots",stage:"foundation",round:1,kind:"foundation-r1",cards:cardsFor(["A","B"]),added:["A","B"]}],
 [100,{type:"result",text:"Two directions, drawn: A is the calm gallery, B the workshop notebook. I'd pick A for a studio that sells slowly.",cost:0.48,ms:52000,error:false}]];
/** The second job: "one more direction" adds C to the same set. */
export const SAMPLE_MORE_SCRIPT:[number,JobEvent][]=[[300,{type:"stage",stage:"reading"}],[700,{type:"stage",stage:"building"}],...draftsFor("C",SAY.C),
 [1200,{type:"stage",stage:"checking"}],[1400,{type:"pilots",stage:"foundation",round:1,kind:"foundation-r1",cards:cardsFor(["A","B","C"]),added:["C"]}],
 [100,{type:"result",text:"One more: C, the fast storefront, beside A and B.",cost:0.22,ms:24000,error:false}]];
