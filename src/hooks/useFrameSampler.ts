"use client";

import { useCallback, useEffect, useRef } from "react";
import { sampleFrame, type SampleOptions, type SampledFrame } from "@/lib/frame-sampler";

export interface UseFrameSamplerOpts extends SampleOptions {
  /** Target sampling rate. Default 0.5 fps (one frame every 2 s). */
  fps?: number;
  /** Pause sampling when false. */
  enabled?: boolean;
  /** Callback invoked with each encoded frame. */
  onFrame: (frame: SampledFrame) => void;
}

/**
 * Drive a video-locked sampler using `requestVideoFrameCallback` on iOS Safari 15.4+
 * (per `docs/implementation/mobile-web.md` — `MediaStreamTrackProcessor` is not
 * available on iOS Safari 26). Falls back to `setTimeout` if rVFC is missing.
 *
 * The hook intentionally throttles to `fps` (~0.5 fps default). The smart-sampler
 * upgrade (per `docs/implementation/smart-sampler.md`) will replace the fixed
 * timer with an adaptive state machine in a follow-up task.
 */
export function useFrameSampler(
  videoRef: { current: HTMLVideoElement | null },
  opts: UseFrameSamplerOpts,
): void {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cancelledRef = useRef(false);
  const lastSampleAtRef = useRef(0);

  const { fps = 0.5, enabled = true, onFrame, ...sampleOpts } = opts;

  const handler = useCallback(
    async (videoEl: HTMLVideoElement, canvas: HTMLCanvasElement) => {
      const minIntervalMs = Math.round(1000 / fps);
      const now =
        typeof performance !== "undefined" && typeof performance.now === "function"
          ? performance.now()
          : Date.now();
      if (now - lastSampleAtRef.current < minIntervalMs) return;
      lastSampleAtRef.current = now;
      const frame = await sampleFrame(videoEl, canvas, sampleOpts);
      if (frame) onFrame(frame);
    },
    [fps, onFrame, sampleOpts],
  );

  useEffect(() => {
    if (!enabled) return;
    cancelledRef.current = false;
    if (!canvasRef.current && typeof document !== "undefined") {
      canvasRef.current = document.createElement("canvas");
    }

    let rafId = 0;

    type VideoWithRVFC = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    const loop = () => {
      if (cancelledRef.current) return;
      const v = videoRef.current as VideoWithRVFC | null;
      const c = canvasRef.current;
      if (!v || !c) {
        rafId = window.setTimeout(loop, 250);
        return;
      }
      if (typeof v.requestVideoFrameCallback === "function") {
        v.requestVideoFrameCallback(() => {
          if (cancelledRef.current) return;
          void handler(v, c);
          rafId = window.setTimeout(loop, 0);
        });
      } else {
        void handler(v, c);
        rafId = window.setTimeout(loop, Math.round(1000 / fps));
      }
    };

    loop();

    return () => {
      cancelledRef.current = true;
      if (rafId) window.clearTimeout(rafId);
    };
  }, [videoRef, enabled, fps, handler]);
}
