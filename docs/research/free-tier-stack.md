# Free-Tier AI API Landscape (May 2026)

> Research date: 2026-05-10. Numbers confirmed from official pages; third-party figures tagged `[unverified]`. Quotas drift — re-check before launch.

---

## TL;DR

You can run a YC-grade vertical AI agent SaaS on $0/month for one builder + ~100 demo users, but **only by treating free tiers as a layered routing problem**, not a single bet.

The stack: Gemini (smart) + Cerebras/Groq (speed) + Voyage (embed) + Supabase pgvector + Deepgram $200 (voice) + Browserbase free (browser). Glue with LiteLLM or Vercel AI Gateway's $5/mo credit. Cache everything.

---

## Provider Matrix — Chat / Reasoning LLMs

| Provider | Free quota | Best free model | Quality | Pain points |
|---|---|---|---|---|
| **Google AI Studio** ([rate-limits](https://ai.google.dev/gemini-api/docs/rate-limits)) | 1,500 RPD on 2.5 Flash, ~50 RPD on 2.5 Pro, 15 RPM, 250K TPM shared. No card. `[unverified — Google now redirects to dashboard]` | Gemini 2.5 Pro | Frontier | **Dec 2025 cut quotas 50–80%**. Pro 2.5 dropped from 500 → 50–100 RPD. 429 storms on Reddit. |
| **Anthropic Console** ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | ~$5 one-time, phone-verified, expires 14 days after claim. | Sonnet 4.6 / Haiku 4.5 | Frontier | Burns fast. After $5, prepaid only. |
| **Groq** ([rate-limits](https://console.groq.com/docs/rate-limits)) | 30 RPM, **14.4K RPD on Llama 3.1 8B** (500K TPD); **1K RPD on Llama 3.3 70B** (100K TPD); 60 RPM on Qwen 3 32B. No card. | Llama 3.3 70B Versatile | Strong (~GPT-4 class) | RPD binding, not RPM. 70B's 100K TPD is small. |
| **Cerebras** ([rate-limits](https://inference-docs.cerebras.ai/support/rate-limits)) | 30 RPM, 60K TPM, **1M TPD**, 14.4K RPD. Permanent. No card. | Qwen3 235B, GPT-OSS 120B, Llama 3.3 70B | Frontier-feeling | ~2,600 tok/s — wow-factor demos. |
| **Mistral La Plateforme** ([tiers](https://docs.mistral.ai/deployment/ai-studio/tier)) | "Experiment" free, ~1B tokens/mo `[unverified]`, ~2 RPM `[unverified]`. | Mistral Large 2, Codestral | Strong | 2 RPM kills loops. Batch/eval only. |
| **OpenRouter free** ([limits](https://openrouter.ai/docs/api/reference/limits)) | 20 RPM, **50 RPD** without credits, **1,000 RPD** after $10 top-up. ~28 `:free` models. | DeepSeek R1, Llama 3.3, Qwen 2.5 72B | Mixed | Upstream throttles at peak. Models rotate. |
| **HF Inference Providers** ([pricing](https://huggingface.co/docs/inference-providers/pricing)) | **$0.10/mo free users**, $2/mo PRO ($9/mo). Routes to fal/together/groq. | Provider-dependent | Mixed | $0.10 is symbolic. PRO at $9 is the best "near-free" overflow. |
| **Together AI** ([pricing](https://www.together.ai/pricing)) | $1 signup credit (some sources $25 — promo-dependent). | Llama 3.3 70B, DeepSeek V3 | Strong | Real play is the [Startup Accelerator](https://www.together.ai/blog/announcing-together-ai-startup-accelerator) ($15K–$50K). |
| **DeepSeek** ([rate-limits](https://api-docs.deepseek.com/quick_start/rate_limit)) | 5M tokens/30d, no card `[unverified]` | DeepSeek V3, R1 | Frontier (R1 is o1-class) | Dynamic concurrency = peak 429s. |
| **OpenAI** | **No durable free tier in 2026**. Must prepay $5. | n/a | n/a | Skip. |
| **Ollama (local)** | Free, on your hardware. | Llama 3.x, Qwen, DeepSeek-R1-distill | GPT-3.5 class @ 8B, GPT-4 class needs 48GB+ VRAM | M-series can run 8B–14B; 70B needs Mac Studio / rented GPU. |

## Embeddings + Vector Stores

| Provider | Free quota | Notes |
|---|---|---|
| **Voyage AI** ([pricing](https://docs.voyageai.com/docs/pricing)) | **200M tokens** on voyage-3.5/4-large/context-3/code-3/rerank-2.5; 50M on finance/law/code-2. **No expiration.** 2K RPM, 8M TPM. | Best-in-class. MongoDB-owned. |
| **Cohere Trial** ([rate-limits](https://docs.cohere.com/docs/rate-limits)) | 1,000 calls/mo total across all endpoints. Embed: 100 RPM. Rerank: 10 RPM. Chat: 20 RPM. | **No commercial use.** Demos only. |
| **Google text-embedding-004** | Shares Gemini AI Studio quota. | 768-dim, multilingual, solid. |
| **Pinecone Starter** ([pricing](https://www.pinecone.io/pricing/)) | 5 indexes, 100 namespaces each, **2 GB**, 2M write u/mo, 1M read u/mo, 5M tokens on llama-text-embed-v2, 500 rerank/mo. AWS us-east-1, 1 project, 2 users. | Pauses after 3 weeks idle. |
| **Supabase Free** ([pricing](https://supabase.com/pricing)) | 500 MB Postgres + pgvector (hnsw OOTB), 1 GB file, 50K MAU, 500K edge invocations. | **Pauses after 1 week idle.** Max 2 active free projects. |
| **Weaviate Cloud** ([pricing](https://weaviate.io/pricing)) | 14-day sandbox only. No permanent free. | $45/mo minimum after expiry. |
| **pgvector self-hosted** | Free. | Run on Fly.io/Render/Neon free Postgres. |

## Voice (STT + TTS)

| Provider | Free quota | Notes |
|---|---|---|
| **ElevenLabs** ([api pricing](https://elevenlabs.io/pricing/api)) | 10K credits/mo (~10 min Multilingual v2, ~15 min Conversational AI). | **No commercial use, must attribute.** No instant voice clone. |
| **Deepgram** ([pricing](https://deepgram.com/pricing)) | **$200 signup, no expiration, no card.** Covers Nova-3 STT, Aura-2 TTS, Voice Agent, Audio Intel. ~430 hrs Nova STT. | The best free voice budget. Commercial OK. |
| **AssemblyAI** ([signup](https://www.assemblyai.com/docs/faq/can-i-sign-up-for-free)) | $50 signup credit. ~185 hrs Universal STT, ~333 hrs streaming. | LLM Gateway excluded. |
| **Groq Whisper** ([STT docs](https://console.groq.com/docs/speech-to-text)) | 20 RPM, **2K RPD**, 7,200 audio-sec/hr, 28,800/day. 25 MB file cap. | Whisper Large v3 — ~10× realtime. |
| **whisper.cpp local** | Free. | Whisper Large v3 quality on CPU/GPU. |

## Voice Agents (full duplex)

| Provider | Free quota |
|---|---|
| **Vapi** ([pricing](https://vapi.ai/pricing)) | $10 credit (~60–110 min depending on config) `[unverified — sources conflict]`. |
| **Retell** ([pricing](https://www.retellai.com/pricing)) | $10 credit (~67–90 min), 20 free concurrent calls, 10 KBs, simulation testing. |

## Image / Video Generation

| Provider | Free quota |
|---|---|
| **Fal.ai** ([pricing](https://fal.ai/pricing)) | `[unverified]` — sources range from "no free plan" to "$20 with business email". Treat as paid + use HF routing for free. |
| **Replicate** ([pricing](https://replicate.com/pricing)) | "[Try for Free](https://replicate.com/collections/try-for-free)" collection — limited runs per model on signup. Then prepaid. |
| **HF Inference (FLUX via routed providers)** | Burns the $0.10/mo credit. PRO $9/mo gets you $2 credit + scale. |

## Routing / Gateway

| Provider | Free quota |
|---|---|
| **Vercel AI Gateway** ([pricing](https://vercel.com/docs/ai-gateway/pricing)) | **$5/mo per team**, refreshes every 30 days. **Permanently lost once you buy paid credits.** No markup. |
| **OpenRouter** | See chat row. |
| **LiteLLM** (self-host) | Free OSS — bring your own keys. |

## Browser / Computer Use

| Provider | Free quota |
|---|---|
| **Browserbase** ([pricing](https://www.browserbase.com/pricing)) | **1 browser-hr/mo, 3 concurrent, 15 min/session, 1K Search + 1K Fetch calls, $5 model tokens, 7-day retention.** No card. |
| **Browserless** ([pricing](https://www.browserless.io/pricing)) | 1K units/mo (1 unit = 30 sec) = ~8.3 browser-hrs. Free captcha solving. |
| **Playwright local** | Free OSS. |
| **MS Playwright Testing** | 30-day trial, 100 test minutes. |
| **Claude Computer Use** | No free tier; eats $5 Anthropic credit at Sonnet rates. |

---

## Tagged Winners

| Category | Winner | Why |
|---|---|---|
| **Best-quality free frontier chat** | **Gemini 2.5 Pro** (AI Studio) | Genuinely frontier, multimodal. Needs fallback for 429 storms. |
| **Highest-throughput free inference** | **Cerebras** (Qwen3 235B / GPT-OSS 120B / Llama 70B) | ~2,600 tok/s. Demo gold. Groq is runner-up. |
| **Free TTS for production** | **Deepgram Aura via $200 credit** | Real commercial rights. ElevenLabs free can't ship. |
| **Free transcription** | **Groq Whisper Large v3** (2K RPD recurring) or **Deepgram Nova-3** (one-time $200) | Groq for ongoing volume, Deepgram for diarization. |
| **Free embeddings** | **Voyage AI** (200M tokens, no expiration) | Cleanest free embed tier anywhere. |
| **Free vector store** | **Supabase pgvector** (500 MB, flexible) or **Pinecone Starter** (2 GB, managed) | Supabase if you also need auth + DB. |
| **Free image gen** | **HF Inference routed to fal/together** + Replicate trial | No clean answer — most providers tightened up. |
| **Free agent/browser control** | **Browserbase free + Playwright local fallback** | Browserbase covers first 100 demos. |

---

## Recommended Free Stack for a Vertical AI Agent SaaS

### Week 1 (you alone)

```
Frontend → Next.js on Vercel Hobby (free)
Router   → Vercel AI Gateway ($5/mo free) OR LiteLLM self-hosted
LLMs     → Gemini 2.5 Pro (reasoning) + Cerebras 70B (bulk) + Groq 8B (speed)
Embed    → Voyage AI (200M free)
Vector   → Supabase Free (Postgres + pgvector + auth)
STT      → Groq Whisper
TTS      → Deepgram Aura ($200 credit)
Browser  → Browserbase free (1 br-hr/mo)
```

### Scaling to 100 demo users

Estimate: 100 users × ~10 sessions × ~5 LLM calls = ~5,000 calls/day.

**Routing tiers:**

- **Quality** (final outputs, ranking, decisions) → Gemini 2.5 Pro (50 RPD — gate per user).
- **Bulk** (drafting, tool-calling, RAG synthesis) → Cerebras Llama 3.3 70B (1M TPD ≈ 2K–3K calls).
- **Latency-critical** (function-calls, classifications) → Groq Llama 3.1 8B (14.4K RPD — biggest quota anywhere).
- **Reasoning fallback** → DeepSeek R1 via OpenRouter `:free` (50 RPD until you spend $10 once → 1K RPD).
- **Overflow** → HF PRO at $9/mo if budget permits — best $/value step-up.

**Caching is mandatory at $0:**

- Anthropic prompt caching (90% off) for any Claude call.
- Gemini context caching for long repeated system prompts.
- Hash-keyed embedding cache in Supabase — never re-embed the same doc.
- Cache deterministic tool-call outputs in a `pg_jsonb` table or Vercel KV.

**Daily free-tier envelope (conservative, single account each):**

| Source | Capacity | Use |
|---|---|---|
| Gemini Flash + Pro | ~1,500 + 50 RPD | "Smart" budget |
| Groq 70B | ~1,000 RPD | "Good-enough" budget |
| Cerebras | ~1.7K RPD, 1M tokens | Speed demos + bulk |
| Groq Whisper | 2K STT RPD | Audio in |
| Deepgram | ~430 hrs total | STT runway |
| Voyage | 200M embed tokens | ~500K docs at 400 tok each |
| Supabase | 500 MB vectors | ~1M 384-dim vectors |

**Total: 4,000–5,000 LLM calls/day at real frontier quality** — enough for 100 demo users with ~50 actions/day each.

---

## Known Gotchas

1. **Gemini's Dec 2025 quota cut.** Pro 2.5 went 500 → 50–100 RPD citing fraud. Reddit is full of 429 reports. Never bet a live demo on Pro alone. ([howtogeek](https://www.howtogeek.com/gemini-slashed-free-api-limits-what-to-use-instead/))

2. **Groq's RPD trap.** Everyone watches 30 RPM, but the binding cap is **1,000 RPD on 70B**. 100 users with 3-step agent loops = wall in an hour. Reserve 70B for "final answer".

3. **OpenRouter free model throttling.** Even within 50 RPD, upstream providers throttle at peak — silent latency spikes and surprise 429s. Add multi-model failover.

4. **Anthropic's $5 expires 14 days after you click "Claim".** Click only when ready to use it.

5. **Cohere trial is non-commercial.** 1,000 calls/mo prohibits commercial product use. Demo only.

6. **ElevenLabs free has no commercial rights and watermarks audio.** Switch to Deepgram Aura the moment you charge users.

7. **Supabase pauses free projects after 1 week of inactivity** + 500 MB is small. Set a cron-style ping; budget embeddings carefully.

8. **Pinecone Starter pauses after 3 weeks** and is locked to AWS us-east-1.

9. **Browserbase's 15-minute session cap** kills long agent runs. Chunk sessions, or self-host Playwright.

10. **Fal.ai free signal is murky** — `[unverified]` whether they still have $20 starter credits. Build with a HF-routing fallback.

11. **Together's $1 vs $25 mismatch.** Public docs say $1; some blogs say $25. Confirm in your console — don't plan around the high number.

12. **OpenAI is not a free option in 2026.** Don't include it in the plan.

13. **Vercel AI Gateway's $5/mo dies forever the moment you buy any paid credits.** Stay free or commit — don't half-step.

14. **Multiple accounts won't save you.** OpenRouter, Google, and Anthropic govern capacity per org/IP/phone. TOS violation.

15. **Hugging Face PRO at $9/mo is the best near-free overflow.** $2/mo credits + 20× free tier + one router to fal/together/groq. If you can spare $9, do it.

---

## Sources

Official pages cited inline. Cross-references: [Groq pricing](https://groq.com/pricing) · [Cerebras pricing](https://www.cerebras.ai/pricing) · [OpenRouter pricing](https://openrouter.ai/pricing) · [Anthropic plans](https://claude.com/pricing) · [Mistral pricing](https://mistral.ai/pricing) · [Cohere pricing](https://cohere.com/pricing) · [Pinecone limits](https://docs.pinecone.io/reference/quotas-and-limits) · [Voyage rate limits](https://docs.voyageai.com/docs/rate-limits) · [OpenRouter rate limit zendesk](https://openrouter.zendesk.com/hc/en-us/articles/39501163636379-OpenRouter-Rate-Limits-What-You-Need-to-Know) · [Anthropic $5 walkthrough](https://aicreditmart.com/ai-credits-providers/how-to-get-5-in-free-anthropic-claude-api-credits-2026/) · [DeepSeek free tier](https://mydeepseekapi.com/blog/deepseek-api-free-tiers) · [Gemini quota cut coverage](https://www.howtogeek.com/gemini-slashed-free-api-limits-what-to-use-instead/) · [Awesome Agents free tier guide](https://awesomeagents.ai/tools/free-ai-inference-providers-2026/)

`[unverified]` tags mark numbers where official pages now hide values behind a console login or return template placeholders. Re-check before launch — these tiers drift monthly.
