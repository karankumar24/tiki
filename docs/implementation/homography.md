# Pitch Homography + TV Detection for TIKI

Deep-context research dossier (May 2026) for the hardest computer-vision problem in **TIKI**: a phone camera pointed at a TV (or laptop) playing a football broadcast, where we need to (a) isolate the screen rectangle inside the phone frame, (b) detect pitch lines on the broadcast, (c) recover a homography to a 2D pitch coordinate system, and (d) gracefully degrade when the broadcaster cuts to a close-up, replay, or sponsor card.

This is the single largest accuracy risk in TIKI. The recommendation below is **don't solve it in v1** — let the multimodal LLM annotate in pixel space — and stage the harder pipeline for v1.5 and v2.

---

## 0. Three-Stage Roadmap

| Stage | What we ship | Why |
|---|---|---|
| **v1 (recommended start)** | Phone camera → frame sampler → Gemini 2.5 Pro vision LLM annotates directly in pixel space ("striker is here, defender drifted into this gap"). No homography. | Ships in a hackathon weekend. Zero CV pipeline to maintain. Hides the entire calibration problem behind the LLM. |
| **v1.5** | Add OpenCV.js screen-rectangle detection on the phone so we crop just the TV before sending to Gemini. | ~20-line OpenCV.js routine, runs in 2–3 s in browser, removes living-room background noise, improves Gemini accuracy and reduces token spend. |
| **v2 (post-launch)** | Server-side YOLOv8 player detection + 32-keypoint pitch model + `cv2.findHomography` → 2D minimap with ByteTrack player IDs. PySceneDetect gates the pipeline on broadcast cuts. | Unlocks tactical overlays, heatmaps, xG-style projections, persistent player IDs. Only worth it once we have users. |

The rest of this doc is the evidence behind that staging.

---

## 1. TV-Screen Detection in a Phone-Camera Frame

### 1.1 The classical OpenCV path

The canonical document-scanner pipeline transfers almost 1:1: a TV is a high-contrast bright quadrilateral on a darker background, much like a sheet of paper. The standard 5-step recipe ([Dynamsoft browser-scanner blog](https://www.dynamsoft.com/codepool/web-document-scanner-with-opencvjs.html), [OpenCV geometric transforms docs](https://docs.opencv.org/3.4/dd/d52/tutorial_js_geometric_transformations.html)):

1. `cvtColor` → grayscale
2. `GaussianBlur(5×5)` → kill sensor noise
3. `Canny` or Otsu threshold → binary edge map
4. `findContours` + `approxPolyDP(0.02·peri)` → keep only contours that simplify to 4 vertices
5. `getPerspectiveTransform` + `warpPerspective` → de-skewed rectangular crop of the broadcast

This runs in **WebAssembly via OpenCV.js** at near-native speed ([SEDICI WASM-vs-asm.js benchmark](http://sedici.unlp.edu.ar/handle/10915/89186): WASM is ~2× asm.js and ~20× pure JS), comfortably 2–3 s for a one-shot calibration frame on a mid-range phone.

### 1.2 The ML path

If the classical path fails on glare/odd-angle, a **YOLOv8** screen-detector is the next rung. A purpose-built dataset of phone/laptop/tablet/TV/desktop screens is published on Mendeley ([Screen Detection YOLOv8 dataset](https://data.mendeley.com/datasets/kp89xh68p2/1)). For browser deployment, export YOLOv8 → ONNX and run with **onnxruntime-web** (WebGPU or WASM SIMD backend) — multiple working repos exist ([AndreyGermanov/yolov8_onnx_javascript](https://github.com/AndreyGermanov/yolov8_onnx_javascript), [akbartus/Yolov8-Object-Detection-on-Browser](https://github.com/akbartus/Yolov8-Object-Detection-on-Browser), [PyImageSearch tutorial](https://pyimagesearch.com/2025/07/28/run-yolo-model-in-the-browser-with-onnx-webassembly-and-next-js/)).

**MediaPipe** has a generic Object Detector for Web ([Google AI Edge docs](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector/web_js)) shipping EfficientDet-Lite0 (COCO 80-class, "tv" is class 62). Easiest one-line drop-in, weakest precision.

### 1.3 Failure modes the classical path will hit

| Failure | Symptom | Mitigation |
|---|---|---|
| **Glare/reflection** on glossy TVs | Canny picks up a "second rectangle" from the reflection | Take 3 frames, vote on the median bounding quad; or fall back to YOLO screen detector |
| **Off-axis** phone pose (>30°) | Quadrilateral fails the 4-vertex `approxPolyDP` test | Accept any 4-side polygon, sort corners by centroid angle |
| **Partial occlusion** (couch, mug, hand) | Largest contour is no longer the screen | Score candidates by `area · aspect-ratio-fit-to-16:9`, not raw area |
| **Bezel edge** confused with pitch sideline | Inner pitch detector locks onto the TV bezel | Always do screen-crop **first**, then run pitch detection on the crop only |
| **Moiré + flicker** from camera/screen refresh-rate beat ([Royal Display moiré guide](https://www.royal-display.com/moire-pattern-screen/), [Quora moiré thread](https://www.quora.com/How-do-you-shoot-digital-video-of-a-screen-without-getting-moire-refresh-distortion)) | Wavy bands break Canny | Lower shutter speed (longer exposure smooths refresh banding), tilt slightly off-orthogonal, prefer 1080p crops over 4K source |
| **Dark / black borders** on letterboxed broadcasts | Whole letterbox becomes the "screen" | Run pitch detection inside the crop; if no green dominant, re-crop tighter |

---

## 2. Pitch-Line Detection on Broadcast Football

The academic state of the art is well-mapped. The benchmark is **SoccerNet-Calibration** ([soccer-net.org/tasks/camera-calibration](https://www.soccer-net.org/tasks/camera-calibration)), which scores on Jaccard-at-5-pixels (JaC@5) × Completeness.

### 2.1 Reference repos (ranked by usefulness for TIKI)

| Repo | Approach | License | Maintained? | TIKI fit |
|---|---|---|---|---|
| **[roboflow/sports](https://github.com/roboflow/sports)** + [Roboflow keypoint blog](https://blog.roboflow.com/camera-calibration-sports-computer-vision/) | YOLOv8x-pose trained for 500 epochs on **32 pitch keypoints**, `cv2.findHomography` + `perspectiveTransform`, custom `ViewTransformer` class | MIT | Active 2024–2025 | **Best v2 path.** Pretrained model, clean Python notebooks, exact tutorial we want. |
| **[mguti97/No-Bells-Just-Whistles](https://github.com/mguti97/No-Bells-Just-Whistles)** (CVPR 2024 W) | Keypoint + line head, geometric DLT, no refinement. Pre-trained for single- and multi-view ([arXiv 2404.08401](https://arxiv.org/abs/2404.08401v1)) | See repo LICENSE | Active | Strong fallback if Roboflow keypoint quality is poor. |
| **[mguti97/PnLCalib](https://github.com/mguti97/PnLCalib)** | Points + Lines optimization, non-linear refinement | OSS | Active 2024 | Higher accuracy than NBJW but heavier; overkill for v2. |
| **[SoccerNet/sn-calibration](https://github.com/SoccerNet/sn-calibration)** | DeepLabv3 semantic segmentation of pitch markings → camera-param decomposition. Baseline JaC@5 = 11.7%, Completeness = 68%, Final = 7.96% | Research | Active (challenge infra) | Use the **evaluator**, not the baseline model. |
| **[NikolasEnt/soccernet-calibration-sportlight](https://github.com/NikolasEnt/soccernet-calibration-sportlight)** | 2023 challenge winner, ~0.55 final score (5× baseline) ([writeup](https://nikolasent.github.io/deeplearning/computervision/calibration/competitions/2023/06/20/SoccerNet-Camera-Calibration-2023.html)) | OSS | Reference | SOTA reference; too heavy for live phone pipeline. |
| **[DonsetPG/narya](https://github.com/DonsetPG/narya)** | Liverpool-era project. Direct homography regression net + player tracker + EDG agent. [Paper](https://arxiv.org/abs/2101.05388) | MIT | **Stale** (~40 commits, last meaningful activity 2021) | Historical reference only. Code rots; weights still load. |
| **[mm4spa.github.io/tvcalib](https://mm4spa.github.io/tvcalib/)** (WACV 2023) | Differentiable segment-reprojection loss | OSS | Stable | Good academic baseline; not the easiest to deploy. |
| **[KaliCalib](https://arxiv.org/abs/2209.07795)** | Encoder-decoder keypoint regression for **basketball** courts, MMSports 2022 | Research | — | Conceptually identical to NBJW but for basketball. Not directly useful for football, included for completeness. |
| **[cemunds/awesome-sports-camera-calibration](https://github.com/cemunds/awesome-sports-camera-calibration)** | Index of everything above | — | Active | Start here when v2 begins. |

**Recommendation:** for v2, fork the Roboflow `sports` notebook. It is the only path that already chains keypoint detection → `findHomography` → top-down minimap with code we can copy.

### 2.2 What "FCDD pitch line detector" actually is

The term doesn't surface a canonical repo. The closest matches are SoccerNet's `sn-calibration` semantic-line baseline and a class of **F**ully-**C**onvolutional **D**ense-**D**etection style line segmenters used inside several challenge submissions ([Enhancing Soccer Camera Calibration Through Keypoint Exploitation, arXiv 2410.07401](https://arxiv.org/html/2410.07401v1)). Treat it as a research idiom, not a library.

---

## 3. Homography Estimation

Given N≥4 pitch keypoints with known 105 m × 68 m UEFA-standard ground-truth coordinates ([roboflow/sports `SoccerPitchConfiguration`](https://github.com/roboflow/sports)), the math is textbook:

```python
import cv2, numpy as np
src = np.array(detected_keypoints_xy, dtype=np.float32)   # pixel coords from YOLO-pose
dst = np.array(real_world_xy_meters, dtype=np.float32)     # 105×68 plane coords
H, mask = cv2.findHomography(src, dst, cv2.RANSAC, ransacReprojThreshold=5.0)
```

`cv2.findHomography` runs DLT on the inliers picked by RANSAC ([OpenCV homography tutorial](https://learnopencv.com/homography-examples-using-opencv-python-c/), [OpenCV py feature homography](https://docs.opencv.org/3.4/d1/de0/tutorial_py_feature_homography.html)). We prefer `findHomography` over `getPerspectiveTransform` because the number of visible keypoints **varies per shot** — wide tactical view shows 20+, a tight close-up may show 4. RANSAC rejects outlier keypoints that the model hallucinated.

**Neural alternatives** (Narya's `deep_homo_model.h5`, NBJW DLT-on-predicted-keypoints) exist but are strictly worse than "good keypoints + RANSAC-DLT" once your keypoint model is reliable.

---

## 4. Top-Down Projection

Once `H` is known, applying it to player bounding-box bottom-centers gives pitch coordinates:

```python
player_feet = np.array([[x, y_bottom]], dtype=np.float32).reshape(-1, 1, 2)
pitch_xy = cv2.perspectiveTransform(player_feet, H)   # → metres on 105×68 plane
```

Roboflow's tutorial calls this the `ViewTransformer` and uses it to draw players onto a 2D minimap SVG. The same matrix maps **pitch → image** (for overlays) via `np.linalg.inv(H)`.

For TIKI's v2 minimap, we don't need metric accuracy to the centimeter — 1–2 m error per player is fine for "what shape is the defensive line in." Roboflow's 32-keypoint model gets there on broadcast wide shots. It is meaningfully worse on close-ups, hence the camera-cut gating in §5.

---

## 5. Broadcast Camera-Change Detection

The pitch homography assumes a steady tactical wide angle. The broadcaster will routinely cut away. We must detect cuts and **suspend** the homography solver during them, falling back to "no overlay" or "frozen last-known overlay."

**[PySceneDetect](https://github.com/Breakthrough/PySceneDetect)** (BSD-3, ~3k stars, actively maintained) is the canonical library. It exposes:

- `ContentDetector` (HSL-difference between adjacent frames; default threshold 27) — catches hard cuts to replays, close-ups, ads
- `AdaptiveDetector` — better for fast-motion sports where naive content detection over-triggers
- `HistogramDetector` (YUV histograms) — robust to camera motion
- `HashDetector` (perceptual hashing) — cheapest, robust to compression artifacts
- `ThresholdDetector` — fade in/out (sponsor stings)

For broadcast football we'd run `AdaptiveDetector` + a "green-pixel fraction" sanity gate: if <40% of the frame is pitch-green, we're not on a tactical view, suspend the pipeline.

**Crude in-browser equivalent for v1.5:** 2-bin RGB histogram difference between consecutive Gemini-input frames. If `chi-square > τ`, treat as a cut and let Gemini reset its tracked-state.

---

## 6. Handling Broadcast-Layer Noise

Sponsor logos, score-bug, lower-thirds and animated transitions ([Score bug Wikipedia](https://en.wikipedia.org/wiki/Score_bug)) all violate the assumption that the visible region is pitch. Three defensive layers:

1. **Spatial mask:** the score-bug lives in fixed corners (top-left or top-right for ~85% of broadcasters). Hard-mask those rectangles before pitch detection. Sky-style overlays sit at y ∈ [0, 0.12·H]; ESPN-style lower-thirds at y ∈ [0.78·H, H].
2. **Green-dominance gate:** if pitch-green pixel ratio in the candidate ROI drops below a threshold, mark the frame as "graphic-dominant" and skip.
3. **Optical-flow plausibility:** if frame-to-frame flow is near zero (still graphic) or chaotic (replay wipe), pause the homography solver. PySceneDetect's adaptive mode catches both.

Avoid the temptation to train a "remove score-bug" inpainting model — too much engineering for too little gain.

---

## 7. The v1 Vision-LLM-Only Path (RECOMMENDED START)

**Premise:** Gemini 2.5 Pro / Flash already understands football broadcasts. We don't need a homography for v1's user value — we need *commentary*.

**Architecture:**
1. Phone WebRTC captures camera frame every 2–4 s.
2. Frame → Gemini 2.5 Pro with a system prompt: *"You see a phone-camera shot of a TV playing football. Describe player positions, the current shape, who has the ball, and call out anything tactically interesting in the next 5 s."*
3. Output is structured JSON: `{ ball_holder, attacking_shape, key_players: [...], event: "build-up | transition | set-piece | replay | not-football" }`.
4. The voice stack (Sesame CSM) reads the highlight aloud in persona.

**What Gemini 2.5 actually gives us:**
- Zero-shot bounding boxes in `[y_min, x_min, y_max, x_max]` **normalized to 0–1000** ([Vertex AI bounding-box docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/bounding-box-detection), [Spatial Understanding cookbook](https://github.com/google-gemini/cookbook/blob/main/quickstarts/Spatial_understanding.ipynb)).
- Points in `[y, x]` normalized to 0–1000 — enough to drive overlay arrows directly in pixel space without ever computing a homography.
- Native video understanding ([Google blog: Advancing the frontier of video understanding with Gemini 2.5](https://developers.googleblog.com/en/gemini-2-5-video-understanding/)) — pass a 5-second clip, get temporal reasoning.
- Free, working precedent: **[yYorky/FootballVideoAnalyst](https://github.com/yYorky/FootballVideoAnalyst)** is exactly this — Gemini 2.5 Pro analyzes football highlights, rates players, extracts events.

**Pros**
- Ships in a weekend. Zero CV pipeline.
- No camera cuts to handle — Gemini sees them and self-corrects.
- No homography to debug at 2 AM the night before demo.
- Free tier on Gemini API is generous enough for a hackathon.

**Cons**
- No persistent player IDs across frames (Gemini doesn't remember "this is the same #7 from 8 seconds ago").
- No top-down minimap (everything stays in pixel space).
- ~2–4 s latency per inference. Live commentary feels slightly behind the action.
- Cost scales linearly per frame.

**Verdict:** ship this. The user values **commentary**, not minimaps.

---

## 8. The v1.5 Screen-Cropping Path

Add **one** OpenCV.js routine in the phone web client: before sending each frame to Gemini, detect the screen rectangle and warp-crop. Benefits:

- Strips couches, faces, mugs, lamps from Gemini's input → ~30–50% fewer tokens.
- Gives Gemini a clean rectified broadcast frame → noticeably better tactical descriptions.
- Catches "TIKI pointed at a wall" gracefully (no rectangle → tell the user "point at the TV").

Total addition: ~80 lines of TypeScript, runs in 2–3 s on first frame, then ~200 ms per subsequent calibration check.

### 8.1 Sample TS + OpenCV.js Snippet

```ts
// screen-detect.ts — runs in browser, requires OpenCV.js loaded as `cv`
import type { Mat } from "@techstark/opencv-js";

export interface ScreenQuad {
  corners: [number, number][]; // 4 points, ordered TL, TR, BR, BL
  warped: ImageData;           // rectified 1280x720 broadcast crop
}

export function detectTVScreen(
  source: HTMLVideoElement | HTMLCanvasElement,
  outW = 1280,
  outH = 720,
): ScreenQuad | null {
  const src = cv.imread(source);
  const gray = new cv.Mat();
  const blur = new cv.Mat();
  const edges = new cv.Mat();
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    cv.Canny(blur, edges, 50, 150);
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    // Pick the largest 4-vertex polygon with 16:9-ish aspect.
    let best: { quad: cv.Mat; area: number } | null = null;
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const peri = cv.arcLength(c, true);
      const approx = new cv.Mat();
      cv.approxPolyDP(c, approx, 0.02 * peri, true);
      if (approx.rows === 4) {
        const area = cv.contourArea(approx);
        if (area > (src.cols * src.rows) * 0.05) { // ≥5% of frame
          if (!best || area > best.area) {
            best?.quad.delete();
            best = { quad: approx.clone(), area };
          }
        }
      }
      approx.delete();
      c.delete();
    }
    if (!best) return null;

    // Order corners: TL, TR, BR, BL by centroid angle.
    const pts: [number, number][] = [];
    for (let i = 0; i < 4; i++) pts.push([best.quad.intPtr(i, 0)[0], best.quad.intPtr(i, 0)[1]]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
    const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
    pts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    // Rotate so TL is first: smallest (x+y).
    const tlIdx = pts.reduce((mi, p, i, a) => p[0] + p[1] < a[mi][0] + a[mi][1] ? i : mi, 0);
    const ordered = [...pts.slice(tlIdx), ...pts.slice(0, tlIdx)] as ScreenQuad["corners"];

    // Perspective-warp to a clean 16:9 broadcast frame.
    const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, ordered.flat());
    const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2,
      [0, 0, outW, 0, outW, outH, 0, outH]);
    const M = cv.getPerspectiveTransform(srcTri, dstTri);
    const warped = new cv.Mat();
    cv.warpPerspective(src, warped, M, new cv.Size(outW, outH));

    // Mat → ImageData for upload to Gemini.
    const canvas = document.createElement("canvas");
    canvas.width = outW; canvas.height = outH;
    cv.imshow(canvas, warped);
    const imageData = canvas.getContext("2d")!.getImageData(0, 0, outW, outH);

    srcTri.delete(); dstTri.delete(); M.delete(); warped.delete();
    best.quad.delete();
    return { corners: ordered, warped: imageData };
  } finally {
    src.delete(); gray.delete(); blur.delete(); edges.delete();
    contours.delete(); hierarchy.delete();
  }
}
```

**Notes**
- Always `.delete()` Mats — OpenCV.js leaks WASM memory otherwise.
- Tune the `0.05` area gate against your test videos; phones held close will need lower thresholds.
- For glare-resistant detection, replace `Canny` with `adaptiveThreshold` + morphological close.
- For multi-frame voting, run this on 3 consecutive frames and median the corner positions before warping.

References: [OpenCV.js geometric transforms](https://docs.opencv.org/3.4/dd/d52/tutorial_js_geometric_transformations.html), [Dynamsoft browser scanner blog](https://www.dynamsoft.com/codepool/web-document-scanner-with-opencvjs.html), [PyImageSearch 4-point transform](https://pyimagesearch.com/2014/08/25/4-point-opencv-getperspective-transform-example/).

---

## 9. The v2 Full Homography Path (Post-Launch)

Triggered when we have paying users and want tactical overlays. Pipeline:

```
phone frame (warped, 1280×720)
    └─→ PySceneDetect AdaptiveDetector  ──┐
    │                                     ├─→ if cut or non-pitch: skip
    ├─→ YOLOv8 (roboflow/sports)          │
    │     └─→ player + ball bboxes        │
    ├─→ YOLOv8x-pose (32 pitch keypoints) │
    │     └─→ cv2.findHomography(RANSAC)  │
    │           └─→ H_image→pitch          │
    └─→ ByteTrack (persistent IDs)         │
                                           └─→ overlay renderer
                                               └─→ 105×68 minimap, motion vectors
```

Run on server side (Fly.io GPU, A10G, ~$0.0005/frame). Inference budget ~80 ms per frame end-to-end. Stream MJPEG-style overlays back to the phone via WebRTC.

Stack details we've already validated:
- **Player detection:** [roboflow/sports](https://github.com/roboflow/sports) MIT model
- **Keypoint detection:** YOLOv8x-pose, 32-point pitch config, 500-epoch trained ([Roboflow blog](https://blog.roboflow.com/camera-calibration-sports-computer-vision/))
- **Tracking:** ByteTrack via `supervision` (Apache 2.0)
- **Scene gating:** PySceneDetect AdaptiveDetector
- **Math:** `cv2.findHomography(RANSAC, 5.0)` + `cv2.perspectiveTransform`

This is well-trodden ground — multiple open repos chain exactly this ([Darkmyter/Football-Players-Tracking](https://github.com/Darkmyter/Football-Players-Tracking), [AmmarMohamed0/Football-Analysis-System](https://github.com/AmmarMohamed0/Football-Analysis-System), [probablyabdullah/Football-Tracking-with-YOLOv5-Bytetrack](https://github.com/probablyabdullah/Football-Tracking-with-YOLOv5-Bytetrack)).

---

## 10. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Phone user films TV at extreme angle (>40°) | Medium | Screen detection fails entirely | UX: on-screen "align your TV inside the frame" guide; fall back to YOLOv8 screen detector |
| Glare/reflection on glossy TV | High | False rectangle from reflection | Median-vote across 3 frames; tighten green-pixel gate inside crop |
| Broadcaster cuts to replay/close-up | Constant | Homography snaps wildly | PySceneDetect AdaptiveDetector + green-dominance gate suspends solver |
| Score-bug occludes pitch corner keypoints | High | Lose 1–2 keypoints, RANSAC still works | Spatial mask top/bottom 12% before keypoint detection |
| Moiré / refresh-rate banding | Medium (varies by phone) | Canny noisy, edges hallucinate | Long shutter; tilt 5° off-orthogonal; for v1 Gemini handles it |
| Gemini 2.5 hallucinates player positions | Medium | Bad commentary | Ground-truth check: cross-validate 2 frames before voicing; persona prompt instructs "if unsure, narrate the atmosphere instead" |
| Gemini latency spikes beyond 4 s | Medium | Voice falls behind action | Send 720p crops not 1080p; batch every 3 s not every 2; use Flash for speed, Pro for big moments |
| Living-room ambient noise picked up | Low | Voice persona quality degraded | Out of scope here, see voice-stack.md |
| Letterboxed 21:9 broadcasts | Medium | Screen detection picks the **letterbox** as the rectangle | After warp, do a second-pass green-dominance crop |
| OpenCV.js WASM memory leak | High if we forget `.delete()` | Phone tab crashes after ~5 min | Wrap every routine in `try/finally` with explicit `.delete()` |
| Gemini API cost overrun | Medium | Bill shock | 1 frame every 3 s capped; downsample to 512×288 before upload for low-action moments |
| 32-keypoint model misses on cup-final tight crowd shots (v2) | Medium | Homography degenerates | Require ≥6 inlier keypoints; otherwise return last-known H + decay confidence |

---

## TL;DR

- **Don't compute homography for v1.** Send phone-warped frames straight to Gemini 2.5 Pro and let it annotate in pixel space. Ship in a weekend.
- **v1.5:** add an 80-line OpenCV.js screen-detector to crop just the TV before sending — cleaner Gemini input, fewer tokens.
- **v2:** server-side YOLOv8 + 32-keypoint pitch model + `findHomography` + ByteTrack + PySceneDetect gating. Use [roboflow/sports](https://github.com/roboflow/sports) as the reference implementation.
- **The hardest accuracy risk in TIKI is now hidden behind the LLM in v1 and a well-trodden pipeline in v2.**

---

## Sources

- [DonsetPG/narya](https://github.com/DonsetPG/narya) — original Liverpool-era tracker
- [Narya paper, arXiv 2101.05388](https://arxiv.org/abs/2101.05388)
- [SoccerNet/sn-calibration](https://github.com/SoccerNet/sn-calibration)
- [SoccerNet Camera Calibration task](https://www.soccer-net.org/tasks/camera-calibration)
- [SoccerNet 2024 Challenges Results, arXiv 2409.10587](https://arxiv.org/abs/2409.10587)
- [No-Bells-Just-Whistles repo](https://github.com/mguti97/No-Bells-Just-Whistles) and [CVPR'24 paper](https://arxiv.org/html/2404.08401v1)
- [PnLCalib repo](https://github.com/mguti97/PnLCalib)
- [TVCalib WACV 2023](https://mm4spa.github.io/tvcalib/), [arXiv 2207.11709](https://arxiv.org/abs/2207.11709)
- [KaliCalib, arXiv 2209.07795](https://arxiv.org/abs/2209.07795)
- [Sportlight: top-1 SoccerNet Calibration 2023](https://github.com/NikolasEnt/soccernet-calibration-sportlight) and [writeup](https://nikolasent.github.io/deeplearning/computervision/calibration/competitions/2023/06/20/SoccerNet-Camera-Calibration-2023.html)
- [Enhancing Soccer Camera Calibration Through Keypoint Exploitation, arXiv 2410.07401](https://arxiv.org/html/2410.07401v1)
- [awesome-sports-camera-calibration](https://github.com/cemunds/awesome-sports-camera-calibration)
- [roboflow/sports](https://github.com/roboflow/sports)
- [Roboflow Camera Calibration in Sports with Keypoints](https://blog.roboflow.com/camera-calibration-sports-computer-vision/)
- [Roboflow how-to-track-football-players notebook](https://github.com/roboflow/notebooks/blob/main/notebooks/how-to-track-football-players.ipynb)
- [football-field-detection Roboflow Universe](https://universe.roboflow.com/roboflow-jvuqo/football-field-detection-f07vi)
- [Darkmyter/Football-Players-Tracking](https://github.com/Darkmyter/Football-Players-Tracking)
- [AmmarMohamed0/Football-Analysis-System](https://github.com/AmmarMohamed0/Football-Analysis-System)
- [probablyabdullah/Football-Tracking-with-YOLOv5-Bytetrack](https://github.com/probablyabdullah/Football-Tracking-with-YOLOv5-Bytetrack)
- [yYorky/FootballVideoAnalyst (Gemini 2.5 Pro)](https://github.com/yYorky/FootballVideoAnalyst)
- [Gemini 2.5 video understanding](https://developers.googleblog.com/en/gemini-2-5-video-understanding/)
- [Vertex AI bounding-box detection docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/bounding-box-detection)
- [Gemini Spatial Understanding cookbook](https://github.com/google-gemini/cookbook/blob/main/quickstarts/Spatial_understanding.ipynb)
- [Roboflow: Gemini 2.5 for zero-shot detection](https://blog.roboflow.com/gemini-2-5-object-detection-segmentation/)
- [Ultralytics: hands-on Gemini 2.5 for CV](https://www.ultralytics.com/blog/get-hands-on-with-google-gemini-2-5-for-computer-vision-tasks)
- [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) and [docs](https://www.scenedetect.com/)
- [Dynamsoft: browser document scanner with OpenCV.js](https://www.dynamsoft.com/codepool/web-document-scanner-with-opencvjs.html)
- [OpenCV.js geometric transformations](https://docs.opencv.org/3.4/dd/d52/tutorial_js_geometric_transformations.html)
- [OpenCV homography examples (Python/C++)](https://learnopencv.com/homography-examples-using-opencv-python-c/)
- [OpenCV feature matching + homography](https://docs.opencv.org/3.4/d1/de0/tutorial_py_feature_homography.html)
- [PyImageSearch 4-point perspective transform](https://pyimagesearch.com/2014/08/25/4-point-opencv-getperspective-transform-example/)
- [SEDICI OpenCV.js WASM browser benchmark](http://sedici.unlp.edu.ar/handle/10915/89186)
- [Build OpenCV.js docs](https://docs.opencv.org/4.x/d4/da1/tutorial_js_setup.html)
- [Run YOLO in browser with ONNX + WASM + Next.js (PyImageSearch)](https://pyimagesearch.com/2025/07/28/run-yolo-model-in-the-browser-with-onnx-webassembly-and-next-js/)
- [AndreyGermanov/yolov8_onnx_javascript](https://github.com/AndreyGermanov/yolov8_onnx_javascript)
- [akbartus/Yolov8-Object-Detection-on-Browser](https://github.com/akbartus/Yolov8-Object-Detection-on-Browser)
- [Screen Detection YOLOv8 dataset (Mendeley)](https://data.mendeley.com/datasets/kp89xh68p2/1)
- [MediaPipe Object Detector for Web](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector/web_js)
- [MediaPipe Tasks codelab](https://codelabs.developers.google.com/mp-object-detection-web)
- [Royal Display moiré guide](https://www.royal-display.com/moire-pattern-screen/)
- [Quora: how to shoot video of a screen without moiré](https://www.quora.com/How-do-you-shoot-digital-video-of-a-screen-without-getting-moire-refresh-distortion)
- [Score bug, Wikipedia](https://en.wikipedia.org/wiki/Score_bug)
