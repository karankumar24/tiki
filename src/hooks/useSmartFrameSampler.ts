"use client";

import { useEffect, useRef } from "react";
import { sampleFrame, type SampledFrame, type SampleOptions } from "@/lib/frame-sampler";
import { dHashFromImageData, hamming } from "@/lib/dhash";
import { createSamplerStateMachine, type SamplerMachine, type SamplerOpts } from "@/lib/sampler-state";

export interface UseSmartFrameSamplerOpts extends SampleOptions {
  enabled?: boolean;
  /** Hamming distance threshold above which the frame counts as a scene change. Default 6. */
  sceneChangeThreshold?: number;
  /** Sampler state-machine overrides (idleFps, activeFps, activeDecayFrames). */
  state?: SamplerOpts;
  /** Callback invoked only on novel frames (after dHash dedup + state-machine gate). */
  onNovelFrame: (frame: SampledFrame) => void;
  /** Optional callback exposing state-machine transitions for HUD/badging. */
  onState?: (s: { state: string; intervalMs: number; framesSeen: number }) => void;
}

/**
 * Adaptive frame sampler — emits frames at IDLE/ACTIVE fps based on dHash-detected
 * scene changes. Skips near-duplicate frames before downstream LLM call.
 *
 * Implementation:
 *   1. Every tick, snapshot full-size sample blob (via sampleFrame) AND a tiny 9x8
 *      luminance dHash thumbnail on the same canvas reused across ticks.
 *   2. If hamming(prev, curr) > threshold → sceneChanged=true.
 *   3. Feed sceneChanged into state machine; queue the SampledFrame for the caller
 *      ONLY when sceneChanged OR state was already ACTIVE (so analyze gets fresh
 *      moments without waiting for a brand-new scene).
 *   4. Sleep `machine.intervalMs()` between ticks.
 */
export function useSmartFrameSampler(
  videoRef: { current: HTMLVideoElement | null },
  opts: UseSmartFrameSamplerOpts,
): void {
  const {
    enabled = true,
    sceneChangeThreshold = 6,
    state: stateOpts,
    onNovelFrame,
    onState,
    ...sampleOpts
  } = opts;

  const machineRef = useRef<SamplerMachine | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastHashRef = useRef<string>("");

  useEffect(() => {
    if (!enabled) return;
    if (!machineRef.current) machineRef.current = createSamplerStateMachine(stateOpts);
    if (typeof document !== "undefined") {
      if (!sampleCanvasRef.current) sampleCanvasRef.current = document.createElement("canvas");
      if (!hashCanvasRef.current) {
        const c = document.createElement("canvas");
        c.width = 9;
        c.height = 8;
        hashCanvasRef.current = c;
      }
    }

    let cancelled = false;
    let timerId: number | undefined;

    const tick = async () => {
      if (cancelled) return;
      const v = videoRef.current;
      const sampleC = sampleCanvasRef.current;
      const hashC = hashCanvasRef.current;
      const machine = machineRef.current;
      if (!v || !sampleC || !hashC || !machine || v.readyState < 2) {
        timerId = window.setTimeout(tick, 300);
        return;
      }

      // 1) Compute dHash thumbnail
      let sceneChanged = true;
      try {
        const ctx = hashC.getContext("2d");
        if (ctx) {
          ctx.drawImage(v, 0, 0, 9, 8);
          const img = ctx.getImageData(0, 0, 9, 8);
          const h = dHashFromImageData(img);
          if (lastHashRef.current && hamming(h, lastHashRef.current) <= sceneChangeThreshold) {
            sceneChanged = false;
          }
          lastHashRef.current = h;
        }
      } catch {
        // CORS-tainted (cross-origin captured stream) — fall back to treating as changed
      }

      machine.onFrame({ sceneChanged });
      onState?.({
        state: machine.state,
        intervalMs: machine.intervalMs(),
        framesSeen: machine.stats().framesSeen,
      });

      // 2) Only forward novel frames downstream
      if (sceneChanged || machine.state === "ACTIVE") {
        const frame = await sampleFrame(v, sampleC, sampleOpts);
        if (frame && !cancelled) onNovelFrame(frame);
      }

      timerId = window.setTimeout(tick, machine.intervalMs());
    };

    tick();
    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
    };
  }, [videoRef, enabled, sceneChangeThreshold, stateOpts, onNovelFrame, onState, sampleOpts]);
}
