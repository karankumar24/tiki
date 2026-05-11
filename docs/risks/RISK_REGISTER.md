# TIKI Risk Register (consolidated)

Source: synthesized from the implementation notes under `docs/implementation/`.

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| L1 | **Sesame ToS bans cloning real persons** | High (if shipped as-is) | Legal cease-and-desist | Rebrand voices as fictional "Architect / Poet / Firework". Avatars are abstract silhouettes. Never use real commentators' names or likenesses in production. |
| L4 | **YOLOv8 / YOLOv12 AGPL-3.0 contagion** | Medium | Forces source disclosure | Use Roboflow weights (CC BY 4.0) + RF-DETR (Apache 2.0) for v2 CV. Never link AGPL code into closed-source SaaS. PnLCalib GPL-2.0 also skip. |
| L5 | **Visual prompt injection on vision LLM** | Medium (2026 attack success 70-82%) | Stage-directed voice output, scripted overlays | Schema-constrained `generateObject` only. voiceScript length cap 280 chars, no emojis, no URLs. Word filter for injection keywords. |
| C1 | **Gemini 2.5 Pro RPD slashed 80%** (Dec 2025) | Confirmed | Quota wall mid-demo | Default to Gemini 2.5 Flash (250 RPD), Flash-Lite (1K RPD) overflow. Pro reserved for hardest moments only. |
| C2 | **AI Gateway free $5/mo dies on first top-up** | Confirmed | Permanent loss of free credit | Never auto-top-up. Burn $5/mo every month. Fall through to BYOK on free provider keys. |
| C3 | **Cerebras has no vision May 2026** | Confirmed | Architecture pivot | Cerebras = text-only post-processing. Routing ladder updated. |
| C4 | **Gemini 50 RPD insufficient at >10 users** | Medium | Spillover queueing | Tier 1 (Groq Llama 4 Scout) filters 80% of frames; Tier 2 (Flash) handles only the surviving 20%. |
| M1 | **iOS Safari WebKit bug breaks getUserMedia in standalone PWA** | High | Demo dies on Add-to-Home-Screen | NOT `display: standalone` v1. Ship as `display: "browser"`. |
| M2 | **`MediaStreamTrackProcessor` not on iOS Safari 26** | Confirmed | Frame extraction path | Use `requestVideoFrameCallback()` instead (iOS 15.4+). |
| M3 | **`facingMode: "environment"` unreliable on many iOS** | High | Wrong camera selected | `enumerateDevices()` and select back-camera by deviceId. |
| M4 | **iOS Safari MSE banned** | Confirmed | Streaming audio path | Web Audio + chunked decode OR native HLS. |
| M5 | **iPhone Safari WebGPU crash at ~500 ONNX inferences** | High | v2 on-device CV crashes mid-match | Recreate ONNX session every 300 frames, OR route long sessions to server-side ZeroGPU. |
| M6 | **iOS does NOT support pause/resume MediaRecorder** | Confirmed | Recap timing | Rolling 5-min ring buffer approach. |
| M7 | **ffmpeg.wasm multi-threaded core fails iOS (1GB SAB)** | Confirmed | Mobile recap blows | Ship single-threaded core on mobile. Skip COOP/COEP headers. |
| M8 | **iOS Web Share API copies text+url to clipboard when files present** | Confirmed | Share UX fails | Only pass `files + title` on iOS. Drop text/url. |
| M9 | **iOS Service Worker cache purged after 7 days idle** | Confirmed | Voice/asset cache evicted | Never store user-critical data SW-only. Re-warm cache on cold start. |
| C5 | **HF Spaces ZeroGPU cold-start 5-15s** | High | First voice line delayed | Pre-cache 60 stock phrases per persona (180 audio files). 70% cache hit rate. |
| C6 | **HF Spaces ZeroGPU free = 3.5 min/day** | Confirmed | Quota wall on heavy users | Modal $30/mo free credit (~1300 matches), Deepgram $200 (~3000 matches) fallback chain. |
| C7 | **Vercel Functions 50MB limit blows ffmpeg binary** | Confirmed | No server-side ffmpeg | Cloudflare Stream for cloud-side stitching. |
| C8 | **Vercel Sandbox no GPU** | Confirmed | No serverless CV inference | All inference on HF Spaces ZeroGPU / Modal / Replicate. |
| P1 | **Phone-cam-on-TV glare / off-angle / low light** | High | CV / vision-LLM accuracy collapse | Gemini Pro robust to weird angles (vision-LLM v1 path). Onboarding instructions ("good lighting", "frame the TV"). |
| P2 | **Broadcast camera change (replay, close-up, sponsor graphics)** | High | Mis-attributed tactical comment | Use PySceneDetect AdaptiveDetector at scene boundary. Confidence threshold 0.6. |
| P3 | **Score-bug / lower-third occlusion of pitch lines** | High | Wrong overlay position | Crop score-bug region before LLM call (top/bottom 8% slice). |
| P4 | **Pitch lines mistaken for TV bezel** | Medium | Mis-cropped frames | OpenCV.js corner detection step with rectangle-fitness check (aspect ratio 16:9 ± 5%). |
| P5 | **Live broadcast streaming rights** | Medium | If we host video, takedown | We NEVER host streams. Camera-points-at-TV decouples us from broadcaster. |
| F3 | **Demo flakiness on stage** | Medium | Embarrassing live failure | Pre-recorded 90-sec fallback at `/recap/demo` auto-plays if pipeline fails 45s. |
| F4 | **Voice persona drift after stock-phrase exhausted** | Medium | Voice loses personality | Per-event template library (40 events × 3 personas = 120 templates). Few-shot examples in system prompt. |
| F5 | **Bandwidth: 0.5 fps × 768px JPEG = ~50 KB/frame** | Low | Mobile data drain | Throttle to 0.25 fps on cellular. Compress to WebP q=0.6 when supported. |
| F6 | **iOS battery / thermal throttling on 30-min session** | High | Camera + AI POST = heat | Lower frame rate after 10 min. Pause sampler when app backgrounded. Offer "stadium mode" lower-spec preset. |
| F7 | **Vercel AI Gateway permanent free-credit revocation on top-up** | Confirmed | Permanent free-tier loss | NEVER add paid credit. Use BYOK fallthrough to Gemini AI Studio + Groq direct. |
