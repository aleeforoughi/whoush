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

11. **Qooe One**: "then whoush will be Qooe One and deploys to aws on qooe.ai/one".
12. **Languages, every Qooe product**: "all products are multilanguage, English, Persian, and detected language based on ip offers on the drop down of
    language as well, with always default english"; "for example in dubai, always english and persian there, english as default, but ip as detects
    dubai it adds arabic in the list as well for another option. first time ever an ip opens the qooe, it asks with a modal, if they want to continue
    in english or their native location language."; "make sure languages like arabic and persian are RTL, as same as other languages that are RTL,
    style and layout adopts the RTL layout"; "So always english default, with always Persian and Fingilish in the list + location ip language"; "never mention FA or EN or
    intialis for languages, instead use their wording, پارسی, Finiglish, English".

## Owner decisions (approved 2026-12-14)

| # | Decision | Why it blocks |
|---|---|---|
| D1 | **ArgoLink replaces the direct-provider rule** for media generation. **Approved**, recorded in `CLAUDE.md`, `docs/PROVIDERS.md`, `docs/LAUNCH_GATES.md`. Routing (owner, 2026-12-14): media always ArgoLink; LLMs through ArgoLink except Anthropic models, which use the direct Anthropic API; BytePlus API and its own models as the backup when ArgoLink fails or is out of credit. | `CLAUDE.md` and `docs/PROVIDERS.md` say: direct provider APIs only, "No resellers or middle platforms". ArgoLink is a middle platform. The rule, the providers doc and `docs/LAUNCH_GATES.md` (provider terms, regional rules) must be rewritten to match the owner's decision before any code uses ArgoLink. |
| D2 | **Exact model IDs** for "GPT Sol 6.3" and "Astra 6.3". **Read 2026-12-14** (`docs/evidence/ARGOLINK.md`): `gpt-6.3-astra` exists; no 6.3 Sol is listed, so `gpt-6.2-sol` is used until one is. | No 6.3 ID was found anywhere on disk: Whoush routes `gpt-6.1-sol` / `gpt-6-astra`, Movix uses `gpt-6.2-sol` / `gpt-6.2-astra`. IDs are read from ArgoLink's live model list and recorded in `docs/evidence/` before they go into `config/llm-routing.json`. |
| D3 | **Web search for Hyper Image.** **Approved**, recorded in `docs/RESEARCH_PIPELINE.md`. | Whoush research is limited to Wikimedia Commons and Openverse (owner decision 2026-11-06, `lib/research.ts`). Hyper Image's web and Google search needs that rule widened, and a licence policy for what search results may be used for (reference only, never pasted into output). |
| D4 | **Where the Movix tools run.** | Movix Edit Lite, XYZ, SAM 2.1 tracking, compositing and Hyper Image are Python (numpy, ffmpeg, Blender). Whoush is Next.js. **Approved:** one shared **Qooe media worker** (Python service) that Whoush, Movix and Avatars all call, rather than porting to TypeScript. |
| D5 | **Persian and RTL in the qooechat template.** | The template chat is English, left to right. **Approved:** add RTL and per-language strings to the template in qooechat and release them to every service, instead of a large Whoush-only slot. |
| D7 | **Whoush becomes Qooe One, served on AWS at `qooe.ai/one`** (owner, 2026-12-14). | The product name, the base path and the deploy. See P9. |
| D8 | **Every Qooe product is multi-language at run time** (owner, 2026-12-14): English (always the default), Persian and Finglish always in the language menu, plus the visitor's local language from their IP (Dubai → Arabic). The first visit asks once, in a modal: English or the local language. Every right-to-left language (Arabic, Persian and the others) gets the mirrored layout. | Replaces the build-time `PRODUCT.lang` of qooechat 1.8.0 and Whoush's Persian default. See P10. |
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

**Status (2026-12-14): first slice built** (branch `feat/p15-voice-chat`), on qooechat 1.11.2 (`qce.ts check`: 114/114, 4 declared slots).
- The template lives under `components/qd` and `lib/qd` (`product.json` `layout`, as Qooe Avatars does), so none of Whoush's 27 same-named
  files moved. Whoush's CSS (`app/fonts.css`, `app/globals.css`) is kept byte for byte as slots; the rail and the chat's words are slots too.
- Two root layouts: `app/(one)` is Qooe One's chat at `/` (run-time languages: English by default, پارسی, Finglish and the visitor's own);
  `app/(whoush)` keeps Whoush's pages as they were, at `/studio`, `/characters`, `/neurons`, `/assets`, with the old landing at `/welcome`.
- Engine adapter `app/api/q/[...path]` + `lib/q/` (per-user JSON store, in-memory jobs, SSE with resume). A turn runs Whoush's orchestrator and
  shows the plan and its fixed Neuron price; it never generates and never charges here. To make it, the reply links to the Studio, which
  asks for approval against a backend quote. Files attached in this chat are kept but never sent to a turn (they have not been reviewed).
- Not yet: generation, quotes and approval cards in this chat; voice (transcribe answers 501); hub, comments, references; an English reply
  from the orchestrator (it answers in Persian, or Finglish when asked); the account-saved user id behind `x-qooe-user-id`.
- Checks: `tsc` clean; `npm test` 634/635. The one failure (upload review, "a safe photo is stored…") also fails on the last commit
  without these changes. `next build` with `QOOE_ONE_BASE_PATH=/one` passes, and `/one`, `/one/api/q/projects` and `/one/studio` answer 200.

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

### P9: Qooe One on qooe.ai/one
- **Name**: Whoush → Qooe One in the interface, the qooechat `product.json` (`id: "one"`), `lib/product.ts` and the services list. "Whoush" appears
  333 times in `app/`, `components/` and `lib/` (some are code comments and owner quotes, which stay as history); the Persian name and the
  brand mark need the owner's words for Qooe One in Persian. Repo and folder names can stay `whoush` until the owner says otherwise.
- **Base path `/one`**: Next's `basePath` plus the template's `lib/base.ts` (`NEXT_PUBLIC_BASE_PATH`), as Qooe Design does under `/design`.
  Built for the chat (`QOOE_ONE_BASE_PATH` in `next.config.ts`). Still to do before the deploy: Whoush's own pages call `fetch("/api/…")` and show
  `/api/…` media URLs directly (about 20 places), which Next does not prefix. They need the same `withBase` treatment, or they break under `/one`.
- **Deploy**: follow Qooe Design's pattern (`~/Craxive/deploy/design/`): its own EC2 machine in us-east-2 on the qooe.ai web server's network,
  reachable only from that server, keys from SSM Parameter Store, started by Qooe Account when someone opens it and stopped when idle; the
  qooe.ai web server routes `/one` to it. The Qooe media worker (D4) needs its own sizing (video and GPU work).
- **Before it goes live**: `docs/LAUNCH_GATES.md` still applies in full (provider and ArgoLink terms, payments, moderation, ledger). Every
  AWS change and every deploy needs the owner's OK first; nothing is provisioned by this plan.
- Open: Qooe Design calls Claude through Amazon Bedrock on AWS. Qooe One's rule is the direct Anthropic API (D1); confirm whether Qooe One
  on AWS should also use Bedrock.

### P10: Languages at run time, for every Qooe product (qooechat 1.10.0 and 1.10.1 + Qooe Account)
**Status (2026-12-14): built and pushed.** qooechat 1.10.0 (`459fbf4`) and 1.10.1 (`ae89496`), released to Qooe Design, Film, Avatars and
Tunes, with each product's `app/layout.tsx` wired; Qooe Account `a49576d` (`GET /lang`). Words: English, پارسی, Finglish and العربية; the
other 19 first-wave languages are not written yet. **Not deployed**: Qooe Account and the products still need their deploy. Open: the
language saved on the account (it is a cookie only today), and the first-visit modal on Qooe Account's own pages.
- **The menu (owner, 2026-12-14)**: always English (the default), Persian and Finglish, plus the local language of the visitor's country when it is neither and has a translation
  (UAE → Arabic). The choice is a cookie on `qooe.ai` (path `/`), so it holds across /account, /design, /one, /film…, and is saved on the
  signed-in account so it follows the person to another device.
- **Detection (as built)**: Caddy's `forward_auth` passes no cookie from `/verify` back to the browser, and Qooe Tunes is a static site, so
  the offer is a cookie, not a header: on a first visit the chat asks Qooe Account's `GET /account/lang` once; it maps the IP (from
  `X-Forwarded-For`) to a country in a local database (`account/geo.py`, no outside call per request) and sets `qooe-lang-offer` (the language,
  or `none`). The IP is used for this lookup only, never stored or logged. **Database (owner, 2026-12-14): DB-IP Lite** (IP to country, CC BY 4.0: its credit line is at the foot of Qooe Center), fetched
  monthly onto the server (`deploy/geo-update.sh`, `/etc/cron.monthly/qooe-geo`).
- **Language names (owner, 2026-12-14)**: a language is always shown by its own name, written in its own script, never by a code, an initial
  or an abbreviation: **English**, **پارسی** (not «فارسی», not "FA", not «فا»), **Finglish**, **العربية**, **Türkçe**, **Español**, **中文**…
  This holds in the menu, the menu's button, the first-visit modal and every label or aria text; the menu's button shows the current
  language's full name. Codes (`en`, `fa`, `fa-Latn`, `ar`) exist only inside the code: the `<html lang>` attribute, the cookie value and the
  headers. Whoush's current switch shows «فا» / "Fin" (`components/ui-language.tsx`) and is replaced by this menu.
- **First visit**: no language cookie yet and a local language on offer → a modal: "Continue in English" or "Continue in العربية" (the local
  language by its own name). Either answer sets the cookie, so it is asked once per browser. With no local language on offer (an English or
  Persian country) no modal; English. Qooe Account's own pages (sign-in, Qooe Center) show the same modal, so the first page anyone sees asks.
- **Right to left, for every RTL language** (Arabic, Persian, Urdu, Hebrew, Pashto, Kurdish Sorani, Sindhi, Uyghur, Dhivehi, Yiddish): one
  table in `lib/lang.ts` gives each language its direction, locale and font. `<html lang dir>` comes from it; the chat already uses logical
  (start/end) styles, mirrored arrows and Feather's RTL fixes (1.8.0), so every RTL language gets the mirrored layout, not just Persian. Each
  RTL script gets a matching font (Vazirmatn for Persian, an Arabic face for Arabic) and the taller line height `globals.css` gives Persian.
- **Strings**: one overlay per language over English (as `strings-fa.ts`). A language is offered only once its overlay exists and has been
  reviewed. **Which (owner, 2026-12-14): "all languages most common"**: the most widely spoken languages, first wave Arabic, Chinese (Simplified),
  Spanish, Hindi, French, Portuguese, Russian, Bengali, Japanese, German, Turkish, Urdu, Indonesian, Korean, Italian, Vietnamese, Thai,
  Polish, Dutch, Ukrainian and Hebrew; a country maps to its main language, and a country whose language has no overlay yet gets no offer.
- **Switching (as built)**: the menu sets the cookie and reloads; a script in `<head>` (`lib/lang-script.ts`) sets `<html lang dir>` from the
  cookies before paint, and the shared chat renders after it mounts (`lang-ready.tsx`), so the words never flash in the wrong language. A
  translation is used only where the product kept the template's English (`lib/strings-base.ts`); a product translates its own words in
  `words` in `lib/product.ts`. Avatars' own pages keep their پارسی / English switch, now English by default.
- **Whoush / Qooe One**: today Persian by default with Finglish as its second language (`lib/ui-lang.ts`). Under D8 it opens in English.
  **Finglish is in every product's menu** (owner, 2026-12-14: "always Persian and Fingilish in the list"), left to right: a `strings-fi.ts`
  overlay in the template, written from the Persian one with Whoush's Finglish dictionary (`lib/i18n/finglish.json`) and hand-checked.

## Suggested order
P0 → P1 → P2 → (P3, P4, P8 in parallel) → P5 → P6 → P7 → P9 (the rename can land with P1; the deploy comes last, after the launch gates). P10 goes into the template before the Whoush adoption
(P1) so Qooe One adopts the run-time languages directly. P3 and P4 need no AI provider, so they can start as soon as P1 lands.
