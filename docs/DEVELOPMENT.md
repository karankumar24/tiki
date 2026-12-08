# Developing TIKI

## Environment variables

Copy `.env.local.example` to `.env.local`. Never commit `.env.local`. The demo at `/demo` needs none of these; live mode needs the first two.

| Variable | Needed | What it is for |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Live mode | Google Gemini (Google AI Studio). Used by the "deep" and "spillover" model tiers. |
| `DEEPGRAM_API_KEY` | Live mode | Deepgram text-to-speech for the commentary voices (fallback when no Sesame URL works). |
| `GROQ_API_KEY` | Optional | Used by the "screen" and "voice-script" model tiers. |
| `CEREBRAS_API_KEY` | Optional | Used by the "text-post" model tier. |
| `ANTHROPIC_API_KEY` | Optional | Used by the "hard" model tier. |
| `SESAME_SPACE_URL` | Optional | URL of a Sesame voice Space. Tried first for speech when set. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional, both together | Upstash Redis. Caches generated voice audio. |

## Commands

```bash
pnpm install
pnpm dev          # development server
pnpm build
pnpm lint
pnpm typecheck
pnpm test         # vitest
pnpm test:e2e     # playwright
```

Repository guidelines are in `AGENTS.md`; design and planning notes are under `docs/` and in `PLAN.md` and `PATCHES.md`.
