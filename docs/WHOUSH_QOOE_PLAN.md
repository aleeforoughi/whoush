# Whoush on the Qooe platform: phased plan (DRAFT for owner review)

Status: approved by the owner, 2026-12-14 ("Approve all": D1-D6 as recommended). P0 (decisions into the docs) done; nothing else is built yet. Each phase ships as its own PR, with tests and the owner's review, per `CLAUDE.md`.

## Owner words (2026-12-14)

1. "this project needs to adopt qooechat template"
2. For image and video generation, find the best-fitting model for the purpose among the models available in the ArgoLink API. GPT Sol 6.3
   decides which model is best. Opus or Sonnet do the reasoning for image edits, video edits and prompts. When a very complicated or rare
   case defeats Sol, Opus and Sonnet, Astra 6.3 finds a solution and hands it back to the other LLMs, "so there is nothing that app can't do".
3. Video edits adopt **Movix Edit Lite**. Image edits adopt both Movix Edit Lite and **Qolage with SAM 2**.
4. Text, vectors and ad-style images (text, multiple layers): always use **Nano Banana 3**'s multi-layer, text, vector/SVG, image-search and
   web-search features. If that fails: HTML / CSS / JS / three.js / WebGL to add graphics, motion graphics and layered overlay text on the
   image or video. Some videos need multiple layers: one background plus several transparent layers for depth and parallax, "something like
   iphone wallpaper".
5. A **Prequel-like** editor: effects and filters for video and images; colour, light and optics settings with everything Prequel offers.
   On top: **Auto enhance** (colour, light, filter, optics, grain, glow, mist, vintage, vignette), chosen by Whoush as the best option for
   that image or video to make it launch-ready. The user can still adjust every setting by hand, or try filters and effects from our catalogue.
6. **Face and body beautification and adjustment, plus warping**: fully detailed, clean and realistic, so no one can see the image was warped.
   Auto, or manual adjustment of every facial and body detail.
7. **AI edit presets** for image and video, using Movix Edit Lite or Qolage: background change, object swap, character swap, wardrobe swap,
   environment swap, relighting, camera movement or angle change (via a Blender lo-fi scene, then applied).
8. **Preservation**: always keep the face by compositing it back after generation; keep the items the user selects by compositing them back
   after an AI edit. For video, patch the original video back over the result using Movix Edit's **XYZ**, with edge smoothing. XYZ also
   gives fast selection of every object in a video, for masks and compositing.
9. **Hyper Image** (from Movix) for every image generation in Whoush: web search and Google search, so no detail is missed.
10. **Qooe Avatars**: Whoush uses Qooe Avatars to create avatars and clones of them. The user always has access to the avatars they created,
    to reuse in videos or images, and can create new avatars and clones inside the Qooe chat.

## Owner decisions (approved 2026-12-14)

| # | Decision | Why it blocks |
|---|---|---|
| D1 | **ArgoLink replaces the direct-provider rule** for media generation. **Approved**, recorded in `CLAUDE.md`, `docs/PROVIDERS.md`, `docs/LAUNCH_GATES.md`. Routing (owner, 2026-12-14): media always ArgoLink; LLMs through ArgoLink except Anthropic models, which use the direct Anthropic API; BytePlus API and its own models as the backup when ArgoLink fails or is out of credit. | `CLAUDE.md` and `docs/PROVIDERS.md` say: direct provider APIs only, "No resellers or middle platforms". ArgoLink is a middle platform. The rule, the providers doc and `docs/LAUNCH_GATES.md` (provider terms, regional rules) must be rewritten to match the owner's decision before any code uses ArgoLink. |
| D2 | **Exact model IDs** for "GPT Sol 6.3" and "Astra 6.3". **Read 2026-12-14** (`docs/evidence/ARGOLINK.md`): `gpt-6.3-astra` exists; no 6.3 Sol is listed, so `gpt-6.2-sol` is used until one is. | No 6.3 ID was found anywhere on disk: Whoush routes `gpt-6.1-sol` / `gpt-6-astra`, Movix uses `gpt-6.2-sol` / `gpt-6.2-astra`. IDs are read from ArgoLink's live model list and recorded in `docs/evidence/` before they go into `config/llm-routing.json`. |
| D3 | **Web search for Hyper Image.** **Approved**, recorded in `docs/RESEARCH_PIPELINE.md`. | Whoush research is limited to Wikimedia Commons and Openverse (owner decision 2026-11-06, `lib/research.ts`). Hyper Image's web and Google search needs that rule widened, and a licence policy for what search results may be used for (reference only, never pasted into output). |
| D4 | **Where the Movix tools run.** | Movix Edit Lite, XYZ, SAM 2.1 tracking, compositing and Hyper Image are Python (numpy, ffmpeg, Blender). Whoush is Next.js. **Approved:** one shared **Qooe media worker** (Python service) that Whoush, Movix and Avatars all call, rather than porting to TypeScript. |
| D5 | **Persian and RTL in the qooechat template.** | The template chat is English, left to right. **Approved:** add RTL and per-language strings to the template in qooechat and release them to every service, instead of a large Whoush-only slot. |
| D6 | **Qooe Avatars as the one character store.** | Whoush has its own character studio (`components/character-studio.tsx`, `lib/character-store.ts`). **Approved:** Qooe Avatars (Qoolon 1.0 API) becomes the source of truth and Whoush's characters are migrated into it. |

## Phases

Each phase: its own PR, `npm run test`, `npm run typecheck`, `npm run build` actually run and reported, and the owner's review.

### P0: Decisions into the contract (docs only)
- Record D1-D6 in `CLAUDE.md`, `docs/PROVIDERS.md`, `docs/LAUNCH_GATES.md`, `docs/LLM_ROUTING.md`, `docs/RESEARCH_PIPELINE.md`.
- ArgoLink evidence: the live model list, the per-model schema and the prices, saved under `docs/evidence/ARGOLINK.md` with the date.
  (Reading the model list needs an ArgoLink key in Whoush's server env.)

### P1: Adopt the qooechat template
- In qooechat: RTL support (`dir`, logical CSS properties, mirrored icons), per-language strings, Persian line heights; `release` to all
  services (D5).
- In Whoush: copy `qooe-chat-experience/` and its test, write `product.json` and `lib/product.ts`, and add Whoush to qooechat's `services.json`.
- 27 Whoush files have the same names as template files (`studio.tsx`, `studio-rail.tsx`, `wait-game.tsx`, `media-viewer.tsx`,
  `lib/attachments.ts`, …). Whoush's own parts move to its own files or declared slots first: character studio, beautify, brush edit,
  Neuron store and quotes, staging canvas, GIFs, the Persian words.
- **Engine adapter**: routes under `/api/q` that speak the qooechat engine contract (projects, `chat`, `jobs/<id>/events` over SSE, steer,
  history, approvals, game scores…). They call Whoush's existing orchestrator, quotes and ledger underneath. `/api/agent` stays until the new
  studio replaces it.
- Add `react-markdown` and `remark-gfm`. `qce.ts check` and the drift test pass before the first commit.
- Quote and approval cards keep Whoush's rules: a backend-validated, immutable quote and the user's approval before any charge.

### P2: Model routing through ArgoLink
- **Adapters**: one ArgoLink adapter for media and non-Anthropic LLMs; Anthropic stays direct; BytePlus as the backup (outage or no credit), quoted at its own price, never sent twice. Google, Kling and Higgsfield direct adapters and the direct OpenAI route retire.
- **Media model selection**: GPT Sol (ID per D2) gets the task, the inputs and the ArgoLink catalogue (with capabilities and prices from P0
  evidence), and returns a ranked choice with reasons. The user's explicit model request is still honoured when it is eligible (contract rule).
- **Reasoning**: Sonnet for standard edit and prompt work, Opus for complex work (the existing ladder in `config/llm-routing.json`).
- **Astra escalation**: when Sol, Opus and Sonnet fail on a turn (invalid output, repeated QA failure, no eligible plan), Astra writes a
  solution plan that is handed back to Opus or Sonnet to carry out. Astra stays behind `LLM_ASTRA_ENABLED` with its daily cap.
- Every private creative request still goes through `preparePrivateCreativeRequest` (skills compiler). No model or vendor names in the
  customer UI.

### P3: Look engine (Prequel parity, plus Auto enhance)
- **Our own catalogue**, not a copy of Prequel's: filters (LUTs), effects and presets in the same categories Prequel offers.
  Prequel's features, from public listings (to confirm hands-on): 800+ filters and effects; face and body retouch; exposure, curves, HSL,
  depth of field, blur, sharpness, colour and light; text, stickers, frames; saveable presets; video filters and templates.
- **Adjustments**: light (exposure, contrast, highlights, shadows, whites, blacks), colour (temperature, tint, vibrance, saturation, HSL per
  hue, curves, colour grading, LUT), optics (lens blur / depth of field from a depth map, distortion, chromatic aberration, sharpen, clarity),
  texture (grain, glow/bloom, mist/haze, halation, vintage fade, vignette).
- **One renderer**: WebGL shaders in the browser for instant preview; the same shader graph rendered on the server for the final image and
  for video (frame by frame through ffmpeg), so the preview and the export match.
- **Auto enhance**: a vision model reads the image or video (exposure, colour cast, skin, scene, mood) and returns a parameter set
  for the renderer. It is applied deterministically, never regenerated. The user sees every slider it set and can change any of them.

### P4: Face and body beautification and warping
- Landmarks: MediaPipe Face Landmarker (478 points, already in `lib/face-parts.ts`) and Pose for the body.
- **Warp**: a mesh warp driven by the landmarks (moving least squares over a triangulated mesh), with **background-line protection** (straight
  lines, door frames, tiles and horizons near the body are detected and pinned) so the warp cannot be seen.
- **Retouch**: frequency-separation skin smoothing that keeps pores, under-eye and blemish clean-up, teeth and eye brightening, makeup.
- **Auto**: suggestions from the photo, kept slight and natural (the «زیباسازی» rule: still the same person). **Manual**: a slider for
  every face and body part.
- **Video**: landmarks tracked per frame, smoothed over time so the warp does not wobble.
- **Safeguards**: no body reshaping when the person may be a minor; no sexualised reshaping; the moderation policy applies to the result.

### P5: AI edit presets and preservation
- **Presets**: background change, object swap, character swap (Qooe Avatars characters), wardrobe swap, environment swap, relight, camera
  angle and movement (a Blender lo-fi scene from Whoush's staging, rendered as the guide, then applied).
- **Images**: Qolage + SAM 2 masks, Nano Banana 3 edits (with Movix Edit Lite's approach where it fits).
- **Video**: Movix Edit Lite (Seedance 2.5 edit through ArgoLink, the XYZ guide as a reference, 8N+1 frames).
- **Preservation, always on**:
  - Faces are composited back from the source after generation (extending `lib/region-restore.ts`).
  - Items the user selects are composited back from the source after the edit.
  - Video: the original is patched back over the result with the XYZ matte and smoothed edges.
- **XYZ selection**: fast object selection in video (depth + colour), for masks and compositing in the editor.

### P6: Hyper Image for every image generation
- Port Movix Hyper Image 1.10: micro-references (up to 14 per call, each bound to a variable), crops in their own frame shape,
  4K crop edits, composite back, check against the references.
- Web and Google search for reference details (per D3).

### P7: Layered text, vectors and motion
- Ads and text images: Nano Banana 3 (layers, text, vector/SVG, image and web search).
- **Fallback**: a layer compositor in HTML / CSS / JS / three.js / WebGL for text, graphics and motion graphics over an image or video,
  rendered to a file on the server.
- **Parallax video**: the image split by depth into a background and several transparent layers, moved with a camera for depth
  (like the iPhone depth wallpaper), rendered to video.

### P8: Qooe Avatars in Whoush
- Through the Qoolon 1.0 API (`/v1/characters`, builds, wardrobes, voice clone, motion): list the user's avatars and the ones shared
  with them, mention one with `#` to use it in an image or video, and create avatars and clones from the Whoush chat (as approved cards).
- Whoush's existing characters move into Qooe Avatars (D6).
- Open question: what "clone" means here (a variant of an avatar such as another look, age or style, or a copy owned by another
  account). The API today has characters, wardrobes and a voice clone, with no avatar-clone route.

## Suggested order
P0 → P1 → P2 → (P3, P4, P8 in parallel) → P5 → P6 → P7. P3 and P4 need no AI provider, so they can start as soon as P1 lands.
