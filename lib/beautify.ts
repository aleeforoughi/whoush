/**
 * «زیباسازی» (owner, 2026-11-08): one package that turns an everyday photo of a person into an editorial one that they love to share, with slight,
 * natural changes only: the same person, the same place, the same outfit, hairstyle and beard style. Whoush first recognises what the photo needs
 * (the vision step in lib/reference-inspect.ts names the issues it sees, part by part), offers the card only when the user is trying to look better
 * (lib/orchestrator.ts), and writes one structured brief from the parts left on and the issues found. Pure: the studio shows it, the server writes it.
 */
import {VOGUE_COVER_POSE_EN,coverPoseEn,lightLookEn,type LightLookId,type SharePoseId} from "./beauty-skills";
import {normalizePersian} from "./safety";

/** The package's name in the interface (owner, 2026-11-08: «زیباسازی» is «زیباسازی» in Persian). */
export const BEAUTIFY_NAME="زیباسازی";
/** The parts, in the card's order (the owner's list, 2026-11-08). */
export const BEAUTIFY_PARTS=["camera","pose","light","skin","grooming","shape","clothes","background","color"] as const;
export type BeautifyPart=typeof BEAUTIFY_PARTS[number];
export const BEAUTIFY_PART_FA:Record<BeautifyPart,string>={camera:"اصلاح لنز، کادر و فوکوس",pose:"حالت بدن و چهره",light:"نور",skin:"پوست",
 grooming:"مو، ریش و ابرو",shape:"فرم و اجزای صورت (ظریف)",clothes:"لباس",background:"زمینه",color:"رنگ و تنظیمات عکس"};
/** A person who looks under 18 gets the photo-craft parts only: nothing on the face, body or grooming. */
export const BEAUTIFY_PARTS_MINOR:readonly BeautifyPart[]=["camera","light","clothes","background","color"];
/** One thing the vision step saw in the photo, for one part: shown under its switch (Persian) and given to the model (English). */
export type BeautifyIssue={part:BeautifyPart;noteFa:string;noteEn:string};

/** The offer, under the card's title. */
export const BEAUTIFY_OFFER_FA="با «زیباسازی» این عکس رو آماده‌ی انتشار می‌کنم، طبیعی و با همون حس‌وحال؛ هر بخشی رو نخوای خاموشش کن.";
export const BEAUTIFY_OFFER_FINGLISH="Ba \"Zibasazi\" in akso ba taghirhaye zarif o tabiee editorial mikonam: khodet, hamunja, ba hamun lebas o hamun model mu o rish; faghat behtarin noskhash. Inha ro tuye aks didam; har kodum ro nakhay khamushesh kon.";
/** Under the switches for a person who looks under 18. */
export const BEAUTIFY_MINOR_FA="برای این عکس فقط لنز و کادر، نور، لباس و رنگ بهتر می‌شه.";
export const BEAUTIFY_GO_FA="زیباسازی کن";
/** Turning the offer down (owner, 2026-11-08). */
export const BEAUTIFY_SKIP_FA="لازم نیست";

/** Words of someone trying to look better in their photo (a hint; the vision step decides too). */
const WORDS=["خوشگلم کن","خوشگلش کن","خوشگل ترم کن","خوشگلترم کن","خوشگل ترش کن","خوشگلترش کن","زیبام کن","زیباترم کن","زیباترش کن","جذاب ترم کن","جذابترم کن",
 "بهترم کن","عکسمو بهتر کن","عکسم رو بهتر کن","عکسمو حرفه ای کن","حرفه ای ترش کن","حرفه ای ترم کن","مثل عکس مجله","مثل مجله","مجله ای","ادیتوریال","ووگ","مثل مدل ها","مثل مدلا",
 "عکس پروفایل حرفه ای","بی نقص","زیباسازی","گلو آپ","گلوآپ","روتوش حرفه ای","روتوش کامل","سلفیمو","سلفیم رو","beautify","glow up","glowup","make me look better","look better","editorial","vogue",
 "professional portrait","professional headshot","headshot","make me pretty","make me beautiful","make me handsome","make it look professional","fix my photo","fix my selfie"];
export function wantsBeautify(text:string):boolean{
 const t=" "+normalizePersian(text).toLowerCase()+" ";
 return WORDS.some(w=>t.includes(normalizePersian(w).toLowerCase()));
}

/** Each part as a professional instruction (on), and what stays when it is off. Every one slight and natural (owner, 2026-11-08). */
const ON:Record<BeautifyPart,string>={
 // The camera line of the run the owner liked (live, 2026-11-08 20:24, restored 2026-11-09): only up or down toward eye level, one camera for the frame.
 camera:"CAMERA: undo the low/high angle and close wide lens that deform the face: the camera moves only UP or DOWN toward eye level, never left, right or around the head; 85 mm look, a perspective warp of the face to its true shape. One camera for the whole frame: the background's horizon, lines and vanishing points match the new viewpoint. Focus on the eyes, f/2.8.",
 pose:VOGUE_COVER_POSE_EN,
 light:"LIGHT: soften harsh, top or back light; soft frontal fill on face and eyes, even flattering exposure, small natural catchlights, iris colour unchanged.",
 skin:"SKIN: clean, fresh, healthy skin, even tone, no shine; acne, bumps, blemishes, scars and irregular holes or enlarged pores polished away; tired under-eyes rested; soft, clean, fine pores and texture kept.",
 grooming:"GROOMING, clearly visible at a glance: hair brushed smooth and glossy, every strand in place, even clean ends and fringe, no frizz or flyaways; thinning filled, hairline unchanged. Beard freshly barber-trimmed, even; upper cheeks above the beard line (stray stubble included) and the neck below it clean-shaven and smooth, crisp lines; same style. Brows shaped. Makeup, if worn: fresh and clean, smudges, creases and patchiness fixed, neat edges, same look.",
 shape:"FACE, an aesthetic doctor's touch, in harmony and still them: eyes open, bright and rested, outer corners gently lifted; brow tails a touch lifted; tear troughs and dark circles smoothed; cheeks softly full; less puffiness, a clean defined jawline and chin; the nose subtly refined in proportion; lips even; their own femininity or masculinity gently emphasised.",
 clothes:"CLOTHES, clearly visible at a glance: the same garment as if brand new: freshly laundered, steamed and lint-rolled; smooth fabric with no lint, hairs, dust, pilling, stains or creases; a neat, unstretched neckline and seams; fresh, even colour.",
 background:"BACKGROUND, clearly visible at a glance: the same place tidied as for a photo shoot: clutter, bags, piles, rubbish, cables and stray objects removed; surfaces clear, cushions and throws neat; layout, furniture, colours and light kept.",
 color:"COLOUR: natural pro grade in the photo's mood: balanced exposure and contrast, richer true colour, recovered highlights, lifted shadows."
};
/** The cover pose in a few words, for a brief that does every part at once (the package's step 3 gets the full direction). */
// Short forms for the last resort only: every part at once (never sent by the package, which runs one item per generation) when the full lines do not fit.
/** The first step's detail (owner, 2026-11-09): every texture rendered in full; a low-quality photo is re-rendered at high-resolution detail. */
export const DETAIL="DETAIL: high-resolution photographic detail: natural skin texture with fine visible pores, individual hair strands, crisp lashes, brows and irises, real fabric weave; never smoothed into plastic. Whatever stays unchanged keeps its look, in this full detail.";
export const DETAIL_REBUILD="DETAIL, a full high-resolution re-render of this low-quality photo: the same picture rebuilt sharp and hyper-real, 8K-level detail: natural skin texture with visible fine pores and fine facial hair, individual hair strands, crisp lashes, brows and irises, real fabric weave; no pixelation, blur, noise or compression blocks left; texture only, never a new face. Whatever stays unchanged keeps its look, only sharp and detailed.";
/** A head cut by the frame (owner, 2026-11-09): the camera zooms back so the whole head shows; only the cut-off hair or chin is added, in its own style. */
export const HEAD_CUT="HEAD CUT: the frame cuts the top of the head or the chin: zoom back a little so the whole head shows with air above it; only the cut-off hair or chin added, in its own style.";
/** The short forms, when every part is on at once and the full brief would pass the 3,000-character cap. */
const DETAIL_LEAN="DETAIL: full photographic detail: real pores, hair strands, lashes, fabric weave.";
const DETAIL_REBUILD_LEAN="DETAIL: this low-quality photo re-rendered sharp: real pores, hair strands, lashes, fabric weave; no pixelation; never a new face.";
const HEAD_CUT_LEAN="HEAD CUT: zoom back so the whole head shows; only the cut-off hair or chin added, in its own style.";
const LEAN_ON:Partial<Record<BeautifyPart,string>>={
 camera:"CAMERA: moved only up or down toward eye level, 85 mm look, the face's perspective warped to its true shape; one camera for the whole frame.",
 light:"LIGHT: soft flattering fill on the face and eyes, even exposure; iris colour unchanged.",
 grooming:"GROOMING: hair smooth, glossy and neat; beard trimmed, cheeks and neck clean-shaven; brows shaped; makeup fresh if worn.",
 shape:"FACE: eyes open and rested, tear troughs smoothed, a defined jaw, the nose subtly refined, all in harmony.",
 clothes:"CLOTHES: the same garment as if brand new: no lint, pilling, stains or creases.",
 background:"BACKGROUND: tidied: clutter and stray objects removed, layout kept."
};
const POSE_COMPACT="POSE: a Vogue cover model look: eyes fully open and bright, never narrowed, the smile in the eyes, relaxed defined jaw, shoulders angled about 20°, the head exactly as it is; never ID-like or sexualised.";
/**
 * A later step of the package also gets the person's original upload (2026-11-09, review advice: each step only saw the last result, so drift added up:
 * fuller hair, smoother skin, a darker grey beard). It is evidence of how they really look, never a picture to copy the camera, light or pose from.
 */
export function originLineEn(origin:string,ref:string,tight=false):string{
 if(tight)return "ORIGINAL: "+origin+" is their unedited photo, evidence only of their real hairline, hair fullness, grey hairs, skin and face width. Edit only "+ref+"; never copy its angle, framing, light, pose, expression or softness.";
 return "ORIGINAL: "+origin+" is their own unedited photo, only evidence of their real hairline, hair fullness, grey hairs, skin texture and face width. Edit only "+ref+"; never copy the original's angle, framing, light, pose, expression or lower sharpness.";
}
/** A later step keeps the picture's detail: the model re-renders every step, and each came out softer than the one before (live, 2026-11-10). */
export const REAL_LATER="REAL: a real photo, never CGI, plastic or airbrushed: as sharp and detailed as this picture, never softer, no smearing or pixelation.";
/** A later step keeps the eyes' size and opening (live, 2026-11-10: the lids closed a little more at each later step). */
export const EYES_LATER="EYES: as large and as open as in this picture, never smaller or narrower.";
// The short form, for the tight brief (a step with the original photo).
// The tight brief folds the eye lock into its KEEP line ("eye shape, size, opening and colour").
const REAL_LATER_TIGHT="REAL: a real photo, never CGI or airbrushed, as sharp as this picture, never softer.";
/**
 * The second try's ask. Live, 2026-11-10: "every fix clearly visible" on the pose step changed what it should keep (a grey beard darkened, red lips
 * turned nude, the eyes closed 10%): with only a subtle pose to change, the model changed something else. A retry now asks for its own fixes and
 * nothing else; the pose step's for the pose alone.
 */
function retryEn(on:ReadonlySet<BeautifyPart>,tight:boolean):string{
 if(on.size===1&&on.has("pose"))return tight?" SECOND TRY: the first came back unchanged; the pose clearly visible, the face, eyes, lips, skin and hair exactly as here."
  :" SECOND TRY: the first attempt came back unchanged; this time the pose (shoulders, hands, expression) must be clearly visible; the face, eye size and opening, lips and makeup, skin and hair stay exactly as in this picture.";
 return tight?" SECOND TRY: first came back unchanged; only these fixes, clearly visible; nothing else."
  :" SECOND TRY: the first attempt came back unchanged; this time every fix below must be clearly visible at a glance, and nothing else changes.";
}
/** The parts left as they are, in one line (the tight brief, when a step with the original would not fit otherwise). */
const OFF_TIGHT:Record<BeautifyPart,string>={camera:"camera angle, lens and focus",pose:"posture and expression",light:"light",skin:"skin",
 grooming:"hair, beard and brows with every grey hair",shape:"face and features",clothes:"clothes",background:"background",color:"colours"};
const OFF:Record<BeautifyPart,string>={
 camera:"Camera: the same angle, lens and focus.",pose:"Posture and expression: exactly as in the photo.",light:"Light: the photo's own light.",
 skin:"Skin: as in the photo.",grooming:"Hair, beard and brows: as in the photo, every grey hair kept.",shape:"Face and features: exactly as in the photo.",
 clothes:"Clothes: exactly as in the photo.",background:"Background: as in the photo.",color:"Colour: the photo's own colours."
};

/**
 * The provider brief for a Beautify edit of one photo (`ref`: how the prompt names it, «[reference image 1 · #تصویر-۱]»): identity, place, outfit,
 * hairstyle and beard style are locked; each chosen part is a professional instruction with what was seen in this photo; every other part stays.
 * `minor` keeps it to the photo-craft parts, whatever was chosen.
 */
export function beautifyPrompt(ref:string,parts:readonly BeautifyPart[],issues:readonly BeautifyIssue[]=[],minor=false,
 /** One step of the «زیباسازی» package (BEAUTIFY_STEPS): only its fixes now, the rest exactly as in this picture. */step?:{n:number;of:number},
 /** The shareable pose the photo check picked for this person (lib/beauty-skills.ts SHARE_POSES). */poseIdea?:SharePoseId,
 /** The light and colour look the photo check picked for this photo (lib/beauty-skills.ts LIGHT_LOOKS), when the light is being fixed. */look?:LightLookId,
 /** A second try: the first came back almost unchanged (lib/unchanged-check.ts). */retry=false,
 /** The photo check found the photo pixelated, blurry or over-compressed (lib/reference-inspect.ts coverage.lowQuality). */lowQuality=false,
 /** The frame cuts off the top of the head or the chin (coverage.headCut). */headCut=false,
 /** The side of the head the photo shows (coverage.headAngle); unused since the restored brief (2026-11-09), kept for the callers. */_headAngle?:string,
 /** The original upload, sent with a later step as appearance evidence (originLineEn): how the prompt names it. */origin?:string,
 /** The photo's framing (coverage.framing): a pose with a hand only when the arms show. */framing?:string,
 /** A hand of the person shows (coverage.hands): no hand pose without one; a shown hand stays (lib/beauty-skills.ts coverPoseEn). */hands?:boolean):string{
 const on=new Set(parts.filter(p=>!minor||BEAUTIFY_PARTS_MINOR.includes(p))),cut=headCut&&on.has("camera");

 const lookEn=on.has("light")||on.has("color")?lightLookEn(look):undefined;
 // What was seen, in a few words per part (the brief stays within the plan's 3,000-character prompt).
 const short=(t:string)=>{const x=t.trim().replace(/[.;\s]+$/,"");if(x.length<=40)return x;const c=x.slice(0,40);return c.slice(0,Math.max(c.lastIndexOf(" "),20)).replace(/[,;\s]+$/,"");};
 const seenAt=(max:number)=>(p:BeautifyPart)=>{if(!max)return "";const n=issues.filter(i=>i.part===p).map(i=>short(i.noteEn).slice(0,max).replace(/[,;\s]+$/,"")).filter(Boolean);return n.length?" Seen: "+n.join("; ")+".":"";};
 // The run the owner judged best (live, 2026-11-08, run 1): the limits first, then each fix. Pinning the exact head pose, keeping a selfie a selfie and
 // keeping the same background made the model play safe and send the photo back almost unchanged (runs 2–4), so they are not in the brief.
  const lines=(seen:(p:BeautifyPart)=>string,compact=false,lean=false,tight=false)=>{const look=lean?undefined:lookEn;return ["TASK: EDITORIAL BEAUTIFY of "+ref+":"+(tight?"":" a pro photographer's and retoucher's version of this photo.")+" Every fix below done fully and visibly, all natural; an unchanged copy is a failure."+(step?" Step "+step.n+" of "+step.of+": only the fixes turned on below; everything else exactly as in this picture.":"")+(retry?retryEn(on,tight):""),
  ...(lean||tight?[]:["GOAL: social-media ready: would I share it? Beautiful? Still them? All three yes."]),
  look?"MOOD: same moment, setting, background and expression; the light and colour take the look below.":"MOOD: same moment, setting, background, daylight, colour mood and expression.",
  "KEEP: identity (bones, eye shape, size"+(tight&&step&&step.n>1?", opening":"")+" and colour, skin tone, marks, age), makeup and lip colour, hairline, hairstyle, hair and beard colour with every grey hair, beard style, outfit, place.",
  ...(origin?[originLineEn(origin,ref,tight)]:[]),
  // Owner, 2026-11-08: the face changed angle; there is no other angle of this face to copy, so any turn makes it drift.
  // Owner, 2026-11-08: "the face angle strictly the same; the camera can move, the face angle not: it prevents drift and looks more identical".
  on.has("pose")&&on.has("camera")?"FACE ANGLE: the head keeps its exact turn and tilt; only the camera may rise or lower; never rotate the head. Only the expression, the shoulders below the neck and the hands change."
  :on.has("pose")?"FACE ANGLE: the head stays exactly as in this picture: same angle, tilt and place in the frame; only the expression, the shoulders below the neck and the hands change."
   :tight?"FACE ANGLE: the head keeps its exact turn and tilt; never rotate it.":"FACE ANGLE: the head keeps its exact turn and tilt as in the photo; only the camera may rise or lower; never rotate the head or show more of a side.",
  // How the leading beauty apps stay natural (research, 2026-11-08: Meitu kept 97.7% face-recognition similarity; viral filters stay under ~10% per
  // feature; lightening skin was FaceApp's 2017 failure): small changes toward their own proportions, never a template face.
  ...(on.has("shape")||on.has("skin")||on.has("grooming")?["NATURAL LIMITS: shape changes under 10%, toward their own proportions; eyes barely larger; lips at most 10% fuller; same skin tone, never lighter; wrinkles softened; symmetry eased, never mirrored; makeup partial."]:[]),
  "NEVER GUESS: invent nothing hidden: no hidden side of the face or head, no teeth if the mouth is closed, no opening closed eyes"+(cut?"; except a cut-off head top or chin":"")+".",
  // Live, 2026-11-10: each later step came out softer (face detail 184, 137, 115 on her photo at the same 2K size) and the eyes smaller (lid opening -6% at
  // step 2, -10% after the step-3 retry), so a later step keeps this picture's sharpness and eyes.
  step&&step.n>1?(tight?REAL_LATER_TIGHT:REAL_LATER):"REAL: a real photo, never CGI, plastic or airbrushed: full sharpness, every fine texture kept, no smearing or pixelation.",
  ...(step&&step.n>1&&!tight?[EYES_LATER]:[]),
  // Owner, 2026-11-09: "the output must be high resolution, fully detailed texture and skin pores at step 1"; a pixelated, low-quality photo is regenerated
  // with hyper-real detail and a standard relight. Only on the first step (or a single edit): later steps work on a picture that already has it.
  ...(!step||step.n===1?[lean?(lowQuality?DETAIL_REBUILD_LEAN:DETAIL_LEAN):lowQuality?DETAIL_REBUILD:DETAIL]:[]),
  // Owner, 2026-11-09: "if the head is cut it needs to change framing or zoom back a bit".
  ...(cut?[lean?HEAD_CUT_LEAN:HEAD_CUT]:[]),
  ...BEAUTIFY_PARTS.map(p=>on.has(p)?(p==="pose"?(compact?POSE_COMPACT:coverPoseEn(poseIdea,framing,hands)):p==="light"&&look?"LIGHT: relight in this look: "+look+"; soft flattering fill on the face and eyes, small natural catchlights, iris colour unchanged.":p==="color"&&look?"COLOUR: a pro grade in the same look, natural skin tones, recovered highlights and shadows.":(lean&&LEAN_ON[p])||ON[p])+seen(p):tight?"":OFF[p]),
  ...(tight&&BEAUTIFY_PARTS.some(p=>!on.has(p))?["Unchanged, as in the photo: "+BEAUTIFY_PARTS.filter(p=>!on.has(p)).map(p=>OFF_TIGHT[p]).join("; ")+"."]:[])].filter(Boolean).join("\n");}
 // Always within the plan's 3,000-character prompt: the photo check's findings are shortened, then left out, before any instruction is cut.
 // Every part in one generation (not the package): the pose in its short form first, then shorter findings.
 const tries:[number,boolean][]=[[40,false],[40,true],[24,true],[0,true]];
 for(const [max,compact] of tries){const t=lines(seenAt(max),compact);if(t.length<=2990)return t;}
 // Then the tight brief, every full fix line kept: a later step with the original photo did not fit and fell to the short lines (2026-11-10: the
 // grooming step lost "thinning filled"). No goal line, a shorter task and face-angle line (the camera is not on), and the parts left as they are in one line.
 for(const max of [40,24,0]){const t=lines(seenAt(max),true,false,true);if(t.length<=2990)return t;}
 // Last resort, only for every part at once: no light look and no goal line, so every fix and limit still fits.
 return lines(seenAt(0),true,true);
}

/** The user's request as sent from the card (it is their message in the chat): «#تصویر-۱ رو Beautify it کن: نور، رنگ…». */
export function beautifyRequestFa(tagFa:string,parts:readonly BeautifyPart[]):string{
 return tagFa+" رو "+BEAUTIFY_NAME+" کن: "+parts.map(p=>BEAUTIFY_PART_FA[p]).join("، ");
}

/**
 * The parts offered: only those the photo needs (owner, 2026-11-08: "it can be only the light, or the camera, or several"), or all of them when nothing
 * specific was found.
 */
export function startingParts(issues:readonly BeautifyIssue[],minor:boolean):BeautifyPart[]{
 const allowed=minor?BEAUTIFY_PARTS_MINOR:BEAUTIFY_PARTS,need=new Set<BeautifyPart>(issues.map(i=>i.part));
 return BEAUTIFY_PARTS.filter(p=>allowed.includes(p)&&(!issues.length||need.has(p)));
}

/**
 * The «زیباسازی» package, as in the run the owner liked (live, 2026-11-08 20:24; restored 2026-11-09: "yes, restore it"): three generations, each on the
 * last result: 1) the camera and the light together on the photo itself (a re-shoot toward eye level in the photo's light look); 2) face, hair, clothes
 * and background on that; 3) the modelling pose last, so the «بدون ژست» picture is the one just before it. The card's four items still choose the parts;
 * a step none of whose parts were ticked is left out, so one item alone is one generation.
 */
export const BEAUTIFY_STEPS=[
 {id:"frame",titleFa:"زاویه و نور",parts:["camera","light","color"]},
 {id:"groom",titleFa:"آراستگی صورت، مو، لباس و زمینه",parts:["skin","shape","grooming","clothes","background"]},
 {id:"pose",titleFa:"ژست و حالت مدلینگ",parts:["pose"]}
] as const satisfies readonly {id:string;titleFa:string;parts:readonly BeautifyPart[]}[];
/** The chosen parts, split into the package's steps (in order, empty steps left out). */
export function beautifySteps(parts:readonly BeautifyPart[]):{titleFa:string;parts:BeautifyPart[]}[]{
 return BEAUTIFY_STEPS.map(s=>({titleFa:s.titleFa,parts:(s.parts as readonly BeautifyPart[]).filter(p=>parts.includes(p))})).filter(s=>s.parts.length>0);
}
/** «زیباسازی» offered on a photo: the parts the card starts with, the note under each (what the photo check saw), and the under-18 limit. */
export type BeautifyOffer={tag:string;parts:BeautifyPart[];notes?:Partial<Record<BeautifyPart,string>>;minor?:true};
export function beautifyOffer(tag:string,issues:readonly BeautifyIssue[],minor:boolean):BeautifyOffer{
 const notes=Object.fromEntries(issues.map(i=>[i.part,i.noteFa]));
 return {tag,parts:startingParts(issues,minor),...(issues.length?{notes}:{}),...(minor?{minor:true as const}:{})};
}
/** An offer as it arrives from the server (the photo check or a turn), checked: known parts only, short notes, the under-18 flag; else undefined. */
export function parseBeautifyOffer(v:unknown):Omit<BeautifyOffer,"tag">|undefined{
 if(typeof v!=="object"||v===null)return undefined;const o=v as {parts?:unknown;notes?:unknown;minor?:unknown};
 if(!Array.isArray(o.parts)||!o.parts.length||!o.parts.every(p=>(BEAUTIFY_PARTS as readonly unknown[]).includes(p)))return undefined;
 const notes=typeof o.notes==="object"&&o.notes!==null?Object.fromEntries(Object.entries(o.notes as Record<string,unknown>).filter(([k,n])=>(BEAUTIFY_PARTS as readonly string[]).includes(k)&&typeof n==="string"&&n.length<=120)):{};
 return {parts:[...new Set(o.parts as BeautifyPart[])],...(Object.keys(notes).length?{notes:notes as Partial<Record<BeautifyPart,string>>}:{}),...(o.minor===true?{minor:true as const}:{})};
}
/** On upload (owner, 2026-11-08): Whoush saw this photo can look much better, and offers to edit it first. */
/** «زیباسازی عکس» asked for a photo with no person in it. */
export const BEAUTIFY_NO_PERSON_FA="توی این عکس آدمی ندیدم؛ «زیباسازی» برای عکس آدم‌هاست. بگو باهاش چی کار کنم.";
export const BEAUTIFY_NO_PERSON_FINGLISH="Tooye in aks adami nadidam; \"Zibasazi\" baraye akse adamhast. Begoo bahash chi kar konam.";
/** «زیباسازی عکس» in «+» (owner, 2026-11-08). */
export const BEAUTIFY_MENU_FA={titleFa:"زیباسازی عکس",hintFa:"عکس یه آدم؛ قو آماده‌ی انتشارش می‌کنه، طبیعی و شبیه خودش"} as const;
export const BEAUTIFY_UPLOAD_FA="این عکس رو دیدم؛ قبل از هر کاری می‌تونم با «زیباسازی» آماده‌ی انتشارش کنم، طبیعی و با همون حس‌وحال.";

/**
 * The card's switches (owner, 2026-11-08: "not a long checklist; very generic, so users are not overwhelmed"): four general groups over the eight parts.
 * The detailed findings still go into the brief; the card says only what it saw, in one line.
 */
export const BEAUTIFY_GROUPS=[
 // The owner's wording (2026-11-08); `seenFa` is the short name in the line of what was seen.
 {id:"face",labelFa:"اصلاح چهره و پوست",seenFa:"چهره و پوست",parts:["skin","shape","grooming"]},
 {id:"pose",labelFa:"اصلاح ژست و زاویه",seenFa:"ژست و زاویه",parts:["camera","pose"]},
 {id:"light",labelFa:"اصلاح نور و رنگ",seenFa:"نور و رنگ",parts:["light","color"]},
 {id:"clothes",labelFa:"مرتب‌سازی لباس و زمینه",seenFa:"لباس و زمینه",parts:["clothes","background"]}
] as const satisfies readonly {id:string;labelFa:string;seenFa:string;parts:readonly BeautifyPart[]}[];
export type BeautifyGroup=typeof BEAUTIFY_GROUPS[number];
/** One short line of what Whoush saw, by group: «توی عکست دیدم چهره و پوست، نور و رنگ و لباس جای بهتر شدن دارن.» */
export function beautifySeenFa(notes:Partial<Record<BeautifyPart,string>>|undefined):string|undefined{
 const g=BEAUTIFY_GROUPS.filter(x=>(x.parts as readonly BeautifyPart[]).some(p=>notes?.[p])).map(x=>x.seenFa);
 if(!g.length)return undefined;
 return "توی عکست دیدم "+(g.length===1?g[0]:g.slice(0,-1).join("، ")+" و "+g[g.length-1])+" جای بهتر شدن "+(g.length===1?"داره":"دارن")+".";
}

/**
 * The same brief in another shape, for complex prompts (owner, 2026-11-08: test whether JSON or hybrid JSON prompting is more detail-oriented).
 * "prose": the brief as written, one labelled line each. "json": every line a key, each instruction split into a checklist of items. "hybrid": the intent
 * (task, goal, mood) and the realism line as plain sentences around a JSON spec of the rules and edits. Upper-case labels are edits or rules; a
 * mixed-case label ("Camera: the same angle…") is a part left as it is. Nothing is added or dropped: only the shape changes.
 */
export type BriefFormat="prose"|"json"|"hybrid";
export const BRIEF_FORMATS=["prose","json","hybrid"] as const satisfies readonly BriefFormat[];
// "original" is evidence, not an edit (live, 2026-11-10: in JSON it sat under "edits", the items that must visibly change); "eyes" is a lock.
const INTENT=new Set(["task","goal","mood"]),RULES=new Set(["keep","original","eyes","face_angle","natural_limits","never_guess"]);
const items=(v:string)=>v.split(/;\s+|\.\s+(?=[A-Z(])/).map(x=>x.trim().replace(/\.$/,"")).filter(Boolean);
export function formatBrief(brief:string,format:BriefFormat):string{
 if(format==="prose")return brief;
 const intent:Record<string,string>={},rules:Record<string,string[]>={},edits:Record<string,string[]>={},unchanged:Record<string,string>={};let real="";
 for(const line of brief.split("\n")){
  const m=/^([A-Za-z][A-Za-z ]*?)(?:, ([^:]+))?: (.*)$/.exec(line.trim());if(!m)continue;
  const key=m[1].toLowerCase().replace(/ /g,"_"),value=m[3],upper=m[1]===m[1].toUpperCase();
  if(key==="real")real=value;
  else if(INTENT.has(key))intent[key]=value;
  else if(RULES.has(key))rules[key]=items(value);
  else if(upper)edits[key]=items((m[2]?m[2]+": ":"")+value); // "LIGHT, beauty light: …" → light: ["beauty light: …", …]
  // A part left as it is keeps its whole label: "Hair, beard and brows" was cut to "hair" (live, 2026-11-10: the pose step's JSON retry darkened a grey beard).
  else unchanged[(m[1]+(m[2]?" "+m[2]:"")).toLowerCase().replace(/ /g,"_")]=value.replace(/\.$/,"");
 }
 const spec={...rules,...(Object.keys(unchanged).length?{unchanged}:{}),edits};
 const json=(o:Record<string,unknown>)=>"{\n"+Object.entries(o).map(([k,v])=>" "+JSON.stringify(k)+": "+JSON.stringify(v)).join(",\n")+"\n}";
 if(format==="json")return json({...intent,...spec,real:items(real)});
 return [intent.task,intent.goal&&"Goal: "+intent.goal,intent.mood&&"Mood: "+intent.mood,"Follow this spec exactly; every item under \"edits\" must be visible in the result:",json(spec),real&&real.charAt(0).toUpperCase()+real.slice(1)].filter(Boolean).join("\n");
}

/**
 * Which shape each step's brief is sent in, chosen by live results like the media models are (owner, 2026-11-08: "use JSON vs Hybrid vs Regular when it
 * outperforms in each step, same as AI models"). Measured on Nano Banana Pro, one run per shape per step, the same source photo each time
 * (test-reports/beautify-live/case2-step*.jpg, format-ab*.jpg), on the three earlier steps; each of today's four steps takes the shape of the step its
 * parts were measured in (light and colour from "frame", face and clothes from "groom", angle and pose from "frame" and "pose", both JSON):
 * - frame (camera, light, colour): JSON. Prose and hybrid changed the iris colour (a blue and an amber glow); JSON kept the eyes and the face.
 * - groom (skin, shape, grooming, clothes, background): prose, in both photos tested. JSON and hybrid slimmed the face and redrew brows; hybrid also
 *   lightened the skin and, on the other photo, moved a hairline.
 * - pose: JSON. Prose turned the head toward the lens (against the face-angle lock); JSON kept the tilt with the most natural hand; hybrid close.
 * Hybrid won no step. Re-measure when a step's brief or the default model changes.
 */
// The run the owner liked sent every step as prose (2026-11-08 20:24), before the per-step A/B; restored with it (2026-11-09). A retry still flips the shape.
export const BRIEF_FORMAT_BY_STEP={frame:"prose",groom:"prose",pose:"prose"} as const satisfies Record<(typeof BEAUTIFY_STEPS)[number]["id"],BriefFormat>;
/** The step a brief's parts belong to, or undefined when they span steps (the whole brief at once). */
export function beautifyStepOf(parts:readonly BeautifyPart[]):(typeof BEAUTIFY_STEPS)[number]["id"]|undefined{
 const s=BEAUTIFY_STEPS.find(x=>parts.length>0&&parts.every(p=>(x.parts as readonly BeautifyPart[]).includes(p)));return s?.id;
}
/**
 * The brief in its step's best shape, within the 3,000-character plan cap; prose when the parts span steps or the shaped brief would not fit. A second
 * try (the first came back unchanged) takes the other shape: live, 2026-11-08, the face step in prose came back too subtle twice in a row on one photo,
 * and JSON made the most visible face edits in the shape test, while prose kept the likeness best on the first try.
 */
export function beautifyBrief(brief:string,parts:readonly BeautifyPart[],max=3000,retry=false):string{
 const prose=brief.slice(0,max),step=beautifyStepOf(parts);
 if(!step)return prose;
 const best=BRIEF_FORMAT_BY_STEP[step],shape:BriefFormat=retry?(best==="prose"?"json":"prose"):best;
 if(shape==="prose")return prose;
 const shaped=formatBrief(prose,shape);
 return shaped.length<=max?shaped:prose;
}

