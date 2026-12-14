# Whoush / Claude entrypoint

Work in repo `aleeforoughi/whoush`. Start by reading `docs/CLAUDE_HANDOFF.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/ARCHITECTURE.md`, `docs/NEURON_PRICING.md`, `docs/LAUNCH_GATES.md`. Read code before changing it. Preserve everything already working and avoid unnecessary rewrites.

## Contract
- Product: Persian-first, Runway-inspired chat + visual workspace on the Qooe Chat Experience template (qooechat). Image/video generation ALWAYS goes through **ArgoLink** (`https://argolink.io/v1`), choosing the best-fitting model among those ArgoLink lists. LLMs also go through ArgoLink, except Anthropic models (`claude-*`), which use the direct Anthropic API. If ArgoLink fails or runs out of credit, ArgoLink-routed calls fall back to the **BytePlus API (ModelArk) and its own models** (owner decisions 2026-12-14, `docs/WHOUSH_QOOE_PLAN.md` D1; this replaces the 2026-11-05 direct-provider-only rule; evidence in `docs/evidence/ARGOLINK.md`). The Google, Kling and Higgsfield direct adapters and the direct OpenAI LLM route are retired once the ArgoLink adapter lands (P2); they stay in the code until then. Private auto-routed LLM(s) ONLY for chat, creative planning, prompt improvement and orchestration.
- Owner decisions 2026-12-14 (all in `docs/WHOUSH_QOOE_PLAN.md`): media-model choice by GPT Sol (`gpt-6.2-sol` until a 6.3 Sol is listed), edit and prompt reasoning by Sonnet/Opus, `gpt-6.3-astra` for cases they cannot solve, handing its solution back; Hyper Image may use web and Google search (D3); Movix's Python tools run as one shared Qooe media worker (D4); Persian/RTL is built into the qooechat template (D5); Qooe Avatars is the one character store (D6).
- No LLM vendor names or manual LLM selector in customer UI or consumer API responses. Internally track reasoning usage, model IDs and costs.
- User MAY explicitly request a media model in chat. If eligible, honor it. Otherwise recommend 1-3 compatible media models, clearly distinguishing recommendation and available alternates.
- Image/video SKU prices are **fixed INTEGER Neuron amounts** independent of FX; package prices are fixed toman; package Neuron awards vary with validated free-market USD sell rate. Bonus tiers: 0,2,4,6,8,10% for 2m/5m/10m/20m/50m/100m toman. Gifts INCLUDED in total, all Neuron values integers.
- No frontend access to provider keys, provider USD costs, Neuron USD valuation, internal LLM routing.
- Do not enable media/LLM provider services for ineligible end-users. Obtain written API/business-model and regional permissions before production. Never use proxy/VPN routing to evade restrictions.
- No charges without backend-validated immutable quote and valid budget authorization. No double charges, no invented generation success.
- Do not make up any provider's (or ArgoLink's) paths, model IDs, capabilities, pricing or webhooks. Consult current documented per-model schema, record evidence and version.
- Do not permit payment until authentication, durable quotes, approved FX, and immutable ledger are verified.
- No ungrounded claims of passing tests. Run and report actual commands/results.

## Claude compute allocation
Haiku: small audits, documentation, straightforward type/test/UI copy, fixture extraction.
Sonnet: normal feature implementation, frontend/backend integration, migrations and tests.
Opus: early security/economics/API architecture decisions, race-condition review, final independent release review.
Use ONE lead agent assigning limited, non-overlapping subtasks. Escalate only after measured failure. Avoid multiple expensive agents generating the same work.

## Mandatory professional skill and safety layer
- Read `docs/CREATIVE_SKILLS.md` and `docs/MODERATION_POLICY.md`. `lib/skills.ts` defines 15 versioned reusable skills; `lib/safety.ts` provides a fast non-production Persian-aware safety preflight.
- EVERY real private LLM creative request must use `preparePrivateCreativeRequest` from `lib/llm.ts` to compile base skills plus dynamically activated specialties. Do not bypass the skill compiler with a raw LLM request.
- Foundation on every creative request: prompt engineering, creative/art direction, Persian language, professional QA.
- Image tasks always activate professional photography with proposed camera body/look, lens, aperture, shutter, ISO, WB, framing, lighting and focus. Video tasks always activate cinematography + videography. Edits add specialized source-preservation skills. Contextual social/culture/geography/poetry/copy/type/audio specialists are added as relevant.
- Whoush customer-facing LLM choices remain invisible; these professional skills are internal instructions, not user selectable.
- **Iran Gov Filter** (owner decision 2026-11-08, `lib/region-policy.ts`, server env `WHOUSH_IRAN_GOV_FILTER=on`, never shown to users; **OFF by default** for the first launch outside Iran). ON: zero-tolerance political generation and Iranian political figures, royal symbols, alcohol/drugs/smoking/gambling, modest dress (no revealing garments). OFF: user first and trust first, as much freedom as possible: politics, real celebrities and political figures (consent accepted in the sign-up terms), alcohol, swimwear, sexy styling of clothed adults, film-style violence and swearing are allowed.
- Baseline in BOTH modes, never relaxed: no nudity or explicit sexual content of anyone (real people included), nothing sexual involving minors, no extreme gore, no insults to a religion or hate against a group. Never disguise prompts to evade a media provider's own moderation: write clear prompts that comply with each provider's published policy, and when a provider refuses, tell the user and offer the closest allowed version.
- Sensitive Persian words and regulated subjects require context-aware semantic review and human escalation where warranted. `lib/safety.ts` is only a lexical prefilter; production requires verified semantic + multimodal + output moderation, even after a lexical allow.
- Moderation failure or uninspected media must prevent provider submission. Never claim compliance or filtering immunity. Do not log raw sensitive user prompts unnecessarily.

## First actions
1. Examine repo and run `npm install`, `npm run test`, `npm run typecheck`, `npm run build`.
2. Fix scaffold failures before new features.
3. Implement plan phases in order with separate PRs, small tests, and human-reviewed checkpoints.
4. Keep production features gated until `docs/LAUNCH_GATES.md` is satisfied.
