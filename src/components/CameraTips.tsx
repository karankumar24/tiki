"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SEEN_KEY = "tiki:camera-tips-seen:v1";

const TIPS = [
  { icon: "▭", title: "Frame the screen", body: "Edge to edge. Crop out the room — the AI works best on just the broadcast." },
  { icon: "☀︎", title: "Avoid glare", body: "Slight angle off the TV beats head-on if the room is bright." },
  { icon: "↺", title: "Hold steady", body: "Prop the phone if you can — overlays land cleaner on a still frame." },
];

interface CameraTipsProps {
  show: boolean;
  onDismiss: () => void;
}

export function CameraTips({ show, onDismiss }: CameraTipsProps) {
  const [hasSeen, setHasSeen] = useState(true);

  useEffect(() => {
    if (typeof globalThis.localStorage === "undefined") return;
    const id = window.setTimeout(() => {
      setHasSeen(globalThis.localStorage.getItem(SEEN_KEY) === "1");
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const dismiss = () => {
    try {
      globalThis.localStorage?.setItem(SEEN_KEY, "1");
    } catch {
      // ignore
    }
    setHasSeen(true);
    onDismiss();
  };

  const visible = show && !hasSeen;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="camera-tips"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-ink-900/85 p-6 backdrop-blur-sm"
          role="dialog"
          aria-label="Camera tips"
        >
          <div className="max-w-md w-full bg-cream-100 text-ink-900 rounded-2xl p-6 shadow-2xl">
            <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600 mb-3">
              tiki · before you start
            </p>
            <h2 className="font-serif text-2xl mb-5 leading-tight">
              Three quick tips for the cleanest reads.
            </h2>
            <ul className="space-y-4 mb-6">
              {TIPS.map((t, i) => (
                <motion.li
                  key={t.title}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
                  className="flex items-start gap-3"
                >
                  <span className="font-serif text-2xl leading-none text-coral-600 w-6 shrink-0">
                    {t.icon}
                  </span>
                  <div>
                    <div className="font-serif text-base leading-tight mb-0.5">{t.title}</div>
                    <p className="text-sm text-ink-700 leading-relaxed">{t.body}</p>
                  </div>
                </motion.li>
              ))}
            </ul>
            <button
              onClick={dismiss}
              className="w-full rounded-full bg-coral-600 hover:bg-coral-700 text-cream-50 px-5 py-3 text-sm font-medium transition-colors"
            >
              got it
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
