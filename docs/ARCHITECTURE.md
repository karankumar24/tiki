# How TIKI works

A short map of the code for contributors. The notes under `docs/implementation/` go deeper on individual choices; this file describes what the code does today.

## The loop

```
camera or shared tab ─► <video> ─► frame sampler ─► POST /api/analyze ─► Gemini
                                                                           │
          overlay (SVG) ◄── TacticalMoment JSON ◄──────────────────────────┘
          voice line   ──► POST /api/voice ─► Sesame Space or Deepgram ─► audio
```

1. **Input.** `src/hooks/useStreamSource.ts` opens either the back camera (`getUserMedia`, picked by `deviceId` because `facingMode` is unreliable on iOS) or a shared browser tab (`getDisplayMedia`). Tabs playing DRM-protected streams usually capture as black frames, which is why camera mode exists.
2. **Sampling.** `src/hooks/useSmartFrameSampler.ts` grabs a frame on a timer (`src/lib/frame-sampler.ts` scales it to 768 px wide and encodes a JPEG), computes a 9x8 difference hash (`src/lib/dhash.ts`) and drops near-duplicates. A small state machine (`src/lib/sampler-state.ts`) runs at a low rate while the picture is static and speeds up after a scene change.
3. **Analysis.** `src/hooks/useAnalyze.ts` posts a JPEG frame to `/api/analyze`. The route checks the size and image signature, builds the prompt (`src/lib/vision-prompts.ts`, with few-shot examples from `src/lib/few-shot-examples.ts`) and calls `generateObject` from the AI SDK against the schema in `src/types/moment.ts`. The model either returns a `TacticalMoment` (overlays, a title, a voice line, a confidence) or `{ skip: true }`.
4. **Drawing.** `src/components/OverlayCanvas.tsx` renders arrows, zones and player markers as SVG with Framer Motion. Coordinates are normalized 0 to 1 over the video.
5. **Voice.** `src/hooks/useVoice.ts` posts the voice line to `/api/voice`. The route tries the cache, then a Sesame Space if `SESAME_SPACE_URL` is set, then Deepgram. The three voices are defined in `src/lib/voices.ts`.
6. **Ask.** `src/components/PauseAndAsk.tsx` sends the paused frame and a question to `/api/ask`, which answers with the same schema.
7. **Recap.** Moments are kept in the browser (`src/lib/moment-store.ts`) and listed at `/recap`.

## Routes

| Route | What it is |
|---|---|
| `/` | Landing page |
| `/watch` | Live mode: camera or tab, sampler, overlays, voice |
| `/demo` | Canned moments on a drawn pitch (`src/lib/canned-moments.ts`). Needs no keys. |
| `/recap` | Moments saved in this browser |
| `/api/analyze` | Frame in, `TacticalMoment` or skip out |
| `/api/ask` | Frame and question in, `TacticalMoment` out |
| `/api/voice` | Text and voice in, audio out |
| `/api/health` | Which provider keys are set (booleans only), for the banner in `src/components/HealthBanner.tsx` |

## Models

`src/lib/ai-gateway.ts` defines the model tiers. Both `/api/analyze` and `/api/ask` currently use the `deep` tier (Gemini 2.5 Flash). The other tiers (Groq, Cerebras, Anthropic) are defined there for routing work that isn't wired into a route yet.

## Guards

- `src/lib/rate-limit.ts`: a per-IP, in-memory, fixed-window limit on each API route. It resets when the server restarts and isn't shared across instances.
- `src/lib/request-guards.ts`: image signature checks and length limits on text fields.
- Voice text is capped at 280 characters and must be one of the three voice ids.

## Tests

Vitest with happy-dom, in `tests/unit`. Route handlers are tested with the model and `fetch` mocked, so no test calls a real provider.
