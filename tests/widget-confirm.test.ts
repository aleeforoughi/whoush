import {test,beforeEach,afterEach} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
process.env.WHOUSH_MEDIA_DIR=mkdtempSync(join(tmpdir(),"whoush-widget-confirm-test-"));
import {forgetReviewsForTests,reviewUpload} from "../lib/upload-review";
import {orchestrateCreativeTurn,type OrchestratorResult} from "../lib/orchestrator";
import {resetRouterStateForTests} from "../lib/llm-routing";
import {newTagCounters,toWireAttachment,type LocalAttachment} from "../lib/attachments";
import {BEAUTIFY_NO_PERSON_FA} from "../lib/beautify";
import {PHOTO_WHAT_MARKER_FA,beautifyConfirmFa,choiceConfirmFa,editConfirmFa,photoWhatFa,sceneConfirmFa} from "../lib/widget-confirm";
import {validateProject} from "../lib/projects";

const ENV_KEYS=["LLM_PROVIDER_AUTHORIZED","ALLOW_LIVE_LLM","ANTHROPIC_API_KEY","OPENAI_API_KEY"];
let saved:Record<string,string|undefined>={};
beforeEach(()=>{resetRouterStateForTests();forgetReviewsForTests();saved=Object.fromEntries(ENV_KEYS.map(k=>[k,process.env[k]]));for(const k of ENV_KEYS)delete process.env[k];});
afterEach(()=>{for(const k of ENV_KEYS){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}});
const JPEG=new Uint8Array([0xff,0xd8,0xff,0xe0,3,1,4,1,5,9,2,6]);
const photo=(over:Record<string,unknown>={})=>({id:crypto.randomUUID(),tag:"image1",kind:"image",mime:"image/jpeg",bytes:2048,sha256:"c".repeat(64),width:1200,height:1600,role:"edit_reference",...over});

test("a card's button: Whoush confirms the choice in its own words",()=>{
 assert.equal(beautifyConfirmFa(["skin","light","color"]),"باشه، زیباسازی رو شروع می‌کنم: چهره و پوست و نور و رنگ؛ طبیعی و شبیه خودت.");
 assert.equal(editConfirmFa(2),"باشه، ادیت‌هایی که علامت زدم رو آماده می‌کنم.");
 assert.equal(editConfirmFa(0),"باشه، همون‌طور که خواستی آماده‌ش می‌کنم.");
 assert.match(choiceConfirmFa("drift_skip","همین‌طوری بساز"),/بهترین حدسم/);
 assert.equal(choiceConfirmFa("image","عکس"),"باشه، «عکس».");
 assert.equal(sceneConfirmFa("#تولید-۱",["نور از چپ"]),"باشه، #تولید-۱ رو با صحنه‌ی جدید آماده می‌کنم:\n• نور از چپ");
 // An offer turned down for a photo with no request of its own: Whoush asks what to do with it (the marker tells the studio a reply is about that photo).
 assert.equal(photoWhatFa("#تصویر-۱"),"یه عکس گذاشتی؛ می‌خوای با #تصویر-۱ چی کار کنم؟");assert.ok(photoWhatFa("#تصویر-۲").startsWith(PHOTO_WHAT_MARKER_FA));
});

test("a saved chat keeps the confirmation of a user turn, and only there",()=>{
 const T0="2026-11-08T10:00:00.000Z",base={id:"11111111-2222-4333-8444-555555555555",title:"پروژه",titleSource:"auto",createdAt:T0,updatedAt:T0,version:1,tagCounters:newTagCounters(),mode:"quality",style:null};
 const msg=(m:Record<string,unknown>)=>({...base,messages:[{id:"m1",text:"#تصویر-۱ رو زیباسازی کن",at:"2026-11-08T10:00:00.000Z",...m}]});
 assert.doesNotThrow(()=>validateProject(msg({role:"user",confirmFa:"باشه، زیباسازی رو شروع می‌کنم."})));
 assert.throws(()=>validateProject(msg({role:"agent",confirmFa:"باشه"})));
 assert.throws(()=>validateProject(msg({role:"user",confirmFa:"x".repeat(301)})));
});

test("«زیباسازی عکس» from +: sent, it is answered with the «زیباسازی» card for sure (not «چی عوض بشه؟»); a photo with no person is said plainly",async()=>{
 const person=await reviewUpload(Uint8Array.from([...JPEG,1]),"image/jpeg",{inspect:async()=>({category:"none",person:true})});
 const a=await orchestrateCreativeTurn({text:"#تصویر-۱",attachments:[photo({reviewId:person.reviewId,beautifyAsk:true})]});
 assert.equal(a.status,"needs_input",JSON.stringify(a).slice(0,300));
 const q=a as Extract<OrchestratorResult,{status:"needs_input"}>;
 assert.equal(q.beautify?.tag,"image1");assert.ok(q.beautify!.parts.length>=5&&!q.beautify!.minor,"no findings: every part, adult");
 const young=await reviewUpload(Uint8Array.from([...JPEG,2]),"image/jpeg",{inspect:async()=>({category:"none",person:true,beautify:{needed:false,minor:true,issues:[]}})});
 const y=await orchestrateCreativeTurn({text:"#تصویر-۱",attachments:[photo({reviewId:young.reviewId,beautifyAsk:true})]}) as Extract<OrchestratorResult,{status:"needs_input"}>;
 assert.deepEqual(y.beautify,{tag:"image1",parts:["camera","light","clothes","background","color"],minor:true},"looks under 18, even with nothing found: the photo craft only");
 const thing=await reviewUpload(Uint8Array.from([...JPEG,3]),"image/jpeg",{inspect:async()=>({category:"none",person:false})});
 const t=await orchestrateCreativeTurn({text:"#تصویر-۱",attachments:[photo({reviewId:thing.reviewId,beautifyAsk:true})]}) as Extract<OrchestratorResult,{status:"needs_input"}>;
 assert.equal(t.question,BEAUTIFY_NO_PERSON_FA);assert.equal(t.beautify,undefined);
});

test("the «زیباسازی عکس» flag goes on the wire for an unpainted photo only, and not once its parts are chosen",()=>{
 const a={id:"a",tag:"image1",kind:"image",mime:"image/jpeg",bytes:10,sha256:"e".repeat(64),name:"x.jpg",beautifyAsk:true} as unknown as LocalAttachment;
 assert.equal((toWireAttachment(a,"r1") as {beautifyAsk?:true}).beautifyAsk,true);
 assert.equal((toWireAttachment({...a,beautify:{parts:["skin"]}},"r1") as {beautifyAsk?:true}).beautifyAsk,undefined);
});
