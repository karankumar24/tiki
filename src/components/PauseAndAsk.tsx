"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TacticalMomentSchema, type TacticalMoment, type VoicePersona } from "@/types/moment";

interface PauseAndAskProps {
  open: boolean;
  onClose: () => void;
  onAnswer: (moment: TacticalMoment) => void;
  voicePersona: VoicePersona;
  getCurrentFrame: () => Promise<Blob | null>;
}

const QUICK_QUESTIONS = [
  "What's the press trigger here?",
  "Why is this run dangerous?",
  "What's the goalkeeper supposed to do?",
  "Who has the better positional shape?",
];

export function PauseAndAsk({
  open,
  onClose,
  onAnswer,
  voicePersona,
  getCurrentFrame,
}: PauseAndAskProps) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const mountedRef = useRef(true);
  const openRef = useRef(open);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current++;
      loadingRef.current = false;
    };
  }, []);

  useEffect(() => {
    openRef.current = open;
    if (!open) {
      requestSeqRef.current++;
      loadingRef.current = false;
      const id = window.setTimeout(() => setLoading(false), 0);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const ask = useCallback(async (question: string) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const requestSeq = requestSeqRef.current + 1;
    requestSeqRef.current = requestSeq;
    setLoading(true);
    setError(null);
    try {
      const blob = await getCurrentFrame();
      if (!mountedRef.current || !openRef.current || requestSeqRef.current !== requestSeq) return;
      if (!blob) {
        setError("couldn’t grab the frame");
        return;
      }
      const fd = new FormData();
      fd.append("frame", blob, "frame.jpg");
      fd.append("question", question);
      fd.append("voicePersona", voicePersona);
      const res = await fetch("/api/ask", { method: "POST", body: fd });
      if (!mountedRef.current || !openRef.current || requestSeqRef.current !== requestSeq) return;
      if (!res.ok) {
        setError(`ask failed (${res.status})`);
        return;
      }
      const m = TacticalMomentSchema.parse(await res.json());
      if (!mountedRef.current || !openRef.current || requestSeqRef.current !== requestSeq) return;
      onAnswer(m);
      setQ("");
      onClose();
    } catch (e) {
      if (mountedRef.current && openRef.current && requestSeqRef.current === requestSeq) {
        setError((e as Error).message);
      }
    } finally {
      if (requestSeqRef.current === requestSeq) {
        loadingRef.current = false;
        if (mountedRef.current) setLoading(false);
      }
    }
  }, [getCurrentFrame, onAnswer, onClose, voicePersona]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-x-4 bottom-4 z-30 rounded-2xl bg-cream-100/98 p-5 text-ink-900 shadow-2xl backdrop-blur"
        >
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600 mb-1">
                ask
              </p>
              <h3 className="font-serif text-2xl leading-tight">
                What do you want explained?
              </h3>
            </div>
            <button
              onClick={onClose}
              className="rounded-full bg-cream-200 hover:bg-cream-300 px-3 py-1 text-xs font-mono text-ink-900 transition-colors"
              aria-label="close"
            >
              esc
            </button>
          </div>

          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. why did the keeper step out?"
            disabled={loading}
            className="w-full bg-cream-50 border border-cream-300 rounded-lg px-4 py-3 text-base mb-3 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-coral-600"
            onKeyDown={(e) => {
              if (e.key === "Enter" && q.trim().length >= 4 && !loading) void ask(q);
              if (e.key === "Escape") onClose();
            }}
          />

          <div className="flex flex-wrap gap-2 mb-4">
            {QUICK_QUESTIONS.map((qs) => (
              <button
                key={qs}
                onClick={() => void ask(qs)}
                disabled={loading}
                className="rounded-full bg-cream-200 hover:bg-cream-300 px-3 py-1.5 text-xs text-ink-700 transition-colors disabled:opacity-50"
              >
                {qs}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={() => void ask(q)}
              disabled={loading || q.trim().length < 4}
              className="rounded-full bg-coral-600 hover:bg-coral-700 disabled:bg-cream-300 disabled:text-ink-500 text-cream-50 px-5 py-2.5 text-sm font-medium transition-colors"
            >
              {loading ? "Thinking…" : "Ask"}
            </button>
            {error && (
              <p className="font-mono text-[11px] text-coral-700">{error}</p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
