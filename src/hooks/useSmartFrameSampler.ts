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

  // Store callbacks + sampleOpts in refs so the tick closure always sees the
  // latest values without those values appearing in the useEffect dep array.
  // This prevents the effect from restarting (and spawning a new tick loop)
  // every render just because an inline object/function was recreated.
  const onNovelFrameRef = useRef(onNovelFrame);
  const onStateRef = useRef(onState);
  const sampleOptsRef = useRef(sampleOpts);
  const lastStateRef = useRef<{ state: string; intervalMs: number; framesSeen: number } | null>(null);

  useEffect(() => {
    onNovelFrameRef.current = onNovelFrame;
    onStateRef.current = onState;
    sampleOptsRef.current = sampleOpts;
  }, [onNovelFrame, onState, sampleOpts]);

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

      // Notify HUD only when the state object actually changes to avoid triggering
      // a re-render (and thus a dep-array change) on every single tick.
      const nextState = {
        state: machine.state,
        intervalMs: machine.intervalMs(),
        framesSeen: machine.stats().framesSeen,
      };
      const prev = lastStateRef.current;
      if (!prev || prev.state !== nextState.state || prev.intervalMs !== nextState.intervalMs) {
        lastStateRef.current = nextState;
        onStateRef.current?.(nextState);
      } else {
        lastStateRef.current = nextState;
      }

      // 2) Only forward novel frames downstream
      if (sceneChanged || machine.state === "ACTIVE") {
        try {
          const frame = await sampleFrame(v, sampleC, sampleOptsRef.current);
          if (frame && !cancelled) onNovelFrameRef.current(frame);
        } catch {
          // Canvas/video capture can fail for transient browser media states.
          // Keep the sampler alive and try again on the next interval.
        }
      }

      timerId = window.setTimeout(tick, machine.intervalMs());
    };

    tick();
    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
      // Reset machine so next mount gets a fresh one with latest stateOpts.
      machineRef.current = null;
      lastHashRef.current = "";
      lastStateRef.current = null;
    };
    // Only structural inputs that require restarting the tick loop belong here.
  }, [videoRef, enabled, sceneChangeThreshold, stateOpts]);
}
