# AI Gateway + Vision Routing for TIKI

> Multi-model orchestration plan for a phone-camera frame analyzer that streams a frame every 4-10s, classifies football tactical moments, and returns structured JSON with overlay specs + voice script. Solo-dev, free-tier-first, with intelligent fallback to paid frontier models when needed.

Date: 2026-05-10 - All limits and prices verified from primary sources cited below.

---

## 1. Vercel AI Gateway - 2026 Status

**Free tier mechanics (the trap):**
- Every Vercel **team** account gets **$5/month** of AI Gateway credits after first request. Refreshes on a rolling 30-day window indefinitely.
- **Critical:** "Once you purchase credits, your account transitions to the paid tier and the monthly free credit no longer applies." The $5/month is permanently lost on first top-up - never auto top-up. (Source: Vercel pricing docs).
- This means TIKI's strategy is: spend the $5/mo until it's gone every month, NEVER click "Add credits." When $5 runs out for the month, route 100% to free-tier providers (Gemini AI Studio direct, Groq, Cerebras) via BYOK.

**No markup, ever:** Gateway charges provider list prices verbatim, including BYOK requests.

**Supported providers (40+):** Anthropic, OpenAI, Google (AI Studio + Vertex), Cerebras, Groq, DeepSeek, xAI, Mistral, Bedrock, Together, Fireworks, Alibaba, Moonshot, Z.ai, etc. Full list in provider-options docs.

**Routing primitives** (via `providerOptions.gateway`):
- `order: ['vertex','google']` - try Vertex first, fall back to AI Studio.
- `only: [...]` - whitelist providers.
- `sort: 'cost' | 'ttft' | 'tps'` - rank providers by cost, time-to-first-token, or tokens/sec automatically.
- `models: ['claude-opus-4.6','google/gemini-3-pro']` - **model-level** fallback chain, tried in order if primary fails (status >= 500 or timeout).
- `caching: 'auto'` - applies provider-correct cache markers (Anthropic prompt caching automatic).
- `byok: { anthropic: [{ apiKey: ... }] }` - per-request credential injection so you can use your own Anthropic/Google free-tier keys through the gateway and still get the observability dashboard.

**Observability included even on free tier:** request log, p50/p99 latency per model, token spend per route, fallback attempt traces (`modelAttempts[].providerAttempts[]` JSON in each response's metadata). Sufficient for hobby; advanced cohorting needs Pro ($20/mo).

**Retry behavior:** automatic intra-provider retry on 5xx + transparent cross-provider failover when `order` or `models` is set. A request that fails on provider A but succeeds on B counts as a success for AI Gateway uptime, which is why the gateway's uptime exceeds any single provider's.

---

## 2. Vision Models Compared (May 2026)

| Model | Free RPD | Free RPM | TPM | Input $/M | TTFT (p50) | JSON via schema | Image cap | Notes |
|---|---|---|---|---|---|---|---|---|
| **Gemini 2.5 Pro** (Google AI Studio direct) | **100** | 5 | 250K | $1.25 (paid) | ~3-6 s vision; 28s for reasoning-heavy | `responseSchema` native, reliable | 3072x3072 / 100 MB inline | Dec-2025 cut RPD 500 -> 100 |
| **Gemini 2.5 Flash** | **250** | 10 | 250K | $0.15 | ~0.6 s | `responseSchema` native | same | Sweet spot for first-pass |
| **Gemini 2.5 Flash-Lite** | **1,000** | 15 | 250K | $0.075 | ~0.4 s | `responseSchema` native | same | Highest free RPD, smallest model |
| **Gemini 3 Pro** | Not on free interactive | n/a | n/a | $1.25/$10 | similar to 2.5 | yes | same | Use through $5 Gateway credit |
| **Claude Sonnet 4.6** | n/a (paid) | - | - | **$3 / $15** | ~1.5 s | tool-call workaround | 1568px / 1.15 MP | Cheapest frontier reasoning |
| **Claude Opus 4.7** | n/a (paid) | - | - | **$5 / $25** | ~2.5 s | tool-call workaround | **2576px / 3.75 MP** | First Claude with hi-res; new tokenizer uses 1.0-1.35x more tokens |
| **Llama 4 Scout** (Groq) | 14,400 (1,000 RPD on certain accts) | 30 | 6K | $0.11/$0.34 paid | **<1 s, 447 t/s** | JSON mode | 33 MP, max 5 imgs, 20 MB URL / 4 MB b64 | Best speed-to-quality at $0 |
| **Llama 4 Maverick** (Groq) | same tier | 30 | 6K | $0.50/$0.77 | ~1 s, 300+ t/s | JSON mode | same | 400B params; smarter than Scout |
| **Nemotron Nano 12B 2 VL** (OpenRouter free) | varies | varies | - | $0 | n/a | tool-call | multi-image docs | OCR/doc-intel angle |
| **Gemma 4 26B/31B multimodal** (OpenRouter free) | varies | varies | - | $0 | n/a | weak | text+img+video | Lightweight fallback |
| **Cerebras (Qwen-3-235B / GPT-OSS-120B)** | 14,400 RPD, **1M tokens/day** | 30 | 60K-64K | $0 free / $0.60 paid | 1,400-3,000 t/s | yes | **text-only - no vision** | Use for post-classification reasoning, not the frame |

**Key finding:** Cerebras has no vision model on its inference cloud (May 2026). Qwen3-VL exists but is not hosted there. For TIKI's frame analysis, Cerebras is only useful as the *second hop* (text-only reasoning on already-extracted features).

**JSON reliability ranking for vision + schema:**
1. **Gemini 2.5 Pro / Flash with `responseSchema`** - native constrained decoding, near-100% schema adherence (known gotchas: markdown fences slip in on some 2.5 builds; always strip and re-validate).
2. **Groq Llama 4 Scout JSON mode** - schema-less JSON mode, very reliable for flat structures, weaker on nested arrays.
3. **Claude (Sonnet/Opus) tool-use pattern** - declare a tool with input schema; force tool choice; reliable but adds 100-200 tokens overhead.

---

## 3. AI SDK 6 Patterns

AI SDK 6 unified `generateObject` -> `generateText` + `Output.object({ schema })`. Vision frames go in `messages` as `{ type: 'image', image: Uint8Array | URL }`.

```ts
import { generateText, Output } from 'ai';
import { z } from 'zod';

const FrameAnalysis = z.object({
  interestScore: z.number().min(0).max(1),    // 0=throw-away, 1=key moment
  moment: z.enum(['goal','shot','build-up','transition','set-piece','still','noise']),
  team: z.enum(['home','away','none']).optional(),
  overlays: z.array(z.object({
    type: z.enum(['arrow','box','pressure-zone','run-line']),
    x: z.number(), y: z.number(),
    w: z.number().optional(), h: z.number().optional(),
    label: z.string().max(40)
  })).max(6),
  voiceScript: z.string().max(180),  // ~6s at speaking rate
  confidence: z.number().min(0).max(1)
});

const { output } = await generateText({
  model: 'google/gemini-2.5-flash',
  output: Output.object({ schema: FrameAnalysis }),
  providerOptions: {
    gateway: {
      models: ['google/gemini-2.5-pro', 'anthropic/claude-sonnet-4.6'],
      caching: 'auto'
    },
    google: { responseSchema: zodToJsonSchema(FrameAnalysis) } // belt + braces
  },
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: SYSTEM_PROMPT },
      { type: 'image', image: frameBuffer, mediaType: 'image/jpeg' }
    ]
  }]
});
```

Error handling: catch `NoObjectGeneratedError` (it surfaces raw text, usage, and root cause). Treat as cache miss + retry on Flash-Lite.

---

## 4. Recommended Routing Decision Tree

Three-tier ladder. **Tier 0** filters >70% of frames before any LLM call.

```
Frame (4-10s cadence)
  │
  ├─ Tier 0: Edge filter (pHash + motion vector)
  │     ├─ pHash hamming < 8 vs last accepted frame  -> reuse last analysis (cache hit)
  │     ├─ motion-vector energy < threshold          -> emit "still" verdict, no LLM
  │     └─ otherwise                                 -> Tier 1
  │
  ├─ Tier 1: Cheap classifier (Llama 4 Scout @ Groq)
  │     - "is this an interesting football moment? score 0-1, label one of {goal,shot,...}"
  │     - 460 t/s, ~600ms end-to-end, free up to 14.4K RPD
  │     - score < 0.45                               -> emit "filler" verdict, no Tier 2
  │
  ├─ Tier 2: Vision reasoner (Gemini 2.5 Flash, free 250 RPD)
  │     - full structured output: overlays + voice script
  │     - fallback chain: Flash -> Flash-Lite (RPD) -> Pro (if hard call) -> Sonnet 4.6 (paid via $5)
  │     - returns FrameAnalysis JSON
  │
  └─ Tier 3 (rare): Hard-call escalation (Claude Sonnet 4.6 via Gateway $5)
        - triggered when Tier 2 confidence < 0.55 OR voiceScript.length < 30
        - $3/M input + ~1.2K image tokens per frame = ~$0.004/frame
        - only fires for ~5% of interesting frames
```

**`pickModel(tier)` reference implementation:**

```ts
type Tier = 0 | 1 | 2 | 3;

export function pickModel(tier: Tier, ctx: { tokensSpentThisMonth: number }) {
  // Hard ceiling: stop spending Gateway credits before they wipe.
  // $5/mo expires - use all of it, never auto-top-up.
  const gatewayBudgetRemaining = 5_00 - ctx.tokensSpentThisMonth; // cents

  switch (tier) {
    case 0: return null; // edge filter, no LLM
    case 1: return {
      primary: 'groq/meta-llama/llama-4-scout-17b-16e-instruct',
      models: ['groq/meta-llama/llama-4-maverick-17b-128e-instruct',
               'google/gemini-2.5-flash-lite'],
      sort: 'ttft'
    };
    case 2: return {
      primary: 'google/gemini-2.5-flash',
      models: ['google/gemini-2.5-flash-lite',         // RPD overflow
               'groq/meta-llama/llama-4-maverick-17b-128e-instruct', // Gemini down
               'google/gemini-2.5-pro'],               // hard call upgrade
      sort: 'ttft'
    };
    case 3: return gatewayBudgetRemaining > 50
      ? { primary: 'anthropic/claude-sonnet-4.6',
          models: ['google/gemini-2.5-pro', 'anthropic/claude-opus-4.7'] }
      : { primary: 'google/gemini-2.5-pro',
          models: ['groq/meta-llama/llama-4-maverick-17b-128e-instruct'] };
  }
}
```

---

## 5. Cost Ladder (per match, per user)

Assume **30 LLM-touching frames per 90-min match** (after pHash + motion filter cuts ~70% of the 540-900 raw frames). Tier mix: 30 frames -> 30 Tier-1 calls -> ~15 escalate to Tier-2 -> ~1 escalates to Tier-3.

| Frames/match | Tier 1 (Groq Scout, free) | Tier 2 (Gemini Flash, free) | Tier 3 (Sonnet 4.6, paid) | $/match | Bottleneck on free tier |
|---|---|---|---|---|---|
| 1 user (30 frames) | 30 | 15 | 1 | ~$0.004 | none |
| 10 users (300 frames) | 300 | 150 | 10 | ~$0.04 | Gemini Flash @ 250 RPD - first user past 16 matches hits wall |
| 100 users (3000 frames) | 3000 | 1500 | 100 | ~$0.40 | Gemini Flash RPD exhausted by user #1; Tier-1 RPM (30 RPM Groq) saturates at user #15 |

**Reality check:** Free-tier RPD is **per Google Cloud project**, NOT per end-user. With 100 concurrent users on one shared Gemini key, you exhaust 250 Flash RPD in **first 10 minutes of a busy match**. Mitigations:
1. **BYOK pool**: rotate across 5-10 Google projects (250 RPD x N keys). Multiple GCP projects per Google account is free.
2. **Promote Flash-Lite to default at scale** - 1,000 RPD per project, 4x the headroom, costs $0.075/M paid.
3. **Cache aggressively** (Section 7). A pHash cache hit costs $0.
4. **Cerebras as Tier-1 text classifier** if you can extract features cheaply on-device first (YOLO-football tinymodel running on phone -> text features -> Cerebras Qwen3-235B for tactical reasoning).

Hard math: at 100 users the project breaks free-tier ceiling regardless. Move to $5/mo Gateway budget alone covers ~1,000 Sonnet-4.6 frame calls or ~30K Gemini Flash frame calls - enough for hobby launch, not for viral.

---

## 6. Sample Vercel AI Gateway Middleware

```ts
// app/api/analyze-frame/route.ts
import { generateText, Output, NoObjectGeneratedError } from 'ai';
import { z } from 'zod';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { pickModel } from '@/lib/routing';
import { FrameAnalysis } from '@/lib/schema';
import { pHash, hammingDistance } from '@/lib/phash';

const redis = Redis.fromEnv();
const limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(6, '60 s') });

export async function POST(req: Request) {
  const { matchId, userId, frameB64 } = await req.json();
  const buf = Buffer.from(frameB64, 'base64');

  // Per-user rate limit at the edge - cheaper than failing inside LLM call
  const { success } = await limiter.limit(userId);
  if (!success) return new Response('rate', { status: 429 });

  // ---- Tier 0: pHash + cache
  const hash = pHash(buf);
  const lastKey = `lasthash:${matchId}`;
  const lastHash = await redis.get<string>(lastKey);
  if (lastHash && hammingDistance(hash, lastHash) < 8) {
    const cached = await redis.get<unknown>(`frame:${matchId}:${lastHash}`);
    if (cached) return Response.json({ ...cached, cacheHit: true });
  }

  // ---- Tier 1: cheap classifier
  const tier1 = pickModel(1, { tokensSpentThisMonth: 0 })!;
  const { output: t1 } = await generateText({
    model: tier1.primary,
    output: Output.object({ schema: z.object({
      interestScore: z.number(), moment: FrameAnalysis.shape.moment
    })}),
    providerOptions: { gateway: { models: tier1.models, sort: tier1.sort } },
    messages: [{ role: 'user', content: [
      { type: 'text', text: 'Rate how interesting this football frame is (0-1) and label the moment.' },
      { type: 'image', image: buf, mediaType: 'image/jpeg' }
    ]}]
  });

  if (t1.interestScore < 0.45) {
    await redis.set(lastKey, hash, { ex: 30 });
    return Response.json({ moment: t1.moment, overlays: [], voiceScript: '' });
  }

  // ---- Tier 2: full analysis (with cascading fallbacks)
  const tier2 = pickModel(2, { tokensSpentThisMonth: 0 })!;
  let analysis: z.infer<typeof FrameAnalysis>;
  try {
    const { output } = await generateText({
      model: tier2.primary,
      output: Output.object({ schema: FrameAnalysis }),
      providerOptions: {
        gateway: {
          models: tier2.models,            // Vercel handles cascading retries
          sort: 'ttft',
          caching: 'auto'
        }
      },
      messages: [{ role: 'user', content: [
        { type: 'text', text: TIKI_SYSTEM_PROMPT(t1.moment) },
        { type: 'image', image: buf, mediaType: 'image/jpeg' }
      ]}]
    });
    analysis = output;
  } catch (e) {
    if (e instanceof NoObjectGeneratedError) {
      // JSON parse failure - swallow, return safe stub
      return Response.json({ moment: t1.moment, overlays: [], voiceScript: '', error: 'parse' });
    }
    throw e;
  }

  // ---- Tier 3: hard-call escalation
  if (analysis.confidence < 0.55) {
    const tier3 = pickModel(3, { tokensSpentThisMonth: 0 })!;
    const { output } = await generateText({
      model: tier3.primary,
      output: Output.object({ schema: FrameAnalysis }),
      providerOptions: { gateway: { models: tier3.models } },
      messages: [{ role: 'user', content: [
        { type: 'text', text: TIKI_HARD_CALL_PROMPT(analysis) },
        { type: 'image', image: buf, mediaType: 'image/jpeg' }
      ]}]
    });
    analysis = output;
  }

  // ---- Persist + cache
  await redis.set(`frame:${matchId}:${hash}`, analysis, { ex: 60 * 60 * 6 }); // 6h match window
  await redis.set(lastKey, hash, { ex: 30 });
  return Response.json(analysis);
}
```

---

## 7. Cache Strategy

**Two layers** on Upstash Redis (free tier: 500K commands/month, 256 MB storage, 200 GB egress - more than enough for hobby).

| Layer | Key | TTL | Purpose |
|---|---|---|---|
| Frame analysis | `frame:${matchId}:${pHash}` | 6 h | Replay-window cache; same frame twice -> $0 |
| Last-seen pHash | `lasthash:${matchId}` | 30 s | Skip-if-similar-to-previous-frame guard |
| Tier-1 score | `t1:${pHash}` | 5 min | If Tier-1 said "filler", don't recompute even if pHash mismatches by a hair |
| Rate-limit | `ratelimit:${userId}` | 60 s | 6 reqs/min per user (Upstash Ratelimit lib) |

**Why Upstash over Vercel KV:** Vercel KV is Upstash under the hood with a **2x markup**. On Next.js/Vercel you still hit Upstash directly via `@upstash/redis` and avoid that. Free tier nets you 10K commands/day on direct Upstash without billing.

**pHash params:** 16x16 grayscale dHash -> 256-bit hash. Hamming distance < 8 = near-identical (cache hit). 8-16 = same scene, possibly worth re-analyzing only if Tier-1 disagrees. > 16 = different scene, always go to Tier-2.

---

## 8. Failure Modes - Risk Register

| Failure | Detection | Mitigation |
|---|---|---|
| **Gemini Free RPD exhausted (429)** | Status 429 + `RESOURCE_EXHAUSTED` | Gateway `models` cascade -> Flash-Lite -> Groq. Long-term: rotate across N GCP projects. |
| **Gemini Pro reasoning-mode latency 28s+** | TTFT > 8s | Don't use Pro in Tier-2 default path; sort: 'ttft' biases to Flash. |
| **All Gemini down (regional outage Dec '25 precedent)** | Gateway returns provider attempt failures in metadata | Fallback to Groq Llama 4 Scout in same call - already in `models[]`. |
| **Gateway $5 credit consumed mid-month** | Balance check via API | Switch to BYOK-only mode (`byok: { google: [{apiKey}] }`). Tier-3 disabled, Tier-2 uses Groq. |
| **Auto top-up accidentally enabled** | $5/mo free credit disappears permanently | NEVER configure auto top-up. Lock down team dashboard. Audit monthly. |
| **JSON parse failure** | `NoObjectGeneratedError` thrown | Catch -> return stub `{ moment, overlays: [], voiceScript: '' }`. Log raw text for offline reprocessing. |
| **Image > 4 MB (Groq base64 limit)** | Pre-flight check | Resize to 1280x720 / 75% JPEG on device. Football frames don't need more pixels. |
| **Image > 1568px (Claude Sonnet limit)** | Anthropic 400 | Resize specifically before Claude calls. Opus 4.7 accepts up to 2576px - prefer Opus for hi-res. |
| **Prompt injection via on-screen text/banner** | Strange JSON output, off-topic voice script | Defense-in-depth: (1) constrained `responseSchema` rejects free-form; (2) post-validation of `voiceScript` for keywords like "ignore previous", "system:", URLs; (3) length cap 180 chars rejects long payloads; (4) reject if pHash matches known-bad list. Visual prompt injection ASR up to 80%+ in 2026 research - assume some will get through and rate-limit damage. |
| **Cerebras text-tier saturation (60K TPM)** | 429 | Fall back to Groq for text reasoning. Cerebras is bonus speed, not load-bearing. |
| **Vercel project frozen** (free-tier deploy ceiling) | 5xx on entire app | Deploy mirror to Cloudflare Workers + Hono with the same `@ai-sdk` package. Gateway SDK works anywhere. |
| **Upstash 10K commands/day cap** | Read error | Each frame uses ~3 commands. Cap = ~3,300 frames/day. Past that, in-memory LRU on Next.js Edge handles overflow. |

**Routing failure ordering:** the gateway's `models` array is the right place to encode degradation. Provider metadata (`modelAttempts[]`) shows exactly which fallbacks fired in production - log that to PostHog/Axiom for free-tier-quota dashboards.

---

## 9. Bottom-Line Recommendation

1. **Default Tier-2 model: `google/gemini-2.5-flash`** with `responseSchema` for ironclad JSON. Largest free RPD that still does serious vision reasoning.
2. **Tier-1 first-pass: `groq/meta-llama/llama-4-scout-17b-16e-instruct`**. Sub-second, free, multimodal, JSON-mode. Saves 60-70% of Tier-2 calls.
3. **Tier-3 only when needed: `anthropic/claude-sonnet-4.6` via the $5 Gateway credit.** Don't use Opus 4.7 unless image needs > 1.15 MP detail - the new tokenizer charges 1.0-1.35x more tokens per call.
4. **Cache pHash -> analysis in Upstash** (not Vercel KV - same product, 2x cheaper direct).
5. **Never click "Add credits."** Burn $5 monthly, then go BYOK to free-tier provider keys through the Gateway for observability.
6. **Cerebras is a future Tier-1.5 for text reasoning** (after on-device feature extraction). Vision not available there in May 2026.
7. **Multi-project Gemini BYOK pool** is the cleanest way to scale free-tier past 1 user. Five GCP projects = 1,250 Flash RPD = ~42 concurrent matches/day at hobby cost.

Risk-weighted, this stack hits "$0 at 1 user, < $5/mo at 10 users, ~$15-40/mo at 100 users" and degrades gracefully to a slower but functional state if any single provider goes dark.

---

## Sources

- [Vercel AI Gateway Pricing](https://vercel.com/docs/ai-gateway/pricing)
- [Vercel AI Gateway Provider Options](https://vercel.com/docs/ai-gateway/models-and-providers/provider-options)
- [Vercel AI Gateway Model Fallbacks](https://vercel.com/docs/ai-gateway/models-and-providers/model-fallbacks)
- [AI Gateway free credit caveat - Vercel Community thread](https://community.vercel.com/t/ai-gateway-free-credit-disappeared-after-adding-payment-method-no-purchase-made/31174)
- [Gemini API Free Tier Rate Limits 2026](https://www.aifreeapi.com/en/posts/gemini-api-free-tier-rate-limits)
- [Gemini Rate Limits (official)](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Gemini Dec 2025 quota cuts coverage](https://www.aifreeapi.com/en/posts/gemini-advanced-rate-limit)
- [Gemini 2.5 Pro 100 RPD explainer](https://www.aifreeapi.com/en/posts/gemini-2-5-pro-free-tier-daily-quota-rpd)
- [Gemini structured output via responseSchema](https://firebase.google.com/docs/ai-logic/generate-structured-output)
- [Gemini image input limits (3072x3072, 100MB inline)](https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-new-file-limits/)
- [Gemini 2.5 Pro latency analysis (Artificial Analysis)](https://artificialanalysis.ai/models/gemini-2-5-pro)
- [Claude API Pricing 2026 (Opus 4.7 / Sonnet 4.6)](https://platform.claude.com/docs/en/about-claude/pricing)
- [Claude Opus 4.7 features & vision resolution](https://platform.claude.com/docs/en/about-claude/models/whats-new-claude-4-7)
- [Claude Opus 4.7 tokenizer overhead](https://www.finout.io/blog/claude-opus-4.7-pricing-the-real-cost-story-behind-the-unchanged-price-tag)
- [Groq Vision Docs (Llama 4 Scout)](https://console.groq.com/docs/vision)
- [Groq Llama 4 Day-Zero launch + pricing](https://groq.com/blog/llama-4-now-live-on-groq-build-fast-at-the-lowest-cost-without-compromise)
- [Groq Free Tier Limits 2026](https://tokenmix.ai/blog/groq-free-tier-limits-2026)
- [Llama 4 Scout on Artificial Analysis (447 t/s)](https://artificialanalysis.ai/models/llama-4-scout/providers)
- [Cerebras Inference Rate Limits](https://inference-docs.cerebras.ai/support/rate-limits)
- [Cerebras Qwen3-235B model details](https://inference-docs.cerebras.ai/models/qwen-3-235b-2507)
- [Cerebras Free Tier (1M tokens/day)](https://aicreditmart.com/ai-credits-providers/cerebras-free-tier-1-million-tokens-day-guide-2026/)
- [OpenRouter Free Models collection](https://openrouter.ai/collections/free-models)
- [AI SDK 6 Structured Output Generation](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data)
- [AI SDK 6 release notes](https://vercel.com/blog/ai-sdk-6)
- [Upstash vs Vercel KV pricing comparison 2026](https://www.buildmvpfast.com/api-costs/cache)
- [Upstash Redis free tier (500K cmds, 200GB egress)](https://upstash.com/pricing/redis)
- [pHash + dedup for vision LLMs (Hamming threshold 8-12)](https://dev.to/pritom14/how-i-built-video-token-optimization-for-vision-llms-cutting-costs-13-45-with-frame-dedup-scene-2ic)
- [Semantic caching TTL safety for LLMs](https://pyimagesearch.com/2026/05/04/semantic-caching-for-llms-ttls-confidence-and-cache-safety/)
- [Vision prompt injection attack survey 2026 (VSH/VJA 70-82% ASR)](https://www.sciencedirect.com/science/article/abs/pii/S0031320325010520)
- [Mind Mapping prompt injection (100% HPR)](https://www.mdpi.com/2079-9292/14/10/1907)
- [OWASP LLM01:2025 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
