# ArgoLink evidence

Owner decision 2026-12-14 (`docs/WHOUSH_QOOE_PLAN.md`, D1): Whoush's image and video generation goes through ArgoLink (`https://argolink.io/v1`),
the same gateway Movix uses (`Movix/pipeline/argolink.py`). Credential: `ARGOLINK_API_KEY`, server env only.

## Live model list (read 2026-12-14)

`GET https://argolink.io/v1/models`, read with Movix's client (`argolink.models()`). 74 models. The endpoint returns only `id`, `object`,
`created` and `owned_by`: **no capabilities, schemas or prices**. Those must come from each model's page (`https://argolink.io/en/models/<id>`)
and be recorded here, with the date read, before a model is quoted.

| Kind | Model ids (owner) |
|---|---|
| Reasoning, OpenAI | `gpt-6.3-astra`, `gpt-6.2-astra`, `gpt-6-astra`, `gpt-6.2-sol`, `gpt-6.1-sol`, `gpt-6-sol`, `gpt-6.1-terra` |
| Reasoning, Anthropic | `claude-opus-5-5`, `claude-opus-5`, `claude-opus-4-8`, `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`, `claude-fable-5-2`, `claude-fable-5-1`, `claude-fable-5` |
| Reasoning, Google | `gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-3.8-flash` |
| Reasoning, others | `grok-4.5`, `grok-4.6`, `grok-4.7` (xAI); `deepseek-v4-pro`, `deepseek-v4.1-flash`; `glm-5.1` … `glm-5.4`, `glm-5.3-flash`, `glm-5.3-flashx` (Zhipu); `kimi-k2.6`, `kimi-k2.7-code`, `kimi-k3`, `kimi-k3.1-pro`, `kimi-k3.1-pro-highspeed`; `qwen3.8-max`, `qwen3.8-flash`, `qwen4-max` |
| Image | `nano-banana-3`, `nano-banana-pro`, `nano-banana-2.1`, `nano-banana-2`, `nano-banana-2-lite` (Google); `seedream-5.5`, `seedream-5.0-pro`, `seedream-5.0-flash` (ByteDance); `gpt-image-2`, `gpt-image-2.5-flare`, `gpt-image-2.5-sunburst`, `gpt-image-2.6-flare`, `gpt-image-2.6-sunburst` (+ `-azure`, `-token` variants) (OpenAI); `grok-imagine-image-2.0` (xAI) |
| Video | `seedance-2.5`, `seedance-2.5-flash`, `seedance-2.0`, `seedance-2.0-fast`, `seedance-2.0-mini` (ByteDance); `kling-4.0`, `kling-4.0-flash`, `kling-3.0` (Kuaishou); `wan-3`, `wan-3-prime`, `happywan`, `happywan-prime` (Alibaba); `minimax-h3`; `gemini-omni-1.2-flash`; `magi-2` (Sand AI); `grok-imagine-video-1.5` |
| Audio | `seed-audio-1.0` (ByteDance) |

## Findings for the plan (D2)

- **Astra 6.3 exists:** `gpt-6.3-astra`.
- **GPT Sol 6.3 does not exist yet.** The newest Sol is `gpt-6.2-sol`. Whoush uses `gpt-6.2-sol` for media-model selection until a 6.3 Sol
  appears in this list (re-read the list; never guess the id).
- Whoush's current routing (`config/llm-routing.json`) still names `gpt-6.1-sol` and `gpt-6-astra`.

## Model pages read 2026-12-15 (Qooe One routing)

Read from `https://argolink.io/en/models/<id>` on 2026-12-15. Prices are ArgoLink's, as the pages state them, with each page's own "Checked on" date.

| Model | Price | Shape used by Whoush |
|---|---|---|
| `gpt-6.2-sol` (checked 2026-11-18) | $0.5 in / $2.5 out per 1M tokens; cached in $0.025 | `POST /v1/responses` with `text.format` json_schema; a live structured-output call answered `completed` on 2026-12-15 |
| `gpt-6.3-astra` (checked 2026-12-12) | $2 in / $10 out per 1M tokens | as Sol |
| `nano-banana-3` (checked 2026-12-09) | $0.02 at 1K/2K, $0.025 at 4K, $0.03 at 8K; up to 14 refs (48 MB); n 1-4, each billed; failed jobs free | `POST /v1/images/generations`, or `/v1/images/edits` with `images:[{image_url}]`; `model, prompt, aspect_ratio, resolution, n, response_format` (b64_json default, JPEG) |
| `seedream-5.5` (checked 2026-12-06) | $0.01 at 1K, $0.0175 at 2K, +$0.004 per reference (up to 8); n must be 1; failed jobs free | same endpoints and fields; PNG |
| `seedance-2.5` (checked 2026-12-02) | per second, no video input: 480p $0.0874, 720p $0.196, 1080p $0.483, 4k $0.777; refs images/audio free; only completed videos billed | `POST /v1/videos/generations` {model, prompt, duration 4-30, resolution, aspect_ratio 21:9/16:9/4:3/1:1/3:4/9:16, generate_audio} -> `request_id`; `GET /v1/videos/{id}` -> pending/done/failed/expired, `video.url` (7 days). Assets are HTTPS URLs only; no cancel endpoint stated; `seed` and `watermark` return 400 |

Whoush SKUs (lib/catalog.ts, owner-approved formula ceil((provider + $0.05) / $0.128)): nano-banana-3-2k 1, nano-banana-3-4k 1, seedream-5-5-2k 1 (8 refs at most: $0.0495), seedance-2-5-720p-5s-al 9, seedance-2-5-720p-10s-al 16 Neurons; Qooe One shows them x15 in Qoins.
