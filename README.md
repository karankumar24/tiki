<div align="center">

<img src="docs/banner.png" alt="TIKI" width="720">

# Watch the match. See the tactics.

**TIKI explains a football match as you watch, draws it on screen, and talks you through it.**

</div>

---

Share a match playing in another tab, or point your phone at the TV. TIKI explains what's happening tactically, draws it over the picture, and comments out loud in the voice you pick.

## Voices

- **The Architect.** Calm and tactical.
- **The Poet.** Slower and more visual.
- **The Firework.** Fast and loud.

## Ask about a moment

Pause on any moment and ask, like "why did the keeper step out?"

## Try it

The demo at `/demo` works with no setup. Live mode needs keys in `.env.local`: copy `.env.local.example` and set at least `GOOGLE_GENERATIVE_AI_API_KEY` (Google Gemini) and `DEEPGRAM_API_KEY` (Deepgram). The other variables in that file are optional.

```bash
pnpm install
pnpm dev
```

---

Private project. All rights reserved.
