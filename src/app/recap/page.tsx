"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { OverlayCanvas } from "@/components/OverlayCanvas";
import { useVoice } from "@/hooks/useVoice";
import { loadMoments, clearMoments } from "@/lib/moment-store";
import type { TacticalMoment } from "@/types/moment";

export default function RecapPage() {
  const [moments, setMoments] = useState<TacticalMoment[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const { speak, stop } = useVoice();

  useEffect(() => {
    const id = window.setTimeout(() => {
      setMoments(loadMoments());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const playOne = (m: TacticalMoment) => {
    setPlayingId(m.id);
    void speak(m.voiceScript, m.voicePersona);
    window.setTimeout(() => setPlayingId((cur) => (cur === m.id ? null : cur)), 4500);
  };

  const playAll = async () => {
    for (const m of moments) {
      setPlayingId(m.id);
      await speak(m.voiceScript, m.voicePersona);
      await new Promise((r) => window.setTimeout(r, 1200));
    }
    setPlayingId(null);
  };

  const clear = () => {
    stop();
    clearMoments();
    setMoments([]);
  };

  return (
    <main className="min-h-dvh bg-cream-100 text-ink-900">
      <header className="px-6 pt-12 pb-8 max-w-3xl mx-auto">
        <p className="font-mono text-xs uppercase tracking-widest text-coral-600 mb-3">
          tiki · last session
        </p>
        <h1 className="font-serif text-4xl md:text-5xl leading-tight mb-3">
          {moments.length > 0
            ? `${moments.length} moment${moments.length === 1 ? "" : "s"} from your watch.`
            : hydrated
              ? "Nothing saved yet."
              : ""}
        </h1>
        {moments.length > 0 ? (
          <p className="text-ink-700 leading-relaxed max-w-2xl">
            Tap a card to replay the voice, or play them through in order.
          </p>
        ) : hydrated ? (
          <p className="text-ink-700 leading-relaxed max-w-2xl">
            Open <Link href="/watch" className="text-coral-600 underline">/watch</Link>,
            point your camera at a match (or share a tab on desktop), and TIKI
            will capture moments here for replay.
          </p>
        ) : null}

        {moments.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-6">
            <button
              onClick={playAll}
              className="rounded-full bg-coral-600 hover:bg-coral-700 text-cream-50 px-5 py-2.5 text-sm font-medium transition-colors"
            >
              ▶ play all
            </button>
            <Link
              href="/watch"
              className="inline-flex items-center rounded-full bg-cream-200 hover:bg-cream-300 text-ink-900 px-5 py-2.5 text-sm font-medium transition-colors"
            >
              keep watching
            </Link>
            <button
              onClick={clear}
              className="rounded-full bg-transparent hover:bg-cream-200 text-ink-700 px-5 py-2.5 text-sm font-medium transition-colors"
            >
              clear session
            </button>
          </div>
        )}
      </header>

      <section className="px-4 pb-24 max-w-5xl mx-auto grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {moments.map((m, idx) => (
          <motion.button
            key={m.id}
            onClick={() => playOne(m)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1], delay: idx * 0.04 }}
            className={`group relative text-left rounded-2xl bg-cream-50 hover:bg-cream-200 transition-colors overflow-hidden ${
              playingId === m.id ? "ring-2 ring-coral-600" : "ring-1 ring-cream-300"
            }`}
            aria-label={`Replay ${m.title}`}
          >
            <div className="relative aspect-video bg-pitch-800">
              <OverlayCanvas moment={m} />
              <div className="absolute top-2 left-2 z-10 rounded-full bg-cream-100/95 text-ink-900 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest">
                {m.voicePersona}
              </div>
              <div className="absolute top-2 right-2 z-10 rounded-full bg-cream-100/95 text-ink-900 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest">
                {Math.round(m.confidence * 100)}%
              </div>
            </div>
            <div className="p-4">
              <h3 className="font-serif text-lg leading-tight mb-1.5">{m.title}</h3>
              <p className="text-sm text-ink-700 line-clamp-2 mb-2.5">{m.summary}</p>
              <p className="font-serif italic text-sm text-ink-800 border-l-2 border-coral-600 pl-2.5 line-clamp-2">
                “{m.voiceScript}”
              </p>
            </div>
          </motion.button>
        ))}
      </section>
    </main>
  );
}
