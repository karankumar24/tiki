# Developing TIKI

## Environment variables

Copy `.env.local.example` to `.env.local`. Never commit `.env.local`. The demo at `/demo` needs none of these; live mode needs the first two.

| Variable | Needed | What it is for |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Live mode | Google Gemini (Google AI Studio). `/api/analyze` and `/api/ask` both call Gemini 2.5 Flash. |
| `DEEPGRAM_API_KEY` | Live mode | Deepgram text-to-speech for the commentary voices, used when no Sesame Space answers. |
| `SESAME_SPACE_URL` | Optional | URL of a Sesame voice Space. Tried first for speech when set. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional, both together | Upstash Redis. Caches generated voice audio. |
| `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `ANTHROPIC_API_KEY` | Not used yet | `src/lib/ai-gateway.ts` defines model tiers for these providers, but no route calls them, so setting these keys changes nothing today. `/api/health` reports whether they are set. |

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

Repository guidelines are in `AGENTS.md`. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the app fits together, and the design and implementation notes are under `docs/`.
