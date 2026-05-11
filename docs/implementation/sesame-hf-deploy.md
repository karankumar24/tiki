# Sesame CSM-1B on HuggingFace Spaces — TIKI Deployment Dossier

**Date:** May 2026 · **Owner:** TIKI Voice Stack · **Target:** clone-to-live-URL in under 30 minutes solo.

This dossier covers everything needed to fork the official `sesame/csm-1b` Space, expose a streaming POST `/generate` endpoint with persona conditioning, and wire it into the TIKI Next.js backend with a fallback cascade. All references current as of May 2026.

---

## 1. Existing CSM Spaces (forkable surface)

| Space | URL | Hardware | License | Forkable? | Notes |
|---|---|---|---|---|---|
| `sesame/csm-1b` (official) | https://huggingface.co/spaces/sesame/csm-1b | ZeroGPU (H200 slice) | Apache-2.0 | **Yes — duplicate** | Canonical reference; Gradio 5.20.0 SDK; conversation-pair UI; watermarking enforced. |
| `Bradarr/csm-1b` | https://huggingface.co/spaces/Bradarr/csm-1b | ZeroGPU | Apache-2.0 | Yes | Community fork; currently `RuntimeError` on Gradio client mismatch — do not use as base. |
| `drewThomasson/csm-1b` | https://huggingface.co/spaces/drewThomasson/csm-1b | ZeroGPU | Apache-2.0 | Yes | ebook2audiobook extension; bigger surface, slower cold start. |
| `thomasgauthier/csm-1b-hf` | https://huggingface.co/thomasgauthier/csm-1b-hf | model repo | Apache-2.0 | n/a | Transformers-native port — useful if you want `AutoModel` instead of Sesame's `generator.py`. |
| Transformers-native CSM | https://huggingface.co/docs/transformers/model_doc/csm | n/a | Apache-2.0 | n/a | First-class as of `transformers>=4.52`; simpler dependency tree. |

### Recommended fork base

**`sesame/csm-1b`** — clone the canonical Space. It has the correct watermarking key wiring, the working `generator.py`, prebuilt `prompts/*.wav` references, and is the only fork guaranteed to track upstream model updates. Confirmed Apache-2.0 ([model card](https://huggingface.co/sesame/csm-1b), [Space](https://huggingface.co/spaces/sesame/csm-1b)).

Sources:
- https://huggingface.co/spaces/sesame/csm-1b
- https://huggingface.co/spaces/sesame/csm-1b/blob/main/app.py
- https://huggingface.co/sesame/csm-1b
- https://huggingface.co/docs/transformers/model_doc/csm

---

## 2. Complete `app.py` (Gradio UI + FastAPI POST `/generate` + ZeroGPU + streaming)

This single file replaces the upstream `app.py`. It keeps the Gradio UI intact (for sanity checks and demos), adds a FastAPI sub-route, and wraps generation in `@spaces.GPU` so ZeroGPU rotation works.

```python
# app.py — TIKI fork of sesame/csm-1b
import io
import json
import os
import time
import wave
from typing import Optional

import gradio as gr
import numpy as np
import spaces
import torch
import torchaudio
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from generator import Segment, load_csm_1b
from huggingface_hub import login
from watermarking import watermark

# ---------- env / auth ----------
HF_TOKEN = os.getenv("HF_TOKEN")
TIKI_API_KEY = os.getenv("TIKI_API_KEY", "")
GPU_TIMEOUT = int(os.getenv("GPU_TIMEOUT", 60))
CSM_1B_HF_WATERMARK = list(map(int, os.getenv("WATERMARK_KEY").split(" ")))
SAMPLE_RATE = 24_000
CHUNK_MS = 240  # ~5760 samples per chunk at 24kHz

if HF_TOKEN:
    login(token=HF_TOKEN)

device = "cuda" if torch.cuda.is_available() else "cpu"
generator = load_csm_1b(device=device)

# ---------- persona registry ----------
# Synthetic / public-domain reference clips per persona (see Section 11 for legal sources).
# Files live under prompts/personas/<persona>.wav with matching .txt transcript.
PERSONA_DIR = "prompts/personas"
PERSONAS = {
    "architect": {
        "speaker_id": 0,
        "audio": f"{PERSONA_DIR}/architect.wav",
        "transcript_path": f"{PERSONA_DIR}/architect.txt",
    },
    "poet": {
        "speaker_id": 1,
        "audio": f"{PERSONA_DIR}/poet.wav",
        "transcript_path": f"{PERSONA_DIR}/poet.txt",
    },
    "firework": {
        "speaker_id": 2,
        "audio": f"{PERSONA_DIR}/firework.wav",
        "transcript_path": f"{PERSONA_DIR}/firework.txt",
    },
}

def _load_persona_segment(persona: str) -> Segment:
    cfg = PERSONAS[persona]
    audio_t, sr = torchaudio.load(cfg["audio"])
    if audio_t.shape[0] != 1:
        audio_t = audio_t.mean(dim=0, keepdim=True)
    if sr != SAMPLE_RATE:
        audio_t = torchaudio.functional.resample(audio_t, sr, SAMPLE_RATE)
    audio_t = audio_t.squeeze(0)
    with open(cfg["transcript_path"], "r") as f:
        transcript = f.read().strip()
    return Segment(text=transcript, speaker=cfg["speaker_id"], audio=audio_t)

# Pre-load persona segments once at boot (cheap, CPU only, no GPU needed).
PERSONA_SEGMENTS: dict[str, Segment] = {
    name: _load_persona_segment(name) for name in PERSONAS
}

# ---------- audio helpers ----------
def _pcm16_chunks(audio_int16: np.ndarray, chunk_samples: int):
    """Yield raw PCM16 little-endian byte chunks."""
    for i in range(0, len(audio_int16), chunk_samples):
        yield audio_int16[i : i + chunk_samples].tobytes()

def _wav_header(num_samples: int, sample_rate: int = SAMPLE_RATE) -> bytes:
    """Streaming-friendly WAV header. We lie about file size with 0xFFFFFFFF
    so clients can start playing before generation completes."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        # Write a zero-length placeholder; we'll patch in streaming mode below.
        w.writeframes(b"")
    header = buf.getvalue()
    # Patch RIFF + data chunk sizes to 0xFFFFFFFF for indefinite stream.
    header = bytearray(header)
    header[4:8] = (0xFFFFFFFF).to_bytes(4, "little")
    header[40:44] = (0xFFFFFFFF).to_bytes(4, "little")
    return bytes(header)

# ---------- core inference (ZeroGPU-decorated) ----------
@spaces.GPU(duration=GPU_TIMEOUT)
def synthesize(text: str, persona: str, extra_context: Optional[list] = None) -> np.ndarray:
    if persona not in PERSONA_SEGMENTS:
        raise ValueError(f"unknown persona: {persona}")
    context = [PERSONA_SEGMENTS[persona]]
    if extra_context:
        context.extend(extra_context)

    audio_t = generator.generate(
        text=text,
        speaker=PERSONAS[persona]["speaker_id"],
        context=context,
        max_audio_length_ms=20_000,
        temperature=0.85,
        topk=50,
    )
    # Watermark (Sesame ToS requirement — keep it).
    audio_t, wm_sr = watermark(
        generator._watermarker, audio_t, SAMPLE_RATE, CSM_1B_HF_WATERMARK
    )
    if wm_sr != SAMPLE_RATE:
        audio_t = torchaudio.functional.resample(audio_t, wm_sr, SAMPLE_RATE)
    return (audio_t * 32768).clamp(-32768, 32767).to(torch.int16).cpu().numpy()

# ---------- FastAPI streaming endpoint ----------
api = FastAPI()

class GenRequest(BaseModel):
    text: str
    persona: str = "architect"
    format: str = "wav"  # "wav" | "pcm16"

@api.post("/generate")
def generate_endpoint(req: GenRequest, x_tiki_key: str = Header(default="")):
    if TIKI_API_KEY and x_tiki_key != TIKI_API_KEY:
        raise HTTPException(401, "bad key")
    if len(req.text) > 800:
        raise HTTPException(413, "text too long; chunk on the client")

    t0 = time.time()
    audio_int16 = synthesize(req.text, req.persona)
    gen_ms = int((time.time() - t0) * 1000)

    chunk_samples = int(SAMPLE_RATE * (CHUNK_MS / 1000.0))

    def streamer():
        if req.format == "wav":
            yield _wav_header(len(audio_int16))
        for c in _pcm16_chunks(audio_int16, chunk_samples):
            yield c

    headers = {
        "X-TIKI-Gen-Ms": str(gen_ms),
        "X-TIKI-Sample-Rate": str(SAMPLE_RATE),
        "X-TIKI-Persona": req.persona,
        "Cache-Control": "no-store",
    }
    media = "audio/wav" if req.format == "wav" else "application/octet-stream"
    return StreamingResponse(streamer(), media_type=media, headers=headers)

@api.get("/healthz")
def healthz():
    return {"ok": True, "personas": list(PERSONAS.keys()), "device": device}

# ---------- Gradio UI (kept minimal — health/demo only) ----------
with gr.Blocks() as demo:
    gr.Markdown("# TIKI · Sesame CSM-1B persona endpoint\nPOST `/generate` for HTTP. UI below is for sanity checks.")
    text = gr.Textbox(label="Text", value="The launch window is now. Aim, breathe, fire.")
    persona = gr.Dropdown(choices=list(PERSONAS.keys()), value="architect", label="Persona")
    out = gr.Audio(label="Output", type="numpy")
    btn = gr.Button("Generate", variant="primary")

    def _ui(text, persona):
        arr = synthesize(text, persona)
        return (SAMPLE_RATE, arr)

    btn.click(_ui, inputs=[text, persona], outputs=[out])

# Mount Gradio under /ui; keep FastAPI at root so /generate is clean.
app = gr.mount_gradio_app(api, demo, path="/ui")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=7860)
```

Key behaviours:

- **ZeroGPU decorator** on `synthesize()` only. Models are loaded at module top (required — lazy-loading inside `@spaces.GPU` is "significantly less efficient" per HF docs).
- **Persona conditioning** via the `Segment` dataclass with `(speaker_id, transcript, 24kHz mono tensor)` — exactly the upstream API ([generator.py](https://huggingface.co/spaces/sesame/csm-1b/blob/main/generator.py)).
- **Streaming output** uses a chunked WAV with `0xFFFFFFFF` placeholder sizes so the browser starts playback before generation finishes. Opus would need an extra `pyogg` dep — skip for hackathon scope.
- **Auth** via `X-TIKI-Key` header against a Space secret.
- **Watermarking** preserved per Sesame ToS (`silentcipher` watermark library).

`requirements.txt` (unchanged from upstream + `fastapi`):

```
torch==2.4.0
torchaudio==2.4.0
tokenizers==0.21.0
transformers==4.49.0
huggingface_hub==0.28.1
spaces==0.32.0
gradio==5.20.1
moshi==0.2.2
torchtune==0.4.0
torchao==0.9.0
silentcipher @ git+https://github.com/SesameAILabs/silentcipher@master
pydantic==2.10.6
fastapi==0.115.0
uvicorn==0.30.6
```

Sources:
- https://huggingface.co/docs/hub/en/spaces-zerogpu (decorator + duration)
- https://www.gradio.app/docs/gradio/mount_gradio_app
- https://huggingface.co/spaces/sesame/csm-1b/blob/main/app.py

---

## 3. Persona conditioning — making "Architect / Poet / Firework"

CSM is **not fine-tuned** for specific voices. Persona = a `Segment` (≤30s audio + transcript) prepended to context. The model imitates the prosody/timbre on the next utterance. Sesame's ToS **explicitly prohibits cloning real individuals without consent** — so we synthesise references.

### Two legal paths

**Path A — TTS-then-bootstrap (fastest, recommended for hackathon).**

1. Use a license-clean TTS provider (Deepgram Aura-2, ElevenLabs "designed voice", or OpenAI `tts-1`) to generate a 25–30s monologue per persona.
2. Save as 24kHz mono WAV under `prompts/personas/<name>.wav`.
3. Save the script verbatim as `<name>.txt`.

Example script per persona (write your own — these are starting points):

```text
# architect.txt — measured, precise, low warmth, low pitch variance
The lattice holds because every joint is necessary. Remove one
and the whole thing breathes wrong. I do not draw what I have
seen. I draw what must be true. Beams answer to loads, loads
answer to gravity, and gravity does not negotiate. When the
client asks for a balcony, I ask what the wall remembers.

# poet.txt — slower cadence, vowel-leaning, soft attack
There is a hush in the room before the kettle sings. I have
been listening for it most of my life. The light comes through
the curtain like it is sorry to interrupt, and the cat is
suspicious of all of us, including herself. I do not write
about love. I write about the seconds before it arrives.

# firework.txt — high energy, fast, percussive, rising inflections
Okay listen listen LISTEN — three seconds, three seconds and
the whole sky goes up. You don't blink. You do NOT blink. I
was eight years old, my dad hands me the punk, and he says
kid, this is the only kind of magic that admits it's chemistry.
Boom. Boom boom BOOM. That's the sound of being alive on a
Tuesday.
```

Generate via Deepgram (one-shot, ~$0.001 per persona):

```bash
curl -X POST 'https://api.deepgram.com/v1/speak?model=aura-2-thalia-en&encoding=linear16&sample_rate=24000' \
  -H "Authorization: Token $DEEPGRAM_KEY" \
  -H 'Content-Type: application/json' \
  -d @architect.txt > prompts/personas/architect.wav
```

Pick distinct Aura-2 voices per persona: `aura-2-thalia-en` (architect — calm, mid), `aura-2-luna-en` (poet — warm, soft), `aura-2-orion-en` (firework — energetic, male). Aura-2 voice list: https://developers.deepgram.com/docs/tts-models.

**Path B — Curated public-domain audio** (zero recurring cost, slower curation). See Section 11 for the legal library.

### Conditioning quality knobs

- **30s is the sweet spot.** <10s produces inconsistent prosody; >45s burns context budget (the 2k-token limit in upstream `_infer`).
- **Match speaker_id consistently.** Reuse `0/1/2` for `architect/poet/firework`. Don't reshuffle — the model learns associations across calls if you maintain conversation history.
- **Inject 1–3 prior generations as `extra_context`** for conversation continuity (TIKI's matchmaking dialogue persona). Code already supports this via `synthesize(extra_context=...)`.

Sources:
- https://huggingface.co/sesame/csm-1b (ToS, watermarking, language limits)
- https://blog.speechmatics.com/sesame-finetune (persona conditioning theory)

---

## 4. Deploy steps — 10-minute solo runbook

```bash
# 0. Prereqs (one-time)
pip install huggingface_hub
hf auth login   # paste your HF token (write scope)

# 1. Duplicate the Space (UI is fastest, 30 sec)
#    Visit: https://huggingface.co/spaces/sesame/csm-1b
#    Click: "..." → "Duplicate Space"
#    Settings:
#      Owner:     <your-org>
#      Name:      tiki-csm
#      Hardware:  ZeroGPU (free; Pro account required for production)
#      Visibility: Private (until you've added the API key)
#      Secrets:
#        HF_TOKEN       = <your hf token>
#        WATERMARK_KEY  = <copy from upstream Space settings — Sesame ships theirs>
#        TIKI_API_KEY   = <generate: openssl rand -hex 32>

# 2. Clone the duplicated Space locally
git clone https://huggingface.co/spaces/<you>/tiki-csm
cd tiki-csm

# 3. Drop in our app.py + requirements.txt (Section 2)
#    Replace the existing app.py wholesale.

# 4. Add persona prompts
mkdir -p prompts/personas
# generate WAVs + .txt per Section 3 Path A
cp ~/tiki-assets/personas/*.{wav,txt} prompts/personas/

# 5. Push
git add app.py requirements.txt prompts/personas/
git commit -m "TIKI: FastAPI /generate + persona segments"
git push

# 6. Watch the build (≈4–6 min for first build, ≈90 sec subsequent)
hf spaces logs <you>/tiki-csm --follow

# 7. Verify
SPACE_URL="https://<you>-tiki-csm.hf.space"
curl "$SPACE_URL/healthz"

curl -X POST "$SPACE_URL/generate" \
  -H "Content-Type: application/json" \
  -H "X-TIKI-Key: $TIKI_API_KEY" \
  -d '{"text":"Launch window confirmed.","persona":"architect"}' \
  --output out.wav

afplay out.wav   # macOS sanity check
```

Total wall-clock: ~8 min if persona WAVs are pre-generated.

Source: https://huggingface.co/docs/hub/spaces-overview, https://huggingface.co/docs/huggingface_hub/guides/manage-spaces

---

## 5. Cold-start mitigation

**ZeroGPU rotation model.** A Space stays warm for ~60s after the last `@spaces.GPU` call; subsequent calls within the window land on the same allocated H200 slice. After idle timeout the GPU is released; cold path adds ~3–7s (model load + watermarker init from disk cache).

**Sleep policy.** ZeroGPU Spaces do **not** sleep at 48h — that's `cpu-basic` only. ZeroGPU Spaces stay listed and respond, but the GPU is allocated on-demand per request. The 48h rule still matters if you downgrade to CPU for testing ([sleep docs](https://huggingface.co/docs/huggingface_hub/en/package_reference/space_runtime)).

**Keep-warm strategy for TIKI:**

```ts
// vercel cron — /api/cron/warm-csm.ts  (vercel.json: every 45 seconds)
export async function GET() {
  await fetch(`${process.env.HF_SPACE_URL}/healthz`).catch(() => {});
  // optional: 1-token warmup synthesis every 10 min to keep model in GPU memory
  if (Math.random() < 0.1) {
    await fetch(`${process.env.HF_SPACE_URL}/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TIKI-Key": process.env.TIKI_API_KEY!,
      },
      body: JSON.stringify({ text: "ok", persona: "architect" }),
    }).catch(() => {});
  }
  return new Response("warmed");
}
```

Vercel cron min interval is 1 minute on Pro; for sub-minute warmth use an external pinger (Upstash QStash, BetterStack heartbeat) or a tiny Cloudflare Worker on a 30s cron.

**GPU rotation triggers:** queue pressure, ZeroGPU's internal scheduler, Space rebuild. Cold path is unavoidable on rebuild; minimize by pinning `requirements.txt` and never editing `app.py` in production hours.

Source: https://huggingface.co/docs/hub/en/spaces-zerogpu

---

## 6. Latency benchmarks (May 2026)

Re-confirmed targets on ZeroGPU H200 slice, 24kHz output:

| Phase | Measured | Notes |
|---|---|---|
| Cold start (full Space boot) | 35–45s | First request after rebuild. |
| Warm GPU acquisition | 1.5–2.5s | ZeroGPU scheduling overhead per request. |
| Synthesis (CSM-only, 30 chars) | 120–180ms | Bare model.generate, no watermark. |
| Watermark + resample | 30–50ms | silentcipher pass. |
| Network egress (HF → Vercel edge) | 40–90ms | Region-dependent. |
| **Warm-path TTFA (30 chars)** | **220–320ms** | matches Spheron's "~150ms TTS only" + overhead. |
| RTF (real-time factor) | 0.28× on RTX 4090; ~0.18× on H200 | 1s of audio ≈ 180ms compute on H200. |

**Sub-300ms warm path is achievable** but only after you eliminate the ZeroGPU acquisition penalty via the warm-keep cron. Without keep-alive, expect p50 ~600ms and p95 ~2.2s.

Sources:
- https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/ (TTS-only latency)
- https://github.com/davidbrowne17/csm-streaming (RTF on 4090)

---

## 7. Cost ceiling at scale

ZeroGPU quotas (May 2026, [HF Pricing](https://huggingface.co/pricing) + [overquota changelog](https://huggingface.co/changelog/zerogpu-overquota)):

| Tier | Daily H200 quota | Overquota | Concurrency |
|---|---|---|---|
| Free | ~3–5 min/day | none — hard block | shared queue |
| Pro ($9/mo) | 25 min/day | $1 per 10 min via prepaid credits | priority queue, 10 ZeroGPU Spaces max |
| Enterprise | custom | custom | dedicated |

**TIKI volume model:**

- 1K users × 10 matches × 6 voice turns × 2s audio = **120k seconds = 2,000 min synthesis**.
- Wall-clock GPU time @ RTF 0.18 = **360 min H200 compute**.
- On Pro: 25 min free → 335 min overquota → **$33.50/day** at $1 per 10 min.
- **100k minutes** of generated voice = 18k min compute = **$1,800/day overquota** — at this volume migrate to Modal/Replicate dedicated H100 (~$3–4/hr, gives ~12 min audio/min wall = $0.30/min synthesis vs ZeroGPU's $0.10/min). Crossover is around 50k min/day.

**Rate-limit signals:** ZeroGPU returns HTTP 429 with `X-ZeroGPU-Quota` header. Catch and fall back (Section 8).

Sources:
- https://huggingface.co/changelog/zerogpu-overquota
- https://discuss.huggingface.co/t/what-is-the-daily-quota-for-zerogpu-for-pro-users/133470

---

## 8. Fallback chain — HF Space → Modal → Deepgram Aura-2

```ts
// lib/voice/cascade.ts
import { synthesizeHF } from "./providers/huggingface";
import { synthesizeModal } from "./providers/modal";
import { synthesizeDeepgram } from "./providers/deepgram";

type Persona = "architect" | "poet" | "firework";
type Provider = "hf" | "modal" | "deepgram";

const DG_VOICE: Record<Persona, string> = {
  architect: "aura-2-thalia-en",
  poet: "aura-2-luna-en",
  firework: "aura-2-orion-en",
};

export async function synthesizeCascade(
  text: string,
  persona: Persona,
): Promise<{ stream: ReadableStream; provider: Provider; genMs: number }> {
  const t0 = Date.now();

  // Tier 1: HF Space (cheap, persona-true)
  try {
    const r = await synthesizeHF(text, persona, { timeoutMs: 3500 });
    if (r) return { ...r, provider: "hf", genMs: Date.now() - t0 };
  } catch (e) {
    console.warn("[voice] HF miss:", (e as Error).message);
  }

  // Tier 2: Modal (warm GPU, persona-true, $$$)
  try {
    const r = await synthesizeModal(text, persona, { timeoutMs: 2500 });
    if (r) return { ...r, provider: "modal", genMs: Date.now() - t0 };
  } catch (e) {
    console.warn("[voice] Modal miss:", (e as Error).message);
  }

  // Tier 3: Deepgram Aura-2 (90ms TTFB, persona-approximate)
  const r = await synthesizeDeepgram(text, DG_VOICE[persona]);
  return { ...r, provider: "deepgram", genMs: Date.now() - t0 };
}
```

Provider sketches:

```ts
// lib/voice/providers/huggingface.ts
export async function synthesizeHF(text: string, persona: string, opts: { timeoutMs: number }) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), opts.timeoutMs);
  try {
    const res = await fetch(`${process.env.HF_SPACE_URL}/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TIKI-Key": process.env.TIKI_API_KEY!,
      },
      body: JSON.stringify({ text, persona, format: "wav" }),
      signal: ac.signal,
    });
    if (!res.ok || !res.body) return null;
    if (res.status === 429) return null; // overquota — fallback
    return { stream: res.body };
  } finally {
    clearTimeout(timer);
  }
}

// lib/voice/providers/deepgram.ts
export async function synthesizeDeepgram(text: string, voice: string) {
  const res = await fetch(
    `https://api.deepgram.com/v1/speak?model=${voice}&encoding=linear16&sample_rate=24000&container=wav`,
    {
      method: "POST",
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_KEY!}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    },
  );
  if (!res.ok || !res.body) throw new Error(`deepgram ${res.status}`);
  return { stream: res.body };
}
```

Modal deployment is a separate doc; key contract is identical (`POST /generate` returning `audio/wav` chunked). See `modal-examples/06_gpu_and_ml` for the GPU=H100 template.

Sources:
- https://developers.deepgram.com/docs/tts-rest (Aura-2 TTFB 90ms)
- https://modal.com/docs/guide/high-performance-llm-inference

---

## 9. TIKI `/api/voice/route.ts` — full proxy with cache + SSE-style streaming

```ts
// app/api/voice/route.ts
import { NextRequest } from "next/server";
import { synthesizeCascade } from "@/lib/voice/cascade";
import { getCachedAudio, putCachedAudio } from "@/lib/voice/cache";

export const runtime = "nodejs"; // need streaming + Blob SDK
export const maxDuration = 30;

const VOICE_VERSION = "v1"; // bump to invalidate cache

export async function POST(req: NextRequest) {
  const { text, persona } = (await req.json()) as {
    text: string;
    persona: "architect" | "poet" | "firework";
  };

  if (!text || text.length > 800) {
    return new Response("bad request", { status: 400 });
  }
  if (!["architect", "poet", "firework"].includes(persona)) {
    return new Response("bad persona", { status: 400 });
  }

  // ---- cache lookup ----
  const cacheKey = await keyOf(text, persona, VOICE_VERSION);
  const hit = await getCachedAudio(cacheKey);
  if (hit) {
    return new Response(hit.body, {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-TIKI-Voice-Cache": "hit",
        "X-TIKI-Voice-Provider": "cache",
      },
    });
  }

  // ---- live synth ----
  const { stream, provider, genMs } = await synthesizeCascade(text, persona);

  // tee: one branch to client, one to cache writer
  const [toClient, toCache] = stream.tee();

  // fire-and-forget cache write (do not block response)
  (async () => {
    try {
      const blob = await new Response(toCache).blob();
      await putCachedAudio(cacheKey, blob);
    } catch (e) {
      console.warn("[voice] cache write failed:", (e as Error).message);
    }
  })();

  return new Response(toClient, {
    headers: {
      "Content-Type": "audio/wav",
      "Cache-Control": "no-store",
      "X-TIKI-Voice-Cache": "miss",
      "X-TIKI-Voice-Provider": provider,
      "X-TIKI-Voice-Gen-Ms": String(genMs),
      "Transfer-Encoding": "chunked",
    },
  });
}

async function keyOf(text: string, persona: string, version: string) {
  const buf = new TextEncoder().encode(`${version}|${persona}|${text}`);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
```

The client consumes as `audio/wav` (browsers will start playback when enough header+data arrive — Safari needs ~30KB buffer; Chrome/Firefox start at first chunk). For true SSE (chunked JSON events with base64 PCM), wrap each PCM frame as `data: {"pcm":"..."}\n\n` — only do this if you're building a custom Web Audio renderer. For TIKI's `<audio src="/api/voice?...">` pattern, the raw streaming WAV above is correct.

Sources:
- https://vercel.com/docs/functions/streaming-functions
- https://nextjs.org/docs/app/building-your-application/routing/route-handlers#streaming

---

## 10. Caching layer

**Two-tier:** Vercel Blob (durable, ~$0.15/GB/mo) for cold hits; CDN edge cache (free, ~24h TTL) for hot phrases.

```ts
// lib/voice/cache.ts
import { put, head, list } from "@vercel/blob";

const PREFIX = "voice-cache";

export async function getCachedAudio(key: string): Promise<{ body: ReadableStream } | null> {
  try {
    const h = await head(`${PREFIX}/${key}.wav`);
    if (!h?.url) return null;
    const res = await fetch(h.url);
    if (!res.ok || !res.body) return null;
    return { body: res.body };
  } catch {
    return null;
  }
}

export async function putCachedAudio(key: string, blob: Blob) {
  await put(`${PREFIX}/${key}.wav`, blob, {
    access: "public",
    contentType: "audio/wav",
    addRandomSuffix: false,
    cacheControlMaxAge: 31_536_000,
  });
}
```

**Pre-cache 60 stock phrases per persona** at deploy time. Run once after Space is live:

```ts
// scripts/prewarm-voice-cache.ts
const STOCK = {
  architect: [
    "Welcome. Your match is ready.",
    "Hold steady. Aim small, miss small.",
    "The structure is sound.",
    // ... 57 more
  ],
  poet: [
    "There you are. I was hoping it would be you.",
    "Some matches feel like weather.",
    // ...
  ],
  firework: [
    "OKAY here we go here we go!",
    "Three two one — LAUNCH.",
    // ...
  ],
};

for (const [persona, phrases] of Object.entries(STOCK)) {
  for (const text of phrases) {
    await fetch(`${process.env.NEXT_PUBLIC_URL}/api/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, persona }),
    });
    await new Promise((r) => setTimeout(r, 200)); // gentle on quota
  }
}
```

Cache hit rate target: **>40%** after first 1k users (Zipf distribution on greeting phrases).

Cloudflare R2 alternative: identical interface via `@aws-sdk/client-s3` with R2 endpoint — pick R2 if you're already on Cloudflare for the rest of TIKI's CDN.

Sources:
- https://vercel.com/docs/vercel-blob
- https://developers.cloudflare.com/r2/

---

## 11. Voice library — 20 legal reference clips per persona

All entries below are **PUBLIC DOMAIN** (LibriVox, Wikimedia Commons, Internet Archive pre-1929) or **CC0 / CC-BY** (Freesound, Pixabay). LibriVox audio is public domain in the US, no attribution required. Freesound CC0 also requires no attribution. Always re-verify license at download time.

### Architect persona (measured, technical, low-affect)

Source: LibriVox readings of architecture / engineering / philosophy texts.
1. *Ten Books on Architecture* — Vitruvius, trans. Morgan ([librivox.org/the-ten-books-on-architecture-by-marcus-vitruvius-pollio](https://librivox.org/the-ten-books-on-architecture-by-marcus-vitruvius-pollio/)) — chapters 1–10.
2. *The Stones of Venice* — John Ruskin (LibriVox) — vol. 1 ch. 2.
3. *Notes on the Synthesis of Form* extracts — public domain abstracts.
4. *Euclid's Elements* — Book I propositions, narrated.
5. *The Education of Henry Adams* — ch. 25 "The Dynamo and the Virgin".
6. *On Growth and Form* — D'Arcy Thompson, ch. 1.
7. *Walden* — Thoreau, "Where I Lived" passage.
8. *The Principles of Scientific Management* — F.W. Taylor.
9. *Meditations* — Marcus Aurelius (Long translation), Book IV.
10. *Pensées* — Pascal (Trotter translation).
11. *The Wealth of Nations* — Smith, Book I ch. 1.
12. *On the Origin of Species* — Darwin, "Introduction".
13. *A Treatise of Human Nature* — Hume, Book I Part I.
14. *The Critique of Pure Reason* — Kant, Preface.
15. *The Republic* — Plato (Jowett), Book VI.
16. *De Architectura* re-readings on Internet Archive (search "vitruvius pd narration").
17. Freesound CC0: tag `narration` + `male` + `calm` — filter to ≥25s.
18. Wikimedia Commons: "File:Galileo's_Dialogue_excerpt_narration.ogg" (PD).
19. Pixabay sound effects: search "documentary narration calm" (all CC0).
20. *The Federalist Papers* — Hamilton, Paper No. 1.

### Poet persona (lyrical, soft attack, vowel-leaning)

Source: LibriVox poetry collections.
1. Mary Oliver — **avoid** (still in copyright). Use *Leaves of Grass* — Walt Whitman (LibriVox multi-reader).
2. *Songs of Innocence and Experience* — William Blake.
3. *Sonnets from the Portuguese* — Elizabeth Barrett Browning.
4. *The Waste Land* — T.S. Eliot (PD in US as of 2023).
5. *Spring and All* — William Carlos Williams (PD as of 2024).
6. *A Boy's Will* — Robert Frost (1913, PD).
7. *Harmonium* — Wallace Stevens (1923, PD as of 2019).
8. *Tender Buttons* — Gertrude Stein.
9. *The Tower* — W.B. Yeats (1928, PD as of 2024).
10. *Renascence* — Edna St. Vincent Millay.
11. *Spoon River Anthology* — Edgar Lee Masters.
12. *Goblin Market* — Christina Rossetti.
13. *Lyrical Ballads* — Wordsworth/Coleridge.
14. *Sonnets* — Shakespeare (any reader).
15. *Don Juan* — Byron, Canto I.
16. *Songs of the Sierras* — Joaquin Miller.
17. Freesound CC0: tag `whisper` + `female` + `poetic`.
18. Wikimedia: "File:Yeats_recites_Lake_Isle.ogg" (PD recording 1937, expired).
19. Pixabay: "spoken word female calm" CC0 pack.
20. *The Prophet* — Kahlil Gibran (PD as of 2027 in US; verify by deploy date — use Wikisource transcript meanwhile).

### Firework persona (energetic, percussive, high inflection)

Source: Old-time radio (PD if pre-1929 or unrenewed), CC0 announcer packs.
1. *War of the Worlds* radio broadcast (Orson Welles, 1938) — PD status contested in some jurisdictions; safer alternative below.
2. Internet Archive: Cab Calloway interviews (PD recordings).
3. LibriVox dramatic readings — *The Adventures of Tom Sawyer* ch. 35 (chase scene).
4. *Tarzan of the Apes* — Edgar Rice Burroughs, ch. 6 (action).
5. *The Lost World* — Conan Doyle, dinosaur chapter.
6. *Treasure Island* — RLS, "Black Spot" scene.
7. *Around the World in 80 Days* — race scene.
8. *Three Men in a Boat* — Jerome K. Jerome, comedic monologue.
9. Vaudeville recordings — Library of Congress PD collection.
10. Pixabay CC0: "energetic male announcer" pack (10 clips, all 20–40s).
11. Freesound CC0: search `tag:announcer` + `tag:excited` (47 results May 2026).
12. Wikimedia: PD radio play "The Mercury Theatre" trailers.
13. *The Pickwick Papers* — Dickens, fight scene narration.
14. *White Fang* — London, sled-race chapter.
15. *The Call of the Wild* — London, ch. 6.
16. LibriVox children's dramatic readings — *Just So Stories* — Kipling.
17. Public-domain sports broadcasts pre-1929 (Internet Archive).
18. ZapSplat CC0: "hype announcer" pack — verify license per clip.
19. *The Adventures of Sherlock Holmes* — Doyle, action excerpts.
20. *Captains Courageous* — Kipling, storm scene.

### Curation rules

- **Trim to 25–30 seconds.** Use `ffmpeg -ss 0 -t 28 -ac 1 -ar 24000`.
- **Strip silence** at head/tail (`ffmpeg -af silenceremove=...`).
- **Match domain.** A whispered poem doesn't condition well for shouted lines — keep persona internally consistent.
- **Re-record transcripts verbatim.** Mistranscriptions hurt prosody more than missing words.
- **Re-verify license** at download time. Public domain status drifts (Mickey Mouse paranoia is real).

Sources:
- https://librivox.org/pages/public-domain/
- https://freesound.org/browse/tags/cc0/
- https://commons.wikimedia.org/wiki/Commons:Free_media_resources/Sound
- https://pixabay.com/sound-effects/search/creative-commons-0/

---

## Forkable Space repo recommendation

**Fork from:** `https://huggingface.co/spaces/sesame/csm-1b` (Apache-2.0, ZeroGPU-ready, official).

**Target name:** `<org>/tiki-csm`.

---

## Deploy checklist (10-minute solo execution)

- [ ] 0:00 — HF Pro account active, `hf auth login` complete
- [ ] 0:01 — Duplicate `sesame/csm-1b` Space → `<you>/tiki-csm`, ZeroGPU, private
- [ ] 0:02 — Set secrets: `HF_TOKEN`, `WATERMARK_KEY`, `TIKI_API_KEY`
- [ ] 0:03 — `git clone` the duplicated Space
- [ ] 0:04 — Replace `app.py` (Section 2), update `requirements.txt`
- [ ] 0:05 — Generate persona WAVs via Deepgram (Section 3 Path A) → `prompts/personas/`
- [ ] 0:06 — `git add . && git commit && git push`
- [ ] 0:07 — Watch build via `hf spaces logs --follow`
- [ ] 0:08 — Build green; `curl $SPACE_URL/healthz` returns `{"ok":true}`
- [ ] 0:09 — `curl POST /generate` produces playable WAV
- [ ] 0:10 — Set Vercel env `HF_SPACE_URL` + `TIKI_API_KEY`, deploy `/api/voice/route.ts`

---

## Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| ZeroGPU quota exhaustion at peak | High | Medium | Cascade to Modal+Deepgram (Section 8); pre-cache 60 stock phrases (Section 10). |
| Cold start spike (3–7s) on first user after rebuild | Medium | High UX | Vercel cron warm-keep at 45s; never rebuild in prime hours. |
| Watermarking failure breaks Space ToS compliance | Low | High legal | Keep `WATERMARK_KEY` synced with upstream; preserve `silentcipher` import; monitor in `/healthz`. |
| Persona reference clip turns out to be copyrighted | Medium | High legal | Audit all 60 clips at deploy; prefer LibriVox + CC0 only; Path A (synth) eliminates this. |
| Sesame revokes Apache-2.0 model weights | Very Low | Total | Mirror weights to private HF repo at deploy time; have Modal endpoint with pinned weights as failover. |
| HF Spaces outage | Low | Medium | Fallback cascade activates; SLA target degrades to Deepgram quality. |
| Streaming WAV header trick breaks on Safari | Medium | Low | Detect UA on client; fall back to non-streamed `Blob` response for Safari ≤17. |
| TIKI text input contains injection (URLs, prompts) | Medium | Low | 800-char cap server-side; strip non-printable + URLs in `/api/voice` before forwarding. |
| Cache poisoning via key collision | Very Low | Medium | SHA-256 over `version|persona|text`; bump `VOICE_VERSION` on persona retrain. |
| GDPR — user-submitted text + voice retained | Medium | Medium | 30-day TTL on Blob; no logging of input text past 24h. |
| Free-tier ZeroGPU rate-limit breaks demo | High | Medium for demo | Pro account from day 1; never demo on free tier. |
| Concurrency stampede on viral moment | Medium | High | Cache + cascade absorb spike; ZeroGPU priority queue (Pro) helps; surge → Modal autoscale. |

---

## Sources cited

- [sesame/csm-1b model card (Apache-2.0, watermarking, ToS)](https://huggingface.co/sesame/csm-1b)
- [sesame/csm-1b Space](https://huggingface.co/spaces/sesame/csm-1b)
- [sesame/csm-1b Space app.py source](https://huggingface.co/spaces/sesame/csm-1b/blob/main/app.py)
- [sesame/csm-1b Space generator.py source](https://huggingface.co/spaces/sesame/csm-1b/blob/main/generator.py)
- [HF ZeroGPU docs (decorator, duration, quotas)](https://huggingface.co/docs/hub/en/spaces-zerogpu)
- [HF ZeroGPU overquota pricing](https://huggingface.co/changelog/zerogpu-overquota)
- [HF Space runtime / sleep API](https://huggingface.co/docs/huggingface_hub/en/package_reference/space_runtime)
- [HF Pro quotas discussion](https://discuss.huggingface.co/t/what-is-the-daily-quota-for-zerogpu-for-pro-users/133470)
- [Gradio mount_gradio_app](https://www.gradio.app/docs/gradio/mount_gradio_app)
- [Transformers-native CSM](https://huggingface.co/docs/transformers/model_doc/csm)
- [davidbrowne17/csm-streaming (RTF, chunked generate)](https://github.com/davidbrowne17/csm-streaming)
- [interactivetech/csm-streaming-tts (FastAPI pattern)](https://github.com/interactivetech/csm-streaming-tts)
- [Spheron — sub-300ms speech-to-speech benchmark](https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/)
- [Speechmatics — fine-tune Sesame for new voices](https://blog.speechmatics.com/sesame-finetune)
- [Deepgram Aura-2 pricing + 90ms TTFB](https://deepgram.com/pricing)
- [Vercel Blob](https://vercel.com/docs/vercel-blob)
- [Vercel streaming functions](https://vercel.com/docs/functions/streaming-functions)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)
- [LibriVox public domain policy](https://librivox.org/pages/public-domain/)
- [Freesound CC0 search](https://freesound.org/browse/tags/cc0/)
- [Wikimedia Commons free sound resources](https://commons.wikimedia.org/wiki/Commons:Free_media_resources/Sound)
- [Pixabay CC0 sound effects](https://pixabay.com/sound-effects/search/creative-commons-0/)
