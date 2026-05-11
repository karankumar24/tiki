# Sesame CSM + Voice Stack for TIKI

Deep-context research dossier (May 2026) for deploying a sub-300ms-latency voice-synthesis stack for **TIKI**, a football tactical-commentator app. Target: 3 fictional personas (Architect cerebral / Poet lyrical / Firework manic), free-tier first, 30–50 generations per 90-min match.

---

## 1. Sesame CSM Open-Source Status

**Repo:** [github.com/SesameAILabs/csm](https://github.com/SesameAILabs/csm). Checkpoint hosted at [huggingface.co/sesame/csm-1b](https://huggingface.co/sesame/csm-1b).

**License:** Apache 2.0 — commercial use permitted with attribution. Released March 13, 2025 alongside the viral Maya/Miles demo ([TechCrunch coverage](https://techcrunch.com/2025/03/13/sesame-the-startup-behind-the-viral-virtual-assistant-maya-releases-its-base-ai-model/)).

**Architecture (per [HF Transformers docs](https://huggingface.co/docs/transformers/main/model_doc/csm)):**
- **Backbone:** Llama 3.2 1B (predicts first RVQ codebook token from interleaved text+audio tokens)
- **Audio decoder:** Llama 3.2 100M (generates remaining codebook tokens)
- **Codec:** [Kyutai Mimi](https://huggingface.co/kyutai/mimi) — split-RVQ tokenizer, 12.5 Hz frame rate, 24 kHz audio out, 1 semantic + N-1 acoustic codebooks per frame
- **Total:** 1.1B params, runs in ~6–8 GB VRAM at fp16 ([Spheron benchmarks](https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/))

**Variants in the wild:**
- `sesame/csm-1b` — official base, no voice fine-tune
- `unsloth/csm-1b` — quantised, faster fine-tune
- `senstella/csm-mlx`, `EndlessReform/csm_mlx` — Apple Silicon ports
- `phildougherty/sesame_csm_openai` — OpenAI-compatible TTS wrapper with YouTube voice-clone
- `davidbrowne17/csm-streaming` — streaming + finetune scripts (RTX 4090 RTF 0.28x)

**Viral moment:** Maya/Miles demo (Feb 2025) was the first AI voice many reviewers said "crossed the uncanny valley" — Hacker News [#43227881](https://news.ycombinator.com/item?id=43227881) hit #1, Sesame followed with the open-source drop ~3 weeks later.

**Critical limitation:** CSM-1B is a *base* generation model. It does **not** ship with named voice profiles; voices are inferred from context audio or fine-tuning. Maya is a fine-tune Sesame did not release.

---

## 2. Latency Benchmarks

| Hardware | TTFA (time-to-first-audio) | RTF | Audio out |
|---|---|---|---|
| H100 SXM5 (Spheron) | ~150 ms | sub-real-time | 24 kHz WAV |
| RTX 4090 ([davidbrowne17/csm-streaming](https://github.com/davidbrowne17/csm-streaming)) | ~250–400 ms | **0.28x** (10 s synth in 2.8 s) | streamed chunks |
| L40S (5–7 concurrent sessions) | ~200 ms | ~0.4x | 24 kHz |
| HF ZeroGPU (½ H200, 70 GB) | ~200–350 ms (cold +5–15 s) | ~0.3x | Gradio audio out |
| Apple M3 Max via MLX | ~600–900 ms (8.1 GB VRAM) | ~0.6x | local WAV |

**TIKI implication:** synth alone is comfortably sub-300 ms on warm H100/H200/4090. ZeroGPU cold-starts and queueing are the dominant risk — see Risk Register.

Sources: [Spheron benchmarks](https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/), [HF ZeroGPU docs](https://huggingface.co/docs/hub/en/spaces-zerogpu), [csm-streaming README](https://github.com/davidbrowne17/csm-streaming).

---

## 3. Voice Cloning + Persona Shaping

Two paths exist:

**A. Zero-shot via context audio (recommended for TIKI v1)**
- Pass a `Segment(text, speaker_id, audio_tensor)` as prior context; CSM matches prosody. Reference [isaiahbjork/csm-voice-cloning](https://github.com/isaiahbjork/csm-voice-cloning) — **2–3 minutes of clean reference audio + transcript** is enough for a recognisable clone. Quality plateaus past ~3 min; longer than that needs `max_seq_len` bumps.
- Caveat from the author: "captures some voice characteristics... not the best voice cloning solution available." Good enough for stylised personas (lyrical cadence, manic energy) but not impersonation.

**B. LoRA fine-tune (recommended for TIKI v2)**
- [Speechmatics fine-tune walkthrough](https://blog.speechmatics.com/sesame-finetune) — author flags "successful fine-tuning is fairly sensitive to hyperparameters," recommends Optuna sweep before main run.
- Minimum ~12 GB VRAM, ~30 min of cleaned target audio recommended (per community discussions on [HF discussion #9](https://huggingface.co/sesame/csm-1b/discussions/9)).
- Unsloth/QLoRA variants get this down to a single L40S in ~1–2 hours.

**Legal/ethical (non-negotiable for TIKI):**
The CSM model card explicitly prohibits "generating speech that mimics real individuals without their explicit consent" — listed under impersonation, fraud, and misinformation. **Do not clone any real commentator or coach.** Instead:
1. Use *stylistic descriptors* in prompt context (cadence, vocabulary, energy).
2. Source voice references from royalty-free voice actors who perform "in the style of."
3. Brand the personas as fictional ("Architect", "Poet", "Firework") — never use or imply a real person's name.

---

## 4. Free Deployment Paths

| Path | Free quota | Cold-start | Best-for-TIKI? |
|---|---|---|---|
| **HF Spaces ZeroGPU** | 3.5 min/day unauth, anon users **2 min/day**; PRO $9/mo → 25 min/day | 5–15 s on first call after idle | **Primary** for demo + free tier |
| **Modal Labs** | $30/mo credit (≈7.5 hrs H100 or 50 hrs T4); no card req | ~2–10 s warm-up | **Primary** for paid/heavier loads |
| **Replicate** | Trial credit only (no permanent free); A100 $0.0014/s, L40S $0.000975/s, H100 $0.001525/s | 10–30 s cold | Fallback overflow |
| **Fal.ai** | Sign-up starter credit; H100 $1.89/hr, A100 $0.99/hr | ~3–8 s | Good for streaming endpoints |
| **Self-host on M-series via MLX** | $0 marginal (user GPU) | n/a | Edge mode for offline TIKI |

ZeroGPU quotas confirmed from [official HF docs](https://huggingface.co/docs/hub/en/spaces-zerogpu):

| Tier | Daily quota | Priority |
|---|---|---|
| Anonymous | 2 min | Low |
| Free HF account | 3.5 min | Medium |
| PRO ($9/mo) | 25 min | Highest |

At ~5 s synth per 8-second phrase, free HF account ≈ **40 phrases/day**. Borderline acceptable for solo dev; one PRO seat covers a full hackathon weekend.

Modal Labs free credit: $30/mo means ~3,750 GPU-seconds on A10G. At RTF 0.3x that's ~12,500 s of generated audio per month — **way more than TIKI needs.**

Sources: [Modal pricing](https://modal.com/pricing), [Replicate pricing](https://replicate.com/pricing), [Fal.ai pricing](https://fal.ai/pricing).

---

## 5. API Surface for Streaming WAV/OGG

CSM via Transformers (v4.52.1+) supports the standard `model.generate()` path. Recommended request/response shape for TIKI:

```http
POST /v1/synth
Content-Type: application/json

{
  "persona": "poet",                  // architect | poet | firework
  "text": "He drops between the lines!",
  "context_audio_url": "s3://...",    // optional, last 2 utterances
  "format": "ogg",                    // ogg | wav | pcm
  "stream": true,
  "max_new_tokens": 200
}

Response: chunked transfer, content-type: audio/ogg
First byte: <300 ms warm
Chunk size: ~50 ms PCM frames re-encoded to Opus
```

OGG/Opus is preferred over WAV for TIKI because it's ~10× smaller, browser-native via `<audio>` and `MediaSource`, and works over chunked HTTP/2 without WebSocket bookkeeping. Fall back to PCM-stream-over-WebSocket only if latency budget < 200 ms.

For Gradio-on-Spaces, prefer the `gr.Audio(streaming=True)` output type; for serverless Modal/Fal, expose FastAPI with `StreamingResponse`. The `interactivetech/csm-streaming-tts` and `davidbrowne17/csm-streaming` repos both provide FastAPI skeletons.

---

## 6. Alternatives at Sub-300 ms (v1 Fallback Matrix)

| Provider | Model | Latency | Price | Free credit | Commercial license | Notes |
|---|---|---|---|---|---|---|
| **Deepgram** | Aura-2 | <200 ms | $0.030/1k chars (doubled Nov 2025) | **$200** | Yes | 40+ voices, sub-200 ms, English-only domain optimised. **Recommended primary fallback.** |
| **ElevenLabs** | Flash v2.5 | ~75 ms | $0.05/1k chars | Free plan = no commercial rights; Starter+ commercial OK | Yes (Creator+) | Best quality + speed; expensive at scale |
| **Cartesia** | Sonic-2 / Sonic Turbo | 90 ms / 40 ms | $0.03/min (~$0.0225/min on LiveKit) | Free tier exists | Yes | Streaming-first design, great voice clone |
| **Hume** | Octave 2 | ~100 ms (under 200 ms streaming) | 50% cheaper than Octave 1, ~$0.005/min on dedicated | Free $0 tier | Yes | Emotion-controllable, killer fit for the manic Firework persona |
| **OpenAI** | gpt-realtime-2 | ~300 ms | $32/1M audio-in, $64/1M audio-out (~$0.06/min in + $0.24/min out); GPT-Realtime-Translate $0.034/min | API trial credit | Yes | Conversational, not pure TTS — overkill for TIKI |
| **Resemble.ai** | Rapid | ~200 ms | Custom enterprise | Demo only | Yes | Strong cloning, opaque pricing |
| **Coqui XTTS-v2** | open | <200 ms streaming | Self-host | n/a | **Coqui Public Model License = NOT commercial** | Skip for TIKI commercial path |

Sources: [Deepgram Aura-2 launch](https://deepgram.com/learn/introducing-aura-2-enterprise-text-to-speech), [ElevenLabs models](https://elevenlabs.io/docs/overview/models), [Cartesia pricing](https://cartesia.ai/pricing), [Hume Octave 2 blog](https://www.hume.ai/blog/octave-2-launch), [OpenAI Realtime pricing](https://openai.com/api/pricing/), [Coqui license discussion](https://github.com/coqui-ai/TTS/discussions/2960).

---

## Recommended Stack

```
┌─────────────────────────────────────────────────────────────┐
│  TIKI Voice Stack — Primary + Fallback                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. PRIMARY: Sesame CSM on HF Spaces (ZeroGPU)              │
│     - One Space per persona, hot-swap context audio         │
│     - Apache 2.0, $0 to run for dev/demo                    │
│     - Latency 200–350 ms warm, 5–15 s cold                  │
│                                                             │
│  2. WARM CACHE: 90 stock phrases pre-generated to S3/R2     │
│     - Hits 70%+ of in-match utterances at 0 ms server cost  │
│     - CDN edge delivery, ~80 ms first-byte                  │
│                                                             │
│  3. FALLBACK: Deepgram Aura-2 ($200 free credit)            │
│     - When ZeroGPU is queued or cold > 2 s                  │
│     - <200 ms guaranteed, commercial license, $0.030/1k     │
│                                                             │
│  4. EDGE FALLBACK (offline): csm-mlx on user's Mac          │
│     - 8 GB VRAM, 600–900 ms TTFA, $0                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Logic: try cache → ZeroGPU → Deepgram → MLX-local. Skip ZeroGPU when probe call > 2 s.

---

## 3-Step Deploy Plan

### Step 1 — Fork the official Space

```bash
huggingface-cli login
huggingface-cli repo create tiki-voice --type space --space_sdk gradio
git clone https://huggingface.co/spaces/$YOUR_USER/tiki-voice
cd tiki-voice
```

`README.md` header:
```yaml
---
title: TIKI Voice
emoji: 🎙️
sdk: gradio
sdk_version: 4.44.0
app_file: app.py
hardware: zero-a10g     # ZeroGPU
---
```

### Step 2 — `app.py` skeleton (HF Space + persona switch)

```python
import spaces
import torch
import gradio as gr
from transformers import AutoProcessor, CsmForConditionalGeneration

MODEL_ID = "sesame/csm-1b"
processor = AutoProcessor.from_pretrained(MODEL_ID)
model = CsmForConditionalGeneration.from_pretrained(MODEL_ID, device_map="cuda", torch_dtype=torch.bfloat16)

# Persona context: pre-loaded reference Segments (text+audio+speaker_id)
PERSONA_CONTEXT = {
    "architect": load_context("contexts/architect_reference.wav", "We control the spaces, we control the game.", 0),
    "poet":      load_context("contexts/poet_reference.wav",      "And the ball nestles into the net, the stadium roars.", 1),
    "firework":  load_context("contexts/firework_reference.wav",  "What a goal! What an absolute goal!", 2),
}

@spaces.GPU(duration=20)
def synth(persona: str, text: str):
    ctx = PERSONA_CONTEXT[persona]
    speaker_id = ctx["speaker_id"]
    conversation = [
        ctx["segment"],
        {"role": str(speaker_id), "content": [{"type": "text", "text": text}]},
    ]
    inputs = processor.apply_chat_template(conversation, tokenize=True, return_dict=True).to("cuda")
    audio = model.generate(**inputs, output_audio=True, max_new_tokens=200, do_sample=True, temperature=0.9)
    sr = 24000
    return (sr, audio.cpu().numpy().squeeze())

with gr.Blocks() as demo:
    persona = gr.Radio(["architect", "poet", "firework"], value="poet", label="Persona")
    text = gr.Textbox(label="Phrase")
    out = gr.Audio(streaming=False, autoplay=True)
    gr.Button("Speak").click(synth, [persona, text], out)

demo.queue().launch()
```

### Step 3 — Pre-cache stock phrases + add fallback

```bash
# Run once locally with HF token; uploads 90 OGG files to Cloudflare R2
python scripts/precache_phrases.py --personas architect,poet,firework --out r2://tiki/phrases/

# On TIKI client/server:
# 1. hash(persona+normalize(text)) → check R2 → serve cached if hit
# 2. else POST to HF Space synth endpoint with 2s timeout
# 3. on timeout/cold → POST to Deepgram Aura-2 with persona voice mapping
#    voice mapping: architect→aura-2-stella-en, poet→aura-2-orion-en, firework→aura-2-thalia-en
```

---

## 7. Stock Phrase Library

Pre-cache around 30 short stock phrases per persona, written to match each persona's style in `src/lib/voices.ts`. Write them fresh; don't quote real commentators.

---

## 8. Cost Projection

**TIKI usage envelope:** 30–50 generations/match × ~6 s avg phrase × 24 kHz mono.

| Stack | Per-match cost | Per-1000-matches | Sustainable on free tier? |
|---|---|---|---|
| **Cache hit (70%)** | $0 | $0 | Yes |
| **Sesame on ZeroGPU PRO** (15 misses × 5 s = 75 s) | $0 within 25-min/day | $0 (~50 matches/day) | Yes — PRO covers ~20 matches/day |
| **Sesame on Modal A10G** (15 × 5 s × $0.000306/s) | $0.023 | $23 | Yes (free $30/mo = 1300+ matches) |
| **Deepgram Aura-2 fallback** (15 × ~150 chars × $0.030/1k) | $0.068 | $68 | Yes ($200 credit ≈ 3000 matches) |
| **ElevenLabs Flash** (15 × 150 chars × $0.05/1k) | $0.113 | $113 | No — paid plan needed |
| **OpenAI gpt-realtime** (15 × 6 s × $0.24/min out) | $0.36 | $360 | No |
| **Cartesia Sonic Turbo** (15 × 0.1 min × $0.0225/min) | $0.034 | $34 | Free tier covers low volume |

**Bottom line:** the cached + ZeroGPU + Deepgram fallback stack runs at **$0 marginal** for any solo-dev launch up to ~1,500 matches/month. First paid line item only kicks in if Modal credit runs out or Deepgram free credit exhausts (~3,000 matches), at which point ZeroGPU PRO at $9/mo + Modal pay-as-you-go is still ~$0.02/match.

---

## Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **ZeroGPU cold-start** (5–15 s) on first request after idle | High | High | Ping every 4 min from a Vercel cron; pre-cache 70% of phrases; instant fallback to Deepgram on >2 s probe |
| R2 | **ZeroGPU daily quota exhaustion** (3.5 min free, 25 min PRO) | Medium | Medium | Cache; Modal as second tier; Deepgram third tier |
| R3 | **Persona drift** (CSM context-audio cloning is "recognisable, not perfect") | High | Medium | Use LoRA fine-tune for v2; tag low-confidence outputs; A/B against cached gold tracks |
| R4 | **Throughput ceiling** (1 H100 ≈ 9–11 concurrent CSM sessions) | Low at launch, high at scale | Medium | Horizontal scale via Modal autoscale; route to Deepgram during spikes |
| R5 | **Legal — voice impersonation of named pundits** | Medium | **Critical** | Brand personas as fictional; use voice-actor recordings as references; never claim a persona is a real person's voice; comply with [CSM model card ethical clause](https://huggingface.co/sesame/csm-1b#misuse-and-abuse-) |
| R6 | **Mimi codec audio artefacts** on long sequences (>200 tokens) | Medium | Low | Chunk text to ~150 chars per generate; concatenate on client; use crossfade on join |
| R7 | **Gradio Space crashes** under concurrent users | Medium | Medium | Use `demo.queue(max_size=20)`; deploy 2–3 mirror Spaces behind round-robin |
| R8 | **Free tier rule change** (HF/Modal could tighten) | Low | High | Keep `csm-mlx` deploy script ready as user-side fallback; abstract synth behind interface |
| R9 | **TTFA spike on long context audio** (>10 s context = slower first token) | Medium | Low | Keep context audio ≤ 6 s; rotate context every match-half |
| R10 | **Mimi licence + Apache compatibility** | Low | Medium | Mimi is Kyutai-released under permissive licence; verify in repo `LICENSE` files at deploy time |

---

## Citations

- [SesameAILabs/csm GitHub](https://github.com/SesameAILabs/csm)
- [sesame/csm-1b on Hugging Face](https://huggingface.co/sesame/csm-1b)
- [HF Transformers CSM docs](https://huggingface.co/docs/transformers/main/model_doc/csm)
- [HF Spaces ZeroGPU docs](https://huggingface.co/docs/hub/en/spaces-zerogpu)
- [Sesame: Crossing the Uncanny Valley of Voice](https://www.sesame.com/research/crossing_the_uncanny_valley_of_voice)
- [TechCrunch — Sesame open-sources base model](https://techcrunch.com/2025/03/13/sesame-the-startup-behind-the-viral-virtual-assistant-maya-releases-its-base-ai-model/)
- [Spheron — Sub-300ms voice agents with CSM](https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/)
- [davidbrowne17/csm-streaming](https://github.com/davidbrowne17/csm-streaming)
- [isaiahbjork/csm-voice-cloning](https://github.com/isaiahbjork/csm-voice-cloning)
- [phildougherty/sesame_csm_openai](https://github.com/phildougherty/sesame_csm_openai)
- [senstella/csm-mlx](https://github.com/senstella/csm-mlx)
- [Speechmatics — Fine-tuning CSM](https://blog.speechmatics.com/sesame-finetune)
- [DigitalOcean — CSM overview tutorial](https://www.digitalocean.com/community/tutorials/sesame-csm)
- [Deepgram Aura-2 launch](https://deepgram.com/learn/introducing-aura-2-enterprise-text-to-speech)
- [Deepgram Pricing](https://deepgram.com/pricing)
- [ElevenLabs Models](https://elevenlabs.io/docs/overview/models)
- [Cartesia Pricing](https://cartesia.ai/pricing)
- [Hume Octave 2 launch](https://www.hume.ai/blog/octave-2-launch)
- [OpenAI Realtime pricing](https://openai.com/api/pricing/)
- [Modal Plans](https://modal.com/pricing)
- [Replicate Pricing](https://replicate.com/pricing)
- [Fal.ai Pricing](https://fal.ai/pricing)
- [Coqui XTTS license discussion](https://github.com/coqui-ai/TTS/discussions/2960)
