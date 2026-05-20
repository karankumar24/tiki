# Visual QA Report - 2026-05-20

Target: `http://localhost:3000`

Tooling: `agent-browser` dogfood pass with desktop and iPhone 14 emulation.

## Summary

- Issues found: 1
- Fixed during pass: 1
- Remaining visual blockers: 0
- Console/runtime errors: 0 app errors observed

## Screenshots

- `screenshots/home-initial.png`
- `screenshots/demo-initial.png`
- `screenshots/demo-after-rapid-controls.png`
- `screenshots/watch-idle-desktop.png`
- `screenshots/watch-display-error.png`
- `screenshots/watch-requesting-with-cancel.png`
- `screenshots/watch-after-cancel.png`
- `screenshots/home-mobile.png`
- `screenshots/watch-mobile-idle.png`
- `screenshots/recap-mobile.png`

## ISSUE-001: Permission Request Trap On `/watch`

Severity: Medium

Status: Fixed

When the user clicked "Share a tab" and did not complete the browser display-capture prompt, the app showed only "waiting for permission..." with no visible way back to the choices screen.

Evidence:

- Before fix: `screenshots/watch-display-error.png`
- After fix: `screenshots/watch-requesting-with-cancel.png`

Fix:

- Added a visible `Cancel` button while capture permission is pending.
- Hardened `useStreamSource` with a request sequence guard so late-resolving media streams are stopped and ignored after cancellation.
- Added regression coverage for canceling a pending display request.

## Pass Notes

- Home page desktop and mobile hero text renders correctly. The accessibility snapshot sometimes concatenates styled inline heading segments as `atactician`, but direct text extraction and visual screenshot show "a tactician" correctly.
- Demo route tolerated rapid `NEXT` / `PAUSE` control clicks with no app errors.
- Watch route idle state renders correctly on desktop and iPhone 14 emulation.
- Recap empty state renders correctly on iPhone 14 emulation.
- The Next.js dev overlay appears in screenshots because this was run against `pnpm dev`; it is not part of the production app UI.

## Verification After Fix

- `pnpm typecheck`: passed
- `pnpm test`: passed, 21 files / 79 tests
- `pnpm build`: passed
