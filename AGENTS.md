# Repository Guidelines

## Project Structure & Module Organization

This is a pnpm-based Next.js 16 app for TIKI, a football tactical co-watcher. Main app routes live in `src/app`, including `/watch`, `/demo`, and API routes under `src/app/api/*/route.ts`. Reusable UI belongs in `src/components`, browser hooks in `src/hooks`, shared logic in `src/lib`, and Zod/domain types in `src/types`. Unit tests are in `tests/unit`, with shared Vitest setup in `tests/setup.ts`. Static assets live in `public`; research and implementation notes live in `docs`.

## Build, Test, and Development Commands

- `pnpm dev`: run the local Next dev server with Turbopack.
- `pnpm build`: create a production build.
- `pnpm start`: serve the production build.
- `pnpm typecheck`: run TypeScript with `tsc --noEmit`.
- `pnpm test`: run all Vitest unit tests once.
- `pnpm test:watch`: run Vitest in watch mode.
- `pnpm test:e2e`: run Playwright tests.
- `pnpm test:coverage`: run Vitest with coverage.

## Coding Style & Naming Conventions

Use TypeScript throughout. Prefer small, focused modules and keep user-facing copy plain and direct. Components use PascalCase, hooks use `useThing`, test files use `*.test.ts` or `*.test.tsx`, and route handlers stay in `route.ts`. Use two-space indentation and keep imports grouped by external packages, aliases like `@/lib/...`, then relative imports when needed. ESLint is configured through `eslint.config.mjs` with Next core web vitals and TypeScript rules.

## Testing Guidelines

Vitest runs in `happy-dom` with jest-dom matchers. Add tests beside the existing unit suite in `tests/unit` when changing schemas, prompts, hooks, routing logic, or frame/voice helpers. Prefer schema-level and behavior-level assertions over snapshots. Before handing off, run `pnpm typecheck` and `pnpm test`; run `pnpm build` when routes, env handling, or Next config changes.

## Commit & Pull Request Guidelines

History uses Conventional Commit-style messages such as `feat: ...`, `refactor: ...`, and `fix: ...`. Keep commits scoped to one logical change. Pull requests should include a short summary, test results, linked issues if any, and screenshots or screen recordings for visible UI changes.

## Security & Configuration Tips

Do not commit `.env.local` or real API keys. Use `.env.local.example` for required variable names. The app calls Google Gemini and Deepgram, with optional Sesame and Upstash; Groq, Cerebras and Anthropic tiers are defined but not wired into a route. Keep fallback behavior working when optional keys are missing.
