"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import type { TacticalMoment } from "@/types/moment";

interface MomentHistoryProps {
  moments: TacticalMoment[];
  activeId?: string;
  onReplay: (m: TacticalMoment) => void;
}

const COLOR_BAR: Record<string, string> = {
  coral: "bg-coral-500",
  yellow: "bg-yellow-400",
  blue: "bg-blue-400",
  green: "bg-pitch-500",
  white: "bg-cream-50",
};

export function MomentHistory({ moments, activeId, onReplay }: MomentHistoryProps) {
  const latestFirst = useMemo(() => [...moments].reverse(), [moments]);

  if (moments.length === 0) return null;
  return (
    <div className="absolute bottom-20 left-0 right-0 z-10 px-4">
      <div
        className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1 [-webkit-overflow-scrolling:touch]"
        role="list"
        aria-label="captured moments"
      >
        {latestFirst.map((m) => {
          const firstColor = m.overlays[0]?.kind === "arrow" || m.overlays[0]?.kind === "zone"
            ? (m.overlays[0] as { color: string }).color
            : "coral";
          return (
            <motion.button
              key={m.id}
              role="listitem"
              onClick={() => onReplay(m)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className={`snap-start shrink-0 w-56 rounded-xl bg-cream-100/95 backdrop-blur p-3 text-left text-ink-900 transition-colors hover:bg-cream-200 ${
                activeId === m.id ? "ring-2 ring-coral-600" : ""
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`inline-block w-1.5 h-4 rounded-full ${COLOR_BAR[firstColor] ?? "bg-coral-500"}`} />
                <span className="font-mono text-[10px] uppercase tracking-widest text-ink-500">
                  {formatTime(m.tMs)} · {Math.round(m.confidence * 100)}%
                </span>
              </div>
              <div className="font-serif text-sm leading-tight line-clamp-2">
                {m.title}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function formatTime(ms: number): string {
  if (ms <= 0) return "0:00";
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
