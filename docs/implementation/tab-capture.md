# Tab Capture Deep-Context Dossier (2026)

> TIKI's primary input surface: `navigator.mediaDevices.getDisplayMedia()`. The user shares their football-streaming tab (YouTube, Vix, Apple TV+ web, DAZN, ESPN+) and TIKI consumes the captured stream + draws tactical overlays in its own UI.

---

## 0. TL;DR for the impatient builder

- **Desktop-only.** No iPad/iPhone, no Android. Plan a desktop-first onboarding; gate mobile with a "Watch on desktop to use overlays" splash.
- **Chromium is your happy path.** Chrome, Edge, Brave, Arc, Opera all share the Blink/Chromium implementation and support every option you need (`preferCurrentTab`, `selfBrowserSurface: "exclude"`, `surfaceSwitching`, `systemAudio`, `CaptureController`).
- **Firefox works but you lose audio** (no tab audio, no system audio). No `displaySurface: "browser"` picker option either, so users see Window/Screen only.
- **Safari technically works but is degraded** — no surface picker (current display only), no audio, frequent quirks. Treat as fallback.
- **DRM kills the picture.** Apple TV+, DAZN, Disney+, Netflix, ESPN+, Amazon Prime, HBO Max all output **black frames** under Widevine L1 / FairPlay. **YouTube (free + Premium) does NOT enforce DRM on standard videos**, so YouTube is your safest demo target. Vix has been observed to capture in some regions/plans but expect Widevine on the premium tier.
- **Default constraint preset for football:** `{ video: { displaySurface: "browser", frameRate: 30, width: 1920 }, audio: true, preferCurrentTab: false, selfBrowserSurface: "exclude", surfaceSwitching: "include", systemAudio: "exclude" }`.

---

## 1. Browser Support Matrix (May 2026)

| Feature | Chrome 124+ | Edge 124+ | Brave / Arc / Opera | Firefox 125+ | Safari 17–18 (macOS) | Safari iPad/iOS |
|---|---|---|---|---|---|---|
| `getDisplayMedia()` core | yes (Chrome 72+) | yes (79+) | yes (Chromium parity) | yes (33+, no tab option) | yes (13+, no picker) | **no** (all versions, incl. iPadOS 18) |
| Secure Context required (HTTPS) | yes | yes | yes | yes | yes | n/a |
| Transient user activation required | yes | yes | yes | yes | yes | n/a |
| `displaySurface: "browser"` (tab) | yes | yes | yes | **no** (window/screen only) | n/a (no picker) | n/a |
| `displaySurface: "window"` | yes | yes | yes | yes | n/a | n/a |
| `displaySurface: "monitor"` | yes | yes | yes | yes | yes (forced) | n/a |
| `preferCurrentTab: true` | yes (94+) | yes (94+) | yes (Opera 80+) | no | no | n/a |
| `selfBrowserSurface: "exclude"` | yes (107+) | yes (107+) | yes | no | no | n/a |
| `surfaceSwitching: "include"` | yes (107+) | yes (107+) | yes | no | no | n/a |
| `systemAudio` option | yes (105+) | yes (105+) | yes | no | no | n/a |
| `monitorTypeSurfaces: "exclude"` | yes (119+) | yes (119+) | yes | no | no | n/a |
| `audio: true` for tab capture | yes (Win/Mac/Linux) | yes | yes | **ignored, returns no audio track** | no | n/a |
| System audio while sharing whole screen | yes (Windows + ChromeOS always; macOS 14.2 + Chrome 141+) | yes | yes | no | no | n/a |
| `CaptureController` + `setFocusBehavior()` (Conditional Focus) | yes (109+) | yes (109+) | yes | no | no | n/a |
| Region Capture (`CropTarget`, `ElementCapture`) | yes (Chrome 104+ desktop) | yes | yes | no | no | n/a |
| `permissions.query({name:"display-capture"})` | partial (often returns `prompt`; cannot be persisted by spec) | partial | partial | n/a | n/a | n/a |
| `MediaRecorder` on display stream — VP9/WebM | yes | yes | yes | yes | no | n/a |
| `MediaRecorder` on display stream — H.264/MP4 | yes (Chrome 130+) | yes | yes | partial | yes (MP4/H.264/AAC only) | n/a |

Sources: MDN ([getDisplayMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)), [caniuse](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia), [Chrome screen-sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls), [Conditional Focus](https://developer.chrome.com/docs/web-platform/conditional-focus), [Firefox bug 1541425](https://bugzilla.mozilla.org/show_bug.cgi?id=1541425), [addpipe demo](https://addpipe.com/getdisplaymedia-demo/).

### Known per-browser quirks

- **Chrome on macOS:** tab audio works since Chrome 74. System audio (when sharing entire screen) only works on Chrome 141+ AND macOS 14.2+; otherwise the system-audio checkbox is hidden.
- **Edge:** Identical to Chrome in 2026 (same Blink/CDM). Enterprise policy may strip `display-capture`.
- **Brave:** Inherits Chromium, but Brave Shields can rate-limit capture; users sometimes have to disable Shields on capturing tab.
- **Arc:** Full parity with Chrome. Arc's "Little Arc" floating window can capture, but `displaySurface` reports `"window"` not `"browser"` — code defensively.
- **Firefox:** No tab option in picker — users must pick a window or screen. `audio: true` is silently ignored; `stream.getAudioTracks()` returns `[]` with no error.
- **Safari (macOS):** No picker UI; the API immediately captures the entire current display. No tab capture, no audio. `displaySurface` always returns `"monitor"`.
- **iPad/iPhone:** Returns `TypeError` or rejects with `NotAllowedError` on call. Permission query unsupported. Feature-detect with `'getDisplayMedia' in navigator.mediaDevices` and gate UX accordingly.

### Permissions API state

The Permissions API entry for `display-capture` is partially implemented in Chromium and **cannot be persisted** by spec — every `getDisplayMedia` call retriggers the OS picker. You can call `navigator.permissions.query({ name: "display-capture" })` defensively, but expect `"prompt"` in almost all cases; do not rely on it to skip your rationale screen.

---

## 2. `displaySurface` Options — User UX Choice

The browser picker presents three surface categories:

| Value | What the user picks | Best for TIKI |
|---|---|---|
| `"browser"` | A single browser tab (any window) | **Recommended default for football streams** — YouTube/Vix/web players live in tabs |
| `"window"` | An OS application window (e.g. native Apple TV app) | Edge case: native streaming apps (uncommon) |
| `"monitor"` | An entire physical display | Fallback if user is multi-screen or running native players |

`displaySurface` is a **hint, not an enforcement** — the browser still shows the user all three categories, just orders the user's preferred category first. To actively exclude monitor, use `monitorTypeSurfaces: "exclude"` (Chrome 119+). To prevent the "hall of mirrors" infinite-recursion bug where the user picks our own tab, set `selfBrowserSurface: "exclude"` (Chrome 107+, default in Chrome 109+).

Source: [MDN MediaTrackConstraints.displaySurface](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/displaySurface), [Privacy-preserving screen-sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls).

---

## 3. `preferCurrentTab: true` — Should We Use It?

`preferCurrentTab: true` (Chrome/Edge 94+, Opera 80+) tells the browser the user probably wants to share **the current tab**. In Chrome 139+, the picker collapses to a simple Allow/Cancel — much lower friction.

**TIKI verdict: do NOT enable by default.** TIKI lives in its own tab and the *match* is in a separate tab. `preferCurrentTab` would point users at the wrong tab. Use it only on a future "Watch-in-TIKI" mode where we embed the stream ourselves.

Cross-origin compatibility is irrelevant for `preferCurrentTab` since it is a hint to the *browser's* picker, not a same-origin request. The spec is expected to be superseded by `getViewportMedia()` (W3C draft, no implementations as of May 2026).

Source: [addpipe blog on preferCurrentTab](https://blog.addpipe.com/screen-sharing-a-single-tab-with-getviewportmedia-or-getdisplaymedia/), [WICG prefer-current-tab](https://wicg.github.io/prefer-current-tab/).

---

## 4. Audio Capture from the Captured Tab

Crowd-noise spikes are a strong "moment trigger" heuristic. Audio is therefore worth fighting for.

| OS / Browser | Tab audio | Whole-screen audio | Window audio |
|---|---|---|---|
| Chrome 141+ macOS 14.2+ | yes | **yes (new in 141!)** | mostly no |
| Chrome macOS < 14.2 | yes (tab only) | **no** | no |
| Chrome Windows | yes | yes | partial |
| Chrome ChromeOS | yes | yes | yes |
| Chrome Linux | yes | no | no |
| Edge | matches Chrome | matches Chrome | matches Chrome |
| Firefox | **no (silently)** | no | no |
| Safari | no | no | no |

Sources: [addpipe macOS Chrome 141 audio](https://blog.addpipe.com/getdisplaymedia-allows-capturing-the-screen-with-system-sounds-on-chrome-on-macos/), [Firefox audio-sharing bug](https://bugzilla.mozilla.org/show_bug.cgi?id=1541425).

**Practical recipe for TIKI:**
1. Request `audio: true` always.
2. Inspect `stream.getAudioTracks()` after the promise resolves. If empty, gracefully fall back to video-only overlay mode (no crowd-noise trigger).
3. Show a soft "Tip: tick the 'Share tab audio' checkbox in the picker to unlock crowd-noise auto-clips" hint in the rationale screen.

---

## 5. Performance

Defaults at the surface level (no constraints applied):

- **Resolution:** matches captured surface up to ~1920x1080 for tabs; full physical resolution for monitors (often 4K Retina = 3456x2234 on a 16" MBP).
- **Frame rate:** Chrome targets ~30fps on tabs and up to 60fps on monitors; Firefox locks tabs to 30fps; Safari decimates to 24–30fps on macOS.
- **Latency:** typically 50–150ms wall-clock from origin frame to MediaStream consumer.
- **CPU:** capturing 1080p at 30fps + drawing overlays runs ~5–15% on an M1; bumps to ~25–40% on 4K.
- **Hidden tab throttling:** Chromium throttles background JS timers after ~10s, but **tabs with active WebRTC connections or audio output are exempt**. The capturing tab (TIKI) holding the MediaStream is exempt; the **captured tab (YouTube) may itself throttle** if backgrounded — pin it to a separate window or use `surfaceSwitching: "include"` so the user can resurface it without losing the capture session.

Tune with `applyConstraints()` *after* the user picks (the initial `getDisplayMedia` call ignores width/height in Chrome). Downscale to 1280x720 @ 30fps for ML pipelines:

```ts
await videoTrack.applyConstraints({ width: 1280, height: 720, frameRate: 30 });
```

Use `HTMLVideoElement.requestVideoFrameCallback()` to draw overlays synchronously with each frame (Chrome 87+, Safari 15.4+, Firefox 132+). It avoids the "rAF runs at compositor rate, not video rate" mismatch.

Sources: [Chromium auto-throttled screen capture](https://www.chromium.org/developers/design-documents/auto-throttled-screen-capture-and-mirroring/), [rVFC API](https://web.dev/articles/requestvideoframecallback-rvfc), [Chrome 88 throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88).

---

## 6. DRM-Protected Content — The Big Risk

This is the highest-impact failure mode for TIKI.

| Service | DRM | Browser | Capture result |
|---|---|---|---|
| **YouTube (free + Premium, standard videos)** | none on most content | all | **CAPTURES NORMALLY** — TIKI's safe path |
| YouTube Movies (rentals) | Widevine L1 (Chrome/Edge), FairPlay (Safari) | all | **black frames** |
| Apple TV+ web | FairPlay | Safari | **black frames** (always) |
| Apple TV+ web | Widevine L1 | Chrome/Edge | **black frames** |
| DAZN web | Widevine L1 + PlayReady | Chrome/Edge | **black frames** |
| ESPN+ web | Widevine L1 | Chrome/Edge | **usually black**, occasionally L3 fallback → captures degraded |
| Vix free (ad-supported) | none on free tier | all | **often captures** (test per market) |
| Vix Premium | Widevine | Chrome/Edge | **black frames** |
| Netflix / Disney+ / HBO Max / Prime | Widevine L1 / FairPlay | all | **black frames** |
| Twitch live | none | all | captures normally |
| Generic m3u8/HLS sites without DRM | none | all | captures normally |

The protection sits in the compositor: hardware-decoded protected frames never enter accessible memory; the browser writes black for those pixels in the capture path. **Disabling hardware acceleration sometimes downgrades the CDM to Widevine L3** (software path) and lets capture succeed — but this is a *user* workaround, not something we should instruct, since it violates ToS and may degrade their playback to 480p.

**TIKI design implication:** detect black-frame output and surface a clear "This stream is DRM-protected. TIKI works best with YouTube highlights, Twitch streams, and free ad-supported feeds" empty state. Sample first 2 seconds of frames via canvas `getImageData`; if mean luminance < 5 and variance < 1, declare DRM-blocked.

Sources: [Screenify on DRM capture](https://www.screenify.studio/blog/2026-04-23-record-drm-protected-content), [DoveRunner DRM blog](https://doverunner.com/blogs/choose-your-weapon-to-fight-screen-recording-piracy/), [Widevine L1 vs L3](https://medium.com/pallycon/5-things-you-need-to-know-about-multi-drm-technology-part-2-widevine-c837ad9cb7bb).

---

## 7. Cross-Origin Behavior

This is a frequent confusion. `getDisplayMedia()` captures **rendered pixels**, not DOM — there is no same-origin requirement on the **captured** tab. TIKI on `tiki.app` capturing a `youtube.com` tab is fully legal: the captured stream is **same-origin to TIKI** for canvas purposes.

Specifically:
- `video.srcObject = displayStream` — works.
- `canvas.drawImage(video, …)` — works, **canvas is NOT tainted** (the stream's origin is the capturing document).
- `canvas.getImageData(…)` and `canvas.toDataURL()` — both work; you can run pose detection, OCR for the scoreboard, etc.
- Sending to a WebGL shader for tactical overlays — works.

The exception is iframe usage: if TIKI is embedded in another site's iframe, the parent must include `allow="display-capture"` on the `<iframe>` and the parent's `Permissions-Policy` header must allow our origin. Default allowlist for `display-capture` is `self`.

Source: [MDN Permissions-Policy: display-capture](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/display-capture).

---

## 8. Onboarding UX — Recommended 3-Step Sequence

Modeled on Loom, Krisp, and Zoom Web's best-of-2026 patterns ([Loom onboarding teardown](https://supademo.com/user-flow-examples/loom), [permission priming](https://www.useronboard.com/onboarding-ux-patterns/permission-priming/)).

### Step 1 — Rationale screen (pre-permission priming)

Before calling `getDisplayMedia`, render a "Share your match tab" splash with:
- Plain-English explanation: *"TIKI watches your match feed to draw live tactical overlays. We never record, store, or transmit your screen — everything runs in your browser."*
- Two-up visual: left = browser picker preview ("you'll see this next"), right = TIKI overlay result.
- Mini checklist: *"Best with YouTube highlights, Twitch streams, or free Vix games. DRM-protected services (Apple TV+, DAZN, Netflix) will show as black — that's the streaming service's anti-piracy."*
- Primary CTA: **"Share match tab"** (triggers `getDisplayMedia`).
- Secondary CTA: **"Try with a demo clip"** (uses a hosted MP4 instead).

Rationale screens lift permission acceptance ~2x in industry studies; they also pre-empt user confusion when the OS picker appears.

### Step 2 — User clicks → OS picker

After the user clicks the CTA (this provides the **required transient activation**), `getDisplayMedia` fires the OS-native picker. We cannot style it, but we can ghost the surface: dim TIKI behind a tooltip arrow pointing at the picker tabs: *"Pick 'Chrome Tab' and choose your match tab → tick 'Share tab audio'."*.

### Step 3 — Success state with live preview

On resolve:
1. Mount `<video autoplay muted srcObject={stream}>` in a small thumbnail.
2. Show a green "Capture live • 1920x1080 @ 30fps • audio: on" status pill.
3. Show **Stop sharing** and **Switch tab** buttons (the latter triggers a fresh `getDisplayMedia` call).
4. After 1.5s, auto-collapse the thumbnail to a corner pill and bring TIKI's tactical workspace to the foreground.

Use `controller.setFocusBehavior("no-focus-change")` so that **after** picking, Chrome doesn't auto-switch to the YouTube tab — TIKI stays in front and the user can see the overlays. (Chrome 109+.)

Source: [Conditional Focus](https://developer.chrome.com/docs/web-platform/conditional-focus).

---

## 9. Detecting User-Stop ("Stop sharing" widget)

Chrome shows a floating "Stop sharing" pill when capture is active. When the user clicks it, our stream silently dies unless we listen for `ended`:

```ts
const [videoTrack] = stream.getVideoTracks();
videoTrack.addEventListener("ended", () => {
  cleanup();
  showResumeUX(); // "You stopped sharing. Resume to keep TIKI overlays live."
});
```

Treat `ended` as the canonical user-intent stop. Also listen for `mute`/`unmute` (e.g. when the user minimizes the captured tab on Windows). Save the last-known overlay state so a re-prompt feels seamless.

Source: [MDN getDisplayMedia ended event handling](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia).

---

## 10. Combining Display + Camera

Yes — TIKI can run a webcam picture-in-picture next to the tab capture. Two parallel calls:

```ts
const [display, cam] = await Promise.all([
  navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }),
  navigator.mediaDevices.getUserMedia({ video: { width: 320 }, audio: false }),
]);
```

Both streams are independent `MediaStream` objects. Compose them by either:
- Drawing both onto a shared `<canvas>` and using `canvas.captureStream()` for downstream WebRTC/MediaRecorder, or
- Using the **Document Picture-in-Picture API** (Chrome 116+) for a separate floating PiP window with the webcam stream.

Limit: simultaneously holding display + camera does NOT trigger any browser-enforced cap, but on lower-end Macs you can see CPU spike to ~60%. Throttle the camera to 320x240 @ 15fps.

Source: [Document PiP recorder pattern](https://www.getcontrast.io/learn/using-document-picture-in-picture-and-insertable-streams-apis-to-record-your-screen-and-camera).

---

## 11. Recording the Captured Stream (Recap Clips)

For "auto-clip this goal" recap exports:

```ts
const mime = MediaRecorder.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2")
  ? "video/mp4;codecs=avc1,mp4a.40.2"
  : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";

const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
const chunks: Blob[] = [];
recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
recorder.onstop = () => {
  const blob = new Blob(chunks, { type: mime });
  // download / upload
};
recorder.start(250); // 250ms chunks for smooth seeking
```

Cross-browser notes:
- **Chrome 130+** supports `video/mp4;codecs=avc1` natively in `MediaRecorder` ([chromestatus](https://chromestatus.com/feature/5163469011943424)). Prefer MP4 — it plays everywhere with no transcoding.
- **Firefox**: WebM/VP9/Opus only.
- **Safari**: MediaRecorder supports MP4/H.264/AAC but cannot get a display stream (no `getDisplayMedia` picker tab option), so recording is rarely relevant.
- **iOS**: not applicable.

Source: [web.dev screen-record pattern](https://web.dev/patterns/media/screen-record), [MDN MediaRecorder isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static).

---

## 12. Privacy + Security — What the User Sees

The OS-native picker shows:
- Tab list with **page title and favicon** (live-updated; users hate this — they sometimes share private email tabs by mistake).
- Window list with **app names and window titles**.
- "Entire screen" thumbnail with monitor name.
- A "Share tab audio" checkbox (Chrome) or "Share system audio" (Chrome on Windows/macOS 14.2+).

Browser warnings appear for:
- Banking sites and password manager UIs — Chrome doesn't outright block but logs a warning to the user's enterprise admin if managed.
- Sites with a `Permissions-Policy: display-capture=()` header — those tabs won't appear in the picker.
- HTTPS-only enforcement: `getDisplayMedia` throws on `http://` (except `localhost`).

The tab-title leak is the biggest privacy footgun. Recommend an in-app warning above the picker: *"The picker will show tab titles to TIKI. Close sensitive tabs (email, banking) first."*

---

## Sample TypeScript Hook — `useDisplayCapture()`

```tsx
import { useCallback, useEffect, useRef, useState } from "react";

type CaptureState = "idle" | "requesting" | "active" | "ended" | "error";

interface UseDisplayCaptureOptions {
  withAudio?: boolean;
  preferredSurface?: "browser" | "window" | "monitor";
  onEnded?: () => void;
}

interface UseDisplayCaptureResult {
  state: CaptureState;
  stream: MediaStream | null;
  error: Error | null;
  start: () => Promise<void>;
  stop: () => void;
  toggleAudio: () => Promise<void>;
  hasAudio: boolean;
  surface: string | null;
}

export function useDisplayCapture(
  options: UseDisplayCaptureOptions = {},
): UseDisplayCaptureResult {
  const { withAudio = true, preferredSurface = "browser", onEnded } = options;
  const [state, setState] = useState<CaptureState>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [hasAudio, setHasAudio] = useState(false);
  const [surface, setSurface] = useState<string | null>(null);
  const controllerRef = useRef<CaptureController | null>(null);

  const stop = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setHasAudio(false);
    setSurface(null);
    setState("ended");
  }, [stream]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(new Error("Screen capture is not supported in this browser."));
      setState("error");
      return;
    }
    setState("requesting");
    setError(null);

    // CaptureController is Chrome 109+; feature-detect.
    const controller =
      "CaptureController" in window ? new CaptureController() : undefined;
    controllerRef.current = controller ?? null;

    try {
      const captured = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: preferredSurface,
          frameRate: { ideal: 30, max: 30 },
          width: { ideal: 1920 },
        },
        audio: withAudio
          ? { suppressLocalAudioPlayback: false }
          : false,
        // Recommended privacy posture for TIKI
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        systemAudio: "exclude",
        ...(controller ? { controller } : {}),
      } as DisplayMediaStreamOptions);

      // Keep TIKI focused so overlays stay visible.
      try {
        controller?.setFocusBehavior?.("no-focus-change");
      } catch {
        /* macOS Safari or older Chrome: ignore */
      }

      const [videoTrack] = captured.getVideoTracks();
      const settings = videoTrack.getSettings() as MediaTrackSettings & {
        displaySurface?: string;
      };
      setSurface(settings.displaySurface ?? null);
      setHasAudio(captured.getAudioTracks().length > 0);

      videoTrack.addEventListener("ended", () => {
        stop();
        onEnded?.();
      });

      setStream(captured);
      setState("active");
    } catch (err) {
      const e = err as DOMException;
      // Normalize the most common failure modes.
      if (e.name === "NotAllowedError") {
        setError(new Error("Permission denied. Click 'Share match tab' to try again."));
      } else if (e.name === "NotFoundError") {
        setError(new Error("No screens available to share."));
      } else if (e.name === "NotReadableError") {
        setError(new Error("Your browser couldn't read the screen. Close other recording apps and retry."));
      } else if (e.name === "AbortError") {
        setError(new Error("Screen-share request was cancelled."));
      } else {
        setError(e);
      }
      setState("error");
    }
  }, [preferredSurface, withAudio, stop, onEnded]);

  const toggleAudio = useCallback(async () => {
    if (!stream) return;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length) {
      audioTracks.forEach((t) => (t.enabled = !t.enabled));
      setHasAudio(audioTracks.some((t) => t.enabled));
    } else {
      // Audio was not granted; we have to reprompt.
      stop();
      await start();
    }
  }, [stream, start, stop]);

  useEffect(() => () => stop(), [stop]);

  return { state, stream, error, start, stop, toggleAudio, hasAudio, surface };
}
```

Pair with a `<video ref muted autoPlay playsInline />` whose `srcObject` is bound to `stream` for the live preview, and a `<canvas>` overlay that draws tactical overlays via `requestVideoFrameCallback`.

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| User shares a DRM-protected stream → black frames | **High** (Apple TV+, DAZN, ESPN+, premium Vix users) | Critical — TIKI looks broken | Frame-luminance sampler on first 2s; show "DRM detected" empty state with list of supported streamers. |
| Cross-origin canvas tainting | Low | Medium | None — captured stream is same-origin to capturing doc. Document and write a regression test. |
| Hidden captured tab throttles to 1fps | Medium | High — overlays jitter | `surfaceSwitching: "include"`; user prompt "Don't minimize match tab"; pin captured tab in separate window. |
| User accidentally shares wrong tab (e.g. email) | High | High — bad first impression | Rationale screen warns about tab titles; live preview thumb shows what TIKI sees so they can re-pick. |
| Firefox user expects audio | Medium | Medium | Detect Firefox, disable audio-dependent features (crowd-noise trigger). |
| Safari user gets full-screen grab | Medium (macOS Safari minority) | Medium | Detect Safari, suggest "open in Chrome for best results"; degrade to video-only overlays. |
| iPad user clicks "Share match tab" | High (mobile-first viewers) | Critical — no path forward | Feature-detect on landing; gate with "TIKI requires desktop browser today." |
| `selfBrowserSurface` collision (user picks TIKI tab) | Low | Low | `selfBrowserSurface: "exclude"` default. |
| Capture continues silently after user closes match tab | Low | Low | `ended` listener; show "Match feed ended" recovery UX. |
| Enterprise Permissions-Policy blocks `display-capture` | Low | Medium | Detect `NotAllowedError` immediately; surface "Your IT admin disabled screen sharing" instructions. |

---

## 5-Step Troubleshooting Guide

For embedding directly in the in-app **"Capture not working?"** modal:

1. **"I see black where the match should be."** → DRM-protected stream. Switch to YouTube highlights, Twitch, or your provider's free preview. Disabling hardware acceleration in Chrome (`chrome://settings/system` → toggle off → restart) sometimes works for software-only Widevine L3 streams; we don't recommend it.
2. **"The picker doesn't show my match tab."** → The tab is in a different Chrome window; that's fine, Chrome lists all windows. Or it's an Incognito/private tab — those are excluded by default. Drag it to your main window or whitelist incognito via the picker.
3. **"I clicked 'Share' but nothing happened."** → Check for `NotAllowedError` in console. Likely an extension (1Password, uBlock Origin in some configs) blocked the prompt. Try in an Incognito window with extensions disabled, or whitelist `tiki.app`.
4. **"There's no audio / no crowd noise trigger."** → Make sure you ticked "Share tab audio" in the picker (Chrome) or "Share system audio" (full-screen share). Firefox and Safari do not support tab audio at all — switch to Chrome/Edge for audio-driven features.
5. **"Sharing keeps dying after 30 seconds."** → Your match tab is probably being throttled by the OS or the browser thinks it's idle. Keep the match tab in a visible window (not minimized) and pin it. If on a laptop, plug in power — aggressive battery saver throttles WebRTC. If still failing, file feedback with your browser + OS version.

---

## Sources

- [MDN: MediaDevices.getDisplayMedia()](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)
- [MDN: MediaTrackConstraints.displaySurface](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/displaySurface)
- [MDN: CaptureController.setFocusBehavior()](https://developer.mozilla.org/en-US/docs/Web/API/CaptureController/setFocusBehavior)
- [MDN: Permissions-Policy: display-capture](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/display-capture)
- [MDN: MediaRecorder.isTypeSupported()](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)
- [Can I Use: getDisplayMedia](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia)
- [Can I Use: getDisplayMedia audio capture](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia_audio_capture_support)
- [Chrome for Developers: Privacy-preserving screen-sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls)
- [Chrome for Developers: Better screen sharing with Conditional Focus](https://developer.chrome.com/docs/web-platform/conditional-focus)
- [Chrome for Developers: Better tab sharing with Region Capture](https://developer.chrome.com/docs/web-platform/region-capture)
- [Chromium: Auto-throttled screen capture](https://www.chromium.org/developers/design-documents/auto-throttled-screen-capture-and-mirroring/)
- [Chrome Status: MP4 container support for MediaRecorder](https://chromestatus.com/feature/5163469011943424)
- [W3C: Screen Capture API spec](https://w3c.github.io/mediacapture-screen-share/)
- [WICG: prefer-current-tab proposal](https://wicg.github.io/prefer-current-tab/)
- [addpipe: getDisplayMedia demo (audio capture rules)](https://addpipe.com/getdisplaymedia-demo/)
- [addpipe: Chrome 141 + macOS 14.2 system audio](https://blog.addpipe.com/getdisplaymedia-allows-capturing-the-screen-with-system-sounds-on-chrome-on-macos/)
- [addpipe: Single-tab sharing with preferCurrentTab and getViewportMedia](https://blog.addpipe.com/screen-sharing-a-single-tab-with-getviewportmedia-or-getdisplaymedia/)
- [webrtcHacks: Jitsi tab-audio recording with getDisplayMedia](https://webrtchacks.com/jitsi-recording-getdisplaymedia-audio/)
- [web.dev: Pattern for recording screen with MediaRecorder](https://web.dev/patterns/media/screen-record)
- [web.dev: requestVideoFrameCallback (rVFC)](https://web.dev/articles/requestvideoframecallback-rvfc)
- [Bugzilla: Firefox audio-sharing for getDisplayMedia (1541425)](https://bugzilla.mozilla.org/show_bug.cgi?id=1541425)
- [Screenify: DRM-protected content screen recording](https://www.screenify.studio/blog/2026-04-23-record-drm-protected-content)
- [DoveRunner: Anti-capture and DRM levels overview](https://doverunner.com/blogs/choose-your-weapon-to-fight-screen-recording-piracy/)
- [PallyCon/DoveRunner: Widevine L1 vs L3 explainer](https://medium.com/pallycon/5-things-you-need-to-know-about-multi-drm-technology-part-2-widevine-c837ad9cb7bb)
- [Supademo: Loom onboarding screen-by-screen teardown](https://supademo.com/user-flow-examples/loom)
- [UserOnboard: Permission priming patterns](https://www.useronboard.com/onboarding-ux-patterns/permission-priming/)
- [Document Picture-in-Picture + Insertable Streams recorder pattern](https://www.getcontrast.io/learn/using-document-picture-in-picture-and-insertable-streams-apis-to-record-your-screen-and-camera)
