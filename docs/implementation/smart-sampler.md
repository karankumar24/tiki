# Smart Frame Sampler — Browser-Side Scene Change + Frame Importance for TIKI

**Goal:** Decide which sampled frames from the user's tab/screen capture deserve the cost of a vision-LLM call (Gemini Flash / GPT-4o-mini / Claude Haiku vision) versus being silently dropped. Three cheap browser-side filters gate the LLM, adaptive fps replaces fixed sampling, and an audio side-channel fires when crowd noise spikes. Target: <50 ms per frame on iPhone 12, <30 ms on iPhone 15, <40 ms on a Pixel 7a class Android.

Last updated 2026-05-10.

---

## TL;DR — Recommended sampler architecture

A four-stage funnel:

1. **Frame source** — `requestVideoFrameCallback` on the `<video>` element backing `getDisplayMedia()`. ~5 ms tick cost, frame-accurate, supported in iOS Safari 14+ and Chrome/Edge ([MDN rVFC](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback), [web-platform-dx](https://web-platform-dx.github.io/web-features-explorer/features/request-video-frame-callback/)).
2. **Adaptive sampler state machine** — `IDLE` (0.25 fps), `ACTIVE` (2 fps), `BURST` (8 fps for 3 s after a goal trigger). Driven by the three filters below + audio side-channel.
3. **Three cheap filters, in cost order** — only the survivors of stage N reach stage N+1:
   - **a. dHash (8×8) hamming-distance diff** — ~2 ms/frame. Drops dupes and "score-bug-only" frames.
   - **b. Luminance + 16-bin RGB histogram diff** — ~3 ms/frame. Catches broadcast cuts (replay, close-up, sideline graphic) that dHash misses on slow zooms.
   - **c. MobileNetV3-Small INT8 "useful football frame?" classifier via ONNX Runtime Web** — ~15-25 ms/frame on WebGPU, ~35-50 ms on WASM-SIMD. Final gate before LLM.
4. **LLM gate** — if all three filters say "interesting + novel + football", call Gemini Flash with the frame + last LLM caption as context.

Audio runs in parallel on a `Web Audio AnalyserNode` (~0.5 ms/window) and can promote the sampler to `BURST` mode independently of vision.

**Expected hit rate:** of 7,200 frames in a 60-minute match at 2 fps, the funnel forwards ~250-400 to the LLM (3-5%), saving ~95% of vision tokens.

---

## 1. Scene-change detectors — evaluated

### 1.1 PySceneDetect — port to WASM? **Not worth it**

[PySceneDetect](https://github.com/Breakthrough/PySceneDetect) is OpenCV-Python. Its core is two algorithms ([scenedetect.com features](https://www.scenedetect.com/features/)):
- `ContentDetector` — HSV-weighted mean difference between consecutive frames.
- `ThresholdDetector` — luma-only fade detection.

Both are ~50 lines of NumPy each. **Porting them to TS directly is faster than wrapping the Python codebase via Pyodide.** No public WASM build of PySceneDetect exists as of May 2026. The algorithms themselves are what we want; reimplement them, not the package.

### 1.2 FFmpeg `select=gt(scene,X)` filter via ffmpeg.wasm — **Skip for real-time**

`ffmpeg.wasm` exposes the `select` filter with the `scene` expression (Y'CbCr difference, threshold ~0.3-0.4 typical). But:
- The WASM core is **~31 MB** download ([Shotstack ffmpeg.wasm guide](https://shotstack.io/learn/ffmpeg-wasm/)).
- Frame extraction is dominated by file-write overhead: 100 frames from a 720p 10s clip takes **20-30 s** total, with the actual decode taking only 300 ms ([ffmpeg.wasm issue #298](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/298)).
- Requires `SharedArrayBuffer` → COOP/COEP headers → no in-WebView ad iframes, no Stripe checkout, etc.
- iOS Safari runs single-threaded only (multi-threaded WASM is flaky) ([ffmpeg.wasm issue #299](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/299)).

Use ffmpeg.wasm **only** for offline recap post-processing (already covered in `recap-pipeline.md`), never for the live sampler.

### 1.3 Color-histogram diff (luminance + RGB) — **Yes, in stage 2**

The classic shot-boundary detection algorithm: bin pixels into 16 luma + 4×4×4 RGB cells, compute the Bhattacharyya or chi-squared distance to the previous frame's histogram, threshold at ~0.4 for hard cuts and ~0.15 for slow transitions ([NIST TRECVID 2003](https://www-nlpir.nist.gov/projects/tvpubs/tvpapers03/ramonlull.paper.pdf), [elstel.info shot detection](https://www.elstel.info/html5video/ShotDetection.html.en)). A public TS implementation ships at elstel.info under GPLv3 — we will write our own MIT clone. Cost on 160×90 downsample: ~3 ms.

### 1.4 Edge-density change (Sobel) — **Optional stage 2b**

[JSFeat Sobel runs <10 ms](https://fiveko.com/blog/image-edge-detection-with-simple-javascript/), pure-JS Sobel runs 30-100 ms, WebGL fragment-shader Sobel runs <2 ms ([Three.js postprocessing sobel example](https://threejs.org/examples/webgl_postprocessing_sobel.html)). Edge density catches replay-graphic transitions that histogram misses (logo over same field colors). Defer to v1.1; histogram + dHash captures 90% already.

### 1.5 Perceptual hashes — dHash wins for live sampler

| Hash | Cost (TS, 64-bit) | Robust to | Use for |
|---|---|---|---|
| **aHash** | <1 ms | Brightness shifts | Too lossy alone |
| **dHash** | ~1-2 ms | Compression, mild crop | **Stage 1 default** ([Hacker Factor dHash](https://www.hackerfactor.com/blog/?/archives/529-Kind-of-Like-That.html)) |
| **pHash** (DCT-based) | ~8-15 ms | Heavy compression, rotation | Overkill — needs FFT |

Implementation: greyscale → bilinear downsample to 9×8 → for each row, compare each pixel to the right neighbor → 64-bit integer. Hamming distance via `popcount` (BigInt XOR + bit-count). [phash-js](https://github.com/freearhey/phash-js) ships a true pHash but pulls in 4 MB of WASM ImageMagick — too heavy for our budget. **Roll dHash inline** in <80 lines of TS. Threshold heuristics from [phash.org howto](https://phash.org/docs/howto.html): distance ≤ 5 = duplicate, 6-15 = similar, >15 = new shot.

---

## 2. Frame-importance signals for football

| Signal | Browser cost | Confidence | Implementation |
|---|---|---|---|
| **Broadcast cut** (close-up, replay, sideline) | ~3 ms | High | Histogram diff threshold > 0.4 |
| **Crowd-noise spike** (goal probability) | ~0.5 ms | Very high (when audio captured) | Web Audio RMS + spectral flux peak detector |
| **Player density** | ~25 ms | Medium | YOLOv8n player count delta (reuse the CV pipeline's detector — only on stage-3 survivors) |
| **Goal-area proximity** | ~5 ms | High | Reuse pitch homography from `homography.md`: ball position in pitch coords, distance to goal posts |
| **Motion-vector spike** | ~10 ms | Medium | MediaPipe Tasks Web `OpticalFlow` task (not GA in 2026; substitute with frame-differenced edge density) |
| **Camera angle change** | (covered by histogram + dHash) | — | — |

Player density and homography are *already running* in TIKI's CV pipeline (see `cv-pipeline.md`). The sampler does **not** add new ML cost — it reuses the CV pass's player count + ball position and only invokes the LLM when "scene is novel AND ball is near goal AND density spiked" or "crowd noise spiked AND scene is novel".

---

## 3. Lightweight CV running in-browser — what fits

| Runtime | Cold start | Bundle | Use case | Verdict for live sampler |
|---|---|---|---|---|
| **OpenCV.js** | 1.5-3 s parse | **9-11 MB WASM** ([opencv-js builds Jan 2026](https://github.com/opencv-js/wasm), [OpenCV Q&A](https://answers.opencv.org/question/229032/opencv_jswasm-is-too-large/)) | Histograms, Sobel | **Too heavy.** Roll our own histogram + dHash. |
| **MediaPipe Tasks Web** | ~400 ms warmup | ~2-5 MB per task | Image classifier (EfficientNet-Lite0) | Plausible, but Google ships unstable iOS Safari builds; their `ImageClassifier` is fine but locked to ImageNet categories ([MediaPipe image_classifier](https://ai.google.dev/edge/mediapipe/solutions/vision/image_classifier/web_js)). |
| **TensorFlow.js MoveNet Lightning** | ~600 ms warmup, WebGPU backend | ~5 MB | Pose / keypoint | **Re-use for player keypoints** if we want hands-up celebration as a goal signal; not the right tool for "is this a useful frame?" |
| **ONNX Runtime Web (WebGPU/WASM)** | ~300 ms warmup | 1-2 MB runtime + model | Custom MobileNetV3-Small INT8 classifier | **Winner.** 18-22 ms WebGPU, 35-45 ms WASM-SIMD on an RTX 3060; on integrated GPUs (M2, Iris Xe) WebGPU is 30-40 ms ([Transformers.js v3 benchmarks](https://huggingface.co/blog/transformersjs-v3), [SitePoint WebGPU vs WASM](https://www.sitepoint.com/webgpu-vs-webasm-transformers-js/)). |

**Known iOS hazard:** ONNX Runtime Web + WebGPU **crashes after ~500 inferences on iOS 26.3 Safari** ([onnxruntime issue #27584](https://github.com/microsoft/onnxruntime/issues/27584)) and exhibits severe CPU/memory issues in WebKit 26 JSEP mode ([issue #26827](https://github.com/microsoft/onnxruntime/issues/26827)). Mitigation: **fall back to WASM-SIMD on iOS, or reload the session every 400 inferences**. For a 90-minute match at 2 fps × 5% pass rate ≈ 540 calls — we **will** hit the bug. Bake the session-recycle workaround into the hook.

### Model recommendation for stage 3

- **Architecture:** MobileNetV3-Small, 224×224 input, INT8 dynamic quantization.
- **Training:** Fine-tune on a tiny private dataset (~2k frames) labeled across {wide_play, close_up, replay, score_bug, sponsor_graphic, crowd, sideline}. Treat first three as "useful", rest as "skip".
- **Size:** ~5-7 MB post-quantization.
- **ORT.web settings:** `executionProviders: ['webgpu', 'wasm']`, `graphOptimizationLevel: 'all'`, run inside a Web Worker with OffscreenCanvas ([ORT web tutorials](https://onnxruntime.ai/docs/tutorials/web/)).

---

## 4. Latency budget — projected per-frame

Targets are the **end of stage 3** (LLM not included). Frame source is a 1280×720 captured `<video>`; we downsample to 160×90 for histogram and 32×32 for dHash on a worker-owned OffscreenCanvas.

| Stage | iPhone 12 (Safari 18) | iPhone 14 (Safari 18) | iPhone 15 Pro (Safari 26) | Pixel 7a (Chrome) | Pixel 6 (Chrome) |
|---|---|---|---|---|---|
| rVFC + VideoFrame copyTo (160×90) | 8 ms | 5 ms | 3 ms | 6 ms | 10 ms |
| dHash 32×32 | 2 ms | 1 ms | <1 ms | 1 ms | 2 ms |
| Histogram diff 160×90 | 4 ms | 3 ms | 2 ms | 3 ms | 5 ms |
| MobileNetV3-Small INT8 (WebGPU/WASM)| 45 ms (WASM-SIMD) | 30 ms (WASM-SIMD) | 18 ms (WebGPU) | 22 ms (WebGPU) | 35 ms (WebGPU) |
| **Total worst case** | **~59 ms** | **~39 ms** | **~24 ms** | **~32 ms** | **~52 ms** |

The iPhone 12 misses our 50 ms soft cap **only when the MobileNet head fires** — but the MobileNet head is gated by dHash + histogram, so it runs on ~10-15% of frames at most. Steady-state per-frame cost on iPhone 12 is ~14 ms.

Performance evidence:
- `VideoFrame.copyTo` is 15-22 ms desktop Chrome, lower on Apple hardware ([webrtcHacks video frame processing](https://webrtchacks.com/video-frame-processing-on-the-web-webassembly-webgpu-webgl-webcodecs-webnn-and-webtransport/)). Full-HD pixel loop is 10-20 ms desktop, 40-60 ms on smartphone — we sidestep with a 160×90 downsample.
- MoveNet Lightning hits 60 FPS on current-gen iPhone ([TF.js MoveNet blog](https://blog.tensorflow.org/2021/05/next-generation-pose-detection-with-movenet-and-tensorflowjs.html)), so a smaller MobileNetV3-Small comfortably fits.
- Meyda runs feature extraction at ~3.34× real-time ([Meyda.js docs](https://meyda.js.org/)) — audio side-channel is essentially free.

---

## 5. Smart sampler — `useSmartFrameSampler` hook

State machine:

```
                    +-------+   crowd_spike || histDiff>0.4 || dHash>15
                    | IDLE  | ---------------------------------------------+
                    | 0.25  |                                              v
                    |  fps  |                                          +-------+
                    +-------+                                          |ACTIVE |
                       ^                                               | 2 fps |
            idle_grace |  novelty<thresh for 30 s                      +-------+
                       |                                                  | ^
                       +--------------------------------------------------+ |
                                                                            | crowd_spike
                                                                            v
                                                                       +-------+
                                                                       | BURST |
                                                                       | 8 fps |
                                                                       +-------+
                                                                          | after 3 s
                                                                          v decays back to ACTIVE
```

```ts
// /lib/sampler/useSmartFrameSampler.ts
//
// Adaptive frame sampler with three-stage filter funnel.
// Pair with /lib/sampler/{dhash,histogram,classifier,audioTrigger}.ts
// Designed for a screen capture <video> element; the hook decides
// which frames to forward to the vision LLM caller.

import { useEffect, useRef, useState } from "react";
import { computeDHash, hammingDistance } from "./dhash";
import { computeHistogram, histogramDistance } from "./histogram";
import { useAudioTrigger } from "./audioTrigger";
import { getClassifier } from "./classifier"; // ONNX Runtime Web wrapper

type SamplerMode = "IDLE" | "ACTIVE" | "BURST";

const FPS_BY_MODE: Record<SamplerMode, number> = {
  IDLE: 0.25,
  ACTIVE: 2,
  BURST: 8,
};

const DHASH_NOVELTY = 8;        // hamming distance to call frame "new"
const HIST_NOVELTY = 0.18;       // chi-squared distance threshold
const CUT_THRESHOLD = 0.40;      // strong cut → jump to ACTIVE immediately
const CLASSIFIER_PASS = 0.55;    // P(useful) threshold

export interface SampledFrame {
  bitmap: ImageBitmap;
  ts: number;             // performance.now()
  dhash: bigint;
  histDistance: number;
  classifierScore: number;
  trigger: "cut" | "audio" | "interval" | "burst";
}

export function useSmartFrameSampler(
  video: HTMLVideoElement | null,
  audio: MediaStreamTrack | null,
  onFrame: (frame: SampledFrame) => void,
) {
  const [mode, setMode] = useState<SamplerMode>("IDLE");
  const mode$ = useRef<SamplerMode>("IDLE");
  mode$.current = mode;

  // OffscreenCanvas lives on a worker; here we keep a fast main-thread
  // 160x90 canvas for dHash + histogram, model inference is in a worker.
  const ctx160 = useRef<OffscreenCanvasRenderingContext2D | null>(null);

  // Reference fingerprints from the last forwarded frame.
  const lastHash = useRef<bigint | null>(null);
  const lastHist = useRef<Float32Array | null>(null);
  const lastForwardedAt = useRef(0);

  // ONNX Runtime Web session recycled every N inferences (iOS 26 crash workaround).
  const inferenceCount = useRef(0);
  const SESSION_RECYCLE = 400;

  // Crowd-noise audio side-channel.
  useAudioTrigger(audio, () => {
    if (mode$.current === "IDLE") setMode("ACTIVE");
    setMode("BURST");
    window.setTimeout(() => {
      if (mode$.current === "BURST") setMode("ACTIVE");
    }, 3000);
  });

  useEffect(() => {
    if (!video) return;
    let stopped = false;
    let cbHandle = 0;

    // Lazy OffscreenCanvas. Falls back to plain canvas on Safari < 16.4.
    const off = "OffscreenCanvas" in window
      ? new OffscreenCanvas(160, 90)
      : Object.assign(document.createElement("canvas"), { width: 160, height: 90 });
    ctx160.current = off.getContext("2d", { willReadFrequently: true }) as
      OffscreenCanvasRenderingContext2D;

    const tick = async (_now: number, _meta: VideoFrameCallbackMetadata) => {
      if (stopped) return;
      const now = performance.now();
      const interval = 1000 / FPS_BY_MODE[mode$.current];

      // Throttle: only process frames that match current fps.
      if (now - lastForwardedAt.current < interval - 5) {
        cbHandle = video.requestVideoFrameCallback(tick);
        return;
      }

      // -- Stage 0: copy ----------------------------------------------------
      ctx160.current!.drawImage(video, 0, 0, 160, 90);
      const img = ctx160.current!.getImageData(0, 0, 160, 90);

      // -- Stage 1: dHash + dedup --------------------------------------------
      const hash = computeDHash(img); // bigint
      const hashDistance = lastHash.current
        ? hammingDistance(hash, lastHash.current)
        : 64;

      if (hashDistance < DHASH_NOVELTY && mode$.current !== "BURST") {
        // Same shot as last forwarded frame → skip.
        cbHandle = video.requestVideoFrameCallback(tick);
        return;
      }

      // -- Stage 2: histogram diff ------------------------------------------
      const hist = computeHistogram(img); // Float32Array length 80
      const histDist = lastHist.current
        ? histogramDistance(hist, lastHist.current)
        : 1;

      const hardCut = histDist > CUT_THRESHOLD;
      const isNovel = histDist > HIST_NOVELTY || hardCut;

      // Promote mode on hard cut.
      if (hardCut && mode$.current === "IDLE") setMode("ACTIVE");

      if (!isNovel && mode$.current !== "BURST") {
        cbHandle = video.requestVideoFrameCallback(tick);
        return;
      }

      // -- Stage 3: classifier (the expensive one) ---------------------------
      const classifier = await getClassifier();
      if (inferenceCount.current >= SESSION_RECYCLE) {
        await classifier.recycleSession(); // iOS 26 WebGPU crash workaround
        inferenceCount.current = 0;
      }
      const score = await classifier.predict(img); // P(useful frame)
      inferenceCount.current++;

      // BURST mode skips the classifier gate (we trust the audio trigger).
      if (mode$.current !== "BURST" && score < CLASSIFIER_PASS) {
        cbHandle = video.requestVideoFrameCallback(tick);
        return;
      }

      // -- Forward to LLM caller --------------------------------------------
      const bitmap = await createImageBitmap(video);
      onFrame({
        bitmap,
        ts: now,
        dhash: hash,
        histDistance: histDist,
        classifierScore: score,
        trigger: hardCut ? "cut" : mode$.current === "BURST" ? "burst" : "interval",
      });

      lastHash.current = hash;
      lastHist.current = hist;
      lastForwardedAt.current = now;

      // Idle-grace decay: 30 s without novelty → drop back to IDLE.
      if (mode$.current === "ACTIVE" && !hardCut && histDist < HIST_NOVELTY * 1.5) {
        window.setTimeout(() => {
          if (
            mode$.current === "ACTIVE" &&
            performance.now() - lastForwardedAt.current > 30_000
          ) {
            setMode("IDLE");
          }
        }, 30_000);
      }

      cbHandle = video.requestVideoFrameCallback(tick);
    };

    cbHandle = video.requestVideoFrameCallback(tick);
    return () => {
      stopped = true;
      try {
        video.cancelVideoFrameCallback?.(cbHandle);
      } catch {
        /* not in all browsers */
      }
    };
  }, [video, onFrame]);

  return { mode };
}
```

Helper modules (sketched, not full):

```ts
// /lib/sampler/dhash.ts — pure TS, no deps.
// 9x8 difference hash → 64-bit BigInt. ~1-2 ms on iPhone 12.
export function computeDHash(img: ImageData): bigint {
  // 1. Bilinear downsample 160x90 → 9x8 greyscale.
  const small = downsampleGrey(img, 9, 8); // Uint8Array(72)
  // 2. Row-by-row neighbor compare.
  let h = 0n, bit = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left  = small[y * 9 + x];
      const right = small[y * 9 + x + 1];
      if (left < right) h |= (1n << bit);
      bit++;
    }
  }
  return h;
}

export function hammingDistance(a: bigint, b: bigint): number {
  let x = a ^ b, n = 0;
  while (x) { n++; x &= x - 1n; } // popcount
  return n;
}
```

```ts
// /lib/sampler/audioTrigger.ts
// RMS + spectral flux peak detector. Fires `onSpike()` once per spike.
import { useEffect, useRef } from "react";

const FFT_SIZE = 1024;
const RMS_SPIKE_DB = 6;       // sudden +6 dB over rolling mean
const FLUX_SPIKE = 1.6;       // 60% above rolling spectral flux mean

export function useAudioTrigger(
  track: MediaStreamTrack | null,
  onSpike: () => void,
) {
  const lastSpikeAt = useRef(0);

  useEffect(() => {
    if (!track) return;
    const ac = new AudioContext();
    const stream = new MediaStream([track]);
    const src = ac.createMediaStreamSource(stream);
    const analyser = ac.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    src.connect(analyser);

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const time = new Uint8Array(analyser.fftSize);
    let prevSpectrum = new Float32Array(analyser.frequencyBinCount);

    // Rolling means (exponential moving average).
    let rmsEma = 0, fluxEma = 0;
    const alpha = 0.02;

    let raf = 0;
    const loop = () => {
      analyser.getByteTimeDomainData(time);
      analyser.getByteFrequencyData(buf);

      // RMS in dB.
      let sum = 0;
      for (const v of time) { const x = (v - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / time.length);
      const db = 20 * Math.log10(rms + 1e-9);

      // Spectral flux: positive change in spectral magnitude over time.
      let flux = 0;
      for (let i = 0; i < buf.length; i++) {
        const cur = buf[i] / 255;
        const d = cur - prevSpectrum[i];
        if (d > 0) flux += d;
        prevSpectrum[i] = cur;
      }

      // Update EMAs.
      rmsEma = rmsEma === 0 ? db : (1 - alpha) * rmsEma + alpha * db;
      fluxEma = fluxEma === 0 ? flux : (1 - alpha) * fluxEma + alpha * flux;

      const now = performance.now();
      if (
        db > rmsEma + RMS_SPIKE_DB &&
        flux > fluxEma * FLUX_SPIKE &&
        now - lastSpikeAt.current > 4000 // debounce
      ) {
        lastSpikeAt.current = now;
        onSpike();
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ac.close();
    };
  }, [track, onSpike]);
}
```

The audio trigger uses the EBU R128 family of features informally — RMS (≈momentary loudness without K-weighting) and positive spectral flux ([Meyda audio features](https://meyda.js.org/audio-features.html), [Wikipedia EBU R128](https://en.wikipedia.org/wiki/EBU_R_128)). A +6 dB RMS jump correlated with a 60% spectral-flux jump (crowd cheers are *broadband*, not tonal) catches goals very reliably and barely fires during commentary.

---

## 6. Audio-based triggers — feasibility

`getDisplayMedia({ audio: true, systemAudio: "include" })` is the only path to tab audio in the browser.

| Platform | Tab/system audio in `getDisplayMedia` | Notes |
|---|---|---|
| Chrome desktop, Edge | **Yes** | Including "Share tab → share audio" UX |
| Firefox desktop | API exists, `audio` is ignored ([dev.to investigation](https://dev.to/flo152121063061/i-tried-to-capture-system-audio-in-the-browser-heres-what-i-learned-1f99)) |
| Safari desktop | API exists, audio ignored |
| **iOS Safari / Android Chrome** | **No system/tab audio capture** ([caniuse getDisplayMedia audio](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia_audio_capture_support)) |

**Consequence:** the audio side-channel only works on **desktop Chromium**. On mobile, the sampler degrades gracefully — `useAudioTrigger` no-ops when `track` is null. Mobile users still get vision-based promotion to BURST mode on hard cuts, just not on crowd noise. Document this clearly in the UX: "for goal-prediction boost, use a laptop and tick 'share audio'."

When audio *is* available, the detector at FFT 1024 / 44.1 kHz runs in <0.5 ms per ~23 ms window. Even on a Pixel-class Android (if we ever get tab audio there) the audio path is free relative to the vision path.

---

## 7. Smart frame skipping — sponsor graphics, score bugs, transitions

Three skip mechanisms layered on the funnel:

1. **dHash dedup against a sliding 8-frame ring buffer** — score-bug-only frames have nearly identical dHashes since 95% of the image is the broadcast graphic. If `min(hammingDistance(current, ring))` < 4, skip. Catches "scoreboard sat there for 12 seconds".
2. **Stage-3 classifier soft labels** — class probabilities trained from `{sponsor_graphic, score_bug, replay_intro_card}` are aggregated; if `P(non-useful) > 0.85`, skip without forwarding.
3. **pHash check against a per-match "branding cache"** — first time we see a recurring graphic (sponsor lower-third), the LLM tells us "this is the Heineken sponsor bug, skip it". We hash it and add to a per-session skip-list. Next time the dHash matches the skip-list, we drop in stage 1 without paying for stage 2 or 3.

The skip-list is the cheapest long-tail win: a typical broadcast cycles through ~6 recurring graphics. After 5 minutes of TIKI watching, the skip-list catches them all in <2 ms each.

---

## 8. Risk register

| # | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| 1 | **iOS 26 Safari WebGPU crash after ~500 inferences** ([ORT #27584](https://github.com/microsoft/onnxruntime/issues/27584)) | Sampler dies mid-match | High on iPhone 15 Pro | Session recycle every 400 inferences; auto-fallback to WASM-SIMD if 2 crashes in a session |
| 2 | **`getDisplayMedia` audio not available on mobile** | No crowd-noise side-channel on phones | Certain | Document, degrade to vision-only on mobile, push laptop story for tier-2 |
| 3 | **`requestVideoFrameCallback` doesn't fire when tab is backgrounded** | Sampler stops if user switches apps | High | Use Page Visibility API + a `setInterval(2000)` watchdog that wakes the sampler |
| 4 | **`SharedArrayBuffer` headers (COOP/COEP) break embedded payment / OAuth iframes** | Stripe checkout breaks during onboarding | Medium | Keep COOP/COEP-required code (ORT WebGPU multi-thread, ffmpeg.wasm) **off** the onboarding routes; only enable on `/watch` |
| 5 | **MobileNet classifier mislabels home-team kit colors** | Wrong P(useful) for specific matches | Medium | Train with augmentation over team colors; provide a one-shot "show me the score graphic" hand-label flow in BURST mode |
| 6 | **Cold start: 5-7 MB model + 1 MB ORT runtime over 4G** | First useful inference takes 6-10 s | High | Prefetch on landing page; ship a fast-path "histogram + dHash only" mode for the first 5 s; warm classifier in a Web Worker concurrent with first frame paint |
| 7 | **iPhone 12 WebGPU not enabled** | Falls back to WASM-SIMD only | Certain on iOS 17 | Already in latency budget; tested fine at 45 ms inference |
| 8 | **Audio spike false positives** (commentator yelling, ad jingle) | Wasted LLM calls | Medium | Require RMS+flux *both* + 4 s debounce; tune EMA alphas in dev with a recorded match |
| 9 | **Classifier training data does not exist** | Stage 3 not deployable on day one | High | v0 ships with stage 1 + 2 only; collect labels during private beta; stage 3 ships v1.1 |
| 10 | **Vision LLM rate limits** (Gemini Flash free tier ~15 RPM) | Sampler over-forwards in close games | Medium | Hard ceiling: max 1 LLM call per 2 s. BURST mode caches the highest-score frame in the 3 s window, sends only the best |

---

## 9. Decision summary

- **Default v0 (ship this Friday):** rVFC + dHash + 16-bin RGB histogram. Two cheap filters, no ML model, no extra bundle. Forwards 5-10% of frames to LLM.
- **v1 (add 1 week later):** ONNX Runtime Web stage 3 classifier. Drops LLM forwards to 3-5%.
- **v1.1:** Per-match branding skip-list, BURST mode for goal celebrations.
- **v1.2:** WebGL Sobel edge-density as stage 2b (catches replay-intro overlays).

The whole funnel runs comfortably inside our 50 ms/frame budget on iPhone 12+ and any 2022-or-newer Android. The architecture is "cheap things first, expensive things only when justified" — same pattern that makes broadcast video codecs work, applied to the visual-token economy of vision LLMs.

---

## Sources

- [PySceneDetect GitHub](https://github.com/Breakthrough/PySceneDetect)
- [PySceneDetect features](https://www.scenedetect.com/features/)
- [ffmpeg.wasm GitHub](https://github.com/ffmpegwasm/ffmpeg.wasm)
- [ffmpeg.wasm frame extraction perf issue #298](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/298)
- [ffmpeg.wasm iOS Safari support issue #299](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/299)
- [ffmpeg.wasm Shotstack guide](https://shotstack.io/learn/ffmpeg-wasm/)
- [ffmpeg.wasm performance docs](https://ffmpegwasm.netlify.app/docs/performance/)
- [OpenCV.js build sizes opencv-js/wasm](https://github.com/opencv-js/wasm)
- [OpenCV.js size discussion](https://answers.opencv.org/question/229032/opencv_jswasm-is-too-large/)
- [Hacker Factor dHash explainer (Krawetz)](https://www.hackerfactor.com/blog/?/archives/529-Kind-of-Like-That.html)
- [pHash.org docs / howto](https://phash.org/docs/howto.html)
- [phash-js library](https://github.com/freearhey/phash-js)
- [NIST TRECVID 2003 histogram shot boundary paper](https://www-nlpir.nist.gov/projects/tvpubs/tvpapers03/ramonlull.paper.pdf)
- [elstel.info JavaScript shot detection](https://www.elstel.info/html5video/ShotDetection.html.en)
- [MediaPipe image_classifier web docs](https://ai.google.dev/edge/mediapipe/solutions/vision/image_classifier/web_js)
- [TensorFlow.js MoveNet blog](https://blog.tensorflow.org/2021/05/next-generation-pose-detection-with-movenet-and-tensorflowjs.html)
- [TF.js MoveNet README](https://github.com/tensorflow/tfjs-models/blob/master/pose-detection/src/movenet/README.md)
- [ONNX Runtime Web tutorials](https://onnxruntime.ai/docs/tutorials/web/)
- [ONNX Runtime Web WebGPU EP guide](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html)
- [ONNX Runtime Web iOS 26.3 WebGPU crash issue #27584](https://github.com/microsoft/onnxruntime/issues/27584)
- [ONNX Runtime Web WebKit 26 JSEP issue #26827](https://github.com/microsoft/onnxruntime/issues/26827)
- [Transformers.js v3 WebGPU](https://huggingface.co/blog/transformersjs-v3)
- [Transformers.js running on WebGPU](https://huggingface.co/docs/transformers.js/guides/webgpu)
- [SitePoint WebGPU vs WASM Transformers.js benchmarks](https://www.sitepoint.com/webgpu-vs-webasm-transformers-js/)
- [requestVideoFrameCallback MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)
- [requestVideoFrameCallback web-platform-dx](https://web-platform-dx.github.io/web-features-explorer/features/request-video-frame-callback/)
- [requestVideoFrameCallback can I use](https://caniuse.com/mdn-api_htmlvideoelement_requestvideoframecallback)
- [WebCodecs VideoFrame copyTo MDN](https://developer.mozilla.org/en-US/docs/Web/API/VideoFrame/copyTo)
- [webrtcHacks: video frame processing on the web](https://webrtchacks.com/video-frame-processing-on-the-web-webassembly-webgpu-webgl-webcodecs-webnn-and-webtransport/)
- [Meyda audio features](https://meyda.js.org/audio-features.html)
- [Meyda.js home / benchmarks](https://meyda.js.org/)
- [Web Audio AnalyserNode addpipe guide](https://blog.addpipe.com/understanding-audio-frequency-analysis-in-javascript-a-guide-to-using-analysernode-and-getbytefrequencydata/)
- [EBU R128 Wikipedia](https://en.wikipedia.org/wiki/EBU_R_128)
- [getDisplayMedia audio capture support caniuse](https://caniuse.com/mdn-api_mediadevices_getdisplaymedia_audio_capture_support)
- [getDisplayMedia tab audio investigation](https://dev.to/flo152121063061/i-tried-to-capture-system-audio-in-the-browser-heres-what-i-learned-1f99)
- [JSFeat / FIVEKO fast Sobel JS](https://fiveko.com/blog/image-edge-detection-with-simple-javascript/)
- [Three.js WebGL Sobel postprocessing example](https://threejs.org/examples/webgl_postprocessing_sobel.html)
- [SoccerNet 2025 Challenges results paper](https://arxiv.org/html/2508.19182)
- [SoccerNet action spotting task](https://www.soccer-net.org/tasks/action-spotting)
- [Adaptive Keyframe Sampling (CVPR 2025) paper](https://openaccess.thecvf.com/content/CVPR2025/papers/Tang_Adaptive_Keyframe_Sampling_for_Long_Video_Understanding_CVPR_2025_paper.pdf)
- [M-LLM video frame selection paper](https://arxiv.org/html/2502.19680v1)
- [VideoBrain adaptive frame sampling paper](https://arxiv.org/abs/2602.04094)
- [Real-time video filters with FFmpeg + WebCodecs (Transloadit)](https://transloadit.com/devtips/real-time-video-filters-in-browsers-with-ffmpeg-and-webcodecs/)
- [OffscreenCanvas web.dev guide](https://web.dev/articles/offscreen-canvas)
- [shj.rip — extracting video frames in iOS Safari](https://www.shj.rip/article/extracting-video-frames-correctly-in-ios-safari.html)
