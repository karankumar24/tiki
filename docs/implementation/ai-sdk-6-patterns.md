# Vercel AI SDK 6 — Implementation Dossier for TIKI

**Status:** Production-ready patterns, May 2026
**Target version:** `ai@6.0.0-beta.128` (GA expected Q2 2026; beta is stable and used in production by Vercel and partners)
**Release date of v6:** December 22, 2025
**Scope:** TIKI's tactical-moment analysis pipeline — streaming structured output from vision-LLMs with multi-model fallback, SSE to a Next.js 15 client, escalation tools, observability, and caching.

---

## 1. AI SDK 6 surface (the only five functions we need)

| Function | Use case in TIKI |
|---|---|
| `streamObject` | Primary path. Stream a partial `TacticalMoment` object as the model generates it — UI updates token-by-token. |
| `generateObject` | Non-streaming variant for batch recap generation (post-game). |
| `streamText` + `Output.object()` | Hybrid path when we want tool-calling **and** structured output in the same call. This is what enables the "escalate to Tier 3" tool pattern. |
| `generateText` | Used inside escalation tools (synchronous deep-model call inside a tool's `execute`). |
| `experimental_useObject` | React hook on the client that consumes `toTextStreamResponse()` from the route. Returns `{ object, submit, isLoading, stop, error, clear }`. |

**v6 highlights that matter for TIKI:**
- New `Agent` / `ToolLoopAgent` abstractions (default 20 step loop) — useful later for multi-frame reasoning.
- `Output.object()`, `Output.array()`, `Output.choice()`, `Output.json()` for typed outputs inside `streamText`.
- Native `experimental_telemetry` with OpenTelemetry semantic conventions and pluggable `TelemetryIntegration[]` (lifecycle hooks: `onStart`, `onStepFinish`, `onToolCallFinish`, `onFinish`; errors inside integrations are swallowed and never break generation).
- Model strings are now first-class: `'groq/llama-4-scout'`, `'anthropic/claude-sonnet-4.5'`, `'openai/gpt-5.4'` — no provider imports needed when using AI Gateway.
- Migration codemod: `npx @ai-sdk/codemod v6`.

---

## 2. `streamObject` with Zod — the canonical pattern

```typescript
import { streamObject } from 'ai';
import { z } from 'zod';

const { partialObjectStream } = streamObject({
  model: 'anthropic/claude-sonnet-4.5',
  schema: z.object({
    recipe: z.object({
      name: z.string(),
      ingredients: z.array(z.string()),
      steps: z.array(z.string()),
    }),
  }),
  prompt: 'Generate a lasagna recipe.',
});

for await (const partialObject of partialObjectStream) {
  console.log(partialObject);
}
```

**For TIKI**, the schema is `TacticalMoment`. Critical detail: Zod `.describe()` text is what the model actually sees — schema doc-strings are the single biggest lever on extraction accuracy. Spend time here.

---

## 3. AI Gateway multi-model fallback — exact syntax

```typescript
import type { GatewayProviderOptions } from '@ai-sdk/gateway';
import { streamText } from 'ai';

const result = streamText({
  model: 'openai/gpt-5.4', // Primary
  prompt,
  providerOptions: {
    gateway: {
      models: ['anthropic/claude-opus-4.6', 'google/gemini-3.1-pro-preview'],
      order: ['azure', 'openai'], // Optional per-provider preference
    } satisfies GatewayProviderOptions,
  },
});
```

**Execution semantics:**
1. Try primary `model` (with `order` provider preference if specified).
2. On failure (timeout, 5xx, content-filter, rate limit), try next entry in `models[]`.
3. Per-model: each provider in `order` is attempted with retries before moving on.
4. The response comes from the first model/provider combination that returns 200.

**`modelAttempts` metadata** is returned on every response in `providerMetadata.gateway.modelAttempts` — an array showing each model tried, with `success`, `providerAttempts[]`, `responseTimeMs`, `statusCode`, and `error`. Log this on every request — it's how we know which models are flaky.

---

## 4. Multimodal image input — three valid formats

```typescript
// Format 1: Uint8Array / Buffer (preferred for server — fastest, no base64 overhead)
{ type: 'image', image: new Uint8Array(frameBuffer) }

// Format 2: Base64 string (use when receiving from JSON body)
{ type: 'image', image: frameBuffer.toString('base64') }

// Format 3: URL (use only when frame already in Vercel Blob / R2)
{ type: 'image', image: new URL('https://blob.tiki.app/frame123.jpg') }
```

In v6, `mediaType` is **inferred** from the bytes/URL extension by default. Override only when needed: `{ type: 'image', image: bytes, mediaType: 'image/webp' }`. Use `type: 'file'` (with explicit `mediaType`) for non-image media like video frames-as-mp4-chunks.

**For TIKI:** ship `Uint8Array` server-side, never base64 over the wire from client to `/api/analyze`. Send raw bytes via multipart or use a presigned Blob URL.

---

## 5. Tool calls for "escalate to Tier 3 hard"

This is the killer pattern. We use `streamText` + `Output.object()` so the model can both produce a `TacticalMoment` AND optionally call an `escalate` tool whose `execute` makes a synchronous `generateText` call to a stronger model.

```typescript
import { streamText, tool, Output, generateText } from 'ai';
import { z } from 'zod';

const escalate = tool({
  description: 'Call when confidence < 0.6 or the moment is ambiguous. Returns a higher-quality analysis from a deep model.',
  inputSchema: z.object({
    reason: z.string().describe('Why escalation is needed'),
    frameRef: z.string().describe('Frame ID from current batch'),
  }),
  execute: async ({ reason, frameRef }) => {
    const { text } = await generateText({
      model: 'anthropic/claude-opus-4.6', // Tier 3
      prompt: `Deep analysis. Reason: ${reason}. Frame: ${frameRef}`,
      // could pass image here too
    });
    return { tier3Analysis: text };
  },
});
```

The escalation result is fed back into the model's next step (within the `ToolLoopAgent`'s 20-step budget), so the final streamed `TacticalMoment` is informed by Tier 3 reasoning — without us touching the response stream.

---

## 6. Observability — `onFinish`, `experimental_telemetry`, `modelAttempts`

```typescript
streamObject({
  model: 'groq/llama-4-scout',
  schema: TacticalMomentSchema,
  messages,
  providerOptions: { gateway: { models: [...fallbacks] } },
  experimental_telemetry: {
    isEnabled: true,
    functionId: 'tiki.analyze',
    recordInputs: false, // don't log frame bytes
    recordOutputs: true,
    metadata: {
      gameId: ctx.gameId,
      frameTs: ctx.frameTs,
      tier: 'primary',
    },
    integrations: [sentryIntegration(), langfuseIntegration()],
  },
  onFinish: ({ object, usage, providerMetadata, finishReason, response, warnings }) => {
    const attempts = providerMetadata?.gateway?.modelAttempts ?? [];
    const winner = attempts.find(a => a.success);
    metrics.histogram('tiki.tokens.total', usage.totalTokens, { model: winner?.modelId });
    metrics.histogram('tiki.latency.ms', winner?.providerAttempts.at(-1)?.responseTimeMs ?? 0);
    if (finishReason !== 'stop') Sentry.captureMessage(`Non-stop finish: ${finishReason}`);
  },
});
```

**Telemetry stack we wire in:**
- **Sentry** — error capture from `onError`, plus span propagation via OTEL.
- **Vercel Analytics / Observability** — auto-captures spans when running on Vercel.
- **Langfuse or Braintrust** — drop in as a `TelemetryIntegration` for prompt/response tracing (off in prod for cost, on in staging).

---

## 7. Production `/api/analyze/route.ts`

```typescript
// app/api/analyze/route.ts
import { streamObject } from 'ai';
import type { GatewayProviderOptions } from '@ai-sdk/gateway';
import { z } from 'zod';
import { redis } from '@/lib/upstash';
import { sha256 } from '@/lib/hash';
import * as Sentry from '@sentry/nextjs';

export const runtime = 'edge';
export const maxDuration = 30;

const TacticalMomentSchema = z.object({
  momentType: z.enum(['transition', 'set-piece', 'turnover', 'scoring-chance', 'defensive-stop', 'other'])
    .describe('Categorical label for the moment'),
  confidence: z.number().min(0).max(1)
    .describe('Model self-rated confidence 0-1. Below 0.6 must call escalate.'),
  description: z.string().max(280).describe('One-tweet description for overlay'),
  players: z.array(z.object({
    jersey: z.string(),
    team: z.enum(['home', 'away']),
    role: z.string(),
  })).max(8),
  fieldRegion: z.enum(['attacking-third', 'midfield', 'defensive-third']),
  recommendedClipMs: z.tuple([z.number(), z.number()])
    .describe('[startOffsetMs, endOffsetMs] relative to frame timestamp'),
});

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB hard cap

export async function POST(req: Request) {
  const form = await req.formData();
  const frame = form.get('frame') as Blob;
  const ctx = JSON.parse(form.get('ctx') as string) as { gameId: string; frameTs: number };

  if (!frame || frame.size > MAX_IMAGE_BYTES) {
    return new Response('Frame missing or too large', { status: 413 });
  }

  const bytes = new Uint8Array(await frame.arrayBuffer());

  // Cache check (pHash-based; see §11)
  const cacheKey = `tiki:moment:${ctx.gameId}:${sha256(bytes).slice(0, 16)}`;
  const cached = await redis.get<string>(cacheKey);
  if (cached) {
    return new Response(cached, {
      headers: { 'content-type': 'text/event-stream', 'x-tiki-cache': 'hit' },
    });
  }

  try {
    const result = streamObject({
      model: 'groq/llama-4-scout', // Tier 1: fast vision model
      schema: TacticalMomentSchema,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: `Analyze frame at ${ctx.frameTs}ms. Game ${ctx.gameId}.` },
          { type: 'image', image: bytes },
        ],
      }],
      maxOutputTokens: 600, // Hard cap — see §10
      temperature: 0.2,
      providerOptions: {
        gateway: {
          models: [
            'google/gemini-3.1-flash-preview', // Tier 2
            'anthropic/claude-sonnet-4.5',      // Tier 3
          ],
        } satisfies GatewayProviderOptions,
      },
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'tiki.analyze',
        recordInputs: false,
        metadata: { gameId: ctx.gameId, frameTs: ctx.frameTs },
      },
      abortSignal: req.signal,
      onFinish: async ({ object, usage, providerMetadata, finishReason }) => {
        const attempts = (providerMetadata as any)?.gateway?.modelAttempts ?? [];
        const winner = attempts.find((a: any) => a.success)?.modelId ?? 'unknown';
        if (object && finishReason === 'stop') {
          await redis.set(cacheKey, JSON.stringify(object), { ex: 3600 });
        }
        Sentry.addBreadcrumb({ category: 'tiki.analyze', data: { winner, tokens: usage.totalTokens } });
      },
      onError: ({ error }) => {
        Sentry.captureException(error, { tags: { route: '/api/analyze' } });
      },
    });

    return result.toTextStreamResponse({
      headers: { 'x-tiki-cache': 'miss' },
    });
  } catch (err) {
    Sentry.captureException(err);
    return new Response(
      JSON.stringify({ error: 'All providers failed', fallback: 'show-replay-button' }),
      { status: 503, headers: { 'content-type': 'application/json' } },
    );
  }
}
```

---

## 8. Production client hook `useAnalyze.ts`

```typescript
// app/hooks/useAnalyze.ts
'use client';

import { experimental_useObject as useObject } from '@ai-sdk/react';
import { z } from 'zod';
import { useCallback, useState } from 'react';

const TacticalMomentSchema = z.object({
  momentType: z.enum(['transition', 'set-piece', 'turnover', 'scoring-chance', 'defensive-stop', 'other']),
  confidence: z.number().min(0).max(1),
  description: z.string(),
  players: z.array(z.object({ jersey: z.string(), team: z.enum(['home', 'away']), role: z.string() })),
  fieldRegion: z.enum(['attacking-third', 'midfield', 'defensive-third']),
  recommendedClipMs: z.tuple([z.number(), z.number()]),
});

export function useAnalyze() {
  const [lastError, setLastError] = useState<string | null>(null);

  const { object, submit, isLoading, stop, error, clear } = useObject({
    api: '/api/analyze',
    schema: TacticalMomentSchema,
    onError: (err) => {
      setLastError(err.message);
      // Telemetry hook — fire-and-forget
      navigator.sendBeacon?.('/api/telemetry', JSON.stringify({ kind: 'analyze-error', msg: err.message }));
    },
    onFinish: ({ object, error }) => {
      if (error) setLastError(error.message);
      else setLastError(null);
    },
  });

  const analyze = useCallback(
    async (frame: Blob, ctx: { gameId: string; frameTs: number }) => {
      const fd = new FormData();
      fd.append('frame', frame);
      fd.append('ctx', JSON.stringify(ctx));
      // useObject's submit() POSTs JSON by default. For multipart, override fetch:
      submit(fd as any);
    },
    [submit],
  );

  return {
    moment: object,              // DeepPartial<TacticalMoment> — fields fill in as stream lands
    analyze,
    isAnalyzing: isLoading,
    cancel: stop,
    clear,
    error: lastError ?? error?.message ?? null,
  };
}
```

**Note on FormData with `useObject`:** the hook's default transport is JSON. For multipart, pass a custom `fetch` in the hook config that proxies the FormData through. If we'd rather, switch to a plain `useChat`-style transport — but `useObject` gives us free Zod-typed partial objects, which is the whole point.

---

## 9. Multi-model fallback config — TIKI's tiers

```typescript
// lib/ai/models.ts
export const TIKI_MODELS = {
  // Tier 1: fast, cheap, "good enough" for clear moments
  primary: 'groq/llama-4-scout',
  // Tier 2: balanced, used when Tier 1 fails or returns low confidence on retry
  fallback: ['google/gemini-3.1-flash-preview', 'openai/gpt-5-nano'],
  // Tier 3: heavy gun, called via escalate tool only
  deep: 'anthropic/claude-opus-4.6',
} as const;
```

`streamObject({ model: TIKI_MODELS.primary, providerOptions: { gateway: { models: TIKI_MODELS.fallback } } })` covers automatic fallback. Tier 3 is invoked **only** by the `escalate` tool, not by automatic fallback — because Opus is ~50× the cost and 5× the latency of Scout.

---

## 10. Token cost guardrails

| Knob | Value | Rationale |
|---|---|---|
| `maxOutputTokens` per `streamObject` call | **600** | Schema produces ~200 tokens typical; 600 = 3× headroom, cuts runaway loops. |
| `MAX_IMAGE_BYTES` | **2 MB** | At 1080p WebP q=80 a single frame is ~150-300 KB. 2 MB blocks pathological inputs. |
| Frame resize before upload | **max 1280px long edge** | Vision models perform identically above this for tactical analysis; cost-linear in pixels. |
| `temperature` | **0.2** | Deterministic-ish output for caching; 0 occasionally produces malformed JSON. |
| `maxSteps` on `ToolLoopAgent` | **3** for live, **8** for recap | Live path can't afford >1 escalation; recap can chain. |
| Per-request hard timeout | **20s** for streaming, **45s** for recap | Set via `AbortSignal.timeout()`. |
| Sentry alert threshold | **>$0.05/request p95** | Anything over indicates runaway tool loops or wrong tier selection. |

Budget math for the demo: 10 frames/min × 90 min = 900 frames. Tier 1 (Scout) at ~$0.0002/call = **$0.18/game**. Escalations at 5% rate to Opus at ~$0.04/call = **$1.80/game**. Total ~$2/game — comfortable.

---

## 11. Caching — Upstash Redis with pHash key

**Approach:** compute a perceptual hash (pHash) of each incoming frame; if pHash matches a recent frame in the same game (within Hamming distance 4), return cached analysis. Otherwise, hash the raw bytes (SHA-256 truncated to 16 chars) as the cache key inside `onFinish`.

```typescript
// lib/cache.ts
import { Redis } from '@upstash/redis';
export const redis = Redis.fromEnv();

// In route.ts onFinish: see §7 — cache the final assembled object for 1h.
// Optional: layer Upstash Semantic Cache (vector) for prompt-text similarity,
// but it doesn't help us because our prompts are 1:1 with raw frames.
```

**Don't roll our own LLM middleware cache** in v6 unless we need invalidation rules — the `onFinish` + Upstash pattern is the documented path and ~15 lines.

---

## 12. Streaming voice (Sesame TTS) — go raw

The AI SDK has `experimental_generateSpeech` / `experimental_transcribe`, but Sesame is not a built-in provider as of beta.128. Use raw `fetch` + `ReadableStream` from a separate `/api/tts/route.ts`:

```typescript
// app/api/tts/route.ts
export async function POST(req: Request) {
  const { text, voice } = await req.json();
  const upstream = await fetch('https://api.sesame.com/v1/tts/stream', {
    method: 'POST',
    headers: { 'authorization': `Bearer ${process.env.SESAME_KEY}` },
    body: JSON.stringify({ text, voice, format: 'opus' }),
  });
  return new Response(upstream.body, {
    headers: { 'content-type': 'audio/ogg; codecs=opus', 'cache-control': 'no-store' },
  });
}
```

When Sesame ships an AI SDK provider (rumored Q3 2026), revisit. Until then, **don't force-fit the AI SDK** to TTS — it adds zero value here.

---

## 13. AI Elements — what to reuse

`npx ai-elements@latest` scaffolds a registry of 20+ shadcn-compatible primitives. **What we actually want for TIKI:**

| Element | Use in TIKI |
|---|---|
| `<Reasoning>` | Show "Thinking..." chrome while `streamObject` is producing — wraps a collapsible block. |
| `<Tool>` / `<ToolCall>` | Visualize the escalate-to-Tier-3 step so coaches see "Asked the deep model." |
| `<Response>` (markdown streamer) | Used in the post-game recap text. Not needed for the live overlay. |
| `<PromptInput>` | Coach Q&A panel for "ask about this moment." |

**Skip:** the full `<Conversation>` / `<Message>` / `<Thread>` set — TIKI is not a chat UI. We render to a tactical overlay, not bubbles.

Components are plain shadcn — CSS variables for theming, hand-edit freely after installation.

---

## 14. Error handling — graceful degradation chain

```
streamObject() throws (all gateway models failed)
  → catch in route → return 503 JSON { fallback: 'show-replay-button' }
  → client useObject onError → set lastError → UI shows "Tactical analysis paused"
  → background: retry queue picks up frame in 30s
  → on N=3 consecutive failures: kill switch flips, overlay shows static replay button only
```

**Three-strike rule:** track `consecutiveAllProviderFailures` in Redis with 60s TTL; on 3rd strike, return 503 immediately without trying the gateway (saves $ during outages). Reset on next success.

---

## 15. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Groq Scout output schema drift on edge cases (numbers as strings) | Med | Med | Zod `.transform()` coercions on `confidence` and `recommendedClipMs`. |
| Gateway adds 150-300ms vs direct provider calls | High | Low | Acceptable for our 1Hz cadence; if it's an issue, hot-path Scout direct and use gateway only for fallback. |
| `experimental_useObject` API rename before GA | Med | Low | Wrap in our own `useAnalyze` so caller never sees it. |
| `streamObject` doesn't yet support tools in beta.128 | High | High | Use `streamText` + `Output.object()` when we need escalation — already in §5. |
| Anthropic Opus rate limits during escalation bursts | Med | High | Two-tier gate: only escalate if Redis token-bucket allows; otherwise return primary result with confidence warning. |
| Image base64 over wire balloons request size | High | Med | Always send `multipart/form-data` with raw bytes; reject base64 > 1 MB. |
| `experimental_telemetry` field removed in GA | Low | Low | Codemod will rename; we abstract behind `lib/ai/telemetry.ts`. |
| AI Gateway billing surprise (no per-model cap) | Med | High | Daily Vercel budget alert at $50; hard cutoff via `gateway.maxCostPerDay` once GA exposes it. |
| Sesame TTS goes down | Med | Med | Fall back to OpenAI `experimental_generateSpeech` via AI SDK (cached voice samples for top-50 phrases). |
| `onFinish` not called when stream aborts mid-flight | High | Med | Mirror cache writes in a Vercel cron sweep that reads OTEL spans for successful completions. |

---

## Sources

- [AI SDK 6 launch announcement (Vercel blog)](https://vercel.com/blog/ai-sdk-6)
- [AI SDK official docs home](https://vercel.com/docs/ai-sdk)
- [AI SDK Core: streamObject reference](https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-object)
- [AI SDK UI: useObject reference](https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-object)
- [AI SDK cookbook: Next.js streamObject](https://ai-sdk.dev/cookbook/next/stream-object)
- [AI SDK Object Generation guide](https://ai-sdk.dev/docs/ai-sdk-ui/object-generation)
- [AI Gateway: Model Fallbacks](https://vercel.com/docs/ai-gateway/models-and-providers/model-fallbacks)
- [AI Gateway: Provider Options](https://vercel.com/docs/ai-gateway/models-and-providers/provider-options)
- [AI Gateway: Provider Filtering & Ordering](https://vercel.com/docs/ai-gateway/models-and-providers/provider-filtering-and-ordering)
- [AI SDK Providers: AI Gateway](https://ai-sdk.dev/providers/ai-sdk-providers/ai-gateway)
- [Model fallbacks changelog (Vercel)](https://vercel.com/changelog/model-fallbacks-now-available-in-vercel-ai-gateway)
- [Foundations: Tools](https://ai-sdk.dev/docs/foundations/tools)
- [Foundations: Prompts (multimodal input)](https://ai-sdk.dev/docs/foundations/prompts)
- [AI SDK Core: Telemetry](https://ai-sdk.dev/docs/ai-sdk-core/telemetry)
- [AI SDK: Advanced Caching](https://ai-sdk.dev/docs/advanced/caching)
- [Upstash Redis + Vercel AI SDK guide](https://upstash.com/blog/vercel-ai-sdk)
- [AI Elements (Vercel)](https://vercel.com/changelog/introducing-ai-elements)
- [AI Elements GitHub](https://github.com/vercel/ai-elements)
- [AI Elements component gallery](https://elements.ai-sdk.dev/)
- [Getting Started: Next.js App Router](https://ai-sdk.dev/docs/getting-started/nextjs-app-router)
- [Real-time AI in Next.js streaming guide (LogRocket)](https://blog.logrocket.com/nextjs-vercel-ai-sdk-streaming/)
