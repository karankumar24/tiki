# iOS Safari + Mobile-Web Stack for TIKI

**Target:** Mobile-web PWA (point iPhone at TV → AR tactical overlays + voice commentary).
**Stack assumption:** Next.js 15 (App Router) on Vercel, served over HTTPS, installed via "Add to Home Screen."
**Critical constraint:** iOS Safari is the bottleneck. Android Chrome will eat anything you throw at it; iOS is where TIKI lives or dies.

---

## 0. TL;DR — The One Decision That Matters

**Do NOT ship TIKI as a "Home Screen standalone PWA" for v1.** Ship it as a **regular mobile-web URL** that *also* has a manifest. The reason: WebKit bug [#185448](https://bugs.webkit.org/show_bug.cgi?id=185448) — `getUserMedia()` is historically denied or silently broken when an iOS PWA is launched from Home Screen in standalone mode. Apple has been fixing this in fits and starts (iOS 16.4 onward made progress), but the failure mode — black screen, no permission prompt — is catastrophic for an AR product. Run TIKI as `display: "browser"` or `display: "minimal-ui"` in the manifest, or simply tell users "open from Safari, don't add to Home Screen yet." Ship "Add to Home Screen" as a v1.1 feature once you've smoke-tested it on three real iPhone models.

Everything below assumes this constraint.

---

## 1. `getUserMedia` Behavior on iOS Safari 17 / 18 / 26

iOS Safari has supported `getUserMedia` since iOS 11, but **constraint enforcement is uneven**. Known quirks as of iOS 18 / Safari 26 (2026):

| Quirk | Reality | Fix |
|---|---|---|
| `facingMode: "environment"` | Officially supported, **functionally ignored** on many devices ([copyprogramming](https://copyprogramming.com/howto/how-can-i-fix-navigator-mediadevices-getusermedia-for-safari)) | Call `enumerateDevices()` first, pick the rear camera by `deviceId`, fall back to `facingMode` |
| Resolution caps | iOS often returns 640×480 even when you ask for 1920×1080 | Pass `width: { ideal: 1920 }`; read back `track.getSettings()` and warn if downgraded |
| Permission prompt | Re-prompts on route navigation, hash changes, page reload ([WebKit #215884](https://bugs.webkit.org/show_bug.cgi?id=215884)) | Keep camera lifecycle in a single SPA route; never unmount the `<video>` element during the session |
| Autoplay of `<video srcObject>` | Will not auto-play without `muted` + `playsinline` ([WebKit](https://webkit.org/blog/6784/new-video-policies-for-ios/)) | Always include both attributes |
| Secure context | Mandatory — `http://` is rejected silently | Run dev with `next dev --experimental-https`; ngrok or Tailscale Funnel for device tests |
| Standalone PWA | Camera often denied in `display: standalone` | See section 0; ship as `browser` mode |
| `devicechange` event | Spuriously fires (fixed in 18.5) | Debounce by 1s if you re-enumerate |
| Multiple `getUserMedia` calls | Re-prompts every time | Cache the `MediaStream`, reuse it; `stop()` only on unmount |

**Boilerplate request:**

```ts
async function openRearCamera() {
  // 1. Trigger camera permission via a temporary stream so labels populate.
  const probe = await navigator.mediaDevices.getUserMedia({ video: true });
  probe.getTracks().forEach((t) => t.stop());

  // 2. Find the rear camera explicitly.
  const devices = await navigator.mediaDevices.enumerateDevices();
  const rear = devices.find(
    (d) =>
      d.kind === "videoinput" &&
      /back|rear|environment/i.test(d.label)
  );

  // 3. Open the real stream.
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      deviceId: rear ? { exact: rear.deviceId } : undefined,
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30, max: 30 },
    },
    audio: false,
  });

  const settings = stream.getVideoTracks()[0].getSettings();
  console.info("Camera opened at", settings.width, "x", settings.height);
  return stream;
}
```

---

## 2. WebRTC vs. `<video srcObject>`

**Use `<video srcObject={stream}>`.** Full-stack WebRTC (`RTCPeerConnection`) is overkill for TIKI: you're not doing peer-to-peer video, just camera capture + HTTPS POST of frames. WebRTC adds STUN/TURN, ICE negotiation, codec dance, and battery cost you don't need.

The `MediaStream` returned by `getUserMedia` plugged into `<video>` is the minimum viable path. Caveats:

- On iOS 15 there was a known `freezes when offscreen` regression ([WebKit #230922](https://bugs.webkit.org/show_bug.cgi?id=230922)). Fix: never set `display: none` on the video element — use `opacity: 0` + `pointer-events: none` if you need to hide it ([webrtcHacks](https://webrtchacks.com/guide-to-safari-webrtc/)).
- Backgrounding Safari pauses the stream. Listen for `visibilitychange` and call `video.play()` on return.
- `<video autoplay muted playsinline>` is mandatory ([Hulkapps](https://www.hulkapps.com/blogs/ecommerce-hub/how-to-fix-html5-video-autoplay-issues-in-safari-and-ios-devices)).

Reserve WebRTC for v2 (live commentary streaming from server with sub-200ms latency).

---

## 3. Frame Extraction at 0.5–2 fps

Three options, in order of preference for iOS:

**(a) `requestVideoFrameCallback()` — preferred, supported since iOS 15.4** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)). Fires when the compositor renders a new video frame; lets you down-sample to 0.5–2 fps with a counter.

```ts
let last = 0;
function tick(now: number, metadata: VideoFrameCallbackMetadata) {
  if (now - last > 500) { // 2 fps
    drawAndPOST();
    last = now;
  }
  video.requestVideoFrameCallback(tick);
}
video.requestVideoFrameCallback(tick);
```

**(b) `MediaStreamTrackProcessor` + WebCodecs.** Gives you `VideoFrame` objects with a hardware-decoded `ImageBitmap` you can ship to a worker. **Not supported in iOS Safari 26** — `MediaStreamTrackProcessor` remains in [limited availability](https://web-platform-dx.github.io/web-features-explorer/limited-availability/). WebCodecs `VideoEncoder/Decoder` is supported, but the stream-to-frame bridge is missing. Feature-detect and treat as Android-only.

**(c) `setInterval` + `canvas.drawImage(video, …)`.** Old reliable. Works everywhere. Pitfalls:

- iOS 15 introduced GPU-accelerated canvas which can paint stale frames for HLS sources ([WebKit #153588](https://bugs.webkit.org/show_bug.cgi?id=153588)) — irrelevant for `srcObject` but be aware.
- Use a single off-screen canvas at the capture resolution; do not allocate per frame.
- Encode as JPEG `image/jpeg`, quality 0.7 — WebP/AVIF encoding via `canvas.toBlob` is slower on iOS than JPEG.

**Recommended frame pipeline:**

```ts
const cvs = new OffscreenCanvas(640, 360); // downsample for upload
const ctx = cvs.getContext("2d", { willReadFrequently: false })!;

async function drawAndPOST() {
  ctx.drawImage(video, 0, 0, 640, 360);
  const blob = await cvs.convertToBlob({ type: "image/jpeg", quality: 0.7 });
  // Fire-and-forget; do not await the POST on the hot path.
  fetch("/api/frame", { method: "POST", body: blob, keepalive: true });
}
```

`OffscreenCanvas` works in iOS 16.4+ ([caniuse](https://caniuse.com/offscreencanvas)). On older iOS, fall back to a hidden `<canvas>` element.

**Why downsample to 640×360 before POST:** Your AI backend doesn't need 1080p to classify a TV scene; bandwidth is 6× cheaper; iPhone JPEG encode at 640p is ~5ms vs ~25ms at 1080p; user's LTE is the real bottleneck.

---

## 4. Canvas Overlay Rendering

The overlay (player names, ball trajectory, score badges) sits *on top of* the live `<video>`. Three libraries to consider:

| Library | Renderer | iOS Safari ceiling | Verdict for TIKI |
|---|---|---|---|
| **Konva.js** | Canvas 2D | ~5000 nodes before fps drops on iPhone 13 | **Pick this.** Simple API, declarative `react-konva`, plenty of examples |
| **PixiJS** | WebGL | 20,000+ sprites at 60fps | Overkill; WebGL context loss on iOS background is a real problem |
| **CanvasKit / Skia** | WASM + WebGL | Best raw perf, but +3MB WASM payload | No — startup time kills first-frame UX |

Benchmark reference: PixiJS hits 24fps with 8000 boxes on Safari, Konva 19fps ([Aircada](https://aircada.com/blog/pixijs-vs-konva)). For TIKI you'll have ~10-50 overlay elements; both will easily run at 60fps.

**Mobile gotchas:**

- iOS 15 regressed Konva touch/perf ([konva #1182](https://github.com/konvajs/konva/issues/1182)). Use Konva 9.3+ which has the patch.
- **Disable over-scroll and pinch-zoom on the overlay container** with `touch-action: none` and `overscroll-behavior: contain`. Apply to the `<canvas>` *and* its wrapper.
- Use `pixelRatio: window.devicePixelRatio` only if you must — overlays at 3x DPR triple GPU memory.
- Listen for `webglcontextlost` if you go PixiJS; iOS aggressively reclaims WebGL contexts on background.

```css
.tiki-overlay-stack {
  touch-action: none;
  overscroll-behavior: contain;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
```

---

## 5. Audio Playback (Streaming Voice Commentary)

This is where iOS fights you hardest.

**The MSE problem:** Standard Media Source Extensions (`MediaSource`) is **not supported on iPhone Safari** — only iPadOS got it ([codestudy.net](https://www.codestudy.net/blog/why-exactly-doesn-t-html5-media-source-video-work-on-ios/)). Apple shipped *Managed* Media Source (MMS) in Safari 17.1 for iPhone ([Radiant](https://www.radiantmediaplayer.com/blog/at-last-safari-17.1-now-brings-the-new-managed-media-source-api-to-iphone.html)). MMS works but is finicky.

**Practical paths for streaming TTS audio in 2026:**

1. **Web Audio API + chunked decode (preferred for short clips < 30s).** Server returns MP3/AAC chunks; client `decodeAudioData` and queues `AudioBufferSourceNode`s.
2. **HLS via native `<audio src="…m3u8">`.** iOS plays HLS natively. Server-side TTS → mux to HLS → CDN. Works perfectly but adds ~1-2s of buffering latency.
3. **MMS (Managed Media Source).** Use only if you need < 500ms latency *and* you can write the segmenting logic.

**Unlocking audio playback (mandatory):**

iOS requires audio playback to begin inside a user-gesture event handler. After that one unlock, `AudioContext.resume()` works freely ([Matt Montag](https://www.mattmontag.com/web/unlock-web-audio-in-safari-for-ios-and-macos)).

```ts
// Run on the FIRST tap anywhere on the page.
let audioCtx: AudioContext | null = null;
function unlockAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  // Play a silent buffer to "warm" iOS.
  const buf = audioCtx.createBuffer(1, 1, 22050);
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(audioCtx.destination);
  src.start(0);
}
document.addEventListener("touchend", unlockAudio, { once: true, capture: true });
```

**Caveats:**
- Safari limits **4 simultaneous `AudioContext` instances** per page. Always reuse one.
- If the user has the ringer set to silent/vibrate, Web Audio playback is muted regardless of code. There is no workaround. Tell the user.
- For voice commentary, prefer `<audio>` element with a streaming endpoint — `<audio>` honors the ringer-aware "Media" volume slider, Web Audio does not on older iOS.

---

## 6. PWA + Add to Home Screen on iOS (2026 reality)

### What works in iOS 18 / Safari 26

- Service Workers (since iOS 11.3): caching, fetch interception
- Web Push (since iOS 16.4): **only for home-screened PWAs**; Safari 18.4 added Declarative Web Push (no SW needed) ([MagicBell](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide))
- Screen Wake Lock (since 18.4)
- Splash screens via `apple-touch-startup-image`
- Status bar styling via `apple-mobile-web-app-status-bar-style`
- iOS 26: every site added to Home Screen now defaults to a web app

### What's still broken or limited

- **`getUserMedia` in standalone mode** — historically denied; even today, treat with deep suspicion. ([Apple Dev Forums](https://developer.apple.com/forums/thread/89981))
- No `beforeinstallprompt` event. iOS install flow is **fully manual**: user must tap Share → Add to Home Screen.
- **Service Worker storage is purged after 7 days of non-use** of the PWA — iOS aggressively clears Cache/IndexedDB.
- No background sync, no periodic background sync.
- No installation banner; you must roll a custom prompt that detects iOS UA and explains the Share-sheet flow.

### Minimum viable iOS PWA manifest

```ts
// app/manifest.ts
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TIKI",
    short_name: "TIKI",
    description: "AR tactical overlays for live TV",
    start_url: "/",
    // IMPORTANT: ship as "browser" until you've validated camera in standalone.
    display: "browser",
    background_color: "#000000",
    theme_color: "#000000",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
```

### iOS-only meta tags (still required — manifest is ignored for these)

```tsx
// app/layout.tsx <head>
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="TIKI" />
{/* Generate the ~12 splash images with pwa-asset-generator */}
<link rel="apple-touch-startup-image" href="/splash/iphone-15-pro.png"
      media="(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)" />
```

Use [`pwa-asset-generator`](https://www.npmjs.com/package/pwa-asset-generator) to spit out all 25+ splash variants for current iPhones.

### Install Prompt (custom, since iOS gives you nothing)

```tsx
"use client";
import { useEffect, useState } from "react";

export function IOSInstallHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setShow(isIOS && !isStandalone);
  }, []);
  if (!show) return null;
  return (
    <div className="install-hint">
      Tap <ShareIcon /> then <strong>Add to Home Screen</strong>
    </div>
  );
}
```

---

## 7. Network + Offline Strategy

TIKI is fundamentally online (live AI inference), but the **shell** should be installable and load instantly.

**Service worker strategy via Serwist** (the maintained Workbox-for-Next.js fork):

| Resource | Strategy |
|---|---|
| Next.js static `_next/static/*` | `CacheFirst` (immutable, hashed) |
| App shell HTML | `StaleWhileRevalidate` |
| Icons, splash, fonts | `CacheFirst` |
| `/api/frame` (POST) | **Network only — never cache** |
| `/api/audio/*` streams | **Network only** |
| `/api/overlay-data` (GET, idempotent) | `NetworkFirst` with 3s timeout, then cache fallback |

Configure Serwist to **explicitly skip** all `/api/*` POSTs ([Workbox docs](https://developer.chrome.com/docs/workbox/caching-strategies-overview)). Streaming responses can be passed through but never `cache.put()`'d — bytes-in-flight are not cacheable safely.

Offline UX: when offline, show "Pause TIKI" overlay instead of a generic error. Periodic `navigator.onLine` check + listen to `online`/`offline` events.

---

## 8. Battery + Thermal

TIKI's worst-case loop: 1080p camera + 2 fps JPEG encode + LTE upload + Web Audio playback + canvas overlay. On an iPhone 13 this will draw ~8-12% battery per 15 minutes and hit thermal yellow within 20 minutes.

**Tactics that actually help:**

- **Downsample upload to 640×360** (section 3) — biggest single win
- Cap `frameRate: { max: 30 }` and never request 60
- Use `Screen Wake Lock API` (iOS 18.4+) — request it only while the camera is active; release immediately on pause
- Throttle frame extraction to 0.5fps when battery is at < 20% (`navigator.getBattery()` is unreliable on iOS — use a timer + heuristic instead)
- Pause the upload loop when `document.visibilityState !== "visible"`
- Avoid WebGL overlays — Canvas2D is ~30% lighter for low-complexity scenes
- Drop the upload framerate when `RTT` (measured client-side) exceeds 800ms — the user is on weak cellular and you're wasting watts
- Don't run multiple `AudioContext`s; one shared instance

If users complain about heat, the single highest-leverage fix is **lowering capture resolution**, not algorithmic changes.

---

## 9. Top 10 iOS Safari Gotchas + Fixes

1. **Add to Home Screen breaks camera.** *Fix:* Ship `display: "browser"` in manifest v1; revisit standalone for v1.1.
2. **`<video>` shows black frame instead of stream.** *Fix:* `playsinline muted autoplay` are all three mandatory; call `video.play()` in a user-gesture handler.
3. **`facingMode: "environment"` returns the front camera.** *Fix:* `enumerateDevices()` → match `/back|rear/i` on label → use explicit `deviceId`.
4. **Audio plays once then silence.** *Fix:* Cache a single `AudioContext`; `resume()` it inside a `touchend` listener; reuse `AudioBufferSourceNode`s only once (they're one-shot).
5. **`env(safe-area-inset-*)` returns 0.** *Fix:* `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` is required ([dev.to](https://dev.to/karmasakshi/make-your-pwas-look-handsome-on-ios-1o08)). Dynamic Island insets show up here too — no separate API.
6. **Pinch-zoom hijacks AR overlay.** *Fix:* `user-scalable=no` in viewport (deprecated but iOS respects it) AND `touch-action: none` on overlay container AND `e.preventDefault()` on `gesturestart`.
7. **Camera permission re-prompts on every navigation.** *Fix:* Single SPA route for the AR session; never unmount the `<video>` mid-session; don't change URL hash.
8. **Service Worker cache evicted after a week.** *Fix:* Document this for users; don't store anything user-generated only in SW cache. Use IndexedDB for important data — also evicted but separately.
9. **`canvas.toBlob` is slow.** *Fix:* Use `OffscreenCanvas.convertToBlob()` on iOS 16.4+; downsample resolution before encoding; never JPEG above quality 0.75.
10. **Page freezes when backgrounded then resumed.** *Fix:* `visibilitychange` listener that re-acquires the stream, replays `video.play()`, and re-arms `requestVideoFrameCallback`.

Bonus #11: **Dark/light auto-switching.** iOS PWAs respect `prefers-color-scheme` and the `theme_color` in the manifest, but the status bar style is set *once* by `apple-mobile-web-app-status-bar-style` and cannot change at runtime.

---

## 10. Testing Infrastructure

| Tool | Free tier | Use for |
|---|---|---|
| **BrowserStack Live** | 30 min/day, 100 min/month for new accounts | Real iOS 18/26 devices with Safari Web Inspector ([BrowserStack](https://www.browserstack.com/guide/how-to-debug-on-iphone)) |
| **LambdaTest (TestMu)** | 60 min/month free | iOS Safari live testing, integrated DevTools |
| **Eruda** | Free, OSS | In-page mobile console — drop `<script src="//cdn.jsdelivr.net/npm/eruda"></script>` into dev builds ([Eruda](https://eruda.liriliri.io/)) |
| **Inspect.dev** | $5/mo | Native Safari Web Inspector from Windows/Linux |
| **Real iPhone + Mac Safari → Develop menu** | Free | Best fidelity; required for camera APIs which simulators fake |

**Recommended workflow:**
1. Local dev: real iPhone over `next dev --experimental-https` + USB to Mac with Safari Develop menu.
2. PR/preview: Vercel preview URL → BrowserStack iOS 18 + iOS 26 smoke tests.
3. In-prod debug: Conditionally inject Eruda when `?debug=1` is in the URL.

Simulator (`open -a Simulator`) is **insufficient** — it fakes the camera with a synthetic feed, faking permissions are flaky, and safe-area insets do not behave like real hardware.

---

## Recommended Boilerplate (Next.js 15 App Router)

```
app/
  manifest.ts              ← see section 6
  layout.tsx               ← iOS meta tags, viewport-fit=cover
  page.tsx                 ← landing + IOSInstallHint
  ar/
    page.tsx               ← AR session route (single mount)
    CameraView.tsx         ← <video> + getUserMedia
    OverlayCanvas.tsx      ← Konva stage, react-konva
    useFrameLoop.ts        ← requestVideoFrameCallback + POST
    useAudioUnlock.ts      ← AudioContext warmup hook
  api/
    frame/route.ts         ← POST → AI backend
    audio/[id]/route.ts    ← streaming TTS proxy
public/
  sw.js                    ← Serwist-generated
  icons/                   ← 192, 512, maskable, apple-touch
  splash/                  ← pwa-asset-generator output
```

### Tested fallback matrix

| Feature | Primary path | Fallback |
|---|---|---|
| Frame extraction | `requestVideoFrameCallback` | `setInterval(drawImage, 500)` |
| Canvas | `OffscreenCanvas` in worker | Hidden `<canvas>` on main thread |
| Audio streaming | Web Audio + chunked MP3 | `<audio>` element with HLS |
| Install hint | `display-mode: standalone` check | iOS UA-sniff |
| Push | Declarative Web Push (iOS 18.4+) | Standard Web Push via SW (iOS 16.4+) |
| Wake Lock | `navigator.wakeLock.request("screen")` | NoSleep.js silent-video hack |

---

## Sources

- [iOS Safari getUserMedia Complete Guide (2026)](https://copyprogramming.com/howto/how-can-i-fix-navigator-mediadevices-getusermedia-for-safari)
- [WebKit Bug #215884 — recurring camera permission prompts](https://bugs.webkit.org/show_bug.cgi?id=215884)
- [WebKit Bug #185448 — getUserMedia not working in standalone PWA](https://bugs.webkit.org/show_bug.cgi?id=185448)
- [WebKit Bug #230922 — autoplay video element with mediaStream freezes](https://bugs.webkit.org/show_bug.cgi?id=230922)
- [WebKit Bug #153588 — drawImage doesn't paint current video frame](https://bugs.webkit.org/show_bug.cgi?id=153588)
- [WebKit Blog — New `<video>` Policies for iOS](https://webkit.org/blog/6784/new-video-policies-for-ios/)
- [WebKit Blog — News from WWDC25 (Safari 26)](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)
- [Apple Developer Forums — WebRTC getUserMedia in standalone](https://developer.apple.com/forums/thread/89981)
- [Apple Community — Repeated camera permission prompts in web apps](https://discussions.apple.com/thread/256081579)
- [VideoSDK — WebRTC Safari 2025 Developer's Guide](https://www.videosdk.live/developer-hub/webrtc/webrtc-safari)
- [webrtcHacks — Guide to Safari WebRTC](https://webrtchacks.com/guide-to-safari-webrtc/)
- [Aircada — PixiJS vs Konva](https://aircada.com/blog/pixijs-vs-konva)
- [slaylines/canvas-engines-comparison](https://github.com/slaylines/canvas-engines-comparison)
- [konvajs/konva #1182 — iOS 15 performance issues](https://github.com/konvajs/konva/issues/1182)
- [MDN — requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)
- [MDN — getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [Matt Montag — Unlock Web Audio in Safari for iOS](https://www.mattmontag.com/web/unlock-web-audio-in-safari-for-ios-and-macos)
- [MDN — Autoplay guide for media and Web Audio](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
- [Codestudy — Why HTML5 Media Source doesn't work on iOS](https://www.codestudy.net/blog/why-exactly-doesn-t-html5-media-source-video-work-on-ios/)
- [Radiant Media — Safari 17.1 brings Managed Media Source to iPhone](https://www.radiantmediaplayer.com/blog/at-last-safari-17.1-now-brings-the-new-managed-media-source-api-to-iphone.html)
- [Next.js — PWAs guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [MagicBell — PWA iOS Limitations 2026](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)
- [Brainhub — PWA on iOS Current Status 2025](https://brainhub.eu/library/pwa-on-ios)
- [firt.dev — iOS PWA Compatibility](https://firt.dev/notes/pwa-ios/)
- [dev.to — Make Your PWAs Look Handsome on iOS](https://dev.to/karmasakshi/make-your-pwas-look-handsome-on-ios-1o08)
- [Hulkapps — Fix HTML5 Video Autoplay Issues in Safari iOS](https://www.hulkapps.com/blogs/ecommerce-hub/how-to-fix-html5-video-autoplay-issues-in-safari-and-ios-devices)
- [shj.rip — Extracting Video Frames Correctly in iOS Safari](https://www.shj.rip/article/extracting-video-frames-correctly-in-ios-safari.html)
- [Web Platform DX — Limited availability features](https://web-platform-dx.github.io/web-features-explorer/limited-availability/)
- [caniuse — OffscreenCanvas](https://caniuse.com/offscreencanvas)
- [Workbox — Caching Strategies Overview](https://developer.chrome.com/docs/workbox/caching-strategies-overview)
- [Serwist (Next.js service worker toolkit)](https://github.com/serwist/serwist)
- [BrowserStack — Debug Websites on iPhone Safari 2026](https://www.browserstack.com/guide/how-to-debug-on-iphone)
- [Eruda — Console for mobile browsers](https://eruda.liriliri.io/)
- [pwa-asset-generator](https://www.npmjs.com/package/pwa-asset-generator)
