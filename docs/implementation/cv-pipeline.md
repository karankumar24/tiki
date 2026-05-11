# YOLOv8 + Football CV Pipeline for TIKI

A research dossier for shipping a phone-camera football tracker (players + ball + pitch) inside a Next.js + Vercel app. Curated for a solo developer with a free-tier budget. Last updated 2026-05-10.

---

## TL;DR — Recommended stack

**Default (solo + free tier):**
1. **Detector:** Roboflow `football-players-detection-3zvbc` weights (YOLOv8s or v11s) — pre-trained on players/goalkeeper/ref/ball, CC BY 4.0. Export to **ONNX opset 12**.
2. **Tracker:** **ByteTrack** via `trackers` (Roboflow) or `supervision.ByteTrack`. Fastest, no appearance net required.
3. **Pitch keypoints:** Roboflow `football-field-detection-f07vi` (YOLOv8x-pose, 32 keypoints). Use `supervision.ViewTransformer` for homography.
4. **Inference runtime:** **HuggingFace ZeroGPU Space** (free H200 MIG slice, 120 s function limit) called from Next.js Route Handler. Falls back to **onnxruntime-web (WASM)** for short clips client-side.
5. **Top-down map:** `cv2.findHomography` + `cv2.perspectiveTransform` (Python on server) or homography matrix shipped as JSON to client and applied with a 3×3 matmul.

**Stretch (higher accuracy, still cheap):**
- Detector: **RF-DETR-Large fine-tuned on SoccerNet-Tracking** (`julianzu9612/RFDETR-Soccernet`, 85.7% mAP@50, Apache 2.0, 1.46 GB).
- Calibration: **PnLCalib** (lines + points optimization, beats sn-calibration baseline by a wide margin) for broadcast-quality footage.
- Ball: **TrackNetV3** trajectory head stacked on top of detector outputs to recover the ball through occlusions.
- Run on **Modal** serverless GPU (T4 ~ $0.000225/s) when ZeroGPU quota is exhausted.

Budget target: <300 ms per analyzed frame end-to-end is achievable when you cap input to 720p and run ONE detector pass + ByteTrack + homography. WebGPU on iPhone Safari 26 is now technically possible but has a known crash bug after ~500 inferences on iOS 26.3 — keep the server fallback in place.

---

## 1. Pre-trained football model weights

| Model | Source | Dataset | Classes | mAP | Size | License | ONNX? |
|---|---|---|---|---|---|---|---|
| **football-players-detection-3zvbc** | [Roboflow Universe](https://universe.roboflow.com/roboflow-jvuqo/football-players-detection-3zvbc) | Roboflow-curated, multi-version | player, goalkeeper, referee, ball | ~mAP@50 reported in model card per version | YOLOv8n/s/m/l, ~12-90 MB | **CC BY 4.0** (commercial OK with attribution) | Yes — export via Ultralytics |
| **football-field-detection-f07vi** | [Roboflow Universe](https://universe.roboflow.com/roboflow-jvuqo/football-field-detection-f07vi) | 32 hand-labeled pitch keypoints (Bundesliga Kaggle) | 32 pitch landmarks | Not published | YOLOv8x-pose | CC BY 4.0 | Yes |
| **RFDETR-Soccernet** | [HuggingFace](https://huggingface.co/julianzu9612/RFDETR-Soccernet) | SoccerNet-Tracking 2023, 42,750 imgs | ball, player, ref, goalkeeper | **85.7% mAP@50**, 49.8% mAP | **1.46 GB**, 128M params | **Apache 2.0** | Not published; export possible |
| **Adit-jain/soccana** | [HuggingFace](https://huggingface.co/Adit-jain/soccana) | 410 imgs, multi-res 160-1280 | player, ball, referee | Not in card; "30+ FPS" claimed | YOLOv11n | Not stated — treat as restrictive | Not packaged |
| **FootAndBall** | [GitHub](https://github.com/jac99/FootAndBall) (133 ★) | ISSIA-CNR + SoccerPlayerDetection BMVC17 | ball, player | Strong on small balls per [arXiv](https://arxiv.org/pdf/1912.05445) | ~25 MB PyTorch | **MIT** | No, must export |
| **roboflow/sports** | [GitHub](https://github.com/roboflow/sports) (5.0k ★) | Multiple curated datasets | players, ball, pitch keypoints | Aggregator | Notebooks | **MIT** | Per-model |
| **Narya** | [GitHub](https://github.com/DonsetPG/narya) (176 ★) | Custom homography + tracking + keypoint datasets | players, ball, homography | Not formally benchmarked | TF/Keras + MXNet, ~stale | **MIT** | No, TF1.13 era |

**Pick for TIKI:** `football-players-detection-3zvbc` (YOLOv8s) + `football-field-detection-f07vi`. Both ship in the `roboflow/sports` examples folder with a Colab walkthrough, both have permissive licenses, both export cleanly to ONNX through Ultralytics' `model.export(format="onnx", opset=12)`. The RF-DETR Soccernet weights are the upgrade path when broadcast quality demands the extra accuracy.

---

## 2. Player tracking — ByteTrack vs DeepSORT vs OC-SORT

Benchmarks from the [SoccerNet-Tracking paper](https://ar5iv.labs.arxiv.org/html/2204.06918), [Veroke MOT review](https://www.veroke.com/insights/how-top-ai-multi-object-trackers-perform-in-real-world-scenarios/), and the [BoT-SORT/ByteTrack thesis](https://www.diva-portal.org/smash/get/diva2:1886982/FULLTEXT01.pdf):

| Tracker | Latency | Strengths | Football pitfalls |
|---|---|---|---|
| **ByteTrack** | **Fastest** (no ReID net), 100s of fps on CPU | Recovers low-confidence detections (occluded/blurred balls), simple Kalman | ID switches under heavy camera pan; needs CMC for handheld phone |
| **OC-SORT** | Very fast on CPU | Second-order Kalman (acceleration), observation-centric re-update — better after re-emerging from occlusion | Slightly more code to integrate than ByteTrack |
| **DeepSORT** | Slower (deep appearance net per frame) | Lower ID-switch rate when players look distinct | Football kits are uniform — appearance net often misleads; struggles with moving camera |

**Verdict for football:** ByteTrack first, with OC-SORT as a one-line swap if you observe ID swaps. DeepSORT's appearance embedding is a liability when 10 players wear identical kits. The [Roboflow trackers docs](https://trackers.roboflow.com/develop/trackers/bytetrack/) confirm this is the dominant choice for sports.

**Recommended thresholds (start here, tune from there):**

```python
track_activation_threshold = 0.25   # low — phone footage has noisy detections
high_conf_det_threshold     = 0.6   # standard for the first association pass
track_buffer                = 60    # frames to keep lost tracks (2 s @ 30 fps)
match_thresh                = 0.85  # IoU for association
minimum_consecutive_frames  = 3     # confirm track before it appears in output
```

For amateur phone footage (fast pans, motion blur), enable **camera motion compensation (CMC)** by switching to **BoT-SORT** (still ByteTrack-family) — it adds ORB-based affine CMC at <1 ms per frame.

---

## 3. Ball tracking — small-object specialists

The ball is 8-20 px in long-shot broadcast frames per the [FootAndBall paper](https://arxiv.org/pdf/1912.05445). Generic YOLOv8 underperforms.

| Method | URL | Approach | Trade-offs |
|---|---|---|---|
| **FootAndBall** | [github.com/jac99/FootAndBall](https://github.com/jac99/FootAndBall) | FPN trained jointly on ISSIA-CNR + BMVC17, ball confidence map | MIT, fast, low-param. Last commit 2020 — needs PyTorch 1.10+ env. Not ONNX-packaged. Trained on Italian Serie B, weakest on amateur kit + grass colors. |
| **TrackNetV3** | Originally tennis; adapted to soccer in [MDPI 2023](https://www.mdpi.com/1424-8220/23/21/8693) | Heatmap trajectory prediction over a 3-frame window | Wins on fast-moving balls + brief occlusion. Struggles when ball is static or in dribble clusters. |
| **YOLOv7-tiny + DeepSORT (semi-supervised)** | [MDPI 2023](https://www.mdpi.com/1424-8220/23/21/8693) | Multi-scale anchors tuned for tiny objects | Solid baseline if you have a few hours of labeled amateur footage. |
| **roboflow/sports ball workflow** | [github.com/roboflow/sports](https://github.com/roboflow/sports) | Tiled inference + ByteTrack with low confidence threshold | Best zero-shot results on broadcast feeds per [Roboflow blog](https://blog.roboflow.com/tracking-ball-sports-computer-vision/). |

**Verdict for TIKI:** Start with the **football-players-detection-3zvbc** model — it already detects the ball as class 0. Apply **tiled inference** (slice the frame into 2×2 with 20% overlap) when the ball gets <15 px tall. If recall is still bad, bolt on **TrackNetV3** as a second pass for trajectory smoothing.

**Amateur-footage caveat:** Cheap white balls on light grass produce false negatives. Augment with **HSV saturation jitter** during fine-tune and add a **synthetic-data round** from [SoccerSynth-Detection](https://arxiv.org/html/2501.09281v1) (released Jan 2025, free).

---

## 4. Pitch line detection / homography

| Tool | URL | Approach | Accuracy | Speed |
|---|---|---|---|---|
| **Roboflow `football-field-detection`** | [Universe](https://universe.roboflow.com/roboflow-jvuqo/football-field-detection-f07vi) | YOLOv8x-pose, 32 keypoints | Robust when ≥4 keypoints visible | ~10-20 ms/frame on T4 |
| **sn-calibration baseline** | [github.com/SoccerNet/sn-calibration](https://github.com/SoccerNet/sn-calibration) (101 ★) | Pitch line segmentation + Hough | Baseline: JaC@5 11.7%, completeness 68% | Real-time |
| **Sportlight (SoccerNet 2023 winner)** | [github.com/NikolasEnt/soccernet-calibration-sportlight](https://github.com/NikolasEnt/soccernet-calibration-sportlight) | Heavy keypoint + line ensemble | **JaC@5 73.22%, completeness 75.59%** | Slow, research-grade |
| **PnLCalib** | [github.com/mguti97/PnLCalib](https://github.com/mguti97/PnLCalib) (83 ★) | Points + lines non-linear optimization, 3D pitch model | Outperforms TVCalib on SoccerNet/WorldCup14/TS-WorldCup ([arXiv](https://arxiv.org/abs/2404.08401)) | Adds ~50-150 ms per frame for optimization step. **GPL-2.0** — viral, beware if you have proprietary code |
| **TVCalib** | [mm4spa.github.io/tvcalib](https://mm4spa.github.io/tvcalib/) | Differentiable segment reprojection | Strong on broadcast, weaker on phone | Slower than keypoint-only |
| **Narya** | [github.com/DonsetPG/narya](https://github.com/DonsetPG/narya) | Direct homography + keypoint dual-head | Solid but TF1.13 era; integration pain | N/A |
| **KaliCalib** | Referenced widely; see [awesome-sports-camera-calibration](https://github.com/cemunds/awesome-sports-camera-calibration) | Keypoint-heavy CNN | Strong on broadcast | Comparable to Sportlight |

**Verdict for TIKI:** Use the **Roboflow keypoint model** as the primary path. It's MIT-friendly via the `roboflow/sports` repo and tightly integrated with `supervision.ViewTransformer`. Treat **PnLCalib** as a backup *only* for broadcast-quality footage and only if you can live with GPL-2.0. Skip narya (stack rot, TF1.x).

**Time-to-converge per frame:** keypoint model ~15 ms (T4) + RANSAC homography ~2 ms → call it **<20 ms total**. If keypoints jitter frame-to-frame, **temporal smoothing** of the 3×3 matrix (EMA, α=0.7) costs nothing and removes the wobble.

---

## 5. Top-down projection

Once you have a homography `H` from frame → pitch coordinates:

```python
# Python (server side)
import cv2, numpy as np
pts_pitch = cv2.perspectiveTransform(
    np.array([[(x, y_foot) for (x, y_foot) in player_feet]], dtype=np.float32),
    H,
)
```

Or ship `H` as a 9-float JSON to the browser and apply it client-side in a Web Worker.

**Reference implementations:**
- [`roboflow/sports`](https://github.com/roboflow/sports) — `examples/soccer/` has a notebook that wires detector → ByteTrack → keypoints → `ViewTransformer` → top-down minimap rendered with `supervision.PolygonZoneAnnotator`. This is the single best end-to-end open-source reference for solo developers.
- [Roboflow blog: Camera Calibration in Sports with Keypoints](https://blog.roboflow.com/camera-calibration-sports-computer-vision/) — code snippets for `ViewTransformer`.
- [andresgalaviz/Football-Player-Tracking](https://github.com/andresgalaviz/Football-Player-Tracking) — minimal `cv2.findHomography` + `cv2.warpPerspective` walkthrough.
- [jlburkhead's blog post](https://www.jlburkhead.com/2023/08/08/soccer-tracking-part-2/) — homography + tracking from scratch.

**Footprint rule:** project the **foot midpoint** of each player bbox (`x=bbox.center_x, y=bbox.y_bottom`), never the bbox centroid — that misplaces tall players by ~1 m on the top-down view.

---

## 6. Deployment for solo + free tier

### On-device (browser via WebGPU)

- **Runtime:** [`onnxruntime-web`](https://www.npmjs.com/package/onnxruntime-web). WebGPU EP is GA in Chrome/Edge and Safari 26 (iOS 26+). Falls back to WASM SIMD threads automatically.
- **Model size:** `yolov8n.onnx` ≈ **12.8 MB** at INT8 quantization (≈25 MB FP32). Fits a one-time download to localStorage.
- **Expected fps:** iPhone XS Max hits **~33 fps on YOLOv8n** per Ultralytics community benchmarks ([forum](https://community.ultralytics.com/t/unofficial-benchmark-results-how-fast-can-you-yolo/59)). iPhone 14+ with WebGPU should match or exceed that for short bursts (5-10 s clips).
- **Tutorials:** [PyImageSearch Next.js + ONNX Runtime Web](https://pyimagesearch.com/2025/07/28/run-yolo-model-in-the-browser-with-onnx-webassembly-and-next-js/), [microsoft/onnxruntime-nextjs-template](https://github.com/microsoft/onnxruntime-nextjs-template), [ErickKS/next-onnx](https://github.com/ErickKS/next-onnx).
- **Known bug:** [onnxruntime#27584](https://github.com/microsoft/onnxruntime/issues/27584) — WebGPU crashes after ~500 inferences on iOS 26.3 Safari. Mitigation: re-create the session every 300 frames or fall back to WASM after 4 s of continuous inference.

### Edge / cloud

| Platform | Free tier | Cold start | Best for |
|---|---|---|---|
| **HuggingFace ZeroGPU Space** | Free, H200 MIG (`3g.71gb`), 120 s/call default | ~3-8 s | Async clip analysis. Best free-tier choice. [Docs](https://huggingface.co/docs/hub/en/spaces-zerogpu). |
| **Modal** | $30/mo free credit on signup, T4 from $0.000225/s | <2 s | When ZeroGPU quota hits. [modal.com](https://modal.com/) |
| **Replicate** | Pay-per-prediction, T4 $0.000225/s | ~5-10 s | Public API with one-line `replicate.run("user/model")`, great for prototyping. [Pricing](https://replicate.com/pricing) |
| **Fal.ai** | Pay-per-output | <1 s | Best for image-gen, less ideal for custom detectors. |
| **Vercel Sandbox** | Free during beta, **CPU-only** (no GPU), Python 3.13 | <1 s | Quick CPU pre/post-processing wrapping a remote GPU call. **Does NOT run YOLO at acceptable fps.** [Docs](https://vercel.com/sandbox) |

**Latency budget breakdown for <300 ms target (per analyzed frame, server path):**

| Step | Budget |
|---|---|
| Next.js Route → ZeroGPU Space (network) | ~60 ms |
| YOLOv8s detector on H200 (FP16) | ~25 ms |
| ByteTrack association | ~3 ms |
| Pitch keypoint pose model | ~15 ms |
| Homography RANSAC + perspectiveTransform | ~5 ms |
| Response serialization + return | ~40 ms |
| **Total** | **~150 ms** — comfortably under target |

For full-game realtime, batch 5-10 frames per ZeroGPU call to amortize cold-start. For phone-recorded short clips (TIKI's MVP), the simplest path is upload → server-side decode → batch inference → return JSON of detections + tracks + top-down coords.

---

## 7. 2026 SOTA notes (last 12 months)

- **YOLOv12** ([github.com/sunsmarterjie/yolov12](https://github.com/sunsmarterjie/yolov12), NeurIPS 2025, AGPL-3.0). Attention-centric, removes positional encoding, adds R-ELAN. YOLOv12n hits **40.6% mAP @ 1.60 ms** on T4 — outperforms YOLOv11n by 1.2% mAP at the same speed. **AGPL-3.0 license is a real issue** for closed-source SaaS; YOLOv8 is also AGPL-3.0 but Roboflow weights distributed CC BY 4.0 are the safer fine-tune target. ([Ultralytics docs](https://docs.ultralytics.com/models/yolo12/))
- **RF-DETR** ([github.com/roboflow/rf-detr](https://github.com/roboflow/rf-detr), ICLR 2026, Apache 2.0). First real-time model >60% AP on COCO. RF-DETR-Nano matches YOLOv11m accuracy. Fine-tunes well on SoccerNet. **License-friendly**.
- **SoccerSynth-Detection** ([arXiv 2501.09281](https://arxiv.org/html/2501.09281v1)) — synthetic soccer player detection dataset, free augmentation.
- **Team-Aware SAM tracking** ([arXiv 2512.08467](https://arxiv.org/html/2512.08467.pdf), Dec 2025) — SAM-based occlusion recovery, research-grade but worth tracking.
- **PnLCalib** stays SOTA for calibration (Apr 2024, refined Oct 2025). GPL-2.0.
- **YOLO-World** (open-vocabulary YOLO, 2024) — useful for zero-shot ref detection if your dataset lacks labels. Not football-tuned.

There is **no open-source replacement** for SkillCorner/Second Spectrum's full positional-data product (which involves multi-camera fixed-stadium rigs). For single-camera phone footage, the `roboflow/sports` stack is the practical ceiling today.

---

## 5-step integration plan

1. **Bootstrap the Roboflow sports stack in a Colab notebook.** `pip install ultralytics supervision inference roboflow trackers`. Pull `football-players-detection-3zvbc` + `football-field-detection-f07vi` weights. Verify the end-to-end demo notebook in `roboflow/sports/examples/soccer/` runs on one of your phone clips. (~1 day.)
2. **Export to ONNX.** `model.export(format="onnx", opset=12, dynamic=True, half=True)`. Verify with `onnxruntime` Python that outputs match PyTorch within 1e-3. ONNX = portable to ORT Web + ORT Python on server. **PyTorch trade-off:** PyTorch is easier to fine-tune; ONNX is required for browser inference and ~2× faster on CPU. Keep both.
3. **Stand up an inference endpoint on HuggingFace ZeroGPU Space.** FastAPI app that accepts a base64 frame, returns `{detections, tracks, homography, pitch_coords}`. Use `@spaces.GPU(duration=60)`. Cache the model in global scope; ZeroGPU mounts the GPU per call but the process persists. (~1 day.)
4. **Wire into Next.js.** Route Handler `app/api/analyze/route.ts` uploads the user's video frame(s) to the Space and returns JSON. For sub-2-s clips, parallel-fetch 5-10 frames. Stream results back with Server-Sent Events. Render the top-down overlay client-side on `<canvas>` using the returned homography. (~2 days.)
5. **Ship an on-device fallback.** Add `onnxruntime-web` with WebGPU EP for the case where users want offline / instant feedback. Use `yolov8n.onnx` (INT8, ~12 MB) — accuracy drops but it's free, private, and fast. Detect WebGPU support with `'gpu' in navigator`; fall back to WASM SIMD threads. (~2 days.)

**ONNX vs PyTorch trade-off summary:**

| Aspect | PyTorch | ONNX |
|---|---|---|
| Fine-tuning | Yes | No (export only) |
| Browser | No | Yes (ORT Web) |
| Server CPU | OK | **2-3× faster** |
| Server GPU (T4/H200) | Same as ONNX with TensorRT | Same |
| File size | Larger (.pt + ultralytics deps) | Self-contained |
| Quantization | Manual | Trivial (`opset=12` → INT8 via `onnxruntime.quantization`) |

Keep PyTorch on the training/fine-tune side. Ship ONNX everywhere else.

---

## Risk register — CV failure modes

| Risk | Likelihood (phone footage) | Detection signal | Mitigation |
|---|---|---|---|
| **Sun glare / lens flare** | High (afternoon matches) | Big bright bbox or detector silence over a region | Auto-exposure correction pre-pass; HSV jitter during fine-tune; reject homography frames where >40% of pixels are >250 luma |
| **Broadcast camera change** (or phone re-aim) | Very high | Sudden homography matrix delta >threshold; >50% IoU drop on tracked boxes | Reset ByteTrack after large homography delta (>20% reprojection error); smooth H with EMA but reset hard on cuts |
| **Low light / dusk** | High | Detector confidence drops below 0.3 globally | Pre-process: CLAHE on the V channel; if mean luma <60, switch to a low-light fine-tuned checkpoint |
| **Ball occlusion (dribbling / scrum)** | Constant | Ball detections drop for >5 frames | TrackNetV3 trajectory head OR Kalman-only prediction with high process noise; surface "ball tracking degraded" badge in UI |
| **Motion blur from camera pan** | High on phone | Detector edges blur; FootAndBall confidence map flattens | Train-time motion-blur augmentation; OC-SORT or BoT-SORT (better than ByteTrack for blurred re-id) |
| **Player jersey aliasing** (same kit on both teams visually similar at low res) | Moderate | DBSCAN team-classification disagrees between consecutive frames | Use kit-color clustering on bbox crops (k=2 KMeans on HSV) over a 30-frame window; freeze team IDs after first 10 s |
| **Pitch keypoint failure** (extreme zoom, off-pitch shot) | High on amateur | <4 keypoints with conf >0.5 | Hold last-known homography for up to 60 frames; show "pitch view unavailable" pill |
| **WebGPU iOS crash @ ~500 inferences** | Confirmed bug | Crash log or sudden NaN outputs | Re-create ORT session every 300 frames; long-clip path always goes to server |
| **ZeroGPU quota exhausted** | Daily for free users | 429 / timeout from Space | Queue overflow to Modal (T4, ~$0.0002/s — still effectively free for MVP traffic) |
| **AGPL contagion** | Real if you fine-tune Ultralytics YOLOv8/YOLOv12 weights | Legal | Use Roboflow-distributed weights (CC BY 4.0) or RF-DETR (Apache 2.0). Avoid YOLOv12 weights for any closed-source SaaS path. |

---

## Sources

**Models & datasets**
- [Roboflow football-players-detection](https://universe.roboflow.com/roboflow-jvuqo/football-players-detection-3zvbc)
- [Roboflow football-field-detection](https://universe.roboflow.com/roboflow-jvuqo/football-field-detection-f07vi)
- [Adit-jain/soccana on HuggingFace](https://huggingface.co/Adit-jain/soccana)
- [julianzu9612/RFDETR-Soccernet on HuggingFace](https://huggingface.co/julianzu9612/RFDETR-Soccernet)
- [SoccerNet on HuggingFace](https://huggingface.co/SoccerNet)
- [SoccerSynth-Detection paper (Jan 2025)](https://arxiv.org/html/2501.09281v1)

**Tracking**
- [ByteTrack via Roboflow trackers](https://trackers.roboflow.com/develop/trackers/bytetrack/)
- [BoxMOT motion trackers](https://mikel-brostrom.github.io/boxmot/trackers/bytetrack/)
- [SoccerNet-Tracking benchmark paper](https://ar5iv.labs.arxiv.org/html/2204.06918)
- [Veroke MOT real-world comparison](https://www.veroke.com/insights/how-top-ai-multi-object-trackers-perform-in-real-world-scenarios/)
- [BoT-SORT vs ByteTrack thesis](https://www.diva-portal.org/smash/get/diva2:1886982/FULLTEXT01.pdf)
- [LearnOpenCV multi-object tracking with Roboflow trackers](https://learnopencv.com/multi-object-tracking-with-roboflow-trackers-and-opencv/)
- [Team-Aware Football Player Tracking with SAM (Dec 2025)](https://arxiv.org/html/2512.08467.pdf)

**Ball tracking**
- [FootAndBall paper](https://arxiv.org/pdf/1912.05445)
- [FootAndBall GitHub](https://github.com/jac99/FootAndBall)
- [TrackNet adapted to soccer (MDPI 2023)](https://www.mdpi.com/1424-8220/23/21/8693)
- [Roboflow ball tracking blog](https://blog.roboflow.com/tracking-ball-sports-computer-vision/)

**Pitch calibration**
- [Roboflow camera calibration in sports](https://blog.roboflow.com/camera-calibration-sports-computer-vision/)
- [SoccerNet sn-calibration GitHub](https://github.com/SoccerNet/sn-calibration)
- [PnLCalib GitHub](https://github.com/mguti97/PnLCalib) / [arXiv](https://arxiv.org/abs/2404.08401)
- [TVCalib](https://mm4spa.github.io/tvcalib/) / [arXiv](https://arxiv.org/abs/2207.11709)
- [Sportlight SoccerNet 2023 winner](https://nikolasent.github.io/deeplearning/computervision/calibration/competitions/2023/06/20/SoccerNet-Camera-Calibration-2023.html)
- [Narya GitHub](https://github.com/DonsetPG/narya) / [paper](https://arxiv.org/abs/2101.05388)
- [awesome-sports-camera-calibration](https://github.com/cemunds/awesome-sports-camera-calibration)

**Roboflow stack**
- [roboflow/sports GitHub](https://github.com/roboflow/sports)
- [roboflow/rf-detr GitHub](https://github.com/roboflow/rf-detr)
- [Supervision keypoints docs](https://supervision.roboflow.com/latest/keypoint/core/)

**Deployment**
- [ONNX Runtime Web docs](https://onnxruntime.ai/docs/tutorials/web/)
- [onnxruntime-web on npm](https://www.npmjs.com/package/onnxruntime-web)
- [PyImageSearch YOLO + ONNX + Next.js (Jul 2025)](https://pyimagesearch.com/2025/07/28/run-yolo-model-in-the-browser-with-onnx-webassembly-and-next-js/)
- [microsoft/onnxruntime-nextjs-template](https://github.com/microsoft/onnxruntime-nextjs-template)
- [HuggingFace ZeroGPU docs](https://huggingface.co/docs/hub/en/spaces-zerogpu)
- [HuggingFace ZeroGPU AoT compilation blog](https://huggingface.co/blog/zerogpu-aoti)
- [Modal](https://modal.com/) / [serverless GPU article](https://modal.com/blog/serverless-gpu-article)
- [Replicate pricing](https://replicate.com/pricing)
- [Vercel Sandbox](https://vercel.com/sandbox)
- [WebGPU iOS Safari crash bug (onnxruntime#27584)](https://github.com/microsoft/onnxruntime/issues/27584)

**2026 SOTA**
- [YOLOv12 GitHub](https://github.com/sunsmarterjie/yolov12) / [arXiv](https://arxiv.org/pdf/2502.14740) / [Ultralytics docs](https://docs.ultralytics.com/models/yolo12/)
- [RF-DETR paper (Nov 2025)](https://arxiv.org/abs/2511.09554)
- [Best Object Detection Models 2026 (Roboflow blog)](https://blog.roboflow.com/best-object-detection-models/)
