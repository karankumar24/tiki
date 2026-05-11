# TIKI

> Tactical co-watcher for football. Tactics drawn live on the action, in a voice you pick.

**Two ways to use it:**
1. **Desktop (primary):** open any football match in another browser tab — YouTube, Vix, Apple TV web, DAZN, ESPN+ — then in TIKI click "Share match tab". TIKI watches alongside and draws live tactical overlays + voice commentary on its own surface.
2. **Phone (secondary, viral demo):** open TIKI on your phone, point the back camera at a TV or laptop showing the match. AR overlays draw directly on the camera frame.

**Three voice personas** (fictional, in the style of):
- **The Architect** — cerebral analyst (positional-play school)
- **The Poet** — lyrical commentator (vivid imagery)
- **The Firework** — manic, hyperbolic (pure adrenaline)

**v1 leagues:** La Liga, Premier League, Champions League. Multi-league + WC2026 fixture-aware mode in v1.5+.

## Status
**Pre-build**, planned 2026-05-10. MVP ship target: 3 weeks. Public launch target: late May / early June 2026, before WC kickoff (Jun 11).

## Top-level pointers
- [`PLAN.md`](./PLAN.md) — full 3-week implementation plan with TDD-bite-sized tasks
- [`PATCHES.md`](./PATCHES.md) — **READ FIRST** — overrides from dossier synthesis (dual-surface arch, voice rebrand, SVG+Framer over Konva, Gemini Flash routing, AGPL avoidance, DMCA/FIFA hygiene)
- [`docs/architecture/ARCHITECTURE.md`](./docs/architecture/ARCHITECTURE.md) — full architecture synthesized from 11 dossiers
- [`docs/architecture/design-system.md`](./docs/architecture/design-system.md) — full design system (cream/coral/serif, wireframes, motion)
- [`docs/risks/RISK_REGISTER.md`](./docs/risks/RISK_REGISTER.md) — consolidated risk register
- [`docs/prompts/football-tactics-library.md`](./docs/prompts/football-tactics-library.md) — 40-event taxonomy + 90 voice phrases + 10 anti-hallucination rules
- [`docs/implementation/`](./docs/implementation/) — deep-context dossiers per build axis (CV pipeline, voice stack, mobile-web, overlay rendering, AI Gateway routing, recap pipeline, homography, launch window, launch plan)
- [`docs/research/`](./docs/research/) — gap-forge research that produced the picked idea
- [`docs/research/picked.md`](./docs/research/picked.md) — locked spec, novelty audit, 12-dim scorecard

## Scorecard
- Weighted total: **133.5 / 144 (BUILD verdict)** — see `docs/research/picked.md`
- Novelty confidence: **HIGH** — no consumer-grade product takes any live stream, draws AI tactical overlays in real time, explains tactics in plain English, and lets the fan share clips

## Wedge
Owns the `user-brings-own-stream + tab-capture or phone-camera + voice commentary` triangle. Closest production analog: Amazon Prime Vision (UCL/Prime UK only, walled garden, fan can't annotate). Closest research analog: GetStream Jan-2026 article publicly stating "real-time models aren't quite there." TIKI ships before WC2026 (Jun 11) and before FIFA+/DAZN can react.

## Free-tier loadout (post-dossier-synthesis)
Vercel Hobby + AI Gateway $5/mo (never top up) · **Groq Llama 4 Scout vision** (Tier 1, 1K RPD) · **Gemini 2.5 Flash vision** (Tier 2, 250 RPD) · Gemini 2.5 Flash-Lite (overflow, 1K RPD) · **Claude Opus 4.7 vision** (Tier 3 hard, $5 credit) · Cerebras Qwen3-235B (text post only, 1M TPD) · Voyage 200M embed · Supabase free · **Upstash Redis direct** (not Vercel KV) · **Sesame CSM on HF ZeroGPU** → Deepgram Aura-2 ($200 credit, commercial OK) fallback · ffmpeg.wasm single-threaded core · Cloudflare Stream cloud-recap fallback.

## Launch window
**Wed Jun 3 – Sun Jun 7 2026**. Product Hunt Tue Jun 3, Show HN Tue/Wed 8-10am PST. Demo anchor: El Clásico (Sun May 10 2026, Barça 2-0 Real Madrid). Backup: UCL final (Sat May 30, PSG-Arsenal). Ride WC2026 wave starting Jun 11.
