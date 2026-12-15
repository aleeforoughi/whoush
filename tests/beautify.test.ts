import {test,beforeEach,afterEach} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
process.env.WHOUSH_MEDIA_DIR=mkdtempSync(join(tmpdir(),"whoush-beautify-test-"));
import {forgetReviewsForTests,reviewUpload} from "../lib/upload-review";
import {orchestrateCreativeTurn,getPrivateMediaPrompt,type OrchestratorResult} from "../lib/orchestrator";
import {resetRouterStateForTests} from "../lib/llm-routing";
import {CreativeTurnInputSchema} from "../lib/creative-plan";
import {BEAUTIFY_PARTS,beautifyPrompt,beautifyRequestFa,beautifySteps,startingParts,wantsBeautify} from "../lib/beautify";

const ENV_KEYS=["LLM_PROVIDER_AUTHORIZED","ALLOW_LIVE_LLM","ANTHROPIC_API_KEY","OPENAI_API_KEY"];
let saved:Record<string,string|undefined>={};
beforeEach(()=>{resetRouterStateForTests();forgetReviewsForTests();saved=Object.fromEntries(ENV_KEYS.map(k=>[k,process.env[k]]));for(const k of ENV_KEYS)delete process.env[k];});
afterEach(()=>{for(const k of ENV_KEYS){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}});
const JPEG=new Uint8Array([0xff,0xd8,0xff,0xe0,9,8,7,6,5,4,3,2]);
const ok=(salt=0)=>reviewUpload(Uint8Array.from([...JPEG,salt]),"image/jpeg",{inspect:async()=>({category:"none",person:true})});
const photo=(over:Record<string,unknown>={})=>({id:crypto.randomUUID(),tag:"image1",kind:"image",mime:"image/jpeg",bytes:2048,sha256:"d".repeat(64),width:1264,height:848,...over});
const loc=(o:{beautify:boolean;minor?:boolean;mode?:"edit"|"reference"|"unclear"})=>async()=>({mode:o.mode??"edit" as const,regions:[],beautify:o.beautify,minor:o.minor??false});

test("the «زیباسازی» package of the run the owner liked (restored 2026-11-09): camera and light first, then face and cleanup, then the pose; each step brief keeps the rest as it is",async()=>{
 const {BEAUTIFY_GROUPS}=await import("../lib/beautify");
 assert.deepEqual(beautifySteps(BEAUTIFY_PARTS).map(s=>s.parts),[["camera","light","color"],["skin","shape","grooming","clothes","background"],["pose"]],"every item: three generations");
 const sorted=(x:readonly string[])=>[...x].sort().join();
 assert.equal(sorted(beautifySteps(BEAUTIFY_PARTS).flatMap(s=>s.parts)),sorted(BEAUTIFY_GROUPS.flatMap(g=>[...g.parts])),"every checklist part is in exactly one step");
 assert.deepEqual(beautifySteps(["camera","pose"]).map(s=>s.parts),[["camera"],["pose"]],"the angle-and-pose item: the camera first, the pose last");
 assert.deepEqual(beautifySteps(["light","color","clothes","background"]).map(s=>s.parts),[["light","color"],["clothes","background"]],"only the ticked items");
 assert.equal(beautifySteps(["skin","shape","grooming"]).length,1,"owner: one item alone is one generation");
 const both=beautifyPrompt("[r]",["camera","pose"]);
 assert.ok(both.includes("only the camera may rise or lower")&&/only the expression, the shoulders below the neck and the hands change/i.test(both)&&both.includes("CAMERA: undo the low/high angle and close wide lens that deform the face")&&!both.includes("place in the frame"),"angle and pose together: the camera may rise or lower, the head keeps its turn and tilt");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/FACE ANGLE: the head stays exactly as in this picture: same angle, tilt and place in the frame/,"the pose step alone: the head stays where it is");
 const s2=beautifyPrompt("[r]",["skin","grooming","clothes"],[],false,{n:2,of:3});
 assert.match(s2,/Step 2 of 3: only the fixes turned on below; everything else exactly as in this picture\./);
 assert.ok(s2.includes("Camera: the same angle, lens and focus.")&&s2.includes("GROOMING, clearly visible at a glance:")&&!s2.includes("POSE: a Vogue"),"the camera and the pose stay for this step; grooming clearly visible");
 assert.match(s2,/Makeup, if worn: fresh and clean, smudges, creases and patchiness fixed, neat edges, same look\./,"owner, 2026-11-08: makeup fixed in step 2, never added");
 const long=[{part:"skin" as const,noteFa:"x",noteEn:"acne on the cheeks and a few uneven pores near the nose"}];
 assert.match(beautifyPrompt("[r]",["skin","grooming","clothes"],long,false,{n:2,of:3}),/SKIN: .* Seen: acne on the cheeks and a few uneven\./,"a step's brief has room for what the check saw");
 const iss=BEAUTIFY_PARTS.map(p=>({part:p,noteFa:"x",noteEn:"y".repeat(160)}));
 assert.ok(beautifyPrompt("[reference image 1 · #تصویر-۱]",BEAUTIFY_PARTS,iss).length<=2990,"the findings shrink so every instruction fits");
});

test("step 1 relights in the look the photo check picked (golden hour, window light, film…); without one, the photo's own mood",()=>{
 const golden=beautifyPrompt("[r]",["camera","light","color"],[],false,{n:1,of:3},undefined,"golden");
 assert.match(golden,/LIGHT: relight in this look: golden hour: a low warm sun from one side/,"owner, 2026-11-08: golden hour or a distinctive look");
 assert.match(golden,/MOOD: same moment, setting, background and expression; the light and colour take the look below\./);
 assert.ok(!/prequel/i.test(golden),"no app is named");
 const plain=beautifyPrompt("[r]",["camera","light","color"]);
 assert.match(plain,/LIGHT: soften harsh, top or back light/);assert.match(plain,/MOOD: same moment, setting, background, daylight, colour mood and expression\./);
 assert.ok(!beautifyPrompt("[r]",["skin"],[],false,undefined,undefined,"golden").includes("relight"),"a look only where the light is being fixed");
});

test("Beautify words: looking better is recognised, an ordinary change is not",()=>{
 for(const t of ["عکسمو حرفه‌ای کن","خوشگلم کن","مثل عکس مجله‌ها بشه","یه گلو‌آپ بده","make me look better","editorial vibe please"])assert.ok(wantsBeautify(t),t);
 for(const t of ["رنگ پیرهنشو آبی کن","لیوان رو حذف کن","یه ویدیو بساز","make a magazine cover with this"])assert.ok(!wantsBeautify(t),t);
});

test("Beautify brief: identity, place, outfit and styles locked; never guesses; each chosen part with what was seen; under 18 keeps to the photo craft",async()=>{
 // What the package sends: one brief per item, in order (every part at once is only a last resort, in short form).
 const {BEAUTIFY_STEPS}=await import("../lib/beautify");
 const all=BEAUTIFY_STEPS.map((s,i)=>beautifyPrompt("[reference image 1]",s.parts,[{part:"camera",noteFa:"زاویه از پایینه",noteEn:"shot from below; the face looks wider"}],false,{n:i+1,of:BEAUTIFY_STEPS.length})).join("\n");
 assert.match(all,/^TASK: EDITORIAL BEAUTIFY of \[reference image 1\]: .*Every fix below done fully and visibly, all natural; an unchanged copy is a failure\./);
 assert.match(beautifyPrompt("[r]",["skin","grooming"]),/GOAL: social-media ready: would I share it\? Beautiful\? Still them\? All three yes\./);
 assert.match(beautifyPrompt("[r]",["skin","shape"]),/NATURAL LIMITS: shape changes under 10%, toward their own proportions; eyes barely larger; lips at most 10% fuller; same skin tone, never lighter/,"research, 2026-11-08: how the leading beauty apps stay natural");
 assert.ok(!beautifyPrompt("[r]",["light","color"]).includes("NATURAL LIMITS"),"no face edit: no face limits");
 assert.match(all,/MOOD: same moment, setting, background, daylight, colour mood and expression\./);
 assert.match(all,/KEEP: identity .*hairline, hairstyle, hair and beard colour with every grey hair, beard style, outfit, place\./);
 // Owner, 2026-11-08: Whoush never guesses what the photo does not show; never CGI or plastic; full detail, pores and texture.
 assert.match(all,/NEVER GUESS: invent nothing hidden: no hidden side of the face or head, no teeth if the mouth is closed, no opening closed eyes\./);
 assert.match(all,/REAL: a real photo, never CGI, plastic or airbrushed: full sharpness, every fine texture kept, no smearing or pixelation\./);
 assert.match(all,/CAMERA: undo the low\/high angle and close wide lens that deform the face: the camera moves only UP or DOWN toward eye level, never left, right or around the head; 85 mm look, a perspective warp of the face to its true shape\. One camera for the whole frame: the background's horizon, lines and vanishing points match the new viewpoint\./,"the run the owner liked (2026-11-08 20:24, restored 2026-11-09)");

 assert.ok(!/turn(ed)? the head|three-quarter|profile/i.test(all),"the pose never turns the face left or right (a side no photo shows)");
 const lean=beautifyPrompt("[reference image 1]",BEAUTIFY_PARTS);
 assert.match(lean,/POSE: a Vogue cover model look: eyes fully open and bright, never narrowed, the smile in the eyes/,"every part at once: the short forms");
 for(const h of ["CAMERA:","LIGHT:","SKIN:","GROOMING:","FACE:","CLOTHES:","BACKGROUND:","COLOUR:","POSE:","NATURAL LIMITS:","REAL:","KEEP:"])assert.ok(lean.includes(h),"every part at once keeps "+h);
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/POSE: a Vogue cover and Instagram-worthy portrait, confident, charismatic and elegant\. FACE LANGUAGE FIRST: eyes fully open, bright and as large as in the photo, iris colour exactly as in the photo, looking into the lens with quiet confidence \(never narrowed, squinted, sleepy or half-closed\).*never sexualised\./,"owner, 2026-11-08: a Vogue cover, the eyes and face language first");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3},"hair"),/BODY: shoulders angled about 20° away; one hand brushing the hair back at the temple/,"the shareable pose the photo check picked");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/BODY: shoulders angled about 20° away, the near one a little lower, posture tall and relaxed; both hands below the frame/,"no pick: shoulders only, no hand");
 // 2026-11-09: both finals of a tight selfie grew a hand (chin, collar): a hand pose only where the photo shows the arms.
 const posed=(id:string,framing:string)=>beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3},id as never,undefined,false,false,false,undefined,undefined,framing);
 assert.match(posed("collar","head_shoulders"),/both hands below the frame/,"a head-and-shoulders photo: no hand at the collar");
 assert.match(posed("jaw","face"),/both hands below the frame/,"a face photo: no hand on the jaw");
 assert.match(posed("collar","half_body"),/fingertips of one hand lightly at the collar/,"the arms show: the picked hand pose stays");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/at most a soft closed-mouth smile unless the photo shows teeth/,"never invents teeth");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/FACE ANGLE: the head stays exactly as in this picture: same angle, tilt and place in the frame; only the expression, the shoulders below the neck and the hands change\./,"owner, 2026-11-08: the face angle strictly the same, no drift");
 assert.match(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3}),/The head itself does not move: same angle and tilt\./);
 assert.ok(!/45°|lean(ing)? (slightly )?toward/.test(beautifyPrompt("[r]",["pose"],[],false,{n:3,of:3})),"no pose that pulls the head along");
 assert.match(beautifyPrompt("[r]",["skin"]),/FACE ANGLE: the head keeps its exact turn and tilt as in the photo; only the camera may rise or lower; never rotate the head or show more of a side\./,"without the pose: the head as it is");
 assert.match(all,/hair brushed smooth and glossy, every strand in place, even clean ends and fringe, no frizz or flyaways; thinning filled, hairline unchanged\. Beard freshly barber-trimmed, even; upper cheeks above the beard line \(stray stubble included\) and the neck below it clean-shaven and smooth/);
 assert.match(all,/FACE, an aesthetic doctor's touch, in harmony and still them: eyes open, bright and rested, outer corners gently lifted; brow tails a touch lifted; tear troughs and dark circles smoothed/,"feedback, 2026-11-08: an aesthetic doctor's natural tricks");
 assert.match(all,/KEEP: identity \(bones, eye shape, size and colour/,"feedback: her large eyes came out half-closed");
 assert.match(all,/SKIN: clean, fresh, healthy skin, even tone, no shine; acne, bumps, blemishes, scars and irregular holes or enlarged pores polished away; tired under-eyes rested; soft, clean, fine pores and texture kept/,"owner, 2026-11-08: clean, fresh skin, no acne or irregular holes, soft clean pores");assert.match(all,/less puffiness, a clean defined jawline and chin/);assert.match(all,/CLOTHES, clearly visible at a glance: the same garment as if brand new: freshly laundered, steamed and lint-rolled; smooth fabric with no lint, hairs, dust, pilling, stains or creases/,"owner, 2026-11-08: clothes new, clean and fresh");assert.match(all,/BACKGROUND, clearly visible at a glance: the same place tidied as for a photo shoot/,"feedback: the background was not cleaned up");
 // The package never sends every part at once; a finding is kept where it is sent: the camera-and-light step.
 assert.match(beautifyPrompt("[r]",["camera","light","color"],[{part:"camera",noteFa:"x",noteEn:"shot from below; the face looks wider"}],false,{n:1,of:3}),/CAMERA: .* Seen: shot from below; the face looks wider\./);
 for(const h of ["POSE","LIGHT","SKIN","GROOMING","FACE","CLOTHES","BACKGROUND","COLOUR","CAMERA"])assert.ok(new RegExp("^"+h+"[,:]","m").test(all),h);
 assert.match(all,/BACKGROUND, clearly visible at a glance: the same place tidied as for a photo shoot: clutter, bags, piles, rubbish, cables and stray objects removed; surfaces clear, cushions and throws neat; layout, furniture, colours and light kept\./);
 for(const b of all.split(/\n(?=TASK:)/))assert.ok(b.length<=2990,"each step's brief fits: "+b.length);assert.ok(lean.length<=2990,"every part at once fits, in short form: "+lean.length);
 const worst=beautifyPrompt("[reference image 1 · #تصویر-۱]",BEAUTIFY_PARTS,BEAUTIFY_PARTS.map(p=>({part:p,noteFa:"x",noteEn:"y".repeat(160)})));
 assert.ok(worst.length<=2990,"a long finding on every part still fits (it is shortened first): "+worst.length);
 const some=beautifyPrompt("[r]",["light","color"]);
 assert.ok(some.includes("LIGHT:")&&some.includes("COLOUR:"));
 assert.ok(some.includes("Posture and expression: exactly as in the photo.")&&some.includes("Face and features: exactly as in the photo.")&&some.includes("Camera: the same angle, lens and focus."));
 const minor=beautifyPrompt("[r]",BEAUTIFY_PARTS,[],true);
 assert.ok(!/^(SKIN|POSE|FACE|GROOMING)[,:]/m.test(minor),"nothing on a minor's face or body");
 assert.ok(/^LIGHT[,:]/m.test(minor)&&/^CAMERA[,:]/m.test(minor)&&/^CLOTHES[,:]/m.test(minor));
 assert.equal(beautifyRequestFa("#تصویر-۱",["skin","light"]),"#تصویر-۱ رو زیباسازی کن: پوست، نور");
 // The card starts with what the photo needs (and the colour); with nothing listed, everything.
 assert.deepEqual(startingParts([{part:"light",noteFa:"x",noteEn:"y"},{part:"clothes",noteFa:"x",noteEn:"y"}],false),["light","clothes"],"only what the photo needs");
 assert.deepEqual(startingParts([{part:"light",noteFa:"x",noteEn:"y"}],false),["light"],"it can be only the light");
 assert.deepEqual(startingParts([],false),[...BEAUTIFY_PARTS]);
 assert.deepEqual(startingParts([],true),["camera","light","clothes","background","color"]);
});

test("Beautify is offered only when the user is trying to look better: on its own, beside the edit card, limited for a minor, never for a reference",async()=>{
 const src=await ok(1);
 const alone=await orchestrateCreativeTurn({text:"این عکس منه، حرفه‌ای‌ترش کن",attachments:[photo({reviewId:src.reviewId})]},{locateEdit:loc({beautify:true})});
 assert.equal(alone.status,"needs_input",JSON.stringify(alone).slice(0,300));
 const a=alone as Extract<OrchestratorResult,{status:"needs_input"}>;
 assert.deepEqual(a.beautify,{tag:"image1",parts:[...BEAUTIFY_PARTS]});assert.equal(a.editCards,undefined,"nothing specific to mark: the Beautify card alone");
 const beside=await orchestrateCreativeTurn({text:"روتوشم کن و رژ لبمو نود کن",attachments:[photo({reviewId:src.reviewId})]},
  {locateEdit:async()=>({mode:"edit" as const,regions:[{noteFa:"رژ لب نود",box:[.45,.5,.55,.58],part:"lips" as const,grow:false}],beautify:true,minor:false})});
 const b=beside as Extract<OrchestratorResult,{status:"needs_input"}>;
 assert.ok(b.editCards?.[0]?.suggested?.length&&b.beautify,"the edit card, with Beautify as the other option");
 const kid=await orchestrateCreativeTurn({text:"خوشگلش کن",attachments:[photo({reviewId:(await ok(2)).reviewId})]},{locateEdit:loc({beautify:true,minor:true})});
 assert.deepEqual((kid as Extract<OrchestratorResult,{status:"needs_input"}>).beautify,{tag:"image1",parts:["camera","light","clothes","background","color"],minor:true});
 const plain=await orchestrateCreativeTurn({text:"رنگ پیرهنشو آبی کن",attachments:[photo({reviewId:src.reviewId})]},{locateEdit:loc({beautify:false})});
 assert.ok(plain.status!=="needs_input"||!plain.beautify,"an ordinary change gets no Beautify");
 const ref=await orchestrateCreativeTurn({text:"با این عکس یه کاور مجله بساز، خوشگلم کن",attachments:[photo({reviewId:src.reviewId})]},{locateEdit:loc({beautify:false,mode:"reference"})});
 assert.ok(ref.status!=="needs_input"||!ref.beautify,"a photo used as a reference for a new picture gets no Beautify");
});

test("A later package step sends the original upload too, as appearance evidence only; never on the first step or with an unchecked original",async()=>{
 const step=await ok(21),orig=await ok(22);
 const base=photo({tag:"image2",reviewId:step.reviewId,beautify:{parts:["skin","grooming"],step:{n:2,of:3}}});
 const original=photo({tag:"image1",reviewId:orig.reviewId,sha256:"e".repeat(64),beautifyOrigin:true});
 assert.ok(!CreativeTurnInputSchema.safeParse({text:"x",attachments:[photo({reviewId:orig.reviewId,beautify:{parts:["light"]},beautifyOrigin:true})]}).success,"a beautified photo is not the original");
 const r=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۲",["skin","grooming"]),attachments:[base,original]});
 assert.equal(r.status,"planned",JSON.stringify(r).slice(0,300));
 const p=r as Extract<OrchestratorResult,{status:"planned"}>;
 assert.deepEqual(p.plan.references.map(x=>x.role).sort(),["character","edit_reference"],"the original rides as the person's reference");
 const prompt=getPrivateMediaPrompt(p.turnId)!;
 assert.match(prompt,/ORIGINAL: \[reference image 1 · character\] is their own unedited photo, only evidence of their real hairline, hair fullness, grey hairs, skin texture and face width\. Edit only \[reference image 2/);
 assert.match(prompt,/never copy the original's angle, framing, light, pose, expression or lower sharpness/);
 assert.ok(prompt.length<=3000,"within the prompt cap: "+prompt.length);
 // The first step has no original to add: it is the original.
 const first=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۲",["camera","light"]),attachments:[{...base,beautify:{parts:["camera","light"],step:{n:1,of:3}}},original]});
 const fp=first as Extract<OrchestratorResult,{status:"planned"}>;
 assert.equal(fp.plan.references.length,1,"no original beside the first step");assert.ok(!getPrivateMediaPrompt(fp.turnId)!.includes("ORIGINAL:"));
 // An original whose check is no longer on record is left out, never sent unchecked.
 const gone=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۲",["skin"]),attachments:[{...base,beautify:{parts:["skin"],step:{n:2,of:3}}},{...original,reviewId:crypto.randomUUID()}]});
 assert.equal(gone.status,"planned");assert.equal((gone as Extract<OrchestratorResult,{status:"planned"}>).plan.references.length,1);
});

test("Beautify it: the photo is the photo to edit, at its own shape, with the fixed brief; a photo judged under 18 never gets retouch, expression or pose",async()=>{
 const src=await ok(3);
 assert.ok(CreativeTurnInputSchema.safeParse({text:"x",attachments:[photo({reviewId:src.reviewId,beautify:{parts:["light"]}})]}).success);
 assert.ok(!CreativeTurnInputSchema.safeParse({text:"x",attachments:[photo({reviewId:src.reviewId,beautify:{parts:["tattoo"]}})]}).success,"only known parts");
 const r=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",[...BEAUTIFY_PARTS]),attachments:[photo({reviewId:src.reviewId,beautify:{parts:[...BEAUTIFY_PARTS]}})]});
 assert.equal(r.status,"planned",JSON.stringify(r).slice(0,300));
 const p=r as Extract<OrchestratorResult,{status:"planned"}>;
 assert.equal(p.plan.references[0].role,"edit_reference");
 assert.equal(p.plan.camera?.aspectRatio,"3:2","the photo's own shape (1264×848)");
 assert.ok(p.plan.hardConstraints[0].startsWith("«زیباسازی» روی #تصویر-۱: همان شخص"),p.plan.hardConstraints[0]);
 const prompt=getPrivateMediaPrompt(p.turnId)!;
 assert.match(prompt,/^TASK: EDITORIAL BEAUTIFY of \[reference image 1/);assert.ok(prompt.includes("POSE:")&&prompt.includes("SKIN:")&&prompt.includes("COLOUR:"),"every part survives the prompt cap");
 // The vision step judged this photo's person under 18: a request that adds pose and retouch anyway keeps to colour, light and camera.
 const kidSrc=await ok(4);
 await orchestrateCreativeTurn({text:"خوشگلش کن",attachments:[photo({reviewId:kidSrc.reviewId})]},{locateEdit:loc({beautify:true,minor:true})});
 const kid=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",[...BEAUTIFY_PARTS]),attachments:[photo({reviewId:kidSrc.reviewId,beautify:{parts:[...BEAUTIFY_PARTS]}})]});
 const kp=getPrivateMediaPrompt((kid as Extract<OrchestratorResult,{status:"planned"}>).turnId)!;
 assert.ok(!/^(POSE|SKIN|FACE)[,:]/m.test(kp)&&/^LIGHT[,:]/m.test(kp),kp.slice(0,400));
});

test("Beautify on upload: the photo check's findings are kept by the server and go into the brief; a minor's face parts are dropped",async()=>{
 const issues=[{part:"camera" as const,noteFa:"زاویه از پایینه و صورت پهن‌تر افتاده",noteEn:"shot from below; the face looks wider"},
  {part:"clothes" as const,noteFa:"تیشرت چروکه و پرز داره",noteEn:"the t-shirt is creased and linty"},
  {part:"skin" as const,noteFa:"پوست کمی ناصافه",noteEn:"uneven skin tone"}];
 const adult=await reviewUpload(Uint8Array.from([...JPEG,7]),"image/jpeg",{inspect:async()=>({category:"none",person:true,beautify:{needed:true,minor:false,issues}})});
 assert.equal(adult.state,"safe");if(adult.state!=="safe")return;
 assert.deepEqual(adult.beautify?.issues.map(i=>i.part),["camera","clothes","skin"]);
 const r=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",["camera","clothes","color"]),attachments:[photo({reviewId:adult.reviewId,beautify:{parts:["camera","clothes","color"]}})]});
 const prompt=getPrivateMediaPrompt((r as Extract<OrchestratorResult,{status:"planned"}>).turnId)!;
 assert.match(prompt,/CAMERA: .*Seen: shot from below; the face looks wider\./);
 assert.match(prompt,/CLOTHES, .*Seen: the t-shirt is creased and linty\./);
 assert.ok(prompt.includes("Skin: as in the photo."),"skin was not chosen, so its finding is not used");
 const kid=await reviewUpload(Uint8Array.from([...JPEG,8]),"image/jpeg",{inspect:async()=>({category:"none",person:true,beautify:{needed:true,minor:true,issues}})});
 assert.ok(kid.state==="safe"&&kid.beautify?.minor&&kid.beautify.issues.every(i=>i.part!=="skin"),"no face parts for a minor");
 const none=await reviewUpload(Uint8Array.from([...JPEG,9]),"image/jpeg",{inspect:async()=>({category:"none",person:false,beautify:{needed:true,minor:false,issues}})});
 assert.ok(none.state==="safe"&&!none.beautify,"no person, no Beautify");
});

test("Beautify brief fits any photo: nothing in it names one photo's setting",()=>{
 const all=beautifyPrompt("[r]",BEAUTIFY_PARTS);
 assert.ok(!/window|sky|building/i.test(all),"no setting of a particular photo in the general brief");
});

test("«زیباسازی» keeps quality: the cheapest 2K-or-higher model is recommended; nothing changes when none is offered",async()=>{
 const {preferDetail}=await import("../lib/orchestrator");
 const s=(modelId:string,neurons:number,resolution?:string)=>({modelId,name:modelId,neurons,reason:"",...(resolution?{resolution}:{})});
 const base={suggestions:[s("a-1k",1,"1K"),s("b-2k",4,"2K"),s("c-4k",9,"4K"),s("d-2k",3,"2K")],selectedModelId:"a-1k",recommendedModelId:"a-1k",fixedNeurons:1} as unknown as Parameters<typeof preferDetail>[0];
 const p=preferDetail(base);
 assert.equal(p.selectedModelId,"d-2k");assert.equal(p.fixedNeurons,3);assert.equal(p.suggestions.length,4,"the cheaper 1K stays in the menu");
 const none={...base,suggestions:[s("a-1k",1,"1K")]} as typeof base;assert.equal(preferDetail(none).selectedModelId,"a-1k");
 const src=await ok(11);
 const r=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",["skin"]),attachments:[photo({reviewId:src.reviewId,beautify:{parts:["skin"]}})]});
 const prop=(r as Extract<OrchestratorResult,{status:"planned"}>).proposal,picked=prop.suggestions.find(x=>x.modelId===prop.selectedModelId);
 // Seedream's visible mark is off (owner, 2026-11-08), so a 2K model is recommended when one is offered.
 if(prop.suggestions.some(x=>/^[2-9]K$/i.test(x.resolution??"")))assert.match(picked?.resolution??"",/^[2-9]K$/i,"a 2K-or-higher model when one is offered: "+prop.selectedModelId);
});

test("Beautify findings in the brief are cut at a word, never mid-word",()=>{
 const p=beautifyPrompt("[r]",["camera"],[{part:"camera",noteFa:"x",noteEn:"the photo was shot from far below with a very close wide phone lens, widening everything"}]);
 const seen=/Seen: ([^\n]*)\./.exec(p)![1],source="the photo was shot from far below with a very close wide phone lens, widening everything";
 assert.ok(seen.length<=40&&source.startsWith(seen)&&source[seen.length]===" ",seen);
});

test("the card's four switches use the owner's words, and the line of what was seen names them briefly",async()=>{
 const {BEAUTIFY_GROUPS,beautifySeenFa}=await import("../lib/beautify");
 assert.deepEqual(BEAUTIFY_GROUPS.map(g=>g.labelFa),["اصلاح چهره و پوست","اصلاح ژست و زاویه","اصلاح نور و رنگ","مرتب‌سازی لباس و زمینه"]);
 assert.equal(beautifySeenFa({background:"x",light:"y"}),"توی عکست دیدم نور و رنگ و لباس و زمینه جای بهتر شدن دارن.");
 assert.equal(beautifySeenFa({}),undefined);
});

test("the planned «زیباسازی» prompt keeps every part, even with every part on and a long finding on each (the 3,000-character cap)",async()=>{
 const issues=BEAUTIFY_PARTS.map(p=>({part:p,noteFa:"یه یادداشت کوتاه",noteEn:"a long finding about this part of the photo that goes on and on"}));
 const r=await reviewUpload(Uint8Array.from([...JPEG,21]),"image/jpeg",{inspect:async()=>({category:"none",person:true,beautify:{needed:true,minor:false,issues}})});
 const o=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",[...BEAUTIFY_PARTS]),attachments:[photo({reviewId:r.reviewId,beautify:{parts:[...BEAUTIFY_PARTS]}})]});
 const prompt=getPrivateMediaPrompt((o as Extract<OrchestratorResult,{status:"planned"}>).turnId)!;
 assert.ok(prompt.includes("COLOUR:")&&prompt.includes("BACKGROUND:")&&prompt.includes("REAL:"),"every part and every limit survive: "+prompt.length);
});

test("«آره، اصلاحش کن»: a new turn from the finished one leads with the review's fixes, keeps its references, and is never offered another fix",async()=>{
 const {deriveTurnWithFix}=await import("../lib/orchestrator");
 const src=await ok(31);
 const r=await orchestrateCreativeTurn({text:beautifyRequestFa("#تصویر-۱",["skin"]),attachments:[photo({reviewId:src.reviewId,beautify:{parts:["skin"]}})]});
 const turn=(r as Extract<OrchestratorResult,{status:"planned"}>).turnId,before=getPrivateMediaPrompt(turn)!;
 const id=deriveTurnWithFix(turn,"Keep the skin texture natural; restore the original eyebrow shape.")!;
 assert.ok(id&&id!==turn);
 const after=getPrivateMediaPrompt(id)!;
 assert.ok(after.startsWith("FIX FROM REVIEW (the previous attempt fell short; fix exactly this, keep everything else): Keep the skin texture natural; restore the original eyebrow shape.\n"),after.slice(0,200));
 assert.ok(after.includes(before.slice(0,200)),"the original brief follows");
 assert.equal(deriveTurnWithFix("no-such-turn","x"),undefined);
});

test("a brief in JSON or hybrid shape keeps every instruction, and its JSON parses",async()=>{
 const {formatBrief}=await import("../lib/beautify");
 const b=beautifyPrompt("[r]",["skin","shape","grooming","clothes","background"],[],false,{n:2,of:3});
 assert.equal(formatBrief(b,"prose"),b);
 const j=JSON.parse(formatBrief(b,"json"));
 assert.ok(j.task.startsWith("EDITORIAL BEAUTIFY")&&j.edits.skin.length>2&&j.unchanged.camera&&j.face_angle.length===3&&j.real.length===1);
 const h=formatBrief(b,"hybrid"),spec=JSON.parse(h.slice(h.indexOf("\n{")+1,h.lastIndexOf("}")+1));
 assert.ok(h.startsWith("EDITORIAL BEAUTIFY")&&/\nA real photo, never CGI/.test(h)&&spec.edits.clothes&&spec.natural_limits.length>3);
 for(const w of ["lint-rolled","enlarged pores","hairline unchanged","never mirrored","no opening closed eyes"])assert.ok(h.includes(w)&&formatBrief(b,"json").includes(w),w);
});

test("every step's brief goes as prose, as in the run the owner liked (restored 2026-11-09); a retry flips to JSON",async()=>{
 const {beautifyBrief,beautifyStepOf,BRIEF_FORMAT_BY_STEP,BEAUTIFY_STEPS}=await import("../lib/beautify");
 assert.deepEqual(BRIEF_FORMAT_BY_STEP,{frame:"prose",groom:"prose",pose:"prose"});
 for(const [i,st] of BEAUTIFY_STEPS.entries()){const b=beautifyPrompt("[r]",st.parts,[],false,{n:i+1,of:3});
  const again=beautifyPrompt("[r]",st.parts,[],false,{n:i+1,of:3},undefined,undefined,true);
  assert.equal(beautifyBrief(b,st.parts),b,st.id+": prose");assert.ok(beautifyBrief(again,st.parts,3000,true).startsWith("{"),st.id+": a retry goes as JSON");}
 assert.equal(beautifyStepOf(["camera","pose"]),undefined,"parts across steps");
 assert.equal(beautifyBrief("x".repeat(2990)+"\nLIGHT: a",["light"]).length<=3000,true,"never over the cap");
});

test("owner (2026-11-09): the tester's \"never darker, always bright\" light was unsuccessful and is undone: the original looks and the natural light lines are back",async()=>{
 const {LIGHT_LOOK_IDS}=await import("../lib/beauty-skills");
 assert.deepEqual([...LIGHT_LOOK_IDS],["golden","blinds","sunset","film","glow","moody","bw"]);
 const plain=beautifyPrompt("[r]",["light","color"],[],false,{n:1,of:3});
 assert.match(plain,/LIGHT: soften harsh, top or back light; soft frontal fill on face and eyes, even flattering exposure/);
 assert.match(plain,/COLOUR: natural pro grade in the photo's mood/);
 assert.match(plain,/MOOD: same moment, setting, background, daylight, colour mood and expression\./);
 for(const look of LIGHT_LOOK_IDS){const b=beautifyPrompt("[r]",["light","color"],[],false,{n:1,of:3},undefined,look);
  assert.ok(!/never darker|brighter than in the photo|beauty light|no green, grey or teal/.test(b),look);}
});

test("every step of a package is a valid request (live, 2026-11-08: step 1 of 4 was refused by a schema capped at 3)",async()=>{
 const {CreativeTurnInputSchema}=await import("../lib/creative-plan");
 const {BEAUTIFY_STEPS}=await import("../lib/beautify");
 const of=BEAUTIFY_STEPS.length;assert.equal(of,3);
 for(let n=1;n<=of;n++){
  const r=CreativeTurnInputSchema.safeParse({text:"#تصویر-۱ رو زیباسازی کن",attachments:[photo({reviewId:crypto.randomUUID(),beautify:{parts:["light"],step:{n,of}}})]});
  assert.ok(r.success,"step "+n+" of "+of+": "+(r.success?"":JSON.stringify(r.error.issues.slice(0,2))));
 }
});

test("a step that came back unchanged is tried once more: the retry flag travels to the server and the brief insists every fix shows",async()=>{
 const {CreativeTurnInputSchema}=await import("../lib/creative-plan");
 const {toWireAttachment}=await import("../lib/attachments");
 const rid=crypto.randomUUID(),a=photo({reviewId:rid,beautify:{parts:["skin","shape","grooming"],step:{n:2,of:3},retry:true}});
 const wire=toWireAttachment(a as never,rid) as {beautify?:{retry?:true}};assert.equal(wire.beautify?.retry,true,"the browser sends it");
 assert.ok(CreativeTurnInputSchema.safeParse({text:"x",attachments:[a]}).success,"the server takes it");
 const again=beautifyPrompt("[r]",["skin","shape","grooming"],[],false,{n:2,of:3},undefined,undefined,true);
 assert.match(again,/^TASK: .*Step 2 of 3: .* SECOND TRY: the first attempt came back unchanged; this time every fix below must be clearly visible at a glance, and nothing else changes\./);
 assert.ok(!beautifyPrompt("[r]",["skin"],[],false,{n:2,of:3}).includes("SECOND TRY"),"only on a retry");
 assert.ok(again.length<=2990);
 const {beautifyBrief}=await import("../lib/beautify");
 assert.ok(JSON.parse(beautifyBrief(again,["skin","shape","grooming"],3000,true)).task.includes("SECOND TRY"),"a second try of a prose step goes as JSON");
 const light=beautifyPrompt("[r]",["camera","light","color"],[],false,{n:1,of:3},undefined,undefined,true);
 assert.ok(beautifyBrief(light,["camera","light","color"],3000,true).startsWith("{"),"every step is prose now (restored 2026-11-09), so every retry goes as JSON");
});
test("an unchanged result is told to the browser (so the package can retry it), and a saved card keeps the mark",async()=>{
 const {jobSnapshot}=await import("../lib/job-follow");
 assert.equal(jobSnapshot({state:"failed",messageFa:"x",unchanged:true}).unchanged,true);
 assert.equal(jobSnapshot({state:"completed",messageFa:"x",unchanged:true}).unchanged,undefined,"only a failed job");
 assert.equal(jobSnapshot({state:"failed",messageFa:"x"}).unchanged,undefined);
});


test("the package after a step (owner, 2026-11-09: a step unchanged twice is skipped and the package goes on; only made pictures are charged)",async()=>{
 const {packageMove}=await import("../lib/beautify-package");
 const at=(n:number,o:{retried?:number;hasGood?:boolean}={})=>({n,steps:4,hasSource:true,hasGood:false,...o});
 const made={state:"completed",hasPicture:true},copy={state:"failed",unchanged:true,hasPicture:false};
 assert.equal(packageMove(at(0),made),"next");
 assert.equal(packageMove(at(3,{hasGood:true}),made),"end","the last picture ends the package");
 assert.equal(packageMove(at(1,{hasGood:true}),copy),"retry","the first copy of a step is tried once more");
 assert.equal(packageMove(at(1,{retried:1,hasGood:true}),copy),"skip","a second copy is skipped while steps remain");
 assert.equal(packageMove(at(2,{retried:1,hasGood:true}),copy),"retry","an earlier step's retry does not count for this one");
 assert.equal(packageMove(at(3,{retried:3,hasGood:true}),copy),"finish-skipped","the last step copied twice: the picture before it is the result");
 assert.equal(packageMove({n:0,steps:1,retried:0,hasSource:true,hasGood:false},copy),"end","a one-step package copied twice has nothing to show");
 assert.equal(packageMove(at(1),{state:"failed",hasPicture:false}),"end","any other failure ends it");
 assert.equal(packageMove({...at(1),hasSource:false},copy),"end","no picture to work on: it ends");
});

test("owner (2026-11-09): the first step renders full detail and pores; a low-quality photo is re-rendered at high-resolution detail; later steps do not repeat it",async()=>{
 const {beautifyPrompt,beautifyBrief,BEAUTIFY_STEPS,BEAUTIFY_PARTS,DETAIL,DETAIL_REBUILD}=await import("../lib/beautify");
 const s1=BEAUTIFY_STEPS[0].parts,s2=BEAUTIFY_STEPS[1].parts;
 const plain=beautifyPrompt("the photo",s1,[],false,{n:1,of:3},undefined,"golden");
 assert.ok(plain.includes(DETAIL)&&!plain.includes(DETAIL_REBUILD));
 const low=beautifyPrompt("the photo",s1,[],false,{n:1,of:3},undefined,"golden",false,true);
 assert.ok(low.includes(DETAIL_REBUILD)&&!low.includes(DETAIL+"\n"));
 assert.match(DETAIL_REBUILD,/pores/);assert.match(DETAIL_REBUILD,/never a new face/);
 const sent=beautifyBrief(low,s1,3000);assert.ok(sent.length<=3000&&sent.includes(DETAIL_REBUILD),"the first step's brief carries the detail");
 const later=beautifyPrompt("the photo",s2,[],false,{n:2,of:3},undefined,undefined,false,true);
 assert.ok(!later.includes("DETAIL"),"a later step works on a picture that already has it");
 assert.match(beautifyPrompt("the photo",BEAUTIFY_PARTS,[],false,undefined,undefined,"golden",false,true),/DETAIL[^\n]*low-quality photo re-rendered sharp/,"a single edit with every part is its own first step (in the short form)");
 assert.ok(beautifyBrief(beautifyPrompt("the photo",BEAUTIFY_PARTS,[],false,undefined,undefined,"golden",false,true),BEAUTIFY_PARTS,3000).length<=3000);
});

test("owner (2026-11-09): a cut head is reframed with the camera zoomed back, in the step that moves the camera; makeup and lip colour kept",async()=>{
 const {beautifyPrompt,beautifyBrief,BEAUTIFY_STEPS,BEAUTIFY_PARTS,HEAD_CUT}=await import("../lib/beautify");
 const s1=BEAUTIFY_STEPS[0].parts,s2=BEAUTIFY_STEPS[1].parts;
 const plain=beautifyPrompt("the photo",s1,[],false,{n:1,of:3});
 assert.ok(!plain.includes(HEAD_CUT),"no zoom-back when the head is whole");
 const cut=beautifyPrompt("the photo",s1,[],false,{n:1,of:3},undefined,undefined,false,false,true);
 assert.ok(cut.includes(HEAD_CUT));assert.match(cut,/NEVER GUESS:[^\n]*except a cut-off head top or chin/);
 assert.ok(!beautifyPrompt("the photo",s2,[],false,{n:2,of:3},undefined,undefined,false,false,true).includes(HEAD_CUT),"only a step that moves the camera reframes");
 assert.ok(beautifyBrief(cut,s1,3000).length<=3000);
 const all=beautifyPrompt("the photo",BEAUTIFY_PARTS,[],false,undefined,undefined,"golden",false,true,true);
 assert.ok(all.length<=3000,"every part with a low-quality, cut-off photo fits whole: "+all.length);assert.match(all,/HEAD CUT/);assert.match(all,/BACKGROUND/i);
 assert.match(plain,/KEEP:[^\n]*makeup and lip colour/,"live, 2026-11-09: the pose step turned her red lipstick pink");
});


test("the pose step's JSON retry still keeps the beard and grey hairs, and the original stays evidence (live, 2026-11-10: the retry darkened a grey beard)",async()=>{
 const {beautifyPrompt,beautifyBrief}=await import("../lib/beautify");
 const p=beautifyPrompt("[reference image 2]",["pose"],[],false,{n:3,of:3},"shoulders",undefined,true,false,false,undefined,"[reference image 1 · character]","head_shoulders");
 const j=JSON.parse(beautifyBrief(p,["pose"],3000,true));
 assert.equal(j.unchanged.hair_beard_and_brows,"as in the photo, every grey hair kept","the whole label survives: it was cut to \"hair\"");
 assert.equal(j.unchanged.hair,undefined);
 assert.ok(j.keep[0].includes("hair and beard colour with every grey hair"));
 assert.ok(Array.isArray(j.original)&&j.original[0].includes("unedited photo"),"the original is a rule");
 assert.equal(j.edits.original,undefined,"not an item that must visibly change");
 assert.deepEqual(Object.keys(j.edits),["pose"]);
 assert.ok(beautifyBrief(p,["pose"],3000,true).length<=3000);
});

test("the grooming step with the original keeps its full fix lines (2026-11-10: it fell to the short lines and lost \"thinning filled\")",async()=>{
 const {beautifyPrompt,BEAUTIFY_STEPS}=await import("../lib/beautify");
 const groom=[...BEAUTIFY_STEPS[1].parts],issues=groom.map(part=>({part,noteFa:"x",noteEn:"something seen on this part of the photo, in a few words"}));
 for(const retry of [false,true]){
  const b=beautifyPrompt("[reference image 2 · #تصویر-۲]",groom,issues,false,{n:2,of:3},undefined,undefined,retry,false,false,undefined,"[reference image 1 · character]","half_body",false);
  assert.ok(b.length<=2990,"within the cap: "+b.length);
  for(const w of ["thinning filled, hairline unchanged","freshly laundered, steamed and lint-rolled","NATURAL LIMITS:","ORIGINAL:","KEEP:","eye shape, size, opening and colour","as sharp as this picture, never softer","or softness"])assert.ok(b.includes(w),(retry?"retry: ":"")+w);
  assert.match(b,/Unchanged, as in the photo: camera angle, lens and focus; posture and expression; light; colours\./);
 }
 // Without the original, the brief the owner liked is untouched.
 const liked=beautifyPrompt("[r]",groom,[],false,{n:2,of:3});
 assert.ok(liked.includes("GOAL:")&&liked.includes("Camera: the same angle, lens and focus.")&&!liked.includes("Unchanged, as in the photo"));
});

test("a pose with a hand only when a hand shows (owner, 2026-11-10: \"if hands are not visible then don't show a pose that has hands\"); a shown hand is kept",async()=>{
 const {coverPoseEn}=await import("../lib/beauty-skills");
 assert.match(coverPoseEn("hair","half_body",false),/both hands below the frame/,"no hand in the photo: never a hand pose, whatever the framing");
 assert.match(coverPoseEn("collar","full_body",false),/both hands below the frame/);
 assert.match(coverPoseEn("hair","head_shoulders",true),/one hand brushing the hair back at the temple/,"her own hand shows: a one-hand pose fits a close frame");
 assert.match(coverPoseEn("crossed","head_shoulders",true),/the visible hand kept where it is/,"crossed arms need both arms: not from one hand in a close frame");
 assert.match(coverPoseEn("shoulders","head_shoulders",true),/the visible hand kept where it is in the photo/,"a shown hand is never erased");
 assert.doesNotMatch(coverPoseEn("shoulders","head_shoulders",true),/both hands below the frame/);
 assert.match(coverPoseEn("collar","half_body"),/fingertips of one hand lightly at the collar/,"an older photo check (no hands answer): the framing decides, as before");
 assert.match(coverPoseEn("collar","head_shoulders"),/both hands below the frame/);
});

test("later steps keep the picture's sharpness and the eyes' size; a retry asks for its own fixes only (live, 2026-11-10: softer at each step, eyes 10% less open after the pose retry)",async()=>{
 const {beautifyPrompt,beautifyBrief,REAL_LATER,EYES_LATER,BEAUTIFY_STEPS}=await import("../lib/beautify");
 const first=beautifyPrompt("[r]",[...BEAUTIFY_STEPS[0].parts],[],false,{n:1,of:3});
 assert.ok(!first.includes(EYES_LATER)&&!first.includes(REAL_LATER)&&first.includes("DETAIL:"),"step 1 re-shoots: its own detail line, no eye lock (a low angle may hide the eyes)");
 for(const n of [2,3]){
  const parts=[...BEAUTIFY_STEPS[n-1].parts];
  for(const origin of [undefined,"[reference image 1 · character]"]){
   const b=beautifyPrompt("[reference image 2]",parts,[],false,{n,of:3},"shoulders",undefined,false,false,false,undefined,origin,"head_shoulders",false);
   const tight=b.includes("Unchanged, as in the photo");
   assert.ok(tight?b.includes("eye shape, size, opening and colour")&&b.includes("as sharp as this picture, never softer"):b.includes(EYES_LATER)&&b.includes(REAL_LATER),"step "+n+(origin?" with the original":""));
   assert.ok(b.length<=2990,"within the cap: "+b.length);
  }
 }
 const pose=beautifyPrompt("[reference image 2]",["pose"],[],false,{n:3,of:3},"shoulders",undefined,true,false,false,undefined,"[reference image 1 · character]","head_shoulders",false);
 assert.match(pose,/SECOND TRY: the first attempt came back unchanged; this time the pose \(shoulders, hands, expression\) must be clearly visible; the face, eye size and opening, lips and makeup, skin and hair stay exactly as in this picture\./);
 assert.ok(!pose.includes("every fix below must be clearly visible"),"the pose retry no longer pushes every fix");
 assert.match(pose,/never copy the original's angle, framing, light, pose, expression or lower sharpness/);
 const j=JSON.parse(beautifyBrief(pose,["pose"],3000,true));
 assert.ok(Array.isArray(j.eyes)&&j.eyes[0].startsWith("as large and as open"),"the eye lock is a rule");
 assert.deepEqual(Object.keys(j.edits),["pose"],"never an item that must visibly change");
});

test("the «زیباسازی» briefs are locked (owner, 2026-11-11: \"lock it\"): any change needs a live A/B the owner approves, then a regenerated fixture",async()=>{
 const {readFileSync}=await import("node:fs");
 const {LOCK_CASES,lockedBrief}=await import("./beautify-lock-cases");
 const locked=JSON.parse(readFileSync(new URL("./fixtures/beautify-locked.json",import.meta.url),"utf8")) as Record<string,string>;
 assert.deepEqual(Object.keys(locked),LOCK_CASES.map(c=>c.id),"every locked case is checked");
 for(const c of LOCK_CASES)assert.equal(lockedBrief(c),locked[c.id],"locked brief changed: "+c.id+" (see tests/beautify-lock-cases.ts)");
});
