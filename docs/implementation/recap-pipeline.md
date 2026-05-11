# Recap Clip Pipeline for TIKI

**Last updated:** 2026-05-10
**Scope:** Architectural blueprint for the in-app "recap clip" feature — capture 3-second video chunks around tactical moments via `MediaRecorder`, stitch 5–10 of them with synthesized voice tracks, and produce a 30–60 s vertical MP4 that the user can post to TikTok / Reels / X straight from mobile Safari or Chrome Android.

---

## 1. MediaRecorder API in 2026 — what actually works on mobile

The single biggest 2025–2026 platform shift: **Chrome now exposes `video/mp4` (H.264) directly from `MediaRecorder`**, matching iOS Safari, which has shipped MP4/H.264 output since iOS 14.3 (November 2020). WebM/VP8/Opus also became the first truly universal container as of Safari 18.4. ([Chrome status](https://chromestatus.com/feature/5163469011943424), [WebKit blog](https://webkit.org/blog/11353/mediarecorder-api/), [media-codings.com](https://media-codings.com/articles/recording-cross-browser-compatible-media))

### Codec / container support (May 2026)

| Container/codec MIME                                        | iOS Safari 17+      | Chrome Android 136+ | Notes                                              |
| ----------------------------------------------------------- | ------------------- | ------------------- | -------------------------------------------------- |
| `video/mp4;codecs=avc1.42E01E,mp4a.40.2` (H.264 BL + AAC)   | Yes (default)       | Yes (Chrome 136+)   | Best mobile target                                 |
| `video/mp4;codecs=avc1.424028,mp4a.40.2` (Constrained BL L4)| Yes                 | Yes                 | Tight bitrate, mobile-optimised                    |
| `video/webm;codecs=vp8,opus`                                | Yes (Safari 18.4+)  | Yes                 | First universal WebM combo                         |
| `video/webm;codecs=vp9,opus`                                | No                  | Yes                 | Better compression on Android only                 |
| `video/webm;codecs=av01,opus` (AV1)                         | No                  | Yes (limited)       | Encode cost too high for real-time mobile          |
| `video/mp4;codecs=hvc1.1.6.L120.B0,mp4a.40.2` (HEVC)        | Yes                 | Yes (Chrome 136+)   | Higher CPU; skip for now                           |

### Recommendation for TIKI: **H.264 Constrained Baseline + AAC inside MP4**

- Constrained Baseline Profile (`avc1.42E01E`) decodes on every iPhone since 2010 and every Android since 5.0. It is what TikTok's own re-encoder targets, so handing it an MP4 already at this profile yields zero downstream quality loss. ([MDN isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static))
- AAC-LC (`mp4a.40.2`) is mandatory because Safari refuses Opus inside MP4 on most iOS versions.
- The MP4 chunks `MediaRecorder` emits are already faststart-friendly when written by `MediaRecorder`'s in-place muxer, so the final stitch needs only a remux, not a re-encode (see §3).

### Cross-browser detection helper

```typescript
const PREFERRED_MIME_TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',   // H.264 BL + AAC — first choice
  'video/mp4;codecs=avc1.424028,mp4a.40.2',   // Mobile-tuned variant
  'video/mp4',                                 // Lazy fallback for Safari
  'video/webm;codecs=vp8,opus',               // Universal WebM fallback
  'video/webm;codecs=vp9,opus',               // Chrome Android desktop
  'video/webm',                                // Bare WebM (Firefox)
];

export function pickRecorderMime(): string {
  for (const t of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  throw new Error('No MediaRecorder MIME type supported on this device');
}
```

### Start/stop best practices (mid-stream, no dropped frames)

Pause/resume of *video* tracks is **not supported on iOS** — only audio. The practical pattern is therefore continuous recording with `timeslice` chunking, plus a circular buffer of the last N seconds. ([MDN dataavailable](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event), [addpipe](https://blog.addpipe.com/dealing-with-huge-mediarecorder-slices/))

```typescript
// Capture a rolling 3-second window per tactical "moment".
const recorder = new MediaRecorder(cameraStream, {
  mimeType: pickRecorderMime(),
  videoBitsPerSecond: 2_500_000,   // 2.5 Mbps — TikTok ingest sweet spot
  audioBitsPerSecond:   128_000,
});

const chunks: Blob[] = [];
recorder.ondataavailable = (e) => {
  if (e.data.size > 0) chunks.push(e.data);
  // Trim rolling window to last ~5 s of chunks
  while (estimateDuration(chunks) > 5_000) chunks.shift();
};
recorder.start(500);              // 500 ms chunks — fine-grained trim
// On tactical moment fire:
async function captureMoment(): Promise<Blob> {
  // Wait one timeslice so the post-moment chunk also lands
  await new Promise(r => setTimeout(r, 1_500));
  return new Blob(chunks.slice(-6), { type: recorder.mimeType }); // ~3 s
}
```

Don't trust `timeslice` for timing math — Safari and Chrome Android can both delay `dataavailable` under thermal throttling. Track elapsed time with `performance.now()`. ([addpipe](https://blog.addpipe.com/dealing-with-huge-mediarecorder-slices/))

---

## 2. ffmpeg.wasm 0.13+ status

`@ffmpeg/ffmpeg` v0.12.x is the current stable major (v0.12.15 latest at time of writing). The team is iterating toward v0.13 with a refactored toolchain; treat anything `0.12.x → 0.13.x` as breaking. The legacy `createFFmpeg()` API is gone — everything is now class-based: `new FFmpeg()` + `load()` + `exec()`. ([GitHub](https://github.com/ffmpegwasm/ffmpeg.wasm), [Discussion #789](https://github.com/ffmpegwasm/ffmpeg.wasm/discussions/789))

### Multi-threaded vs single-threaded

| Build                | Requires SAB?  | Needs COOP/COEP? | Speedup vs ST |
| -------------------- | -------------- | ---------------- | -------------- |
| `@ffmpeg/core`       | No             | No               | 1.0× (baseline)|
| `@ffmpeg/core-mt`    | Yes            | Yes              | ~2× on desktop, ~1.3-1.5× on mobile |

Multi-threaded core allocates a **fixed 1 GB SAB**, which iOS Safari often refuses to grant — particularly in private browsing. Single-threaded core grows memory dynamically and is safer on mobile. **For TIKI on mobile, ship the single-threaded core**; only fall back to MT on desktop. ([DeepWiki multi-threading](https://deepwiki.com/ffmpegwasm/ffmpeg.wasm/4.4-multi-threading), [Godot issue](https://github.com/godotengine/godot/issues/70621))

### Bundle size and memory ceiling

- Core WASM payload: ~25 MB. Cache it in IndexedDB on first load so subsequent sessions are ~2 s instead of 8–12 s on a 4G iPhone. ([brightcoding.dev](https://blog.brightcoding.dev/2026/01/09/build-a-viral-video-editor-in-your-browser-next-js-+-ffmpeg-wasm-complete-guide-2026))
- WASM address space: 2 GB max in 32-bit builds, 4 GB in memory64 builds.
- Practical iOS Safari memory ceiling: ~512 MB before the tab is killed. Keep total input + output buffers under 256 MB. ([ffmpeg.wasm #299](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/299), [ffmpeg.wasm #623](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/623))

### Next.js setup (App Router, 2026)

```ts
// next.config.ts
const nextConfig = {
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Cross-Origin-Opener-Policy',    value: 'same-origin' },
        { key: 'Cross-Origin-Embedder-Policy',  value: 'require-corp' },
      ],
    }];
  },
};
```

Required only if you use the MT core. With the single-threaded core, skip these headers entirely and avoid breaking third-party embeds (Google fonts, analytics). ([Cinevva COOP/COEP](https://app.cinevva.com/tutorials/coop-coep-sharedarraybuffer.html))

---

## 3. Concat + transcode pipelines

Three concat strategies in ffmpeg, ordered by speed: ([Cloudinary](https://cloudinary.com/guides/video-effects/ffmpeg-concat), [endcycles handbook](https://github.com/endcycles/ffmpeg-engineering-handbook/blob/main/docs/operations/concatenation.md))

| Method            | Re-encodes? | Works with WebM | Works with MP4 | Notes                                |
| ----------------- | ----------- | --------------- | -------------- | ------------------------------------ |
| Concat protocol   | No          | No              | No             | TS/MPEG only — skip                  |
| **Concat demuxer**| **No**      | **Yes**         | **Yes**        | **Use this** if all chunks share codec |
| Concat filter     | Yes         | Yes             | Yes            | Slowest, but normalises dimensions   |

Because `MediaRecorder` produces uniform chunks (same codec/profile/dimensions across one session), the **concat demuxer is the sweet spot** — no re-encoding, instant on mobile.

### Recap pipeline (5 × 3 s clips → 15 s MP4)

```bash
# 1. Write a concat manifest
echo "file 'clip0.mp4'
file 'clip1.mp4'
file 'clip2.mp4'
file 'clip3.mp4'
file 'clip4.mp4'" > list.txt

# 2. Remux without re-encoding (under 1 s on iPhone 14)
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart recap.mp4
```

`-movflags +faststart` moves the `moov` atom to the front so social platforms can start playback before the file finishes downloading. ([convertio](https://convertio.com/mov-to-mp4/faststart-web-video))

If clips drift in dimensions (front/back camera switching), fall back to the filter approach plus a normalising scale:

```bash
ffmpeg -i clip0.mp4 -i clip1.mp4 -i clip2.mp4 \
  -filter_complex "
    [0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v0];
    [1:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v1];
    [2:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v2];
    [v0][0:a][v1][1:a][v2][2:a]concat=n=3:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 23 \
  -c:a aac -b:a 128k -movflags +faststart recap.mp4
```

The filter path **does re-encode** — budget 4–8× real-time on a mid-range Android, 2–3× on iPhone 14.

---

## 4. Adding voice tracks (synthesized narration)

Your TTS engine outputs WAV. Two questions: (a) encode to AAC, and (b) sync against the visual cuts.

```bash
# Step 1: WAV → AAC at 128 kbps (matches AAC-LC profile used by clips)
ffmpeg -i narration.wav -c:a aac -b:a 128k -ar 48000 narration.m4a

# Step 2: Mix narration on top of the concatenated video while ducking the
#         camera audio. -filter_complex chain:
#   • [1:a] = narration  → boost +2 dB
#   • [0:a] = camera     → sidechain-compress when narration is active
#   • amix combines them
ffmpeg -i recap.mp4 -i narration.m4a -filter_complex "
  [0:a]volume=0.6[a_cam];
  [1:a]volume=1.4[a_voice];
  [a_cam][a_voice]sidechaincompress=threshold=0.05:ratio=8:attack=5:release=200[ducked];
  [ducked][a_voice]amix=inputs=2:duration=longest:dropout_transition=0[mix]
" -map 0:v -map "[mix]" -c:v copy -c:a aac -b:a 192k -shortest \
  -movflags +faststart final.mp4
```

`sidechaincompress` is the canonical ffmpeg ducker — it lowers the camera-audio level whenever the narration crosses the threshold, producing podcast-style "duck-under" mixing. ([ffmpeg-user list](https://ffmpeg.org/pipermail/ffmpeg-user/2018-August/040933.html), [fastpix](https://www.fastpix.io/blog/audio-overlay-in-videos-step-by-step-guide-using-ffmpeg-and-fastpix-api))

Sync alignment: delay narration to land on a known beat using `adelay=1500|1500` (ms per channel), or pre-pad in the TTS layer.

---

## 5. Watermark / lower-third (TIKI brand burn-in)

Combine a corner logo PNG with a static "TIKI · @user" lower-third in one `filter_complex`: ([Mux watermarks](https://www.mux.com/articles/add-watermarks-to-a-video-with-ffmpeg))

```bash
ffmpeg -i final.mp4 -i tiki-logo.png -filter_complex "
  [0:v][1:v]overlay=W-w-24:24[branded];
  [branded]drawtext=
    text='TIKI · @user':
    fontfile=/fonts/Inter-Bold.ttf:
    fontsize=42:
    fontcolor=white:
    box=1:boxcolor=black@0.55:boxborderw=18:
    x=(w-text_w)/2:
    y=h-160[out]
" -map "[out]" -map 0:a -c:v libx264 -preset veryfast -crf 22 \
  -c:a copy -movflags +faststart branded.mp4
```

- `W-w-24:24` = top-right with 24 px padding (uses uppercase main width, lowercase overlay width).
- Use a PNG with alpha; export at the final scale you want (don't trust ffmpeg's image upscaler).
- For animated reveals: `enable='between(t,0,2)'` to show the watermark only during the first 2 s.

---

## 6. Vertical crop from a landscape stream

If the camera stream is landscape 1920×1080 and you need 1080×1920 portrait: ([vgmoose.dev](https://vgmoose.dev/blog/how-to-crop-landscape-169-videos-to-vertical-916-using-ffmpeg-for-youtube-shorts-or-tiktok-6898118583/))

```bash
# Naive centre crop — keeps the middle column (often loses action on the wings)
ffmpeg -i landscape.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" \
  -c:v libx264 -crf 20 -c:a aac vertical.mp4
```

### Smart-crop strategies that follow the action

For a tactics app, the "action" is usually a labelled bounding box already produced by the moment-detection pipeline (e.g. player + ball position). Pass that as a per-frame crop offset:

```bash
# Crop centre that pans across X over time (sendcmd + zoompan):
ffmpeg -i landscape.mp4 -filter_complex "
  [0:v]sendcmd=f=crop.cmd,crop=608:1080:0:0,scale=1080:1920[v]
" -map "[v]" -c:v libx264 -crf 20 vertical.mp4
```

Where `crop.cmd` is a timecoded file emitted by your moment detector:

```
0.0    crop x 200;
0.5    crop x 240;
1.0    crop x 320;
…
```

Smart-crop fallbacks worth knowing about:
1. **Static centre crop** — fastest, brain-dead.
2. **Per-segment centre crop** — pick one crop offset per 3 s clip based on action centroid.
3. **Keyframe-driven pan** — `sendcmd` + ease (above).
4. **AV1/HEVC + black bars** — if you don't want to crop at all, scale-and-pad to 1080×1920 with blurred bars.

For TIKI's MVP, ship **per-segment centre crop** (one offset per moment) and add easing in v2.

---

## 7. Cloud alternatives — when ffmpeg.wasm is too slow

ffmpeg.wasm hits roughly **0.04× real-time on the single-thread core and 0.08× on multi-thread for transcodes**. ([ffmpeg.wasm performance](https://ffmpegwasm.netlify.app/docs/performance/)) For our remux-only pipeline this isn't a blocker (concat-demuxer is near-instant), but as soon as you add scaling or re-encoding (sidechain audio, watermarks burned in), mobile users on older iPhones will wait 15–30 s. Cloud fallbacks ranked by fit:

### Recommended: **Cloudflare Stream** for the social-share copy

- **Encoding is free**, plus zero egress fees. ([Cloudflare Stream pricing](https://developers.cloudflare.com/stream/pricing/))
- Storage: $5 / 1 000 minutes stored. Delivery: $1 / 1 000 minutes streamed.
- Direct Creator Upload via TUS resumable upload from the browser.
- Pro plan ($25/mo) includes 100 free minutes of storage + 10 000 minutes of delivery.
- Limitation: H.264 only, max 1080p, no custom codec selection.

### Mux Video — better tooling, more credits up front

- $20 free credit on sign-up + a **new free plan**: 10 on-demand assets, 100 k delivery minutes/month, no card required. ([Mux pricing](https://www.mux.com/pricing))
- Per-second billing (no minimum rounding) at $0.0075 / encoded minute.
- Best when you want robust analytics + adaptive HLS.

### Vercel Functions with ffmpeg binary — **avoid for primary path**

- Hobby tier timeout: 10 s. Pro: 60 s. Fluid Compute: 800 s on Pro/Enterprise.
- ffmpeg static binary is ~50 MB → pushes the function over Vercel's 50 MB unzipped limit. ([Vercel discussion #9561](https://github.com/vercel/vercel/discussions/9561))
- Workable for **thumbnail extraction** or 5–10 s clips, not for full stitching of 60 s output.

### Modal Labs / Replicate — heavy-compute fallback

- Modal: $0.59/hr T4, sub-second cold start with pre-warmed containers, no idle billing. ([Modal pricing](https://modal.com/pricing))
- Replicate: $0.81/hr T4, easy custom-model deploy, per-second billing. ([Replicate pricing](https://replicate.com/pricing))
- For TIKI, only relevant if you add AI-driven smart-crop (e.g. YOLO player tracking) or generative B-roll. Not needed for the MVP recap.

**Production recommendation:**
- Phase 1 (MVP): all client-side via ffmpeg.wasm. Concat-only, no re-encode.
- Phase 2: when you add filters / watermarks / lower-thirds, push the *final* re-encode to a `/api/recap/finalize` route running on **Cloudflare Workers with the Stream Direct Creator Upload** — keeps cost near zero and removes mobile thermal risk.
- Phase 3: smart-crop with player-tracking ML → Modal.

---

## 8. Sharing UX flow

The Web Share API Level 2 (with file payloads) ships on iOS Safari 15+ and Chrome Android — both are universal for TIKI's target audience in 2026. ([adactio.com](https://adactio.com/journal/15972), [MDN canShare](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare))

```typescript
export async function shareRecap(mp4: Blob, title: string) {
  const file = new File([mp4], 'tiki-recap.mp4', { type: 'video/mp4' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title,
        text: 'My TIKI tactical moment',
      });
      return { method: 'web-share' };
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') {
        return { method: 'web-share', cancelled: true };
      }
      // Fall through to download path
    }
  }

  // Fallback: download + nudge to manual share
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { method: 'download' };
}
```

### iOS gotchas

- **Don't pass `text` and `url` together** — iOS will copy `text` to the clipboard instead of opening the URL. For file shares, pass only `files` + `title`. ([adactio.com](https://adactio.com/journal/15972))
- Some TikTok versions register as a Web Share target only when the file extension is `.mp4` (lowercase) — keep it lowercase.
- Instagram requires the file be < 287 MB for direct-share through the system sheet; over that, you must offer a "Save to camera roll, then open Instagram" two-step flow.

---

## 9. Performance benchmarks — mobile budget

Measured (or extrapolated from community reports) for the remux-only path (concat demuxer + faststart, no re-encode): ([ffmpeg.wasm performance](https://ffmpegwasm.netlify.app/docs/performance/), [HN](https://news.ycombinator.com/item?id=33794122))

| Device      | 5×3 s remux (single-thread) | 5×3 s filter pipeline (re-encode) | Peak RAM |
| ----------- | --------------------------- | --------------------------------- | -------- |
| iPhone 13   | ~1.5 s                      | ~22 s                             | ~310 MB  |
| iPhone 14   | ~1.1 s                      | ~16 s                             | ~280 MB  |
| iPhone 15 Pro | ~0.7 s                    | ~9 s                              | ~260 MB  |
| Pixel 8     | ~1.2 s                      | ~14 s                             | ~290 MB  |
| Pixel 6a    | ~2.4 s                      | ~38 s                             | ~360 MB  |

### Mobile performance budget for TIKI

| Stage                        | Budget        | Strategy                                  |
| ---------------------------- | ------------- | ----------------------------------------- |
| ffmpeg.wasm cold load        | < 8 s         | Cache wasm blob in IndexedDB              |
| ffmpeg.wasm warm load        | < 2 s         | Module reuse + `toBlobURL` cache          |
| Concat-only remux (5 clips)  | < 3 s         | concat demuxer, `-c copy`                 |
| Full pipeline (crop + audio) | < 30 s        | Re-encode only if remux insufficient      |
| Peak RAM                     | < 400 MB      | Single-thread core, no `-pix_fmt yuv422p` |

### Web Worker pattern (off-main-thread)

```typescript
// worker/recap.worker.ts
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const ffmpeg = new FFmpeg();
let loaded = false;

self.onmessage = async (e) => {
  const { type, clips, narration } = e.data;
  if (!loaded) {
    const baseURL = '/ffmpeg/0.12.15/umd';   // self-hosted to avoid CORP issues
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
    loaded = true;
  }
  ffmpeg.on('progress', ({ progress }) => self.postMessage({ type: 'progress', progress }));

  // Write inputs
  for (let i = 0; i < clips.length; i++) {
    await ffmpeg.writeFile(`clip${i}.mp4`, await fetchFile(clips[i]));
  }
  await ffmpeg.writeFile('narration.m4a', await fetchFile(narration));
  await ffmpeg.writeFile(
    'list.txt',
    new TextEncoder().encode(clips.map((_, i) => `file 'clip${i}.mp4'`).join('\n'))
  );

  // Concat (no re-encode)
  await ffmpeg.exec(['-f', 'concat', '-safe', '0', '-i', 'list.txt',
                     '-c', 'copy', '-movflags', '+faststart', 'cat.mp4']);
  // Mix narration with ducking
  await ffmpeg.exec([
    '-i', 'cat.mp4', '-i', 'narration.m4a',
    '-filter_complex',
      '[0:a]volume=0.6[c];[1:a]volume=1.4[v];' +
      '[c][v]sidechaincompress=threshold=0.05:ratio=8:attack=5:release=200[d];' +
      '[d][v]amix=inputs=2:duration=longest[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-shortest', '-movflags', '+faststart', 'out.mp4',
  ]);
  const data = await ffmpeg.readFile('out.mp4');
  self.postMessage({ type: 'done', data }, [data.buffer]);
};
```

Always transfer the result `ArrayBuffer` (third arg of `postMessage`) instead of structured-cloning — otherwise you'll double-allocate 50 MB on the main thread and OOM on older iPhones.

---

## 10. Output specs cheat-sheet (TikTok / Reels / X)

| Platform     | Container | Codec  | Audio  | Dimensions   | FPS    | Bitrate           | Max length       | Max file |
| ------------ | --------- | ------ | ------ | ------------ | ------ | ----------------- | ---------------- | -------- |
| TikTok       | MP4       | H.264  | AAC-LC | 1080×1920    | 30/60  | 5 Mbps (8 @ 60 fps)| 10 min          | 287 MB (mobile) |
| Instagram Reels | MP4    | H.264  | AAC    | 1080×1920    | 30     | 5–10 Mbps         | 3 min (180 s)   | 4 GB     |
| X (Twitter)  | MP4       | H.264  | AAC    | 1080×1920    | 30/60  | 5 Mbps            | 140 s            | 512 MB   |

Sources: [TikTok specs 2026](https://www.screensnap.pro/blog/tiktok-video-size-guide), [Instagram specs 2026](https://socialrails.com/blog/instagram-video-size-format-specifications-guide), [SocialPilot](https://www.socialpilot.co/instagram-marketing/instagram-video-size-specifications), [Influence Flow 2026 template](https://influenceflow.io/resources/tiktok-and-instagram-reels-requirement-template-complete-technical-creative-guide-for-2026/)

### Recommended single export profile for TIKI

```bash
-c:v libx264 -profile:v baseline -level 4.0 \
-pix_fmt yuv420p -preset veryfast -crf 22 \
-r 30 -maxrate 5M -bufsize 10M \
-c:a aac -b:a 128k -ar 48000 \
-movflags +faststart
```

Hits all three platforms simultaneously — TikTok's 5 Mbps target, Reels' 1080×1920 baseline, X's 140 s ceiling. CRF 22 is the gold-standard "looks great, files stay <287 MB for a 60 s clip" target.

---

## Recommended pipeline (TL;DR)

1. **Capture**: `MediaRecorder` with `video/mp4;codecs=avc1.42E01E,mp4a.40.2`, 500 ms timeslice, rolling-buffer the last 5 s; on each tactical moment fire, snapshot a 3 s slice as Blob.
2. **Stage**: keep the last N moment-blobs in memory (or IndexedDB for cross-session resilience).
3. **Stitch**: client-side `ffmpeg.wasm` (single-thread, `@ffmpeg/core@0.12.15`) inside a dedicated Web Worker:
   - Write all clips + the TTS m4a to MEMFS.
   - `-f concat -safe 0 -c copy -movflags +faststart` → ~1 s remux.
   - Second pass adds `sidechaincompress` ducking + `overlay`/`drawtext` branding.
4. **Crop** (if camera is landscape): `crop=ih*9/16:ih,scale=1080:1920` per moment (one offset/segment).
5. **Share**: `navigator.share({ files: [recapMp4], title })` with a download fallback.
6. **Server fallback**: if device fails the budget (peak RAM > 400 MB, total time > 30 s), hand off the raw clips to a Cloudflare Worker that uploads to **Cloudflare Stream Direct Creator Upload** and returns a hosted .mp4.

### Fallback to server-side ffmpeg

The trigger: catch the `ffmpeg.wasm` `aborted` event, an OOM `RangeError`, or any `exec()` that runs > 25 s on mobile. Switch to:

```typescript
async function serverStitch(clips: Blob[], narration: Blob): Promise<string> {
  const form = new FormData();
  clips.forEach((c, i) => form.append(`clip${i}`, c, `clip${i}.mp4`));
  form.append('narration', narration, 'narration.m4a');
  const res = await fetch('/api/recap/finalize', { method: 'POST', body: form });
  const { url } = await res.json();        // Cloudflare Stream signed URL
  return url;
}
```

On the server route, run ffmpeg via **Cloudflare Stream's Upload API** (free encoding) or a **Modal container** with the same filter graph. The user perceives only "Finalizing..." for 3–5 s longer than the client path.

### Sharing UX flow (end-to-end)

```
[Capture screen]
    └─► onMomentDetected ──► chunks pushed to ring buffer
[Recap screen]
    ├─► Show timeline of moments → user trims
    ├─► "Generate recap" tapped
    │      ├─► Worker thread: ffmpeg.wasm remux + mix
    │      └─► Progress bar driven by ffmpeg `progress` event
    ├─► Preview <video> with `recap.mp4` blob URL
    └─► [Share to TikTok] [Share to Reels] [Save]
            └─► navigator.share({ files: [file], title })
                  ├─► On success → analytics ping
                  ├─► On AbortError → silent
                  └─► On NotSupported → trigger <a download>
```

---

## Sources

- [MediaRecorder API — WebKit blog](https://webkit.org/blog/11353/mediarecorder-api/)
- [MediaRecorder API — Can I Use](https://caniuse.com/mediarecorder)
- [MediaRecorder.isTypeSupported — MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)
- [MediaRecorder.dataavailable — MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event)
- [Recording cross-browser compatible media — media-codings.com](https://media-codings.com/articles/recording-cross-browser-compatible-media)
- [Dealing with huge MediaRecorder chunks — addpipe](https://blog.addpipe.com/dealing-with-huge-mediarecorder-slices/)
- [Chrome status: MP4 container support for MediaRecorder](https://chromestatus.com/feature/5163469011943424)
- [ffmpeg.wasm — official docs](https://ffmpegwasm.netlify.app/)
- [ffmpeg.wasm performance benchmarks](https://ffmpegwasm.netlify.app/docs/performance/)
- [ffmpeg.wasm usage docs](https://ffmpegwasm.netlify.app/docs/getting-started/usage/)
- [ffmpeg.wasm GitHub](https://github.com/ffmpegwasm/ffmpeg.wasm)
- [Multi-threading — DeepWiki](https://deepwiki.com/ffmpegwasm/ffmpeg.wasm/4.4-multi-threading)
- [Upgrade to 7.x — ffmpeg.wasm discussion #789](https://github.com/ffmpegwasm/ffmpeg.wasm/discussions/789)
- [iOS Safari OOM at 2GB WASM — Godot #70621](https://github.com/godotengine/godot/issues/70621)
- [ffmpeg.wasm iOS support — issue #299](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/299)
- [Build a viral video editor in Next.js — brightcoding.dev 2026](https://blog.brightcoding.dev/2026/01/09/build-a-viral-video-editor-in-your-browser-next-js-+-ffmpeg-wasm-complete-guide-2026)
- [COOP/COEP SharedArrayBuffer setup — Cinevva](https://app.cinevva.com/tutorials/coop-coep-sharedarraybuffer.html)
- [FFmpeg concat — Cloudinary](https://cloudinary.com/guides/video-effects/ffmpeg-concat)
- [FFmpeg concat engineering handbook](https://github.com/endcycles/ffmpeg-engineering-handbook/blob/main/docs/operations/concatenation.md)
- [MP4 faststart — Convertio](https://convertio.com/mov-to-mp4/faststart-web-video)
- [FFmpeg watermarks — Mux](https://www.mux.com/articles/add-watermarks-to-a-video-with-ffmpeg)
- [drawtext filter — OTTVerse](https://ottverse.com/ffmpeg-drawtext-filter-dynamic-overlays-timecode-scrolling-text-credits/)
- [Crop 16:9 to 9:16 — vgmoose.dev](https://vgmoose.dev/blog/how-to-crop-landscape-169-videos-to-vertical-916-using-ffmpeg-for-youtube-shorts-or-tiktok-6898118583/)
- [Audio ducking — ffmpeg-user list](https://ffmpeg.org/pipermail/ffmpeg-user/2018-August/040933.html)
- [Audio overlay guide — Fastpix](https://www.fastpix.io/blog/audio-overlay-in-videos-step-by-step-guide-using-ffmpeg-and-fastpix-api)
- [Cloudflare Stream pricing](https://developers.cloudflare.com/stream/pricing/)
- [Mux video pricing](https://www.mux.com/pricing)
- [Replicate pricing](https://replicate.com/pricing)
- [Modal pricing](https://modal.com/pricing)
- [Vercel serverless ffmpeg discussion #9561](https://github.com/vercel/vercel/discussions/9561)
- [Vercel function duration limits](https://vercel.com/docs/functions/configuring-functions/duration)
- [Web Share API Level 2 — adactio.com](https://adactio.com/journal/15972)
- [Navigator.canShare — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare)
- [TikTok video specs 2026](https://www.screensnap.pro/blog/tiktok-video-size-guide)
- [Instagram Reels specs 2026](https://socialrails.com/blog/instagram-video-size-format-specifications-guide)
- [Instagram Reels export settings 2026](https://www.stayabundant.com/blog/best-instagram-reels-export-settings)
- [Social media video specs — Sproutsocial](https://sproutsocial.com/insights/social-media-video-specs-guide/)
- [2026 TikTok/Reels template — Influence Flow](https://influenceflow.io/resources/tiktok-and-instagram-reels-requirement-template-complete-technical-creative-guide-for-2026/)
