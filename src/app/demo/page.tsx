"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { OverlayCanvas } from "@/components/OverlayCanvas";
import { cannedDemoMoments } from "@/lib/canned-moments";
import type { TacticalMoment } from "@/types/moment";

const STEP_MS = 5200;

export default function DemoPage() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % cannedDemoMoments.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  const moment: TacticalMoment = cannedDemoMoments[i];

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-ink-900 text-cream-50">
      {/* Synthetic "pitch" backdrop for context */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, #2e6b3c 0%, #1f4a2a 60%, #0f2a18 100%)",
        }}
      />
      <PitchLines />

      <OverlayCanvas moment={moment} />

      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <Link
          href="/"
          className="rounded-full bg-cream-100/95 text-ink-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider hover:bg-cream-200 transition-colors"
        >
          ← home
        </Link>
        <span className="rounded-full bg-coral-600 text-cream-50 px-3 py-1 font-mono text-[10px] uppercase tracking-widest">
          demo · no keys needed
        </span>
      </div>

      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <button
          onClick={() => setPaused((p) => !p)}
          className="rounded-full bg-cream-100/95 text-ink-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider hover:bg-cream-200 transition-colors"
        >
          {paused ? "play" : "pause"}
        </button>
        <button
          onClick={() => setI((x) => (x + 1) % cannedDemoMoments.length)}
          className="rounded-full bg-cream-100/95 text-ink-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider hover:bg-cream-200 transition-colors"
        >
          next →
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={moment.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="absolute bottom-6 left-4 right-4 z-20 rounded-2xl bg-cream-100/95 p-5 text-ink-900 shadow-2xl backdrop-blur max-w-2xl mx-auto"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600">
              moment {i + 1} of {cannedDemoMoments.length} · {Math.round(moment.confidence * 100)}%
            </p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-ink-500">
              {moment.voicePersona}
            </p>
          </div>
          <h2 className="font-serif text-2xl md:text-3xl leading-tight mb-2">
            {moment.title}
          </h2>
          <p className="text-sm md:text-base text-ink-700 mb-3">{moment.summary}</p>
          <p className="font-serif italic text-base md:text-lg text-ink-800 border-l-2 border-coral-600 pl-3">
            “{moment.voiceScript}”
          </p>
        </motion.div>
      </AnimatePresence>
    </main>
  );
}

function PitchLines() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1000 562"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full opacity-25"
    >
      {/* Sideline */}
      <rect x={40} y={40} width={920} height={482} fill="none" stroke="#faf7ee" strokeWidth={2} />
      {/* Halfway line */}
      <line x1={500} y1={40} x2={500} y2={522} stroke="#faf7ee" strokeWidth={2} />
      {/* Center circle */}
      <circle cx={500} cy={281} r={64} fill="none" stroke="#faf7ee" strokeWidth={2} />
      {/* Penalty boxes */}
      <rect x={40} y={155} width={130} height={252} fill="none" stroke="#faf7ee" strokeWidth={2} />
      <rect x={830} y={155} width={130} height={252} fill="none" stroke="#faf7ee" strokeWidth={2} />
      {/* Six-yard boxes */}
      <rect x={40} y={211} width={50} height={140} fill="none" stroke="#faf7ee" strokeWidth={2} />
      <rect x={910} y={211} width={50} height={140} fill="none" stroke="#faf7ee" strokeWidth={2} />
    </svg>
  );
}
