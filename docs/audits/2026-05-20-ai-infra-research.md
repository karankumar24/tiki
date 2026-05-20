# AI/Infra Stack Research - 2026-05-20

Scope: Next.js 16.2.6 with App Router route handlers and Turbopack, Vercel AI SDK `ai` 6.0.177 with `@ai-sdk/google`, `@ai-sdk/anthropic`, and `@ai-sdk/openai-compatible`, Upstash Redis REST, Deepgram Speak API, and Zod 4.4.3.

Repo inspected: `AGENTS.md`, `package.json`, `src/lib/ai-gateway.ts`, `src/app/api/analyze/route.ts`, `src/app/api/ask/route.ts`, `src/app/api/voice/route.ts`, `src/lib/voice-cache.ts`, `src/lib/voices.ts`, and `src/types/moment.ts`.

Installed package versions verified from `node_modules`: `next@16.2.6`, `ai@6.0.177`, `@ai-sdk/google@3.0.71`, `@ai-sdk/anthropic@3.0.76`, `@ai-sdk/openai-compatible@2.0.47`, `@upstash/redis@1.38.0`, and `zod@4.4.3`.

## Research Method

- Used Context7 for current docs where available:
  - Next.js: `/vercel/next.js/v16.2.2` because Context7 did not list 16.2.6 docs.
  - Vercel AI SDK: `/vercel/ai`.
  - Upstash Redis: `/websites/upstash_redis`.
- Used official docs and release pages for gaps, exact model availability, package-specific known issues, and platform limits.
- Confidence: High for documented API behavior and local version verification. Medium for "known issues" coverage because public issue trackers are noisy and not all vendor runtime incidents are documented.

## Executive Findings

1. `next@16.2.6` is a security/backport release and is the right patch level to be on. Next's public docs page currently labels latest docs as 16.2.2, so use the GitHub 16.2.6 release page for patch-specific facts.
2. Current AI SDK v6 docs emphasize `generateText` or `streamText` plus `Output.object()` for structured outputs. Local `ai@6.0.177` still exports `generateObject`, so the repo is not broken just because it uses `generateObject`, but new structured-output/tool-calling work should move toward `Output.object()`.
3. `src/lib/ai-gateway.ts` has likely invalid or stale model IDs:
   - Anthropic docs list `claude-opus-4-1-20250805`, `claude-opus-4-20250514`, and aliases like `claude-opus-4-0`; I found no official `claude-opus-4-7`.
   - Cerebras docs list `qwen-3-235b-a22b-instruct-2507`, not `qwen-3-235b-instruct`, and say that model is deprecated on 2026-05-27.
4. `src/lib/voices.ts` uses `aura-helios-en`, `aura-orion-en`, and `aura-stella-en`. Current Deepgram Aura-2 docs use the `aura-2-<voice>-<language>` naming pattern and include `aura-2-orion-en`, but I did not find `aura-helios-en` or `aura-stella-en` in the current Aura-2 list.
5. The Vercel Function request/response payload limit is 4.5 MB. The repo's 2 MB frame cap is a good guardrail, but audio cache responses and generated audio should stay under this limit.

## Next.js 16.2.6, App Routes, and Turbopack

### Version-specific findings

- Next.js 16 uses Turbopack by default for both `next dev` and `next build`; `next dev --turbopack` is now redundant but harmless. Source: [Next.js v16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16).
- Route Handlers are configured through exported segment variables such as `runtime` and `maxDuration`; defaults are `runtime: "nodejs"` and `maxDuration` set by the deployment platform. Source: [Route Segment Config](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config).
- Route Handlers use standard Web `Request`/`Response` APIs and support `request.formData()` for request bodies. Source: [route.js docs](https://nextjs.org/docs/app/api-reference/file-conventions/route).
- Turbopack still has webpack-loader compatibility limits. The docs call out unsupported loader APIs including `importModule`, `loadModule`, `emitFile`, and partial `fs` support. Source: [Turbopack config docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack).
- Vercel Functions can configure `maxDuration` directly in Next.js App Router route files. Vercel also documents 4.5 MB request/response body limits, default 300 second Fluid Compute max duration, and memory defaults. Sources: [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration), [Vercel function limits](https://vercel.com/docs/functions/limitations).
- Next.js 16.2.6 specifically contains security fixes and backported bug fixes, including fixes for App Router middleware/proxy bypasses, RSC cache poisoning/DoS, and direct route handler header patching. Source: [Next.js v16.2.6 release](https://github.com/vercel/next.js/releases/tag/v16.2.6).

### Recommendations for this repo

- Keep `next` and `eslint-config-next` pinned together at `16.2.6`.
- Keep `export const runtime = "nodejs"` in AI and voice routes because the code uses server-side provider SDKs and environment secrets.
- Keep route-level `maxDuration` values, but also add provider-level timeouts later. Platform duration limits terminate late; SDK/fetch timeouts fail early and preserve UX.
- The 2 MB frame cap is good relative to Vercel's 4.5 MB body limit. If adding multi-frame upload, switch to object storage or streaming rather than multiplying `formData()` blobs inside one function invocation.
- `pnpm dev` can become `next dev` eventually because Turbopack is default in v16, but this is cosmetic.

Confidence: High.

## Vercel AI SDK 6.0.177 and Providers

### Version-specific findings

- Current AI SDK v6 docs define structured outputs through the `Output` object, especially `Output.object({ schema })`, usable with `generateText` and `streamText`. Source: [AI SDK Output docs](https://ai-sdk.dev/docs/reference/ai-sdk-core/output).
- `Output.object()` validates complete output against schemas; streaming partial output is a deep partial and cannot be fully validated until complete. Source: [AI SDK Output docs](https://ai-sdk.dev/docs/reference/ai-sdk-core/output).
- The AI SDK supports message parts for multimodal prompts. Image parts can be base64 strings, data URLs, `ArrayBuffer`, `Uint8Array`, `Buffer`, or HTTP(S) URLs. Source: [AI SDK prompts docs](https://ai-sdk.dev/docs/foundations/prompts).
- Provider options can be applied at function-call, message, or message-part level. Source: [AI SDK prompts/provider options](https://ai-sdk.dev/docs/foundations/prompts), [Provider Options](https://ai-sdk.dev/docs/foundations/provider-options).
- `@ai-sdk/google` supports creating a custom Google provider with `createGoogleGenerativeAI`. Source: [Google provider docs](https://ai-sdk.dev/providers/ai-sdk-providers/google-generative-ai).
- `@ai-sdk/anthropic` supports creating a custom Anthropic provider with `createAnthropic`. Source: [Anthropic provider docs](https://ai-sdk.dev/providers/ai-sdk-providers/anthropic).
- `@ai-sdk/openai-compatible` creates custom OpenAI-compatible providers with `name`, `apiKey`, and `baseURL`. Source: [OpenAI-compatible provider docs](https://ai-sdk.dev/providers/openai-compatible-providers).
- Local `ai@6.0.177` typings still export `generateObject`, `streamObject`, `NoObjectGeneratedError`, `Output`, `abortSignal`, and `timeout`, so current repo imports can typecheck against the installed package.
- AI SDK troubleshooting says that when combining tools with structured outputs, use `generateText` or `streamText` with the `output` option; structured output adds a step that affects `stopWhen`. Source: [Tool calling with structured outputs](https://ai-sdk.dev/docs/troubleshooting/tool-calling-with-structured-outputs).
- Historical issue to watch: structured outputs had reported problems with `@ai-sdk/openai-compatible` in older AI SDK 5 / provider 1.x setups. Source: [vercel/ai issue #8427](https://github.com/vercel/ai/issues/8427). This is not proof of a current 6.0.177 regression, but it is a reason to integration-test Groq/Cerebras structured output paths.

### Provider/model findings

- Google Gemini docs list `gemini-2.5-flash` and `gemini-2.5-flash-lite` as still available. The page now also shows Gemini 3.x options and was last updated 2026-05-18. Source: [Gemini models](https://ai.google.dev/gemini-api/docs/models).
- Anthropic official model IDs do not match `claude-opus-4-7`; documented IDs include `claude-opus-4-1-20250805`, `claude-opus-4-20250514`, and aliases such as `claude-opus-4-0`. Source: [Anthropic models overview](https://docs.anthropic.com/en/docs/about-claude/models/all-models).
- Groq docs confirm `meta-llama/llama-4-scout-17b-16e-instruct`. Source: [Groq Llama 4 Scout docs](https://console.groq.com/docs/model/llama-4-scout-17b-16e-instruct).
- Cerebras docs list `qwen-3-235b-a22b-instruct-2507`; the catalog says it is a preview model and will be deprecated on 2026-05-27. Sources: [Cerebras model catalog](https://inference-docs.cerebras.ai/models/overview), [Cerebras Qwen 3 235B page](https://inference-docs.cerebras.ai/models/qwen-3-235b-2507), [Cerebras launch post](https://www.cerebras.ai/blog/qwen3-235b-2507-instruct-now-available-on-cerebras).

### Recommendations for this repo

- Replace invalid/stale model IDs before relying on those tiers:
  - `claude-opus-4-7` should become a documented Anthropic ID or alias.
  - `qwen-3-235b-instruct` should not be used as-is. Because `qwen-3-235b-a22b-instruct-2507` deprecates on 2026-05-27, prefer a current Cerebras production model or make `text-post` disabled until refreshed.
- Add a small provider/model smoke test that can be run manually with real keys. Unit tests can mock SDK calls, but this stack needs at least one opt-in integration check for model ID drift.
- For `analyze` and `ask`, add AI SDK `timeout` values lower than route `maxDuration` if/when editing source. Example target: 20-40 seconds for Gemini route calls inside a 60 second function.
- Catch `NoObjectGeneratedError` separately when editing source so logs can preserve `text`, `response`, and `usage` while clients still receive sanitized errors.
- For future tool-calling or streaming object work, use `generateText`/`streamText` with `Output.object()` rather than expanding `generateObject`.
- Remove `as never` casts around `pickModel()` when touching AI gateway types; they hide provider/model type drift.
- Fail early with a clear 503 if a required provider key for the selected tier is missing. Current provider constructors receive empty strings, which pushes configuration errors to provider-call time.

Confidence: High for documented APIs and obvious model ID mismatch; Medium for provider-specific structured-output runtime behavior until tested with live keys.

## Upstash Redis REST and `@upstash/redis@1.38.0`

### Version-specific findings

- `@upstash/redis` is an HTTP/REST Redis client designed for serverless functions, Next.js, Jamstack, edge environments, and other places where HTTP is preferred over TCP. Source: [Upstash TypeScript overview](https://upstash.com/docs/redis/sdks/ts/overview).
- The client can be initialized explicitly with `{ url, token }` or via `Redis.fromEnv()`. Context7 and official docs both show these patterns.
- `redis.set(key, value, { ex: seconds })` is supported and matches the repo's voice-cache TTL usage. Source: local `@upstash/redis@1.38.0` README and Context7 Upstash docs.
- The REST API supports posting JSON or binary values, base64-encoded responses for raw binary-safe data, pipelining via `/pipeline`, and transactions via `/multi-exec`. Source: [Upstash REST API docs](https://upstash.com/docs/redis/features/restapi).
- Pipelining improves throughput by saving round trips, but pipeline execution is not atomic. Source: [Upstash REST API pipelining docs](https://upstash.com/docs/redis/features/restapi).
- Upstash pricing/limits page currently lists 10 MB max request size, 100 MB max record size, and 256 MB max data size on the free database tier shown in search results. Source: [Upstash Redis pricing](https://upstash.com/docs/redis/overall/pricing).
- Local typings expose retry configuration, `signal`, `automaticDeserialization`, `readYourWrites`, and cache-related settings in `@upstash/redis@1.38.0`.
- The local README says the SDK sends anonymous telemetry by default and can be disabled with `UPSTASH_DISABLE_TELEMETRY` or `enableTelemetry: false`.

### Recommendations for this repo

- Keep the singleton Redis client pattern in `src/lib/voice-cache.ts`; it is appropriate for serverless reuse.
- Hash cache keys instead of embedding full text in Redis keys. Current keys include user-visible text (`tiki:voice:v1:${voice}:${text}`), which creates long keys and leaks prompt text into key names/metrics.
- Keep base64 value storage only if generated clips stay small. Base64 adds about 33 percent overhead; for longer previews or match clips, use Vercel Blob/S3 for audio bytes and store metadata/pointers in Redis.
- Add an abort signal or timeout to Redis operations if they become user-critical. Current cache failures are non-blocking on set but blocking on get.
- If multiple cache lookups are added later, use `mget` or pipelines to reduce REST round trips.
- Consider disabling Upstash telemetry in production if the privacy posture requires minimal outbound metadata.

Confidence: High.

## Deepgram Speak API and Aura-2

### Version-specific findings

- Deepgram's REST TTS endpoint is `POST https://api.deepgram.com/v1/speak`; it accepts JSON `{ "text": "..." }`, query parameters such as `model`, `encoding`, `container`, `bit_rate`, `sample_rate`, `speed`, and authentication via `Authorization: Token <API_KEY>`. Source: [Deepgram Speak API reference](https://developers.deepgram.com/reference/text-to-speech/speak-request).
- Aura voice model names follow `[modelname]-[voicename]-[language]`, e.g. `aura-2-thalia-en`. Source: [Deepgram voices and languages](https://developers.deepgram.com/docs/tts-models).
- Current Aura-2 English list includes `aura-2-orion-en`, but not the repo's `aura-helios-en` or `aura-stella-en` strings. Source: [Deepgram Aura-2 English voices](https://developers.deepgram.com/docs/tts-models).
- Default encoding is `mp3`; supported REST encodings include `linear16`, `mulaw`, `alaw`, `mp3`, `opus`, `flac`, and `aac`. Source: [Deepgram TTS encoding](https://developers.deepgram.com/docs/tts-encoding).
- Deepgram documents that audio output is streamed back and playback can begin when the first byte arrives. Source: [Deepgram TTS encoding](https://developers.deepgram.com/docs/tts-encoding).
- For latency, Deepgram recommends chunking multi-sentence TTS by punctuation but avoiding splitting a single sentence because it can sound choppy. Source: [Deepgram TTS latency](https://developers.deepgram.com/docs/text-to-speech-latency).

### Recommendations for this repo

- Update Deepgram fallback IDs to current Aura-2 IDs before testing voice fallback. Suggested current-map candidates:
  - Architect: `aura-2-athena-en`, `aura-2-orpheus-en`, or `aura-2-arcas-en`.
  - Poet: `aura-2-orion-en` or `aura-2-cora-en`.
  - Firework: `aura-2-thalia-en`, `aura-2-phoebe-en`, or `aura-2-aurora-en`.
- Tighten `fallbackDeepgramVoice` type from ``aura-${string}`` to either a literal union of chosen model IDs or a stricter ``aura-2-${string}-${"en"}`` pattern.
- Current `/api/voice` returns `audio/wav` for cached Sesame hits and `audio/mpeg` for Deepgram misses. Because the cache key does not include source or content type, a later cached Deepgram MP3 can be returned with `audio/wav`. Include content type/source in the cached payload metadata or in the cache key.
- Add `container` explicitly when using `linear16`/WAV, and keep `encoding=mp3` for small response bodies if client playback supports it.
- Keep `DEEPGRAM_TIMEOUT_MS` below route `maxDuration`; current 8 seconds inside 30 seconds is reasonable.

Confidence: High for API details and voice-ID mismatch; Medium for suggested replacement voices because voice selection is product/design dependent.

## Zod 4.4.3

### Version-specific findings

- Zod 4 is stable. `.parse()` returns typed data or throws `ZodError`; `.safeParse()` returns a discriminated success/error result. Source: [Zod basics](https://zod.dev/basics).
- `z.discriminatedUnion()` is more efficient than a naive `z.union()` when each option has a discriminator. Source: [Zod API](https://zod.dev/api).
- Zod 4 has native JSON Schema conversion via `z.toJSONSchema()`, introduced in `zod@4.0`. It is relevant because AI structured-output providers often consume JSON Schema. Source: [Zod JSON Schema](https://zod.dev/json-schema).
- Some Zod APIs cannot be represented in JSON Schema, including `z.transform()`, `z.date()`, `z.map()`, `z.set()`, `z.custom()`, and others; by default conversion throws for these. Source: [Zod JSON Schema unrepresentable types](https://zod.dev/json-schema).
- `z.object()` JSON Schema output sets `additionalProperties: false` by default, matching Zod's default stripping behavior. `z.strictObject()` always sets it, while `z.looseObject()` never does. Source: [Zod JSON Schema object schemas](https://zod.dev/json-schema).
- `.meta()` is now the recommended way to attach descriptions/metadata, while `.describe()` remains available as shorthand. Source: [Zod metadata](https://zod.dev/metadata).

### Recommendations for this repo

- Current schemas in `src/types/moment.ts` are appropriate for AI structured output: simple objects, enums, arrays, literals, numeric ranges, and a discriminated union for overlays.
- Avoid adding transforms, dates, maps, sets, custom schemas, or async refinements to schemas passed to AI SDK structured output unless you verify the SDK/provider can convert them.
- Add `.describe()` or `.meta({ description })` to AI-facing fields when prompt adherence matters. It can improve provider schema guidance without changing runtime validation.
- Consider changing `AnalyzeResponseSchema` from a plain `z.union([TacticalMomentSchema, SkipSchema])` to a discriminated shape if skip/analysis branching grows. Current two-way union is fine; no urgent change.
- Keep `safeParse` for user input and `.parse()` for trusted post-generation validation. The existing voice route and type guards follow this pattern.

Confidence: High.

## Source Links

- Next.js route handlers: https://nextjs.org/docs/app/api-reference/file-conventions/route
- Next.js route segment config: https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config
- Next.js v16 upgrade guide: https://nextjs.org/docs/app/guides/upgrading/version-16
- Next.js Turbopack config: https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack
- Next.js v16.2.6 release: https://github.com/vercel/next.js/releases/tag/v16.2.6
- Vercel function duration: https://vercel.com/docs/functions/configuring-functions/duration
- Vercel function limits: https://vercel.com/docs/functions/limitations
- AI SDK Output docs: https://ai-sdk.dev/docs/reference/ai-sdk-core/output
- AI SDK prompts/multimodal docs: https://ai-sdk.dev/docs/foundations/prompts
- AI SDK provider options: https://ai-sdk.dev/docs/foundations/provider-options
- AI SDK Google provider: https://ai-sdk.dev/providers/ai-sdk-providers/google-generative-ai
- AI SDK Anthropic provider: https://ai-sdk.dev/providers/ai-sdk-providers/anthropic
- AI SDK OpenAI-compatible provider: https://ai-sdk.dev/providers/openai-compatible-providers
- AI SDK structured output/tool troubleshooting: https://ai-sdk.dev/docs/troubleshooting/tool-calling-with-structured-outputs
- AI SDK 6 announcement: https://vercel.com/blog/ai-sdk-6
- Google Gemini models: https://ai.google.dev/gemini-api/docs/models
- Anthropic model list: https://docs.anthropic.com/en/docs/about-claude/models/all-models
- Groq Llama 4 Scout model: https://console.groq.com/docs/model/llama-4-scout-17b-16e-instruct
- Cerebras model catalog: https://inference-docs.cerebras.ai/models/overview
- Cerebras Qwen 3 235B: https://inference-docs.cerebras.ai/models/qwen-3-235b-2507
- Upstash TypeScript SDK overview: https://upstash.com/docs/redis/sdks/ts/overview
- Upstash REST API: https://upstash.com/docs/redis/features/restapi
- Upstash Redis pricing/limits: https://upstash.com/docs/redis/overall/pricing
- Deepgram Speak API reference: https://developers.deepgram.com/reference/text-to-speech/speak-request
- Deepgram voices and languages: https://developers.deepgram.com/docs/tts-models
- Deepgram encoding: https://developers.deepgram.com/docs/tts-encoding
- Deepgram TTS latency: https://developers.deepgram.com/docs/text-to-speech-latency
- Zod basics: https://zod.dev/basics
- Zod API: https://zod.dev/api
- Zod JSON Schema: https://zod.dev/json-schema
- Zod metadata: https://zod.dev/metadata

Overall confidence: High for "what the docs say today"; Medium for production runtime behavior until provider-key smoke tests are run against the actual accounts/models.
