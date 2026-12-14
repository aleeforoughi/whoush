# Qooe Chat Experience

Owner, 2026-12-14: *"from now on all qooe services share the exact same experience for all services, but with different engine and different
products and goals, and that experience will be matched with the product, like design vs film vs avatar."*

This folder is that template. Every Qooe product's chat is **the same code**: the same studio chat, turn stages, thinking wait, waiting game,
live canvas card, full screen, widgets and cards, viewers and strings layout. Only four things differ per product, and each one has a declared place:

| What differs | Where it lives |
|---|---|
| Name, goal, engine API base, upload path, attachment limits | `lib/product.ts` (product-owned, one per product) |
| The product's words (app name, rail, empty state, stage words, preview title) | the product's slot in `lib/strings.ts` |
| Product widgets and cards (Movix film board, Tunes music-video widgets, Avatars scan/verify/invite cards), product events, product rail links | the product's **declared slots** (`slots/`) and the product's own files |
| The engine behind it | the server the API base points at, speaking the contract below |

**qooechat (`aleeforoughi/qooechat`) is the template's home** (owner, 2026-12-14: *"any updates on semantic and structural first updates qooe
chat then pushes to all services to match"*). Every shared change lands there first, and one command, `release`, pushes it to every Qooe
service so they match. Qooe Design is a product like the others; its own content (the site preview, Qooler's words, the design pipeline) is
still the default that the other products' slots replace.

## Files

```
qooe-chat-experience/
  QOOE_CHAT_EXPERIENCE.md   this document                        (shared, identical everywhere)
  qce.ts                    the sync / drift tool                (shared)
  manifest.json             template version + every shared file with its sha256 (shared)
  product.json              this product: id, name, engine, goal, layout, own files, what its slots are for (product-owned)
  slots/<file>.diff         this product's declared slots: a unified diff from the template's file to the product's (product-owned)
lib/product.ts              the product's settings, read by the shared chat (product-owned, required)
tests/qooe-chat-experience.test.ts   the drift check as a test (shared)
```

`manifest.json` lists the shared files: every file in `components/` and `lib/` of the chat, the chat's CSS (`app/globals.css`, `app/fonts.css`,
`app/qooler-motion.css`, `app/qooler-touch.css`, `app/styles/brand.css`, `app/styles/brand-fonts.css`), the tool, this document and the test.
A product's pages (`app/page.tsx`, `app/layout.tsx`, `app/dev/cards/page.tsx`, its own routes) are its own: they mount `Studio`.

A product may keep the template's folders elsewhere: `product.json` `layout` maps them (Avatars: `{"components":"components/qd","lib":"lib/qd"}`),
and the tool moves the `@/components/…` and `@/lib/…` imports of those files with them. Nothing else may differ.

## The tool

Plain node runs it (node strips the types; no install). From the product's web folder:

```
node qooe-chat-experience/qce.ts check                                  # drift check (also: the test)
node qooe-chat-experience/qce.ts check --template <qooechat>            # the same, with the drifting lines shown
node qooe-chat-experience/qce.ts sync --template <qooechat>             # take the template, keep this product's slots
node qooe-chat-experience/qce.ts record --template <qooechat>           # re-declare this product's slots from its copies
```

In qooechat (the hub), with `<qooechat>` = `/Volumes/SSKData/Projects/qooechat` on the owner's Mac:

```
node qooe-chat-experience/qce.ts promote --from <service dir>           # a change made in a service's chat into qooechat (slots taken out)
node qooe-chat-experience/qce.ts release --bump minor --message "…"     # qooechat first, then every service: sync, check, commit, push
node qooe-chat-experience/qce.ts release … --dry                        # what would change, nothing committed or pushed
node qooe-chat-experience/qce.ts release … --only film,tunes            # some services only (a retry after a skip)
node qooe-chat-experience/qce.ts status                                 # each service's version against qooechat's
node qooe-chat-experience/qce.ts hash                                   # re-hash the template (release does it)
```

- **check**: for each shared file, the product's copy with its slots taken out (the slot diff applied in reverse) must hash to the template's
  hash. `DRIFT`: the copy differs outside its slots. `SLOT-BROKEN`: the slot's own lines were edited without re-recording. `MISSING`: a shared
  or product file is absent. Exit 1 on any of them; `tests/qooe-chat-experience.test.ts` runs it, so the tests fail on drift.
- **sync**: writes the template's files into the product with its slots re-applied. Where the template changed around a slot it does a
  three-way merge (`git merge-file`, base = the copy with its slots taken out) and re-records the slot. A file that does not merge is left
  as it was and named as a `CONFLICT`: edit the copy by hand, then `record`.
- **record**: rewrites `slots/` from the product's current copies against the template. Run it only when a product slot changes on purpose,
  and review the diff of `slots/` like code: a slot declares that this difference is the product's.

- **promote**: each shared file of the service with the service's slots taken out, written into qooechat where it differs. A change inside
  the service's own slot cannot be promoted (it is the service's, not the template's): move it out of the slot first.
- **release**: in qooechat, re-hash, set the new version (patch: fixes; minor: new behaviour; major: a contract change), pass qooechat's own
  check, commit and push qooechat. Then each service in `services.json`, one by one: it must be on its registered branch with nothing of its own
  uncommitted in the template's files; it is pulled (fast-forward only), synced, and must pass its drift test and its TypeScript in the
  template's files; then only the template's files are committed and pushed. A service that fails a step is skipped, its sync undone, and named
  with the reason; the others go on. Fix the reason and run `release … --only <id>`.
- **services.json** (qooechat only): every Qooe service with its repo, branch, folder and checkout on the owner's Mac. A new service is added
  here when it adopts the template.

Deploying is separate: `release` pushes code, and each site goes live on its own deploy after the owner's OK.

## Workflows

**Change the shared experience** (semantic or structural: any service's chat looks, reads or behaves differently for everyone):
1. Make the change in qooechat, or in any service's chat and then `promote --from <that service>` in qooechat. Never hand-copy between services.
2. In qooechat: `release --bump <patch|minor|major> --message "<what changed>"` (`--dry` first to see what would change). It type-checks each
   service and skips one whose TypeScript fails in the template's files, so read its report: every service ✔, or the skip reasons to fix.

**Change a product's own part** (Movix's board, Tunes' widgets, Avatars' cards): put it in the product's own files where you can, then in a
slot. Edit the product's copy, then `record --template …`, and commit the changed `slots/*.diff` with it.

**A generic product extension** (an optional field or prop every product could use, such as the approval card's `price` or the designer
cursor's `note`) belongs in the template, not in a slot: promote it into qooechat and release. 1.0.0 promoted these from Tunes:
`ApprovalRequestData.price` + `S.approval.price`, `DesignerCursor` `note`, `useLiveFold` exported, the `audio` insert icon; and it moved
the attachment limits and the API base into `lib/product.ts`.

**Adopt the template in a new product**:
1. Copy `qooe-chat-experience/` (without `slots/` and `services.json`) and `tests/qooe-chat-experience.test.ts` from qooechat; write
   `product.json` (`id`, `name`, `engine`, `goal`, `layout`, `own`, `slots`), and add the service to qooechat's `services.json`.
2. `node qooe-chat-experience/qce.ts sync --template <qooechat>`: it writes every shared file and, the first time, `lib/product.ts` from
   the template. Make `lib/product.ts` the product's own (id, name, goal, `api`, `uploadPath`, limits).
3. Give the product its words in `lib/strings.ts` (`app`, `rail`, `projects`, `empty`, `chat`, `stages`, `preview`, …), mount `Studio` in
   `app/page.tsx`, and add its own widgets in its own files, wired through slots in `studio.tsx`/`widgets.tsx`. Then `record`.
4. Point the engine at the contract below. `check` and the test must pass before the first commit.

## The experience (what every product gets, unchanged)

**Chat** (`components/studio.tsx`, `studio-rail.tsx`, `chat-empty.tsx`, `composer-field.tsx`, `message-*.tsx`, `suggestion-chips.tsx`,
`attachment-*.tsx`, `insert-menu.tsx`, `voice-*.tsx`, `live-caption.tsx`, `type-out.tsx`): one conversation per project; the rail with the
projects; the empty state with three starters; the composer with attachments (limits from `lib/product.ts`), `#` references and voice; a reply
types out and its details fold; reactions, actions and comments on every message; steering while a turn runs; Stop always stops.

**Turn stages** (`lib/stages.ts`, `lib/activity.ts`, `lib/sse.ts`, `lib/api.ts`): every turn is a job followed over SSE; its events reduce
into one `TurnState` (stages reading → planning → researching → building → checking → reviewing, steps, narration, cards, questions,
approvals, pilots, widgets). The stage words are the product's (`S.stages.live` / `S.stages.done`); the stages themselves are shared.

**Thinking wait and the waiting game** (`thinking-wait.tsx`, `wait-game.tsx`, `lib/wait.ts`, `lib/game.ts`, `lib/highway.ts`,
`lib/game-sound.ts`): a long step (shown after 15 s, when estimated at 45 s or more) opens the waiting card with an honest percentage (`eta`
events). The card never starts a game by itself: its start screen is the car idling on the road, the percentage and what is happening in the
centre, and **Start game** in the road's colour. The mouse (or the phone's tilt) moves the car between lanes on the start screen too, with a
smooth 3D tilt of the road. Started, the frame grows (a square on a computer, **3:4 on a phone** from the start) and the percentage moves to the
top right. **Full screen** plays the same run in the whole screen, progress still at the top right. When the work is ready the run is never
stopped: the corner says **Ready! Continue?**. On a phone the game owns its gestures while it plays (swipes never scroll the page). Scores go
to the engine's `game/scores` and `game/score` routes.

**The widget experience** (`live-canvas.tsx`, `workspace.tsx`, `canvas-replay.tsx`, `browser-preview.tsx`, `preview-card.tsx`,
`widget.tsx`, `widgets.tsx`, `lib/canvas.ts`, `lib/fold.ts`, `lib/build.ts`, `lib/widgets.ts`):
- Live work shows in the chat as a **collapsed live card** in the widget shell (icon chip, title, Working badge). It opens on movement and
  folds after 12 s with nothing moving; folded, it is a still of the work that shows **"Open full screen"** on hover or focus.
- **Full screen** (`LiveFullscreen`): the same live state in the whole viewport, the caption and Next line pinned at the top with the
  close button, the **toolbar**, the **progress at the top right**, and the **code card at the bottom left** (the dev card: the file being
  written, new/edit/checking/done; hovering fades it so what is under it shows).
- Widgets the person asks to see (`widget` events) render as `WidgetCard` + `WidgetView` under the reply; each product adds its kinds in a slot.

**Cards** (`approval-card.tsx`, `question-card.tsx`, `pilot-card.tsx`, `research-cards.tsx`, `stop-note-card.tsx`, `generation-gallery.tsx`,
`brand-hub.tsx`, `site-versions.tsx`, `version-menu.tsx`, `refs.tsx`, `comments.tsx`, `leave-note.tsx`, `page-peek.tsx`, `cards-showcase.tsx`):
approvals (with an optional `price`), one question at a time, pilots to choose from, the research story, the Brand Hub and versions. The
`/dev/cards` page (`cards-showcase.tsx` + `lib/sample-data.ts`) shows every card; products add theirs in a slot.

**Viewers** (`media-viewer.tsx`, `zip-viewer.tsx`, `lib/viewer.ts`, `lib/zip.ts`, `lib/media.ts`): pictures and videos open full screen and fill
the screen's height; videos and sounds play with their controls; a zip opens as a file list.

**Strings** (`lib/strings.ts`): every word the chat shows, in one object `S`. The product's words are its slot; the shared words (game, wait,
viewer, cards, errors) are the same everywhere.

**Languages** (1.10.0; owner 2026-12-14). The person chooses the language at run time, the same choice across every Qooe product:
- The menu (`language-menu.tsx`, beside the theme switch) always lists **English** (the default), **پارسی** and **Finglish**, then the visitor's
  local language when Qooe Account found one for their country (Dubai: **العربية**). A language is always shown by its own name in its own script,
  never by a code or an initial; codes (`en`, `fa`, `fi`, `ar`) live only in the code, the cookies and `<html lang>`.
- The first visit asks once (`language-prompt.tsx`): it asks Qooe Account's `GET /account/lang` for the visitor's local language (from their
  country, DB-IP Lite; the account sets the `qooe-lang-offer` cookie), then: continue in English, or in the local language. Either answer sets the `qooe-lang` cookie on
  qooe.ai (path `/`), so it is asked once per browser.
- Every right-to-left language (العربية, پارسی, اردو, עברית…) is `dir:"rtl"` in `lib/lang.ts`; the chat's layout is logical (start/end) throughout,
  so it mirrors with no per-component code. Finglish is Persian in Latin letters, left to right.
- Words: `lib/strings-<lang>.ts` is an overlay on `en` for each language the chat has words for (پارسی, Finglish, العربية so far); a language joins
  the menu only once its overlay is listed in `OVERLAYS` (`lib/strings.ts`). An overlay translates the template's English
  (`lib/strings-base.ts`, written by `qce.ts hash`), so a word a product changed in its slot of `en` stays the product's own: the product gives its
  translations in `words` in `lib/product.ts`.
- The product's `app/layout.tsx` (product-owned) does three things: `<script dangerouslySetInnerHTML={{__html:LANG_SCRIPT}}/>` in `<head>`
  (`lib/lang-script.ts`: sets `lang`, `dir` and the choice on `<html>` from the cookies before paint; keep `suppressHydrationWarning` on `<html>`),
  `<LangReady>` around its body (`lang-ready.tsx`: the chat renders in the browser, in the chosen language), and `<LanguagePrompt/>` inside it.

## The engine contract

Every route is under `PRODUCT.api` (`/api` for Design, Tunes and Avatars; `/api/q` for Movix): `projects` (list, create, get), `projects/<p>/chat`,
`steer`, `comments`, `hub`, `lines`, `history`, `restore`, `refs`, `notify`, `reset`, `pilots/choose`, `foundation/approve`, `template/approve`,
`artifacts/approve`, `artifacts/restore`, `jobs/<id>/events` (SSE), `jobs/<id>/stop`, `transcribe`, `game/scores`, `game/score`. Uploaded
files come from `PRODUCT.uploadPath`; `/p/…` paths the engine names are served under the app's base path (`lib/base.ts`).

The job events are `JOB_EVENT_TYPES` in `lib/sse.ts` (session, stage, triage, react, note, question, suggest, draft, pilots-start, media,
viewport, brief, research, browsing, story, insights, reference, moodboard, check, comment, widget, focus, steer, steer-applying, pilots,
approval, artifact, text, tool, result, stopnote, error, end, wait, wait-done, eta, eta-phase). A product's own events are added in its slot
(Movix: `board`, `spend`; Tunes: `hooks` and the music-video canvas events). An engine that sends only the shared events gets the whole
shared experience.

## The products today (1.0.0, 2026-12-14)

| Product | Repo, folder | Layout | Engine (API base) | Own files | Slots |
|---|---|---|---|---|---|
| qooechat (the template's home) | qooechat (root) | as is | none | README, package.json | none |
| Qooe Design | qooedesign `web/` | as is | studio/server.py :8790 (`/api`) | none | none |
| Qooe Film (Movix) | Movix `studio/web/` | as is | Movix studio :8796 (`/api/q`) | film-board, film-card, artboard, spend-card, shell, characters, environments, assets, … | 7 files |
| Qooe Tunes | qooetunes `frontend/` | as is | qd_bridge.py :8766 (`/api`) | mv-canvas, mv-pilot-card, mv-replay, mv-widgets, song-map, summary-card, video-pane, lib/mv*, lib/video | 14 files |
| Qooe Avatars | qooeavatars (root) | `components/qd`, `lib/qd` | the app's own routes (`/api`) | invite-card, scan-card, verify-card, summary-card, the mv-* parts from its Tunes copy | 19 files |

What each product's slots are, and why they differ (from the 1.0.0 inventory):

- **Movix**: `studio.tsx`: the film board in place of the site preview (the panel, the live board under the turn and under each reply), the
  film card widget (`widget.card`), the spend card ("Yes, $X"); `api.ts`/`stages.ts`/`sse.ts`: the `board` and `spend` events, the film card
  types and the board route; `studio-rail.tsx`: Characters, Environments and Assets in the rail and the film footer; `brand-mark.tsx`: the
  short mark is the name's first letter ("M."), not "Q."; `strings.ts`: Movix's words.
- **Tunes**: `studio.tsx`, `widgets.tsx`, `lib/widgets.ts`: the music-video widget kinds (sheet, trim, video, hear, timeline, results, upload)
  opening in the video pane, the summary card, a pending project that becomes real with its first song; `pipeline.ts`, `research-cards.tsx`:
  the song brief, song map, scenarios and directions; `api.ts`, `stages.ts`, `sse.ts`: the `hooks` and canvas events and the video routes;
  `chat-empty.tsx`, `insert-menu.ts`: the song as the first starter and the first insert item; `comments.ts`: comments at a time in the song;
  `cards-showcase.tsx`, `sample-data.ts`: Tunes' cards on /dev/cards; `strings.ts`: Tunes' words.
- **Avatars**: everything Tunes has (its chat was copied from Tunes), plus the scan, verify and invite cards on messages (`api.ts`,
  `studio.tsx`), `pilots.ts`, `studio-rail.tsx`, and its own app styles (`globals.css`, `fonts.css`, `brand.css`) around the shared ones.

Drift that 1.0.0 removed (not slots): Tunes and Avatars had the older palette-gradient thumbnails where Design shows the page itself
(`page-peek.tsx`, `brand-hub.tsx`, `pilot-card.tsx`); the older game and shoot hints (fixed before 1.0.0); and hand-copied API paths.

## Rules

1. Shared files change only through qooechat: edited there (or promoted into it), then `release` to every service. A hand edit in a
   service's shared file fails its test until it is promoted and released.
2. A product's difference goes in its own file first, `lib/product.ts` or `lib/strings.ts` second, a slot last; a slot is recorded with
   `record` and reviewed. A generic difference is promoted to the template instead.
3. Same experience, product content: a product never restyles or re-times the shared experience (the game, the live card, full screen, the
   viewers); it adds its own widgets and words.
4. Never commit `slots/` from a `record` run you have not read.
