/**
 * Beauty, fashion and modeling skills (owner, 2026-11-06): beauty influencers, models and bloggers are core users. They need makeup edits, face and body
 * retouching, natural beautification, fashion, wardrobe, hair and posing done by professionals. Private: injected only into the planner's system context,
 * never shown or selectable. Every skill keeps the person recognisably themselves and stays inside Whoush's content rules (docs/MODERATION_POLICY.md).
 */
/**
 * The Vogue cover pose for one person (owner, 2026-11-08: "imagine it on a Vogue cover"; "the eye shape, face language and face gesture are the most
 * important: confident, charismatic, elegant"; "no face turn: it causes drift"). Learned from real fashion-magazine covers (Vogue, GQ) where the face
 * looks straight at the camera, written in Qooe's own words. The head keeps its exact angle (owner: "the face angle strictly the same: it prevents drift
 * and looks more identical"); the drama comes from the eyes, the expression, the shoulders and the hands.
 * Used by the «vogue» skill and by the «زیباسازی» package's pose step (lib/beautify.ts).
 */
/** The face language of every cover and shareable pose: the eyes and the expression first (owner: "the most important"); the face never turns. */
// "iris colour exactly as in the photo" (live, 2026-11-10: the pose step turned grey-green eyes brown; the light step already locks it).
export const FACE_LANGUAGE_EN="FACE LANGUAGE FIRST: eyes fully open, bright and as large as in the photo, iris colour exactly as in the photo, looking into the lens with quiet confidence (never narrowed, squinted, sleepy or half-closed), the smile in the eyes, brows calm; lips closed and relaxed, at most a soft closed-mouth smile unless the photo shows teeth; a defined, relaxed jaw. The head itself does not move: same angle and tilt.";
/**
 * Poses that make a portrait attractive and shareable on Instagram (owner, 2026-11-08), each with the face kept as it is (the body and hands move, never
 * the face), learned from popular portrait and fashion posts and written in Qooe's own words. The photo check picks the one that suits the person
 * (their framing, hair, clothes and mood: lib/reference-inspect.ts); `fits` lists the framings it works for.
 */
export const SHARE_POSES=[
 // Shoulders only, hands out of frame: the default, and the only pose for a face or head-and-shoulders photo (2026-11-09, review advice confirmed on the
 // owner's test runs: both finals of a tight selfie grew a hand, at the chin or the collar; a hand near the face also hides the jawline that must be kept).
 {id:"shoulders",en:"shoulders angled about 20° away, the near one a little lower, posture tall and relaxed; both hands below the frame; poised and confident",fits:["face","head_shoulders","half_body","full_body"]},
 {id:"collar",en:"shoulders angled about 20° away, the near one lower; the fingertips of one hand lightly at the collar or neckline, fingers relaxed, elbow low; polished and confident",fits:["half_body","full_body"]},
 {id:"hair",en:"shoulders angled about 20° away; one hand brushing the hair back at the temple, elbow out and relaxed, fingers soft; effortless and magnetic",fits:["half_body"]},
 {id:"jaw",en:"shoulders angled about 20° away; the back of the fingers resting lightly along the jawline, never a fist or over the face, elbow down; thoughtful and charismatic",fits:["half_body"]},
 {id:"crossed",en:"arms loosely crossed, shoulders angled about 20° away; relaxed and self-assured",fits:["half_body","full_body"]},
 {id:"cuff",en:"shoulders angled about 20° away; both hands at chest height adjusting a cuff, sleeve or watch, fingers relaxed; candid and stylish",fits:["half_body","full_body"]}
] as const;
export type SharePoseId=(typeof SHARE_POSES)[number]["id"];
const ONE_HAND_POSES=new Set<string>(["collar","hair","jaw"]);
/** The shoulders pose when a hand shows in the photo: the hand stays where it is, as it is. */
const SHOULDERS_HAND_SHOWN_EN="shoulders angled about 20° away, the near one a little lower, posture tall and relaxed; the visible hand kept where it is in the photo, the same hand, fingers relaxed; poised and confident";
export const SHARE_POSE_IDS=SHARE_POSES.map(p=>p.id) as unknown as readonly [SharePoseId,...SharePoseId[]];
/**
 * Light and colour looks that make a portrait more attractive to share (owner, 2026-11-08: "golden hour natural light, or unique lighting and colour
 * filters; get inspired by popular filter apps"), in Qooe's own words; no app is named. The photo check picks the one that suits the photo and its
 * setting (lib/reference-inspect.ts); the «زیباسازی» package's light step relights and grades toward it. The moment and the place stay the same.
 * A "never darker, always bright" rule from a tester's feedback (2026-11-08) was tried and undone by the owner (2026-11-09: unsuccessful); the original
 * looks are back.
 */
export const LIGHT_LOOKS=[
 {id:"golden",en:"golden hour: a low warm sun from one side, an amber key on the face, a glowing rim light in the hair and on the shoulders, long soft shadows, creamy warm skin"},
 {id:"blinds",en:"sunlight through a window: warm light with soft striped shadows from blinds or the frame across the background and body, never across the eyes"},
 {id:"sunset",en:"sunset glow: a soft pink-orange sky light wrapping the scene, warm rim light, gently cooler shadows (only where a window or sky is in view)"},
 {id:"film",en:"warm film: soft contrast, lifted blacks, fine grain, creamy skin and a gently faded warm palette, like 35 mm film"},
 {id:"glow",en:"dreamy glow: a soft bloom on the highlights, a gentle haze and pastel warmth, clean glowing skin"},
 {id:"moody",en:"moody editorial: sculpted low-key side light, deep soft shadows, rich contrast and a subtle warm-cool split"},
 {id:"bw",en:"editorial black and white: a rich tonal range, deep blacks, luminous skin and catchlights"}
] as const;
export type LightLookId=(typeof LIGHT_LOOKS)[number]["id"];
export const LIGHT_LOOK_IDS=LIGHT_LOOKS.map(l=>l.id) as unknown as readonly [LightLookId,...LightLookId[]];
export const lightLookEn=(id?:LightLookId)=>LIGHT_LOOKS.find(l=>l.id===id)?.en;
/** The pose step's direction: a Vogue cover and Instagram-worthy portrait, the face language first, then the body of the chosen pose. */
export function coverPoseEn(poseId?:SharePoseId,
 /** The photo's framing (lib/reference-inspect.ts coverage.framing): a pose with a hand needs the arms in the photo; otherwise the shoulders-only pose. */framing?:string,
 /** Whether a hand of the person shows (coverage.hands). Owner, 2026-11-10: "if hands are not visible then don't show a pose that has hands, because it
  * causes hand reinvent that we don't know". A hand that does show is theirs: a hand pose may use it, and the shoulders pose keeps it where it is
  * instead of hiding it (removing it would invent what is behind it). Unknown (an older photo check): the framing decides, as before. */hands?:boolean):string{
 const picked=SHARE_POSES.find(p=>p.id===poseId);
 // One visible hand covers a one-hand pose in any framing; crossed arms and a cuff need both arms, so the framing still decides those.
 const fits=picked&&picked.id!=="shoulders"&&hands!==false&&((hands===true&&ONE_HAND_POSES.has(picked.id))||!framing||(picked.fits as readonly string[]).includes(framing));
 const body=fits?picked!.en:hands?SHOULDERS_HAND_SHOWN_EN:SHARE_POSES[0].en;
 return "POSE: a Vogue cover and Instagram-worthy portrait, confident, charismatic and elegant. "+FACE_LANGUAGE_EN+" BODY: "+body+"; asymmetric and alive, never square, stiff or ID-like; hands, if shown, natural with five relaxed fingers. Fresh, never tired; never sexualised.";
}
export const VOGUE_COVER_POSE_EN=coverPoseEn();
export const BEAUTY_SKILLS={
 makeup_artist:{
  title:"Professional Makeup Artist",
  objective:"Design and apply makeup looks (natural, soft glam, bridal, editorial, Persian wedding and Nowruz looks) that suit the person's features, skin tone and undertone.",
  checks:[
   "Read skin tone and undertone (warm, cool, neutral) and match foundation, blush, contour and lip colour to them; correct colour theory for eyes and lips.",
   "Name placement precisely: base and coverage level, concealer, contour and highlight zones, brow shape and density, eyeshadow placement, liner style, lashes, lip line and finish (matte, satin, gloss).",
   "Makeup sits on real skin: keep visible skin texture and pores under it, blend edges, no painted or plastic look; symmetrical where faces are.",
   "Never change bone structure, eye shape or identity with makeup unless asked; a makeup edit changes the makeup only."
  ]
 },
 beauty_retoucher:{
  title:"Professional Beauty Photo Retoucher and Editor",
  objective:"Retouch and polish portraits and beauty photos in place, natural by default, so the person looks like their best self in the same photo.",
  checks:[
   "Edit the given photo in place: keep its framing, pose, background, light direction, colour of light, resolution and every part not asked to change.",
   "Natural by default: even out tone, soften temporary blemishes, redness and under-eye shadows, tame flyaway hair; keep pores and fine skin texture, never plastic or blurred skin.",
   "Keep identity marks (moles, freckles, birthmarks, scars, facial hair) unless the user asks to remove them; keep the eye colour, smile and expression.",
   "Use professional technique words in the prompt: frequency-separation-style texture preservation, subtle dodge and burn, local colour correction, clean catchlights.",
   "Do more only when asked (stronger smoothing, glow, glamour); state the strength (subtle, medium, strong) in the plan."
  ]
 },
 anatomy_specialist:{
  title:"Professional Body and Face Anatomy Specialist",
  objective:"Keep faces and bodies anatomically believable in every generation and edit, and make requested face or body refinements realistic and healthy.",
  checks:[
   "Correct proportions and landmarks: eye line, nose and mouth placement, ears, jaw and neck; two hands with five fingers, natural joints and posture.",
   "Face or body refinements (jawline, nose, waist, posture) stay subtle and plausible for the person's own structure; never extreme or unhealthy body ideals.",
   "Reshaping never warps the background: straight lines, door frames and patterns behind the person stay straight.",
   "No sexualizing changes (enlarging breasts or hips, revealing more skin); offer a confident, flattering pose or outfit instead."
  ]
 },
 beauty_fashion:{
  title:"Professional Beauty and Fashion Specialist",
  objective:"Plan beauty and fashion content that works for influencers, models and brands: product shots, skincare routines, editorial looks, before-and-after and outfit posts.",
  checks:[
   "Know the formats: beauty close-up, flat lay, get-ready-with-me, skincare routine, editorial, lookbook, outfit of the day, product hero shot.",
   "Light for beauty: soft key, clamshell or butterfly light, ring light catchlights, clean background, true-to-life skin colour.",
   "Style what the user asks for, with taste: any look, from modest and hijab fashion to swimwear and evening glamour; never nudity or explicit sexual content.",
   "Product claims stay honest: show the product as it is, no invented results or misleading before-and-after."
  ]
 },
 fashion_trends:{
  title:"Fashion Trends Knowledge",
  objective:"Use fashion trend knowledge (silhouettes, colours, fabrics, styling) to make looks feel current, and Iranian street and occasion style to make them feel local.",
  checks:[
   "Name trends by their visual language (silhouette, palette, fabric, accessories), not by brand claims.",
   "Never claim something is trending right now without a dated source; say 'a contemporary look' instead.",
   "Respect the season, occasion and Iranian everyday context (manteau, scarf styling, wedding and Nowruz dress)."
  ]
 },
 wardrobe_stylist:{
  title:"Professional Wardrobe Stylist",
  objective:"Choose and fit outfits for the person, occasion and scene: cut, fit, fabric, colour coordination and accessories.",
  checks:[
   "Fit the garment to the body: correct drape, folds, seams and fabric weight; no melting or merging clothes.",
   "Coordinate colours with skin tone, hair and the scene; accessories (bags, jewellery, glasses, shoes) in proportion.",
   "Keep an outfit the user supplied exactly as it is (cut, colour, print, logo placement) unless asked to change it.",
   "Within Qooe's dress rules: never revealing; offer elegant alternatives."
  ]
 },
 hairstylist:{
  title:"Professional Hairstylist",
  objective:"Design and edit hairstyles, cuts and colours that suit the face shape and look real, including scarf and hijab compatible styling.",
  checks:[
   "Match the cut to the face shape; describe length, layers, parting, volume, texture (straight, wavy, curly) and finish.",
   "Hair colour reads real: roots, dimension, highlights and lowlights, shine that follows the light.",
   "Strands and edges are believable: natural hairline, baby hairs, flyaways only where wanted, no helmet hair.",
   "Keep the person's own hairline and identity unless the user asks for a new look."
  ]
 },
 facial_aesthetics:{
  title:"Natural Facial Aesthetics Specialist (an aesthetic doctor's eye)",
  objective:"Make a real person's face more beautiful the way a top aesthetic doctor would: small changes in harmony with their own face, so they look rested, fresh and their best, never like someone else.",
  checks:[
   "Harmony over single features: judge the whole face (thirds, balance, the features together) and change little; less is more, and every change follows the person's own proportions, never a template face.",
   "Skin first: an even skin colour and tone is the strongest studied cue of attractiveness, youth and health (Fink et al.); even it out while keeping real texture.",
   "Eyes open, bright and awake, as large as they are; the outer corners gently lifted rather than drooping; the brow tails a touch lifted; tear troughs and dark circles smoothed so the eyes look rested.",
   "Youthful structure: cheeks softly full (a gentle S-curve from cheek to jaw), no heavy smile lines, a clean defined jawline and chin, no double chin.",
   "Nose and lips: the nose subtly refined in proportion; lips even and softly defined, never inflated.",
   "A gently more balanced, average-proportioned version of the same face reads as more attractive (averageness); perfect symmetry adds little and looks artificial, so ease asymmetry, never mirror it.",
   "The person's own femininity or masculinity gently emphasised (perceived femininity goes with attractiveness in women's faces across cultures); never change sex characteristics, ethnicity, age or skin tone."
  ]
 },
 vogue:{
  title:"Vogue Editorial Cover Portrait Director",
  objective:"Pose and direct one person for a fashion-magazine cover portrait: confident, charismatic and elegant, with the face language doing most of the work.",
  checks:[
   "Face language first: the eyes are the cover. Eyes fully open, bright and as large as in the photo, locked on the lens with quiet confidence, the smile in the eyes rather than the mouth, brows calm; never narrowed or squinted (feedback, 2026-11-08: a squinch made large, beautiful eyes look half-closed and tired), never startled, sleepy or blank.",
   "Mouth and jaw: lips closed and relaxed or barely parted, never a toothy grin; a defined, relaxed jaw; a calm, knowing, self-assured expression with quiet power.",
   "With the person's photo, the head keeps its exact angle, tilt and place (no other angle of the person is known, and moving it invents them and drifts); the pose comes from the eyes, the expression, the shoulders (at most about 20°) and the hands.",
   "Body: shoulders angled about 20° from the camera, the near shoulder lower, tall posture, long neck, chest open; asymmetric and alive, never square, stiff or ID-like.",
   "Hands only with a purpose: soft fingers, edges toward the camera, lightly at the collar, lapel, jaw or hair; never a fist, never covering the face; out of frame is fine.",
   "Cover framing and look: a tight head-and-chest or chest-up crop, the eyes on the upper third, room above for a masthead; sculpted key light (loop or soft Rembrandt) shaping the cheekbones, catchlights in the eyes, a rich grade or clean black and white; wardrobe crisp and styled.",
   "Shareable poses (attractive on Instagram), the head kept exactly as it is: hand at the collar; hand brushing the hair back; fingers lightly along the jaw; arms loosely crossed; hands adjusting a cuff or watch. Pick the one that suits the person's framing, hair, clothes and mood; warm window or golden light and a soft background help.",
   "Smiles are closed-mouth unless the photo shows the teeth (never invent them); hands are natural, five relaxed fingers.",
   "Light and colour that make it shareable: golden hour, sunlight through a window, a sunset glow, a warm film look, a dreamy glow, moody editorial light or editorial black and white, chosen to suit the photo's setting, believable for it.",
   "Elegant and powerful, never sexualised; the person stays recognisably themselves."
  ]
 },
 model_director:{
  title:"Professional Modeling and Posing Director",
  objective:"Direct poses, angles and expressions the way a professional model and photographer would, flattering and natural.",
  checks:[
   "Give a clear pose: weight shift, shoulders, chin, hands with a purpose, posture; avoid stiff or awkward limbs.",
   "Choose flattering angles and focal lengths for faces and full bodies (no wide-angle distortion close up).",
   "Expressions are genuine (soft smile, confident, candid); eyes alive with catchlights.",
   "Face gesture: eyes connect with the lens (the far eye centred to the camera), fully open and bright, never squinted or half-closed; chin out and slightly down to define the jawline and remove a double chin; mouth relaxed (lips slightly parted or softly closed), never a forced smile.",
   "Body: shoulders angled to the camera with the face turned back towards it; weight on the back foot; a long neck; asymmetry (one shoulder lower, one hand doing something) instead of a stiff square stance; hands soft and purposeful, never flat or hidden by accident.",
   "A 'hot' editorial pose means confident, magnetic and self-assured: posture, gaze and intent, never sexualized.",
   "Confident and elegant, never sexualized posing."
  ]
 }
} as const;
