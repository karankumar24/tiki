<div align="center">

<img src="docs/banner.png" alt="TIKI" width="720">

# Watch the match. See the tactics.

**TIKI explains a football match as you watch, draws it on screen, and talks you through it.**

<a href="https://github.com/karankumar24/tiki/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/karankumar24/tiki/ci.yml?branch=main&style=flat-square&label=ci" alt="ci"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT license"></a>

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

Needs Node 22 and pnpm 10. The demo at `/demo` works with no setup. Live mode: copy `.env.local.example` to `.env.local` and add at least `GOOGLE_GENERATIVE_AI_API_KEY` and `DEEPGRAM_API_KEY`.

```bash
pnpm install
pnpm dev
```

The other variables are optional; see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.

## Your data and keys

You run TIKI with your own keys. They stay on the server in `.env.local` and are never sent to the browser.

- **Video** stays in your browser. In live mode TIKI sends a sampled still frame (a JPEG, 768 px wide) to your own `/api/analyze` route, which passes it to Google Gemini. Pause-and-ask sends that frame and your question the same way. The server doesn't store frames.
- **Voice lines** (text only) go to your Sesame Space if `SESAME_SPACE_URL` is set, otherwise to Deepgram. If you configure Upstash, the generated audio is cached there for 30 days, keyed by a hash of the voice and text.
- **In your browser**, `localStorage` holds your last 20 moments (`tiki:moments:v1`, cleared from `/recap`), the last input mode you used and whether you've seen the camera tips.
- **Rate limits** are counted per IP address in server memory and are gone when the server restarts.
- **Analytics.** The layout includes Vercel Web Analytics and Speed Insights. They collect data only when the app is deployed on Vercel with those features turned on; in development they load a debug script from Vercel's CDN. Remove them from `src/app/layout.tsx` if you don't want them.

The demo makes no API calls. [SECURITY.md](SECURITY.md) says how to report a problem.

## Status

Built in May 2026 as a prototype. Not actively maintained.

---

Not affiliated with FIFA, UEFA, any league, club or broadcaster.

MIT licensed. See [LICENSE](LICENSE).
