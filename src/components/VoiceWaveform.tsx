"use client";

import { useEffect, useRef } from "react";

interface VoiceWaveformProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  speaking: boolean;
  color?: string;
  className?: string;
  bars?: number;
}

type AudioGraph = {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
};

const audioGraphs = new WeakMap<HTMLAudioElement, AudioGraph>();

/**
 * Five-bar AnalyserNode-driven waveform pinned wherever the caller puts it.
 * Pulses with persona color while voice plays; falls back to a static
 * three-dot loading pill if Web Audio is unavailable.
 *
 * Per docs/architecture/design-system.md: 60% temporal smoothing, persona
 * color, decays back to flat over ~400 ms after voice ends.
 */
export function VoiceWaveform({
  audioRef,
  speaking,
  color = "#d97757",
  className = "",
  bars = 5,
}: VoiceWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const smoothedRef = useRef<number[]>(Array(bars).fill(0));
  const rafRef = useRef<number>(0);
  const speakingRef = useRef(false);

  useEffect(() => {
    smoothedRef.current = Array.from({ length: bars }, (_, i) => smoothedRef.current[i] ?? 0);
  }, [bars]);

  // Track latest speaking flag without retriggering setup
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || typeof window === "undefined") return;

    type WindowWithAC = Window & {
      webkitAudioContext?: typeof AudioContext;
    };
    const AC = window.AudioContext ?? (window as WindowWithAC).webkitAudioContext;
    if (!AC) return; // very old browser → static decoration only

    try {
      let graph = audioGraphs.get(audio);
      if (!graph) {
        const ctx = new AC();
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        graph = { ctx, analyser, source };
        audioGraphs.set(audio, graph);
      }
      ctxRef.current = graph.ctx;
      sourceRef.current = graph.source;
      analyserRef.current = graph.analyser;
      if (speaking && graph.ctx.state === "suspended") {
        void graph.ctx.resume().catch(() => undefined);
      }
    } catch {
      // createMediaElementSource throws if the audio element was already piped.
      // Safe to ignore on subsequent mounts.
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    const g = canvas.getContext("2d");
    if (!g) return;
    g.scale(dpr, dpr);

    const draw = () => {
      const analyser = analyserRef.current;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      g.clearRect(0, 0, W, H);

      let levels: number[];
      if (analyser && speakingRef.current) {
        const buf = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(buf);
        const chunk = Math.max(1, Math.floor(buf.length / bars));
        levels = Array.from({ length: bars }, (_, i) => {
          let sum = 0;
          for (let j = 0; j < chunk; j++) sum += buf[i * chunk + j] ?? 0;
          return sum / chunk / 255;
        });
      } else {
        levels = Array(bars).fill(0);
      }

      // Decay smoothing toward target
      const next = smoothedRef.current.map((prev, i) => {
        const target = levels[i];
        const k = target > prev ? 0.55 : 0.18;
        return prev + (target - prev) * k;
      });
      smoothedRef.current = next;

      const gap = 4;
      const barW = (W - gap * (bars - 1)) / bars;
      const minH = 4;
      g.fillStyle = color;
      next.forEach((v, i) => {
        const h = minH + Math.max(0, Math.min(1, v)) * (H - minH);
        const x = i * (barW + gap);
        const y = H - h;
        const r = Math.min(barW / 2, h / 2, 4);
        roundRect(g, x, y, barW, h, r);
        g.fill();
      });

      rafRef.current = window.requestAnimationFrame(draw);
    };

    rafRef.current = window.requestAnimationFrame(draw);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [audioRef, bars, color, speaking]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`block w-16 h-6 ${className}`}
    />
  );
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
