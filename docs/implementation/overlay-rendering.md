# Canvas Overlay Stack for TIKI

**Deep-context research dossier — May 2026**
**Use case:** Render smooth, beautiful arrows + polygonal zones + player markers on top of a live video feed (1080p underneath) at 30–60 fps on iPhone Safari and Android Chrome. ~3 overlays simultaneous, ~3-second life cycle each (enter → trace path → label types in → fade out). Anthropic-grade animation polish.

---

## TL;DR — Recommended Stack

**Primary:** **SVG + Framer Motion (motion/react)** for arrows, zones, and labels, layered as an absolutely-positioned `<svg>` over the video, with Web Audio API tap-ins for audio-reactive pulses. Falls back gracefully, hits the compositor thread for the bulk of animation work, and gives us crisp text + free retina scaling.

**Why not the alternatives:**
- **Konva / react-konva:** Great DX, but Canvas 2D shapes are C-tier (paint per frame), and react-konva drags React reconciler + scheduler into the bundle (~150 KB gz + Konva). Worth it only if we need ~100+ shapes; we have ~3–10.
- **PixiJS v8 + @pixi/react:** Beats Konva on Safari for high shape counts, but WebGL init cost is wasted on 3 overlays. And iPhone 12 Safari has a documented WebGL throttling history (iOS 15+ dropped 60→30 fps after the GPU Process: Canvas Rendering experiment).
- **R3F / Three.js:** Pure overkill. ~155 KB gz of three.js for 2D vector overlays is malpractice.
- **CanvasKit / Skia WASM:** 1.1–1.5 MB gzipped WASM binary just to load. Beautiful renderer, wrong tool — startup cost kills the "tap a play, see overlay in 200 ms" moment.
- **HTML/CSS transforms:** Fine for player markers (just `<div>` + transform), but you can't draw a curved arrow with stroke-dasharray draw-on in pure CSS without an SVG.
- **Raw 2D canvas + rAF:** Lowest overhead, but we'd reimplement Framer Motion's spring/stagger primitives by hand. Reserve for fallback if SVG path animations stutter on a specific device.

The **secondary tier** is `<canvas>` with `requestVideoFrameCallback` for anything that must lock 1:1 with video frame time (e.g., a player marker that has to track a tracked object pixel-perfectly). SVG handles everything else.

---

## 1. Library Comparison Matrix

| Library | Bundle (gz) | Mobile Safari fps (3-10 shapes) | Animation primitives | Text quality | Gesture support | Verdict for TIKI |
|---|---|---|---|---|---|---|
| **SVG + Framer Motion** | ~22 KB (motion/react v12) | 60 fps trivially (compositor for transform/opacity, paint only on `d`/`pathLength`) | Tween, spring, stagger, AnimatePresence exit, variants | Native browser text — kerning, hinting, retina free | Pointer Events on each `<path>`, full event delegation | **Primary pick** |
| **Konva + react-konva** | ~150 KB (Konva 75 + react-konva + scheduler/reconciler) | ~60 fps for <100 shapes; Safari runs ~20% slower than PixiJS at higher counts | Konva.Tween, Konva.Animation (no spring), manual stagger | `fillText` — must set `textRendering="optimizeLegibility"`; needs DPR scaling or it's blurry | Built-in drag/drop, listening flag for perf | Overkill |
| **PixiJS v8 + @pixi/react** | ~120 KB Pixi + ~10 KB pixi-react | Best raw shape throughput; v8 ticker skips redraw if scene unchanged | Ticker-based; no built-in spring; works with GSAP | Bitmap text or HTML overlay — Pixi text needs MSDF/SDF for crisp retina | Pixi Federated Events | Wrong tool for 3 overlays |
| **R3F / three.js** | ~160 KB (three + R3F) | Same WebGL costs as Pixi; on iPhone 12 Safari, WebGL instanced draws have a known [WebKit bug 218949](https://bugs.webkit.org/show_bug.cgi?id=218949) | drei animations, Theatre.js | HTML labels in 3D space via `drei/Html` | Pointer events via raycaster | Overkill |
| **Raw 2D canvas + rAF** | 0 KB | Limited by Canvas 2D paint cost (C-tier) | DIY — write your own easing/spring | `fillText`, manual DPR scale | DIY hit testing | Fallback only |
| **CanvasKit (Skia WASM)** | ~1.1–1.5 MB WASM | Excellent for complex scenes; ~260 ms drawImage on Safari 17 (vs 200 ms Canvas 2D — slower for simple cases) | Skia paints + matrix transforms; no built-in spring | Best-in-class — Skia ports system font rendering | DIY | Wrong scale of project |
| **HTML/CSS + Framer Motion** | ~22 KB | 60 fps for translate/opacity — S-tier | Tween, spring, stagger, layout animations | Native | Pointer events | Use for player markers |

**Sources:** [PixiJS vs Konva on Safari, 24 fps vs 19 fps at 8K boxes](https://aircada.com/blog/pixijs-vs-konva), [Fabric vs Konva vs PixiJS 2026 download stats](https://www.pkgpulse.com/blog/fabricjs-vs-konva-vs-pixijs-canvas-2d-graphics-libraries-2026), [Konva pixelRatio + perf tips](https://konvajs.org/docs/performance/All_Performance_Tips.html), [Motion performance tier list](https://motion.dev/magazine/web-animation-performance-tier-list), [CanvasKit binary size](https://skia.org/docs/user/modules/canvaskit/), [iPhone 12 WebGL bug 218949](https://bugs.webkit.org/show_bug.cgi?id=218949), [WebGL performance regression iOS 15+](https://discussions.unity.com/t/unity-webgl-poor-rendering-performance-on-ios-16-x-safari/908889).

---

## 2. Recommended Pattern for TIKI

The TIKI overlay life cycle (arrow appears → curve fills → label types in → fade out, ~3 sec, ~3 simultaneous) maps cleanly onto:

1. **An absolutely-positioned `<svg>`** with `viewBox` sized to the video's intrinsic dimensions (e.g., `0 0 1920 1080`). `preserveAspectRatio="xMidYMid slice"` so it letterboxes the same way as the video.
2. **`<motion.path>`** per arrow / zone, animating `pathLength` from 0 → 1 (Framer Motion translates that into `stroke-dasharray` + `stroke-dashoffset` for you).
3. **`<motion.div>` for labels**, absolutely positioned in screen coordinates derived from the SVG `getCTM()` (or computed from the bounding-box of the underlying path). Text typing via `staggerChildren` over per-character spans.
4. **`<AnimatePresence>`** wrapping the whole overlay group so the 3-second exit fade is declarative.
5. **A `usePrefersReducedMotion` hook** that short-circuits all animations to `duration: 0` and just sets the final state.

Why SVG-over-video over compositing the overlay into the video stream: latency. We draw the overlay the frame Gemini's hint arrives, not after a re-encode. Also: text stays selectable and screen-readable.

---

## 3. Three Motion Patterns

### 3.1 Arrow Draw-On

The arrow traces its path tip-first, then a glow pulses once, then fades.

```tsx
import { motion, AnimatePresence } from "motion/react";

export function AnimatedArrow({ d, color = "#FFD400", visible }: Props) {
  const reduced = usePrefersReducedMotion();
  return (
    <AnimatePresence>
      {visible && (
        <motion.g initial="hidden" animate="visible" exit="exit">
          {/* Glow under-layer for high contrast over video */}
          <motion.path
            d={d}
            stroke={color}
            strokeWidth={10}
            fill="none"
            strokeLinecap="round"
            style={{ filter: "blur(6px)", opacity: 0.55 }}
            variants={{
              hidden: { pathLength: 0 },
              visible: {
                pathLength: 1,
                transition: { duration: reduced ? 0 : 0.6, ease: [0.65, 0, 0.35, 1] },
              },
              exit: { opacity: 0, transition: { duration: 0.4 } },
            }}
          />
          {/* Crisp top stroke */}
          <motion.path
            d={d}
            stroke={color}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            variants={{
              hidden: { pathLength: 0 },
              visible: {
                pathLength: 1,
                transition: { duration: reduced ? 0 : 0.6, ease: [0.65, 0, 0.35, 1] },
              },
              exit: { opacity: 0, transition: { duration: 0.4 } },
            }}
          />
          {/* Arrowhead — separate path that pops in after the tip lands */}
          <motion.path
            d={arrowheadD(d)}
            fill={color}
            variants={{
              hidden: { scale: 0, opacity: 0 },
              visible: {
                scale: 1,
                opacity: 1,
                transition: { delay: reduced ? 0 : 0.55, type: "spring", stiffness: 400, damping: 18 },
              },
              exit: { opacity: 0 },
            }}
            style={{ transformOrigin: tipPoint(d), transformBox: "fill-box" }}
          />
        </motion.g>
      )}
    </AnimatePresence>
  );
}
```

Key polish moves:
- **Two-layer stroke** (blur glow + crisp top) gives the "neon on dark video" Anthropic look without canvas filters that crater iPhone 12 fps.
- **Cubic-bezier `[0.65, 0, 0.35, 1]`** is the Material "emphasized" curve — slower start, fast middle, soft land. Reads as confident, not jittery.
- **Arrowhead is a separate motion node** with a spring; the tip "snaps" into place after the line draws.
- **`pathLength`-driven** so it works for any path the agent serializes — no per-frame canvas redraws.

Source: [Motion SVG animation docs (pathLength / pathSpacing / pathOffset)](https://motion.dev/docs/react-svg-animation), [Animating SVG paths with Framer Motion](https://blog.noelcserepy.com/how-to-animate-svg-paths-with-framer-motion).

### 3.2 Zone Fill-In

A polygonal zone that wipes in with a sweeping mask, then breathes.

```tsx
export function AnimatedZone({ points, label, visible }: Props) {
  const reduced = usePrefersReducedMotion();
  const id = useId();
  return (
    <AnimatePresence>
      {visible && (
        <motion.g>
          <defs>
            <linearGradient id={`zoneGrad-${id}`} x1="0" y1="0" x2="1" y2="0">
              <motion.stop
                offset="0"
                stopColor="#22D3EE"
                stopOpacity="0.45"
                animate={{ stopOpacity: [0.45, 0.7, 0.45] }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              />
              <stop offset="1" stopColor="#22D3EE" stopOpacity="0.05" />
            </linearGradient>
            <clipPath id={`zoneClip-${id}`}>
              <motion.rect
                x="0" y="0" height="1080"
                initial={{ width: 0 }}
                animate={{ width: 1920 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
              />
            </clipPath>
          </defs>
          <motion.polygon
            points={points}
            fill={`url(#zoneGrad-${id})`}
            stroke="#22D3EE"
            strokeWidth={2}
            clipPath={`url(#zoneClip-${id})`}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          />
        </motion.g>
      )}
    </AnimatePresence>
  );
}
```

Polish:
- **Wipe-in via animated clipPath** — feels like a broadcaster's lower-third reveal.
- **Breathing stop opacity** is the "audio-reactive pulse" hook: replace the keyframe array with a live amplitude value pulled from a `useAudioAmplitude()` hook (see §4).
- **Easing `[0.22, 1, 0.36, 1]`** is "easeOutExpo" — fast start, soft end. Best for reveals.

### 3.3 Player Marker Float

A dot with a label that hovers above a tracked player, with parallax-y float so it doesn't look pasted on.

```tsx
export function PlayerMarker({ x, y, label, visible }: Props) {
  const reduced = usePrefersReducedMotion();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="absolute pointer-events-none"
          style={{ left: 0, top: 0 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            animate={{
              x,
              y,
              translateY: reduced ? 0 : [0, -4, 0],
            }}
            transition={{
              x: { type: "spring", stiffness: 220, damping: 28 },
              y: { type: "spring", stiffness: 220, damping: 28 },
              translateY: { duration: 2.2, repeat: Infinity, ease: "easeInOut" },
            }}
            style={{
              filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.55))",
              willChange: "transform",
            }}
          >
            <div className="w-3 h-3 rounded-full bg-yellow-400 ring-2 ring-white/80" />
            <div className="mt-1 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur text-white text-xs font-medium">
              {label}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

Polish:
- **Pure CSS transforms** = S-tier compositor work. 60 fps even with 20 markers on iPhone 12.
- **Spring on position, repeating tween on translateY** = idle float that doesn't look mechanical.
- **`drop-shadow` filter** beats `box-shadow` because it follows the dot's transparency. Cheaper than canvas shadow.
- **`willChange: 'transform'`** promotes to its own layer — but only set it while the marker is on-screen (don't leak layers).

---

## 4. Anthropic-Grade Animation Polish Moves

| Move | Implementation | Cost |
|---|---|---|
| **Staggered reveal w/ cubic-bezier** | `staggerChildren: 0.08` on parent variants; ease `[0.65, 0, 0.35, 1]` | Free |
| **Drop-shadow + glow for video contrast** | Double-pass: blurred under-stroke at 0.5 opacity + crisp top-stroke. CSS `filter: drop-shadow(...)` on labels. | 1 extra paint per overlay (cheap at our shape count) |
| **Motion blur on arrow tips** | Apply `<filter><feGaussianBlur stdDeviation="0 2" /></filter>` on the arrowhead during the spring's first 100 ms only, then remove. Permanent SVG filters are expensive — temporary is fine. | Low if scoped |
| **Audio-reactive pulse** | `AnalyserNode` from Web Audio API → `getByteFrequencyData()` → expose RMS as a MotionValue → drive `scale` or `stopOpacity` | One rAF loop, ~0.1 ms/frame |
| **Drawing-on trace** | `motion.path` with `pathLength: 0 → 1`. For ribbon-style arrows (curving width), use two paths with offset `pathOffset`. | Stroke repaint (C-tier) but only one path → cheap |
| **Wipe-out transitions** | Reverse the clipPath rect or animate `pathLength: 1 → 0` on exit. Pair with `opacity: 1 → 0` in last 200 ms. | Free |
| **Letter-by-letter label** | Wrap each grapheme in `<motion.span>`, parent uses `staggerChildren: 0.025`. Use `Intl.Segmenter` for emoji/grapheme safety. | DOM-heavy for long strings — keep labels <40 chars |

Web Audio amplitude hook sketch:

```tsx
export function useAudioAmplitude(audioEl: HTMLAudioElement | null) {
  const amp = useMotionValue(0);
  useEffect(() => {
    if (!audioEl) return;
    const ctx = new AudioContext();
    const src = ctx.createMediaElementSource(audioEl);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const tick = () => {
      analyser.getByteFrequencyData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      amp.set(Math.sqrt(sum / buf.length) / 255);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); ctx.close(); };
  }, [audioEl, amp]);
  return amp;
}
```

Source: [Codrops audio-reactive visualizer](https://tympanus.net/codrops/2025/06/18/coding-a-3d-audio-visualizer-with-three-js-gsap-web-audio-api/), [MDN Web Audio API visualizations](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Visualizations_with_Web_Audio_API).

---

## 5. Performance Budget

**Target hardware:** iPhone 12 (A14, iOS 17+) and Pixel 6a-class Android (mid-tier 2023+). Video underneath: 1080p H.264 at 30 fps (the broadcast standard for the sources we capture).

| Resource | Budget | Notes |
|---|---|---|
| **Total active overlays** | ≤ 5 simultaneously | TIKI spec says ~3; cap at 5 for headroom |
| **SVG paths in DOM** | ≤ 20 motion nodes | Each `<motion.path>` = ~0.1 ms/frame at idle |
| **`filter: drop-shadow` users** | ≤ 6 elements on-screen | Drop-shadow on container, not on every child |
| **SVG `<filter>` use** | Avoid; temporary <100 ms only | iOS Safari is slow on `feGaussianBlur` over large bounds |
| **Paint-cost properties animating** | ≤ 2 simultaneously (`d`, `pathLength`, `stroke-dasharray`) | Beyond this, switch to canvas |
| **Frame budget on iPhone 12** | 16.6 ms/frame at 60 fps; 33.3 ms at 30 fps | Match video frame rate (30 fps) — no benefit going higher |
| **Bundle add for overlay stack** | ≤ 35 KB gz | motion/react (~22 KB) + our overlay code (~10 KB) |
| **Web Audio analyser** | 1 instance, fftSize 256 | ~0.1 ms/frame |

**Frame strategy:** Use `requestVideoFrameCallback()` for any overlay that must align with a specific video frame (player tracking). Use plain `requestAnimationFrame` (driven by Framer Motion) for everything else. `rVFC` runs at `min(videoFps, displayFps)` — so on a 30 fps video on a 120 Hz iPhone, callbacks fire 30×/sec, not 120×/sec. Free 4× CPU savings vs naïve rAF.

**Don't:** animate `width`, `height`, `top`, `left`, `stroke-width`, `fill` (string), or filter parameters per-frame. All of those are paint or layout (C/D-tier).

**Do:** animate `transform`, `opacity`, `pathLength`, and SVG attribute *targets* that Framer Motion batches.

Sources: [Motion performance tier list](https://motion.dev/magazine/web-animation-performance-tier-list), [requestVideoFrameCallback on MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback), [WebGL on iOS 15+ regression](https://discussions.unity.com/t/unity-webgl-poor-rendering-performance-on-ios-16-x-safari/908889).

---

## 6. Accessibility Checklist

- [ ] **Reduced motion:** Implement `usePrefersReducedMotion()`. When true, set animation `duration: 0` and skip looping animations entirely. Hook pattern from [Josh Comeau](https://www.joshwcomeau.com/react/prefers-reduced-motion/).
- [ ] **Pause control for >5s animations:** WCAG 2.3.3 requires a way to stop motion that runs >5 seconds (player marker float qualifies). Provide an "overlays" toggle in settings.
- [ ] **SVG screen reader semantics:** Each overlay `<svg>` gets `role="img"`, with `<title>` + `<desc>` children referenced by `aria-labelledby`. Example: `<title>Arrow showing pass route from #10 to #7</title>`.
- [ ] **Decorative SVGs hidden:** Background grid lines or glow halos get `aria-hidden="true"`.
- [ ] **Label contrast:** Text on labels needs ≥ 4.5:1 against the worst-case video background. Use semi-opaque black behind text (`bg-black/70`) rather than relying on the video pixel underneath.
- [ ] **Focus management:** When a PauseAndAsk modal opens over the overlay, trap focus inside the modal. Overlays should be `aria-hidden="true"` while modal is open.
- [ ] **Live region for narration:** Wrap a hidden `<div aria-live="polite">` that mirrors current overlay label text so users using screen readers hear "Pass route from striker to winger" when the agent describes it aloud.
- [ ] **Voice playback transcript:** The TIKI audio narration must have a synchronized transcript track for deaf/HoH users.

Sources: [Implementing accessible SVG](https://www.a11y-collective.com/blog/svg-accessibility/), [WCAG 2.3.3 animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), [prefers-reduced-motion MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion).

---

## 7. Edge Cases

### Device rotation while overlay is active
- On iOS Safari, `window.resize` fires *before* the viewport swaps width/height. Use the `orientationchange` + `setTimeout(..., 100)` pattern, or better: listen to `visualViewport.addEventListener('resize', ...)`.
- Re-derive the SVG `viewBox` from the video's `videoWidth`/`videoHeight` (these are intrinsic, rotation-independent). Don't re-derive overlay coordinates — they live in video-space.
- Mark active overlays as "stale" during rotation and re-anchor when the video element's `getBoundingClientRect()` settles for 200 ms.

Source: [Babylon.js iOS resize discussion](https://forum.babylonjs.com/t/device-orientation-and-scene-window-resize-on-ios-safari/20020).

### Video bezel detection (the phone sees the TV's edge)
- When TIKI is pointed at a real TV and the camera frames the bezel, the analysis model may produce coordinates outside the play area. **Crop, don't ignore:** run a one-time bezel-detect pass (e.g., Hough lines or a tiny segmentation model) when the user taps "calibrate," store the cropped quad, and reproject overlay coordinates through that quad's homography before drawing.
- If calibration is skipped, overlay-clip the SVG `viewBox` to a conservative inset (e.g., 5% margin on each side) so we never draw arrows pointing at the TV stand.

### High DPI + retina rendering
- **SVG is free here** — vector, renders at native DPR with no extra work.
- For our fallback canvas, set `canvas.width = cssWidth * devicePixelRatio` and `ctx.scale(dpr, dpr)`. On retina iPads/iPhones, dpr is 2 or 3.
- **Konva trap:** `Konva.pixelRatio = 1` is a perf escape hatch but produces blurry strokes — don't enable unless we measure a real fps regression. ([Konva FAQ](https://konvajs.org/docs/faq.html))

Source: [High DPI canvas web.dev](https://web.dev/articles/canvas-hidipi).

### Z-stacking with PauseAndAsk modal
- The overlay SVG should live at `z-index: 20` over the video at `z-index: 10`.
- PauseAndAsk modal must establish its own stacking context (`position: fixed`, `z-index: 100`, or use a React Portal to `document.body`).
- **Trap:** if the modal's parent has `transform`, `filter`, `opacity < 1`, or `will-change`, the modal is locked inside that parent's stacking context. Always portal the modal to body to avoid this. ([CSS-Tricks stacking contexts](https://css-tricks.com/almanac/properties/z/z-index/), [Playful Programming on stacking](https://playfulprogramming.com/posts/css-stacking-context/))
- When modal opens, set `aria-hidden="true"` on the overlay SVG container so screen readers don't dual-narrate.

---

## 8. Risk Register

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| R1 | iPhone 12 Safari throttles SVG `pathLength` animation under thermal load | Med | Detect dropped frames via `performance.now()` deltas in rAF; fall back to instant-reveal + opacity fade |
| R2 | Letter-by-letter typing creates 40+ DOM nodes per label, regresses scroll/touch jank | Med | Cap label length at 40 chars; for longer text, fade in whole label as a single node |
| R3 | `filter: drop-shadow` on the overlay group pushes a new compositor layer; multiple overlapping shadows blow GPU memory on mid-Android | High | Apply drop-shadow on individual labels only, not on the wrapping SVG. Test on Pixel 6a baseline. |
| R4 | `feGaussianBlur` for arrow glow runs slowly on iOS Safari for large bounds | Med | Use CSS `filter: blur(6px)` on a duplicated stroke path instead of SVG filter; or pre-render the glow as a static SVG with a soft gradient. |
| R5 | Web Audio AnalyserNode can't be attached if the audio is from a cross-origin source without CORS | High | Self-host narration audio with proper CORS, or use a synthesized envelope from the TTS service timing data instead of analysing the waveform. |
| R6 | `requestVideoFrameCallback` not fully supported on iOS Safari < 16 | Low (declining user base in 2026) | Feature-detect and fall back to plain rAF, with a slightly degraded sync experience |
| R7 | SVG path `d` strings from the agent may include numeric precision artifacts (e.g., `1.0000000001`) that cause Safari pathLength quirks | Low | Round all coordinates to 2 decimals server-side; emit unit-less stroke-dasharray. See [Motion issue 3301](https://github.com/motiondivision/motion/issues/3301). |
| R8 | Device rotation mid-overlay causes overlays to anchor to wrong screen position for 1–2 frames | Low | Tag rotation as a "blackout" state, fade overlays out for the duration, fade back in once layout stabilizes |
| R9 | PauseAndAsk modal stacking context buried inside a Framer Motion `layout` parent (which applies `transform`) | Med | Portal the modal to `document.body`; lint rule against modals nested inside `motion.div` with `layout` |
| R10 | Bundle drift — someone reaches for `react-konva` for a future feature and we silently absorb 150 KB | Low | Add bundlesize check in CI with a 40 KB cap on `apps/web/src/overlay/*` |

---

## Closing — Why SVG Won

This use case sits in a sweet spot most teams miss: it's *graphical enough to want a canvas library* but *too few shapes to benefit from one*. Three to five animated SVG nodes is exactly where browser-native rendering wins on every axis — bundle, dev speed, accessibility, retina sharpness, screen-reader compatibility, and (counter-intuitively) frame rate, because we get compositor-thread transforms and zero WebGL init cost.

The trap to avoid is reaching for the most-powerful tool. Konva and Pixi are excellent when we need 100+ shapes; CanvasKit is excellent when we're shipping a Figma. For TIKI, the polish ceiling lives in *easing curves and choreography*, not raw shape throughput — and Framer Motion is the best tool we have for that.

---

## Sources

- [Konva.js Performance Tips](https://konvajs.org/docs/performance/All_Performance_Tips.html)
- [Konva.js FAQ — devicePixelRatio](https://konvajs.org/docs/faq.html)
- [PixiJS vs Konva — Aircada benchmark](https://aircada.com/blog/pixijs-vs-konva)
- [Fabric.js vs Konva vs PixiJS 2026 — PkgPulse](https://www.pkgpulse.com/blog/fabricjs-vs-konva-vs-pixijs-canvas-2d-graphics-libraries-2026)
- [PixiJS React v8 launch](https://pixijs.com/blog/pixi-react-v8-live)
- [PixiJS v8 launch](https://pixijs.com/blog/pixi-v8-launches)
- [CanvasKit — Skia + WebAssembly](https://skia.org/docs/user/modules/canvaskit/)
- [Flutter web renderers (CanvasKit vs SkWasm size)](https://docs.flutter.dev/platform-integration/web/renderers)
- [React Three Fiber — Reducing bundle size](https://r3f.netlify.app/docs/recipes/reducing-bundle-size/)
- [React Three Fiber — Scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance)
- [Motion (Framer Motion) — SVG animation docs](https://motion.dev/docs/react-svg-animation)
- [Motion — AnimatePresence](https://motion.dev/docs/react-animate-presence)
- [Motion — Web animation performance tier list](https://motion.dev/magazine/web-animation-performance-tier-list)
- [Animating SVG paths with Framer Motion — Noël Cserépy](https://blog.noelcserepy.com/how-to-animate-svg-paths-with-framer-motion)
- [Framer Motion typewriter animation](https://blog.noelcserepy.com/how-i-created-a-typing-text-animation-with-framer-motion)
- [Motion issue 3301 — Safari pathLength bug](https://github.com/motiondivision/motion/issues/3301)
- [MDN — requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)
- [MDN — devicePixelRatio](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)
- [MDN — CanvasRenderingContext2D.textRendering](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/textRendering)
- [MDN — prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
- [MDN — Web Audio API visualizations](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Visualizations_with_Web_Audio_API)
- [web.dev — High DPI canvas](https://web.dev/articles/canvas-hidipi)
- [web.dev — requestVideoFrameCallback](https://web.dev/articles/requestvideoframecallback-rvfc)
- [Josh Comeau — usePrefersReducedMotion](https://www.joshwcomeau.com/react/prefers-reduced-motion/)
- [WCAG 2.3.3 — Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- [Pope Tech — Accessible animation 2025](https://blog.pope.tech/2025/12/08/design-accessible-animation-and-movement/)
- [A11Y Collective — Accessible SVG](https://www.a11y-collective.com/blog/svg-accessibility/)
- [CanIUse — OffscreenCanvas (iOS Safari 16.5+)](https://caniuse.com/offscreencanvas)
- [WebKit bug 218949 — iPhone 12 WebGL instanced draws slow](https://bugs.webkit.org/show_bug.cgi?id=218949)
- [WebKit bug 230749 — Safari 15 WebGL regression](https://bugs.webkit.org/show_bug.cgi?id=230749)
- [Unity discussions — iOS Safari WebGL perf](https://discussions.unity.com/t/unity-webgl-poor-rendering-performance-on-ios-16-x-safari/908889)
- [Babylon.js forum — iOS Safari orientation resize](https://forum.babylonjs.com/t/device-orientation-and-scene-window-resize-on-ios-safari/20020)
- [Codrops — 3D audio visualizer with Three.js + Web Audio](https://tympanus.net/codrops/2025/06/18/coding-a-3d-audio-visualizer-with-three-js-gsap-web-audio-api/)
- [CSS-Tricks — prefers-reduced-motion](https://css-tricks.com/almanac/rules/m/media/prefers-reduced-motion/)
- [Playful Programming — CSS stacking contexts](https://playfulprogramming.com/posts/css-stacking-context/)
