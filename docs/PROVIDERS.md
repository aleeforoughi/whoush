# Media providers

**Provider routing (owner, 2026-12-14):** image and video models: always ArgoLink. LLMs: ArgoLink, except Anthropic models (`claude-*`), which use the direct Anthropic API. Backup: when ArgoLink fails or is out of credit, ArgoLink-routed calls fall back to the **BytePlus API (ModelArk) and its own models**.

**Owner decision, 2026-12-14 (replaces 2026-11-05):** image and video generation go through **ArgoLink** (`https://argolink.io/v1`, `ARGOLINK_API_KEY`), the gateway Movix uses, choosing the best-fitting model among those it lists (`docs/WHOUSH_QOOE_PLAN.md` D1, evidence `docs/evidence/ARGOLINK.md`). Not built yet: the adapters below are what runs today and stay until the ArgoLink adapter replaces them (plan P2). After P2, BytePlus is the only direct media provider kept, as the backup; Google, Kling and Higgsfield direct are retired.

**BytePlus backup (owner, 2026-12-14):** used only when an ArgoLink call fails (outage, error) or ArgoLink reports no credit. Each backup job is quoted from BytePlus's own price (its SKU differs from the ArgoLink one), never silently re-charged at the ArgoLink price; a job that reached ArgoLink with an unclear outcome is never also sent to BytePlus (no double generation or charge). The BytePlus backup model for each task comes from BytePlus's documented catalogue (`docs/evidence/BYTEPLUS.md`).

*Superseded rule, kept for the record:* image and video generation use approved **direct** provider APIs (Google, ByteDance through BytePlus, Kling) plus Higgsfield. No resellers, middle platforms or proxies (owner, 2026-11-05).

API facts for each provider are in `docs/evidence/` and must be read from the provider's own documentation before any model is added.

| Provider | Credentials (in `.env.local` only) | Adapter | Evidence |
|---|---|---|---|
| Higgsfield | `HIGGSFIELD_API_KEY` | `lib/media-provider.ts` (`HiggsfieldMediaProvider`) | `docs/HIGGSFIELD_EVIDENCE.md`, `docs/HIGGSFIELD_MODELS.md` |
| Google (Gemini API) | `GEMINI_API_KEY` | `lib/providers/google.ts` | `docs/evidence/GOOGLE.md` |
| ByteDance (BytePlus ModelArk) | `BYTEPLUS_API_KEY` | `lib/providers/byteplus.ts` | `docs/evidence/BYTEPLUS.md` |
| Kling | `KLING_API_KEY` | `lib/providers/kling.ts` | `docs/evidence/KLING.md` |

## How it works

- **Routing.** Each catalog model names its `provider`, plus its private `providerModel` and the `providerParams` its SKU fixes. `RoutingMediaProvider` sends a job to that provider's adapter and tags the request id (`google:…`, `byteplus:…`, `kling:…`), so status checks return to the same API.
- **Synchronous providers** (Google, and BytePlus images) run in the background (`lib/providers/sync-runner.ts`); the job polls them like any other. This is development only: production needs the durable queue.
- **Outputs are copied into Whoush's own store** (`lib/media-store.ts`, served at `/api/generation/media/<id>`). Google returns raw bytes, and BytePlus links expire after 24 hours. Live generation also requires `OWNED_MEDIA_STORAGE_VERIFIED` (gate 8).
- **Resending after an unclear send** is safe only where a provider honors an idempotency key:

  | Provider | Resend after an unclear outcome |
  |---|---|
  | Higgsfield | `Idempotency-Key` header |
  | Kling | Looks up `external_task_id` before creating |
  | Google, BytePlus | Never resent (no idempotency); the job waits for the owner |

## Models added 2026-11-05 (catalog version `2026-11-05.1`)

All are generation only (no reference images yet), with audio off and the price formula of 2026-11-04: `ceil((provider list USD + $0.05 planner allowance) / $0.128)`.

| Model id | Provider model | Provider list price | Neurons |
|---|---|---|---|
| `nano-banana-pro-2k` | Google `gemini-3-pro-image`, 2K | $0.134 | 2 |
| `nano-banana-pro-4k` | Google `gemini-3-pro-image`, 4K (added 2026-11-11, owner: "if user wanted 4K offer that always"; chosen when the request asks for 4K, otherwise a version in the menu; not yet run live) | $0.24 | 3 |
| `nano-banana-2` | Google `gemini-3.1-flash-image`, 1K | $0.067 | 1 |
| `nano-banana-2-1` | Google `gemini-nano-banana-2.1`, 1K | $0.0336 | 1 |
| `seedream-5-pro-2k` | BytePlus `dola-seedream-5-0-pro-260628`, about 2048×2048 | $0.09 | 2 |
| `seedream-5-lite` | BytePlus `seedream-5-0-260128`, about 2048×2048 | $0.035 | 1 |
| `seedance-2-0-720p-5s` | BytePlus `dreamina-seedance-2-0-260128` | ≈ $0.76 | 7 |
| `seedance-2-0-720p-10s` | the same model, 10 s | ≈ $1.51 | 13 |
| `seedance-2-0-mini-720p-5s` | BytePlus `dreamina-seedance-2-0-mini-260615` | ≈ $0.38 | 4 |
| `kling-3-0-720p-5s` | Kling `/text-to-video/kling-3.0`, 720p, no audio | $0.42 | 4 |
| `kling-3-0-720p-10s` | the same, 10 s | $0.84 | 7 |

**Approved by the owner on 2026-11-06** as listed. The margin is thin: for example, about 11% on Seedance.

## Owner decisions

- **BytePlus watermark: off (owner, 2026-11-08).** Seedream adds a visible "AI-generated" mark by default. The owner turned it off so that photos are share-ready (`SEEDREAM_IMAGE_WATERMARK` in `lib/providers/byteplus.ts`). This is the owner's choice under BytePlus's labeling rules, and any labeling those rules or local law require is the owner's responsibility. Seedance videos were already sent without it.

## Open owner decisions

1. **Written permissions before any customer use** (with ArgoLink, also ArgoLink's own terms: reselling, end-user regions, and whether each upstream provider's terms reach through it):
   - BytePlus: reselling video (Service-Specific Terms §4.2) and the SaaS resale clause (§6.2)
   - Kling: "own use only" (§10.3)
   - Google: available regions only, and 18+ users only
   - Iran is not in the Google or BytePlus region lists. Kling's main terms page could not be read.
3. **Not integrated yet:**
   - Google Omni video: synchronous long renders, and its name carries an assistant brand
   - Veo: only on Google's separate Cloud platform now
   - Kling 4.0: not yet open
   - Kling images: legacy API
   - Reference and edit inputs for every provider: they need the stored user uploads
