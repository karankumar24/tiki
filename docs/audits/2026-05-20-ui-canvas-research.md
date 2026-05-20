# UI/Canvas Web Research - 2026-05-20

Scope: TIKI Next.js 16 app in `.`. Researched current primary/official docs and known guidance for `tldraw@5.0.0`, `@ffmpeg/ffmpeg@0.12.x`, `framer-motion@12.38.0`, Canvas/video frame capture, `requestVideoFrameCallback`, `getUserMedia`, and `getDisplayMedia`.

Edit boundary honored: source code and tests were not changed; this report is the only intended workspace edit.

## Repo Snapshot

- `package.json` declares `tldraw` `^5.0.0`, `@ffmpeg/ffmpeg` `^0.12.15`, `@ffmpeg/util` `^0.12.2`, and `framer-motion` `^12.38.0`. `pnpm-lock.yaml` resolves `tldraw@5.0.0`, `@ffmpeg/ffmpeg@0.12.15`, and `framer-motion@12.38.0`.
- Current UI/canvas source uses SVG plus Framer Motion, primarily `src/components/OverlayCanvas.tsx`, `src/app/watch/page.tsx`, `src/app/demo/page.tsx`, and `src/app/recap/page.tsx`.
- `tldraw` is present as a dependency but not currently imported in `src`.
- `@ffmpeg/ffmpeg` is present as a dependency and documented in architecture/risks, but not currently imported in `src`.
- Frame capture is already implemented with reused hidden canvases: `src/lib/frame-sampler.ts`, `src/hooks/useFrameSampler.ts`, `src/hooks/useSmartFrameSampler.ts`, and `src/app/watch/page.tsx`.
- Capture source handling lives in `src/hooks/useStreamSource.ts`, using camera `getUserMedia` and desktop `getDisplayMedia`.

## Primary Sources

- tldraw docs: [Releases](https://tldraw.dev/releases), [v5.0.0 GitHub release](https://github.com/tldraw/tldraw/releases/tag/v5.0.0), [Performance](https://tldraw.dev/sdk-features/performance), [Persistence](https://tldraw.dev/sdk-features/persistence), [Store](https://tldraw.dev/sdk-features/store), [Assets](https://tldraw.dev/sdk-features/assets), [License key](https://tldraw.dev/sdk-features/license-key).
- ffmpeg.wasm docs: [Overview](https://ffmpegwasm.netlify.app/docs/overview/), [Usage](https://ffmpegwasm.netlify.app/docs/getting-started/usage/), [Performance](https://ffmpegwasm.netlify.app/docs/performance/), plus installed `node_modules/@ffmpeg/ffmpeg/dist/esm/classes.d.ts` for API surface.
- Motion/Framer Motion docs: [Motion for React](https://motion.dev/docs/react), [Reduce bundle size](https://motion.dev/docs/react-reduce-bundle-size), [Accessibility](https://motion.dev/docs/react-accessibility), [useReducedMotion](https://motion.dev/motion/use-reduced-motion/), [Motion component](https://motion.dev/motion/component).
- Browser APIs: MDN [`requestVideoFrameCallback`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback), MDN [`getUserMedia`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), MDN [`getDisplayMedia`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia), MDN [CORS-enabled images and tainted canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image), Chrome [privacy-preserving screen sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls), web.dev [`requestVideoFrameCallback`](https://web.dev/articles/requestvideoframecallback-rvfc).
- Context7 was used for current tldraw, ffmpeg.wasm, and Framer Motion summaries. Coverage was strongest for tldraw and ffmpeg.wasm; Motion was cross-checked against official `motion.dev`.

## tldraw 5.0.0 Findings

tldraw 5.0.0 is a major SDK release. Official release notes call out a first-class theme system, a new `OverlayUtil` system, extensibility APIs for custom record/asset/geo/frame-like shapes, `@tldraw/driver`, `@tldraw/mermaid`, shape attribution through `TLUserStore`, clipboard and performance-measurement hooks, WebSocket hibernation in tlsync, RTL support, and cross-window embedding.

Important versioning note: tldraw docs say the SDK does not follow strict semver. Minor releases may include breaking changes, so this repo should avoid loose upgrades for demo-critical work. `package.json` currently uses `^5.0.0`; consider pinning exact `5.0.0` or using Renovate-style review gates.

Performance guidance relevant to TIKI:

- tldraw has automatic viewport culling, reactive signals, and level-of-detail patterns. Custom shapes should use these systems rather than React state loops.
- The official performance guide warns against animating shape properties continuously because that causes repeated re-renders. For live tactical overlays, prefer CSS/SVG visual animation, a small fixed overlay layer, or tldraw `OverlayUtil` rather than mutating tldraw shape records every video frame.
- For zoom-dependent calculations, use `getEfficientZoomLevel()` instead of raw zoom level to reduce recalculation churn.
- If the app ever stores video/image assets in tldraw, use an asset store that serves lower-resolution variants when requested via asset context.

Security/licensing guidance:

- tldraw production deployments require a license key. The key is client-visible and domain-restricted, but production behavior depends on having the key configured.
- If TIKI enables user-dropped assets, restrict MIME types with `AssetUtil.configure`, enforce file-size limits before upload, and avoid accepting arbitrary SVG/HTML-like embeds unless sanitized and domain-allowlisted.
- Persisted tldraw snapshots should be treated as untrusted input when loaded from users or shared rooms. Use tldraw schema validation/migrations, but still gate external asset URLs and app-specific metadata.

Repo recommendation: because current overlays are SVG over video and tldraw is unused, either remove `tldraw` from runtime dependencies for launch or isolate a future chalkboard route behind dynamic import/client-only loading. Do not put tldraw on `/watch` until a concrete direct-manipulation workflow exists.

## ffmpeg.wasm 0.12.x Findings

The 0.12 API uses `new FFmpeg()`, `ffmpeg.load({ coreURL, wasmURL, workerURL? })`, `writeFile`, `exec`, `readFile`, `deleteFile`, and `terminate`. The installed type declarations confirm `exec(args, timeout?, { signal }?)`, `ffprobe`, AbortSignal support, and that `terminate()` kills ongoing calls and requires a later `load()`.

Official docs maintain separate single-thread (`@ffmpeg/core`) and multi-thread (`@ffmpeg/core-mt`) cores. The multi-thread path requires worker files and SharedArrayBuffer-compatible cross-origin isolation. Official examples use `toBlobURL()` to avoid CORS issues for CDN-hosted core assets. The docs also note the core download is large, around 31 MB in examples.

Performance caveat is severe: ffmpeg.wasm official performance docs show browser WASM transcoding is far slower than native FFmpeg, even with `core-mt`. That matches this repo's risk register: use it for short recap clips only, not long live-match processing.

Deployment/security recommendations for TIKI:

- Prefer single-thread `@ffmpeg/core` on mobile and Safari. Multi-thread `@ffmpeg/core-mt` should be desktop-only and gated by `window.crossOriginIsolated`.
- Avoid global COOP/COEP headers unless truly needed; cross-origin isolation can break third-party assets, auth/payment popups, and embeds. If multi-thread recap is needed, put it behind a dedicated route/subdomain with audited headers.
- Self-host `ffmpeg-core.js` and `ffmpeg-core.wasm` under `public/vendor/ffmpeg/` or a controlled CDN with immutable versioned paths. Avoid fetching execution-critical WASM from a mutable third-party CDN in production.
- Use `AbortController`, `exec` timeout, and `terminate()` for cancellation. Always `deleteFile()` inputs/outputs in ffmpeg's virtual FS after reading results.
- Revoke generated object URLs and bound clip duration/size. A sensible launch budget is short highlights only: 15-30 seconds, 720p or below, and a clear fallback when memory pressure or timeout occurs.
- Do not pass user-authored arbitrary ffmpeg commands. Use fixed argument templates for trim/transcode/mux operations.

Repo recommendation: do not implement recap export with ffmpeg.wasm until MediaRecorder MIME probing and clip size limits are in place. If recap export becomes demo-critical, prefer native MP4 recording when available and reserve ffmpeg.wasm for format fallback.

## Framer Motion 12.38.0 Findings

The app currently imports from `framer-motion`, which is compatible with the installed package. Official current docs are branded as Motion for React (`motion.dev`) and emphasize bundle-size control through `LazyMotion` and the lighter `m` component.

Optimization guidance relevant to current code:

- `motion` is convenient but not as tree-shakeable as `m` plus `LazyMotion`. The official docs say `domAnimation` covers animations, variants, exit, tap/hover/focus gestures; `domMax` adds drag/pan/layout.
- Current `/watch` overlays mostly animate opacity, path length, and small SVG elements. That should fit `domAnimation`; avoid `layout` unless specifically needed.
- Add a site-level `MotionConfig reducedMotion="user"` or route-level equivalent. Official docs say this disables transform and layout animations for users who prefer reduced motion while preserving non-motion values like opacity/background color.
- Keep motion node count bounded. The architecture budget says <=5 overlays and <=20 motion SVG nodes; preserve that. Avoid per-frame React state updates for animation.
- For the live video page, prefer CSS transitions or SVG attributes for simple fade/tint effects. Use Framer Motion only where exit/enter choreography materially improves the experience.

Repo recommendation: wrap animation-heavy client surfaces in `MotionConfig reducedMotion="user"` and consider a small `LazyMotion` wrapper for `/watch`, `/demo`, and `/recap`. If bundle size becomes a launch blocker, migrate `motion.*` to `m.*` in those routes.

## Canvas, Video Frame Capture, and Browser Media Findings

`requestVideoFrameCallback` is Baseline 2024 and intended for efficient operations when a new video frame is sent to the compositor. Its metadata includes `presentedFrames`, `mediaTime`, `processingDuration`, and dimensions; `presentedFrames` can be used to detect dropped/missed frames.

`getUserMedia` and `getDisplayMedia` have strict privacy/security rules:

- Both require secure contexts for normal deployment.
- `getUserMedia` requires user permission and can leave the returned promise pending if the user ignores the prompt.
- `getDisplayMedia` is not Baseline because it lacks support in some widely used browsers. It must be called from transient activation, such as a click handler.
- Chrome supports privacy controls such as `displaySurface`, `surfaceSwitching`, `selfBrowserSurface`, `monitorTypeSurfaces`, and `systemAudio`.

Canvas security:

- Drawing cross-origin image/video pixels without CORS taints the canvas; `getImageData`, `toBlob`, and `toDataURL` can then fail.
- TIKI's current camera stream is safe. Display capture streams are user-granted media streams, but any future direct `<video src="https://...">` sampling path must use CORS-enabled sources or avoid pixel reads.

Repo-specific observations:

- `src/lib/frame-sampler.ts` correctly reuses a caller-owned canvas and downscales to JPEG.
- `src/hooks/useSmartFrameSampler.ts` computes dHash on a tiny 9x8 canvas, then samples a 768px JPEG only when novel/active. This is aligned with the app's LLM-cost and battery goals.
- `src/hooks/useFrameSampler.ts` calls `requestVideoFrameCallback` but does not retain/cancel the callback id with `cancelVideoFrameCallback`. It uses a timeout loop for scheduling. If this hook becomes active again, store the rVFC id and cancel it on cleanup.
- `src/app/watch/page.tsx` duplicates frame capture in `getCurrentFrame` at 1024px/quality 0.8. This is reasonable for pause-and-ask, but should share a helper or explicit constants with `sampleFrame` to prevent drift.
- `useStreamSource` uses `getDisplayMedia` in direct click handlers via mode buttons, which satisfies transient activation. It sets `displaySurface: "browser"` and `audio: false`; consider adding `selfBrowserSurface: "exclude"`, `surfaceSwitching: "include"`, and possibly `monitorTypeSurfaces: "exclude"` for desktop privacy.

## Prioritized Recommendations

High priority:

- Pin `tldraw` exactly or remove it until used. With tldraw's non-semver release model, `^5.0.0` is avoidable risk for a demo app.
- Add reduced-motion support for current Framer Motion surfaces, especially `/watch`, where video plus moving overlays can be intense.
- Add explicit display-capture privacy options: `selfBrowserSurface: "exclude"`, `surfaceSwitching: "include"`, and desktop-only messaging for unsupported browsers.
- Keep ffmpeg.wasm single-thread by default and do not enable global COOP/COEP until there is a dedicated route or subdomain strategy.
- Add hard bounds before any ffmpeg integration: max clip duration, max input bytes, timeout, cancellation, FS cleanup, and object URL cleanup.

Medium priority:

- Consolidate frame capture constants and helpers so smart sampling and pause-and-ask use the same max-width/quality policy unless intentionally different.
- Use rVFC metadata to measure dropped frames and sampler pressure. Log or surface `presentedFrames` deltas and `processingDuration` in dev-only diagnostics.
- If tldraw is introduced, lazy-load it behind the specific route and pass a production license key through `NEXT_PUBLIC_TLDRAW_LICENSE_KEY`.
- For any future tldraw asset workflow, implement a `TLAssetStore` that validates MIME/size and serves resized image variants.
- Evaluate `LazyMotion` plus `m` for animation-heavy routes once the initial bundle is measured.

Lower priority:

- Consider OffscreenCanvas/`convertToBlob()` only after measuring current `canvas.toBlob` cost on iPhone. Current sampling rate is low enough that complexity may not pay off yet.
- Add a clear DRM/black-frame detection path for display capture, using a tiny sampled canvas and luminance/variance checks.
- Consider visual regression/performance checks for overlay node count and text overlap once the watch experience stabilizes.

## Known Issues and Watchpoints

- tldraw 5.0.0 is new as of May 6, 2026. Treat minor updates as migration work, not automatic patches.
- tldraw production licensing can block or watermark unexpected deployments if domains are not configured.
- ffmpeg.wasm has high startup cost, high memory use, and slow transcoding versus native FFmpeg. It is unsuitable for long-form processing in-browser.
- Multi-thread ffmpeg.wasm depends on SharedArrayBuffer and cross-origin isolation. This conflicts with many third-party web integrations.
- Browser capture APIs vary sharply by platform. iOS Safari remains the risk center for camera lifecycle, MediaRecorder behavior, display capture absence, and thermal/battery constraints.
- Canvas pixel reads fail once tainted. Future direct remote-video capture would need CORS cooperation.
- Framer Motion layout animations can be expensive on live video surfaces; avoid `layout` on `/watch` unless measured.

## Confidence

- High confidence: package versions, current source usage, tldraw release/licensing/performance guidance, ffmpeg.wasm API shape, rVFC/getUserMedia/getDisplayMedia security requirements.
- Medium confidence: exact production behavior of tldraw license enforcement across all deployment environments; ffmpeg.wasm memory limits on specific iOS devices; whether `LazyMotion` materially improves this app without bundle analysis.
- Lower confidence: current browser-specific quirks beyond official docs, because those shift quickly and should be verified with device testing before launch.

## Suggested Verification Before Implementation

- Run `pnpm build` with bundle analyzer or Next build stats before and after any Motion/tldraw changes.
- Device-test `/watch` on iPhone Safari, Android Chrome, desktop Chrome, desktop Safari, and Firefox.
- For capture, test camera permission denial, ignored prompts, track `ended`, page background/resume, and display capture unsupported paths.
- For ffmpeg, test 10s, 30s, and 60s clips on a mid-tier iPhone and desktop Chrome before committing to in-browser recap export.
