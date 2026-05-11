/**
 * Pure helpers for sampling a video frame to a JPEG blob.
 *
 * Used by `useFrameSampler` which calls `sampleFrame` on every
 * `requestVideoFrameCallback` tick the smart-sampler state machine permits.
 */

export interface SampleOptions {
  /** Cap the longest edge (downscale only — never upscale). Default 768. */
  maxWidth?: number;
  /** JPEG/WebP quality 0..1. Default 0.7. */
  quality?: number;
  /** Output mime — JPEG default; WebP if browser supports + Safari is not the target. */
  format?: "image/jpeg" | "image/webp";
}

export interface SampledFrame {
  blob: Blob;
  /** Video timestamp in milliseconds (mirrors `video.currentTime * 1000`). */
  tMs: number;
  width: number;
  height: number;
}

/**
 * Snapshot the current video frame into `canvas`, return the encoded blob.
 * Returns `null` if the video isn't yet ready (`readyState < 2`) or the 2D
 * context can't be acquired.
 */
export async function sampleFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  opts: SampleOptions = {},
): Promise<SampledFrame | null> {
  if (video.readyState < 2) return null;

  const { maxWidth = 768, quality = 0.7, format = "image/jpeg" } = opts;
  const srcW = video.videoWidth;
  const srcH = video.videoHeight;
  if (!srcW || !srcH) return null;

  const w = Math.min(maxWidth, srcW);
  const ratio = srcH / srcW;
  const h = Math.round(w * ratio);

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, format, quality),
  );
  if (!blob) return null;

  return {
    blob,
    tMs: Math.round(video.currentTime * 1000),
    width: w,
    height: h,
  };
}
