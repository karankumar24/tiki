# TIKI Prior-Art Dossier

> Goal: identify open-source repos + reference implementations that overlap with TIKI's surface area so we steal patterns instead of reinventing wheels — and dodge documented failure modes from people who've already shipped versions of this.

Last updated: 2026-05-10. All star counts and release dates are point-in-time snapshots from the web fetches that produced this dossier; assume drift.

---

## Top 20 repos by relevance

Ordered by direct overlap with TIKI's mainline: tab capture -> frame sampler -> vision LLM agent loop -> overlay rendering -> voice persona -> recap clip.

### 1. GetStream Vision-Agents - [github.com/GetStream/Vision-Agents](https://github.com/GetStream/Vision-Agents)
- 7.8k stars, Apache-2.0, v0.5.7 released May 7 2026 — extremely active.
- Plugin architecture for real-time vision agents. Supports OpenAI Realtime, Gemini Live, AWS Nova Sonic, and pluggable CV processors (YOLO / Roboflow / ONNX) that run **before** the LLM sees the frame. The golf-coach example uses Gemini Realtime at **fps=10**.
- One-line takeaway: this is the closest architectural sibling to TIKI — copy their "CV pre-processor -> annotated frame -> realtime LLM" topology.

### 2. GetStream blog post: "Lessons from Building a Real-Time Football Commentator" - [getstream.io/blog/ai-football-commentator-lessons](https://getstream.io/blog/ai-football-commentator-lessons/)
- Not a repo, but the **highest-signal artifact** in this dossier. Real failure data from a Vision-Agents football demo.
- Findings to internalize: detection at **5 FPS** is optimal, LLM at **1-3 FPS**, Gemini Live time-to-first-response **3.06s** vs OpenAI Realtime **0.39s**, neither model can hold a 5-10s narrative without scaffolding.
- One-line takeaway: TIKI must do narrative scaffolding (rolling buffer of detections + events) on the client; do NOT trust the LLM to remember.

### 3. LiveKit vision-demo - [github.com/livekit-examples/vision-demo](https://github.com/livekit-examples/vision-demo)
- 83 stars, Apache-2.0. MultimodalAgent + Gemini Live. Front/back camera and screen sharing both supported.
- Sampling cadence: **1 FPS while user is speaking, 0.3 FPS otherwise**, JPEG <= 1024x1024.
- One-line takeaway: the "speech-gated frame rate" pattern is the right knob — TIKI should drop FPS when no one is talking.

### 4. Google Gemini live-api-web-console - [github.com/google-gemini/live-api-web-console](https://github.com/google-gemini/live-api-web-console)
- 2.5k stars, Apache-2.0. React starter that already wraps getUserMedia + screen capture + WebSocket event-emitter to Gemini Live.
- One-line takeaway: clone this for the WebSocket wiring; replace the UI shell with our shadcn cream/serif system.

### 5. Google Gemini gemini-live-api-examples - [github.com/google-gemini/gemini-live-api-examples](https://github.com/google-gemini/gemini-live-api-examples)
- 231 stars, Apache-2.0. Has the **ephemeral-token + raw WebSocket** example (`gemini-live-ephemeral-tokens-websocket`). Frame spec: JPEG <= 1 FPS.
- One-line takeaway: do not ship a Gemini API key in the bundle — use the ephemeral-token pattern they document.

### 6. OpenAI openai-realtime-agents - [github.com/openai/openai-realtime-agents](https://github.com/openai/openai-realtime-agents)
- 6.9k stars, MIT, Next.js + TypeScript. Demonstrates the **Chat-Supervisor** pattern (cheap realtime model handles turns, expensive text model handles tool calls) and **Sequential Handoffs** (Swarm-style).
- One-line takeaway: TIKI's commentary agent + analysis agent + recap agent map naturally onto sequential handoffs. Don't put it all in one prompt.

### 7. OpenAI openai-realtime-console - [github.com/openai/openai-realtime-console](https://github.com/openai/openai-realtime-console)
- 3.6k stars, MIT. WebRTC + Realtime API via data channel — explicitly notes the older WebSocket path is "not recommended in browsers."
- One-line takeaway: for voice in the browser, prefer the WebRTC transport, not raw WebSocket.

### 8. Pipecat - [github.com/pipecat-ai/pipecat](https://github.com/pipecat-ai/pipecat)
- 12k stars, BSD-2-Clause, v1.1.0 (April 27 2026). Vendor-neutral pipeline graph orchestrating STT/LLM/TTS/transport. Includes Moondream, HeyGen, Tavus, Simli integrations.
- One-line takeaway: if we ever need a backend orchestrator (Sesame voice + Gemini Live + recap pipeline), Pipecat is the lowest-friction option.

### 9. Vercel ai-elements - [github.com/vercel/ai-elements](https://github.com/vercel/ai-elements)
- 2k stars, registry version 1.9.0 (March 12 2026). Pre-built shadcn-compatible primitives: Conversation, Message, MessageContent, Reasoning, CodeBlock.
- One-line takeaway: don't hand-roll our chat panel — install these and theme them.

### 10. assistant-ui - [github.com/assistant-ui/assistant-ui](https://github.com/assistant-ui/assistant-ui)
- 10k stars, MIT, very active (latest release May 7 2026). Composable Thread / Message / Composer / ActionBar primitives. First-class `useChatRuntime` adapter for the Vercel AI SDK and a shadcn theme that drops into the project.
- One-line takeaway: alternative to ai-elements that gives more control over runtime; pick one, not both.

### 11. SesameAILabs/csm - [github.com/SesameAILabs/csm](https://github.com/SesameAILabs/csm)
- 14.6k stars, Apache-2.0. Llama backbone + Mimi audio decoder. CUDA / MPS / CPU. Base model — no pretrained personas, voices are conditioned by a few-shot audio prompt.
- One-line takeaway: "persona switching" in TIKI = swap the few-shot audio prompt, not the weights.

### 12. davidbrowne17/csm-streaming - [github.com/davidbrowne17/csm-streaming](https://github.com/davidbrowne17/csm-streaming)
- 454 stars, Apache-2.0. Chunked streaming inference (RTF 0.28x on a 4090, ~3.6x realtime). Yields audio chunks as generated.
- One-line takeaway: copy their chunked decoder pattern verbatim — full-utterance generation will tank our perceived latency.

### 13. roboflow/sports - [github.com/roboflow/sports](https://github.com/roboflow/sports)
- 5k stars, MIT (analytics) + AGPL-3.0 (YOLOv8 weights). Python-only. Soccer pitch keypoint detection, player / ball / referee detection, court keypoint detection, radar visualization.
- One-line takeaway: port the **pitch keypoint -> homography -> radar** logic to JS. Do NOT take YOLOv8 weights directly because of AGPL contamination — we should retrain a permissive backbone or use RF-DETR.

### 14. roboflow/supervision - [github.com/roboflow/supervision](https://github.com/roboflow/supervision)
- 38.5k stars, MIT, develop branch has 4,848 commits — extremely active. ByteTrack core, box / mask / ellipse annotators, model-agnostic connectors.
- One-line takeaway: best reference for "how to draw clean annotations" — port the **ellipse-under-the-feet** player marker (their signature look) to canvas.

### 15. DonsetPG/narya - [github.com/DonsetPG/narya](https://github.com/DonsetPG/narya)
- 176 stars, MIT. DeepHomoModel for direct homography, EfficientNetB3 keypoint detector, SSD-ResNet50 tracker, ReID model, EDG (Expected Discounted Goal) RL agent.
- One-line takeaway: their homography model is the reference impl for pitch-to-radar mapping. EDG is overkill for v1 but worth bookmarking.

### 16. ffmpegwasm/ffmpeg.wasm - [github.com/ffmpegwasm/ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm)
- 17.5k stars, MIT. Browser FFmpeg, last main release v12.15 (Jan 7 2025).
- One-line takeaway: the recap-clip generator runs entirely in the user's tab — no server needed. Plan for SharedArrayBuffer / cross-origin isolation headers.

### 17. SamurAIGPT/AI-Youtube-Shorts-Generator - [github.com/SamurAIGPT/AI-Youtube-Shorts-Generator](https://github.com/SamurAIGPT/AI-Youtube-Shorts-Generator)
- 3.5k stars, MIT. LLM-based virality scoring (0-100) over transcript chunks, dedup overlapping candidates, top-N selection, ffmpeg renders 9:16.
- One-line takeaway: TIKI's "make a recap" button = score each event in the buffer, dedup, pick top N, splice with ffmpeg.wasm. The scoring loop is the IP, not the splicing.

### 18. CapSoftware/Cap - [github.com/CapSoftware/Cap](https://github.com/CapSoftware/Cap)
- 18.9k stars, AGPLv3 (capture crates MIT). Turborepo with Rust + TypeScript + Tauri + SolidStart. "Instant Mode" (upload during recording) vs "Studio Mode" (local then export) dichotomy.
- One-line takeaway: AGPL means we can read but we cannot copy code. The Instant/Studio mode split is the right mental model — TIKI streams to the LLM "instantly" but recaps are "studio."

### 19. alyssaxuu/screenity - [github.com/alyssaxuu/screenity](https://github.com/alyssaxuu/screenity)
- 18.2k stars, GPL-3.0, v4.4.0 (May 9 2026). Chrome MV3 extension. Captures tab / window / desktop / camera, runs annotation tools in-browser.
- One-line takeaway: best reference for the MV3 + offscreen-document recording dance. GPL means read-only for us.

### 20. @cristianglezm/live-commentary-widget - [npmjs.com/package/@cristianglezm/live-commentary-widget](https://www.npmjs.com/package/@cristianglezm/live-commentary-widget) / [github.com/cristianglezm/live-commentary-widget](https://github.com/cristianglezm/live-commentary-widget)
- 0 stars but MIT and direct match. React component that adds a Twitch-style chat overlay driven by GPT-4o / llama.cpp / Gemini watching the screen.
- One-line takeaway: literally a Twitch-style "watch with AI" overlay — read their queue / sticky-scroll handling so we don't reinvent it.

### Honorable mentions (cited later but not in the top 20)
- showlab/videollm-online ([repo](https://github.com/showlab/videollm-online)) - 659 stars, Apache-2.0. Streaming video LLM at 2-10 FPS, parallel encode/forward/generate. Useful for the "proactive commentary" pattern.
- ngxson/smolvlm-realtime-webcam ([repo](https://github.com/ngxson/smolvlm-realtime-webcam)) - 5.6k stars. Browser + llama.cpp server reference for local VLM fallback.
- m87-labs/moondream ([repo](https://github.com/m87-labs/moondream)) - 9.7k stars, Apache-2.0. 0.5B / 2B VLMs viable on edge.
- recallai/chrome-recording-transcription-extension ([repo](https://github.com/recallai/chrome-recording-transcription-extension)) - MV3 offscreen-document tabCapture reference.
- ably-labs/football-data-live-ai-commentary ([repo](https://github.com/ably-labs/football-data-live-ai-commentary)) - Football realtime + LLM commentary demo, useful for prompt phrasing.
- rohitg00/awesome-claude-design ([repo](https://github.com/rohitg00/awesome-claude-design)) - 535 stars, MIT. Has `/design-md/indie/granola.md` and `granola-x-criterion.md`. Swatch `#faf8f2`, editorial serif. **This is the design DNA we want.**
- fastrepl/anarlog ([repo](https://github.com/fastrepl/anarlog)) - 8.4k stars, MIT. Local-first Granola alternative. Tauri + Rust + TS — useful pattern reference even though aesthetic is flat-modern not cream/serif.
- noncuro/muesli ([repo](https://github.com/noncuro/muesli)) - 9 stars but interesting; realtime Granola clone.
- google-gemini/live-api-web-console (see #4) and ViaAnthroposBenevolentia/gemini-2-live-api-demo - vanilla JS, no framework, full multimodal.
- facebookexperimental/webcodecs-capture-play ([repo](https://github.com/facebookexperimental/webcodecs-capture-play)) - archived but the WebCodecs + jitter buffer + SharedArrayBuffer pattern is gold for low-latency.

---

## Top 10 stealable patterns (bake into TIKI's first commit)

1. **Speech-gated adaptive frame sampler.** Default 1 FPS while user is talking, drop to 0.3 FPS during silence. Source: LiveKit vision-demo and OpenAI Realtime SDK defaults. Saves cost ~3x with near-zero perceived quality loss. Caveat: when the action heats up on a sports stream the user is usually silent, so we layer a **detection-driven trigger** on top: if a CV pre-pass spots ball-near-goal or a fast-camera-pan, bump to 5 FPS regardless.

2. **Two-track architecture: CV pre-processor at 5 FPS feeds annotated frames to LLM at 1-3 FPS.** Source: GetStream football blog. CV is cheap and fast (RF-DETR / YOLO via ONNX in a Web Worker); LLM is slow and expensive. Don't let the LLM "see" raw frames — paint the bounding boxes on first, so the model spends tokens on narrative not on perception.

3. **Chat-Supervisor agent pattern.** Source: openai-realtime-agents. A cheap realtime model handles voice + turn-taking and emits structured tool calls; the supervisor (text model) does the heavy reasoning. Maps to TIKI: a small "commentary" agent talks live; an "analyst" agent runs every 10s with rolling buffer.

4. **Rolling buffer of detections + events on the client.** Source: GetStream football blog ("models reason from a handful of frames, not 5-10s context"). Maintain a 30s ring buffer of detections, scoring events, possession changes on the **client**. Inject the buffer summary in every LLM call. Don't depend on the model's context window for continuity.

5. **Ephemeral-token + raw WebSocket for Gemini Live.** Source: gemini-live-api-examples/gemini-live-ephemeral-tokens-websocket. Backend mints a short-lived token; client opens WebSocket direct to Gemini. Never ship a long-lived API key in the bundle.

6. **WebRTC data channel for OpenAI Realtime, not WebSocket.** Source: openai-realtime-console README ("WebSocket not recommended in browsers"). Lower latency, native browser audio path, no manual jitter handling.

7. **Chunked streaming TTS, not full-utterance.** Source: davidbrowne17/csm-streaming (RTF 0.28x via chunked yield). For Sesame: start playing audio after the first chunk, generate the rest while the user is hearing it. Perceived latency = first-chunk latency, not total.

8. **Few-shot audio prompting for persona, not finetuning.** Source: SesameAILabs/csm FAQ ("not fine-tuned on any specific voice... capable of producing a variety"). Each TIKI persona = a 5-10s reference clip + 1-line text prompt. Ship 4-6 personas as static assets. Zero training.

9. **MV3 offscreen document for tab capture.** Source: recallai/chrome-recording-transcription-extension + Google's official MV3 screen_capture doc. Service worker mints the stream ID after user gesture; passes to a hidden offscreen page that owns the MediaRecorder / WebCodecs encoder. Required because service workers can't touch DOM-bound media APIs.

10. **LLM-scored highlight reel + ffmpeg.wasm splicing, all client-side.** Source: SamurAIGPT/AI-Youtube-Shorts-Generator. Score every event in the 30s buffer 0-100 (hook, drama, payoff). Dedup with >50% overlap threshold. Pick top N. Splice in ffmpeg.wasm. No server, no upload — fits TIKI's privacy story.

### Honorable mention patterns

- **Ellipse-under-feet annotator** (roboflow/supervision) for player marking — looks better than boxes.
- **Pitch keypoint + homography -> mini-map** (narya, roboflow/sports) — the visual signature for a football product.
- **Composable shadcn primitives via ai-elements / assistant-ui** — don't roll our own message components.
- **Granola design tokens**: `#faf8f2` warm cream, editorial serif (Tiempos / Source Serif), warm glass — from rohitg00/awesome-claude-design.

---

## Top 5 anti-patterns observed (do NOT steal)

1. **Trusting the LLM to maintain temporal context across frames.** From GetStream's football post: "Neither real-time model could understand video frames in context and tell a coherent story." Mitigation: external rolling buffer (pattern #4 above). The model is a stateless narrator over our state, not the state itself.

2. **High FPS to the real-time model "just to be safe."** Same source: above 3 FPS, costs scale linearly with no quality lift. Several demos (ViaAnthroposBenevolentia, naive Gemini integrations) hardcode 5+ FPS to the LLM and burn money for nothing. Cap LLM ingress at 3 FPS, hard.

3. **Service-worker-only screen capture in MV3.** Many older Chrome extension samples (pre-Chrome-116) try to call MediaRecorder in the service worker — it silently fails or pauses. Always go via an offscreen document for any long-lived recording.

4. **Putting the YOLOv8 weights from roboflow/sports into a product.** AGPL-3.0 means our entire product becomes AGPL by linkage. Either retrain on a permissive backbone (YOLOv5n MIT, RT-DETR Apache-2.0) or use Roboflow Hosted Inference as an API. Same trap with anything pulling Ultralytics directly.

5. **WebSocket transport for OpenAI Realtime from the browser.** openai-realtime-console explicitly deprecates this — packet loss handling and jitter buffering are not your job, let WebRTC do it. Several copycat demos still use WebSocket and ship laggy product.

### Smaller things to avoid
- **CAP / Screenity GPL/AGPL contamination** — read-only references, not copy-paste sources.
- **CSM full-utterance generation** — kills perceived latency, always use davidbrowne17 chunked pattern.
- **Per-frame VideoFrame -> Canvas without `.close()`** — w3c/webcodecs issue #421 documents GPU memory leaks; always close VideoFrames after blitting.
- **One giant prompt with system + history + tools + current frame** — handoff to specialized agents (openai-realtime-agents pattern) keeps each prompt focused and cheap.
- **Server-side recap rendering** — kills the privacy story and adds infra. ffmpeg.wasm in the tab is faster end-to-end on any clip under ~3 minutes.

---

## Coverage gaps where TIKI is genuinely novel

After this hunt, the deltas I cannot find prior art for (i.e., where we're actually inventing, not stealing):

- **`getDisplayMedia` tab capture -> realtime LLM in pure web (no native app, no extension)**. Cap, Screenity, Recall.ai all require extension / desktop. The Gemini and LiveKit web demos use the **webcam** in their public examples; screen-share is a config flag, not the product. TIKI's tab-only, no-install entry path is unusual.
- **Football-specific tactical overlay (pitch keypoints + radar) driven by a real-time LLM, on a web page**. roboflow/sports and narya do the CV; GetStream's blog tries the LLM half — nobody we found has unified them in a single live web UI.
- **Persona-switching voice (Sesame-based) as the narration layer**. Voice agents exist; "swap the announcer voice mid-game" doesn't.
- **Watch-with-AI as a generalizable shell over any tab**, with sports as the launch wedge. Closest comp is live-commentary-widget (0 stars) and Questie (closed source, gaming only).

These are the bits to spend our novelty budget on; everything else has a permissive reference impl above.

---

## Citations summary

Primary repos pulled: [Vision-Agents](https://github.com/GetStream/Vision-Agents), [vision-demo](https://github.com/livekit-examples/vision-demo), [live-api-web-console](https://github.com/google-gemini/live-api-web-console), [gemini-live-api-examples](https://github.com/google-gemini/gemini-live-api-examples), [openai-realtime-agents](https://github.com/openai/openai-realtime-agents), [openai-realtime-console](https://github.com/openai/openai-realtime-console), [pipecat](https://github.com/pipecat-ai/pipecat), [ai-elements](https://github.com/vercel/ai-elements), [assistant-ui](https://github.com/assistant-ui/assistant-ui), [csm](https://github.com/SesameAILabs/csm), [csm-streaming](https://github.com/davidbrowne17/csm-streaming), [roboflow/sports](https://github.com/roboflow/sports), [supervision](https://github.com/roboflow/supervision), [narya](https://github.com/DonsetPG/narya), [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm), [AI-Youtube-Shorts-Generator](https://github.com/SamurAIGPT/AI-Youtube-Shorts-Generator), [Cap](https://github.com/CapSoftware/Cap), [screenity](https://github.com/alyssaxuu/screenity), [live-commentary-widget](https://github.com/cristianglezm/live-commentary-widget), [videollm-online](https://github.com/showlab/videollm-online), [smolvlm-realtime-webcam](https://github.com/ngxson/smolvlm-realtime-webcam), [moondream](https://github.com/m87-labs/moondream), [awesome-claude-design](https://github.com/rohitg00/awesome-claude-design), [anarlog](https://github.com/fastrepl/anarlog), [muesli](https://github.com/noncuro/muesli), [webcodecs-capture-play](https://github.com/facebookexperimental/webcodecs-capture-play), [chrome-recording-transcription-extension](https://github.com/recallai/chrome-recording-transcription-extension), [AI-Basketball-Referee](https://github.com/ayushpai/AI-Basketball-Referee), [football-data-live-ai-commentary](https://github.com/ably-labs/football-data-live-ai-commentary).

Primary blog post: [GetStream "Lessons from Building a Real-Time AI Football Commentator"](https://getstream.io/blog/ai-football-commentator-lessons/).

Primary docs: [Chrome MV3 screen_capture](https://developer.chrome.com/docs/extensions/reference/api/tabCapture), [LiveKit OpenAI Realtime plugin guide](https://docs.livekit.io/agents/models/realtime/plugins/openai/), [Vercel AI SDK useChat image input](https://sdk.vercel.ai/examples/next-pages/chat/use-chat-image-input).
