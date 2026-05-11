# TIKI

> Watch football with live tactical notes, overlays, and voice commentary.

**Two ways to use it:**
1. **Desktop:** open a football video in another tab, then use TIKI to share that tab. It samples frames, explains what it sees, and draws overlays in TIKI.
2. **Phone:** open TIKI on your phone and point the back camera at a TV or laptop showing the match.

**Voice modes** are fictional:
- **The Architect:** calm tactical analysis
- **The Poet:** more visual, slower commentary
- **The Firework:** faster, louder match reactions

**v1 target clips:** La Liga, Premier League, and Champions League.

## Status
Local MVP. The no-key demo works at `/demo`. Live analysis needs Google Gemini. Voice needs Deepgram.

## Useful files
- [`PLAN.md`](./PLAN.md): implementation plan
- [`PATCHES.md`](./PATCHES.md): current product and architecture decisions
- [`docs/architecture/ARCHITECTURE.md`](./docs/architecture/ARCHITECTURE.md): system notes
- [`docs/risks/RISK_REGISTER.md`](./docs/risks/RISK_REGISTER.md): legal, mobile, model, and demo risks
- [`docs/prompts/football-tactics-library.md`](./docs/prompts/football-tactics-library.md): tactical examples and prompt rules

## What works now
- `/`: landing page
- `/demo`: canned tactical moments over a synthetic pitch, no keys needed
- `/watch`: camera or tab capture, frame sampling, analysis calls, overlays, voice, and ask mode
- `/api/analyze`: Gemini vision call for tactical moments
- `/api/ask`: Gemini vision call for a paused-frame question
- `/api/voice`: Deepgram voice fallback, with optional Sesame support later

## Local setup

Copy the env template and add the two keys needed for the first working version:

```bash
cp .env.local.example .env.local
```

Set:

```env
GOOGLE_GENERATIVE_AI_API_KEY=
DEEPGRAM_API_KEY=
```

Run:

```bash
pnpm dev --hostname 127.0.0.1 --port 3000
```

Start with `/demo`, then test `/watch` with the phone camera pointed at a free football clip.
