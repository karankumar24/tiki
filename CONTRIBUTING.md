# Contributing

Thanks for looking. TIKI is a prototype and isn't actively maintained, so small, focused fixes are the most likely to be merged.

## Setup

You need Node 22 (see `.nvmrc`) and pnpm 10.

```
pnpm install
pnpm dev
```

The demo at `/demo` needs no keys. For live mode, copy `.env.local.example` to `.env.local` and fill in at least `GOOGLE_GENERATIVE_AI_API_KEY` and `DEEPGRAM_API_KEY`. [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) lists every variable and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the pieces fit.

## Checks

```
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The unit tests run in Vitest with happy-dom and mock every provider, so they need no keys and make no network calls. CI runs the same four commands on Node 22. Newer Node versions ship their own `localStorage`, which breaks the happy-dom tests, so use Node 22.

## What fits

- A bug in live mode, with the browser, the input (camera or tab) and what you saw.
- An overlay or voice line that was wrong in a way the prompt or schema could prevent.
- A clearer message or label in the UI.

## What doesn't

- Anything that stores or re-streams broadcast video. TIKI only sends single frames for analysis.
- Voices that imitate real commentators, or league, club or tournament branding.
- New providers or dependencies without an issue first.

## Style

Match what is there; [AGENTS.md](AGENTS.md) has the conventions. Commit messages use Conventional Commit prefixes (`feat:`, `fix:`, `docs:`, ...), one logical change per commit. A change to behaviour comes with a test in `tests/unit`. Keep user-facing text plain.

## Security

If you find a security problem, please report it privately. [SECURITY.md](SECURITY.md) says how.
