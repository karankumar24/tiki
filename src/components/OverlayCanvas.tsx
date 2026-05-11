"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Overlay, TacticalMoment } from "@/types/moment";

/**
 * SVG + Framer Motion overlay renderer. Per PATCHES.md Override 4 — Konva rejected
 * in favor of motion/react (22 KB vs 150 KB; better mobile a11y; iPhone 12 WebGL throttling).
 *
 * Coordinates are normalized 0..1 of the parent rect.
 * Convention: x=0..1 left-to-right, y=0..1 top-to-bottom (landscape pitch, goals left/right).
 */

const COLOR_MAP: Record<string, string> = {
  coral: "#d97757",
  yellow: "#f2c94c",
  blue: "#5b8def",
  green: "#3f8a50",
  white: "#faf7ee",
};

interface OverlayCanvasProps {
  moment: TacticalMoment | null;
  className?: string;
}

export function OverlayCanvas({ moment, className = "" }: OverlayCanvasProps) {
  return (
    <svg
      role="img"
      aria-label={moment?.title ?? "Tactical overlay (idle)"}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox="0 0 1000 562" // 16:9 landscape; overlay coordinates rescale to vBox
      preserveAspectRatio="none"
    >
      {moment && (
        <desc>{moment.summary}</desc>
      )}
      <defs>
        <filter id="tiki-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <marker
          id="arrowhead-coral"
          markerWidth="12"
          markerHeight="12"
          refX="9"
          refY="6"
          orient="auto"
        >
          <path d="M 0 0 L 12 6 L 0 12 z" fill="#d97757" />
        </marker>
        <marker
          id="arrowhead-yellow"
          markerWidth="12"
          markerHeight="12"
          refX="9"
          refY="6"
          orient="auto"
        >
          <path d="M 0 0 L 12 6 L 0 12 z" fill="#f2c94c" />
        </marker>
        <marker
          id="arrowhead-blue"
          markerWidth="12"
          markerHeight="12"
          refX="9"
          refY="6"
          orient="auto"
        >
          <path d="M 0 0 L 12 6 L 0 12 z" fill="#5b8def" />
        </marker>
      </defs>

      <AnimatePresence mode="popLayout">
        {moment?.overlays.map((o, i) => (
          <OverlayNode key={`${moment.id}:${i}`} overlay={o} index={i} />
        ))}
      </AnimatePresence>
    </svg>
  );
}

function OverlayNode({ overlay, index }: { overlay: Overlay; index: number }) {
  if (overlay.kind === "arrow") {
    const color = COLOR_MAP[overlay.color] ?? "#d97757";
    const x1 = overlay.from.x * 1000;
    const y1 = overlay.from.y * 562;
    const x2 = overlay.to.x * 1000;
    const y2 = overlay.to.y * 562;
    return (
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ delay: 0.08 * index, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          filter="url(#tiki-glow)"
          markerEnd={`url(#arrowhead-${overlay.color in COLOR_MAP ? overlay.color : "coral"})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.6, delay: 0.08 * index + 0.05, ease: [0.16, 1, 0.3, 1] }}
        />
        {overlay.label && (
          <motion.text
            x={x2 + 10}
            y={y2 + 6}
            fontFamily="var(--font-jetbrains)"
            fontSize="16"
            fill={color}
            initial={{ opacity: 0, y: y2 + 14 }}
            animate={{ opacity: 1, y: y2 + 6 }}
            transition={{ delay: 0.08 * index + 0.4, duration: 0.3 }}
          >
            {overlay.label}
          </motion.text>
        )}
      </motion.g>
    );
  }

  if (overlay.kind === "zone") {
    const color = COLOR_MAP[overlay.color] ?? "#d97757";
    const points = overlay.polygon.map((p) => `${p.x * 1000},${p.y * 562}`).join(" ");
    return (
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ delay: 0.08 * index, duration: 0.4 }}
      >
        <motion.polygon
          points={points}
          fill={color}
          fillOpacity={overlay.opacity ?? 0.25}
          stroke={color}
          strokeWidth={2}
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          style={{ transformOrigin: "center" }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        />
        {overlay.label && (
          <text
            x={overlay.polygon[0].x * 1000 + 8}
            y={overlay.polygon[0].y * 562 + 18}
            fontFamily="var(--font-jetbrains)"
            fontSize="14"
            fill={color}
          >
            {overlay.label}
          </text>
        )}
      </motion.g>
    );
  }

  if (overlay.kind === "player") {
    const teamColor = overlay.team === "home" ? "#d97757" : "#5b8def";
    return (
      <motion.g
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ delay: 0.08 * index, duration: 0.3, ease: [0.5, 1.4, 0.5, 1] }}
      >
        <circle
          cx={overlay.position.x * 1000}
          cy={overlay.position.y * 562}
          r={14}
          fill={teamColor}
          stroke="#faf7ee"
          strokeWidth={2}
          filter="url(#tiki-glow)"
        />
        {overlay.jersey && (
          <text
            x={overlay.position.x * 1000}
            y={overlay.position.y * 562 + 5}
            textAnchor="middle"
            fontFamily="var(--font-jetbrains)"
            fontSize="14"
            fontWeight="700"
            fill="#faf7ee"
          >
            {overlay.jersey}
          </text>
        )}
      </motion.g>
    );
  }

  return null;
}
