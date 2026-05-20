"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Overlay, TacticalMoment } from "@/types/moment";

/**
 * SVG + Framer Motion overlay renderer. Per PATCHES.md Override 4 — Konva rejected
 * in favor of motion/react (22 KB vs 150 KB; better mobile a11y; iPhone 12 WebGL throttling).
 *
 * Coordinates are normalized 0..1 of the parent rect.
 * Convention: x=0..1 left-to-right, y=0..1 top-to-bottom (landscape pitch, goals left/right).
 *
 * Style rules locked 2026-05-11:
 * - Arrowheads are sized in userSpaceOnUse so they DON'T scale with stroke-width
 * - Glow filter is soft (stdDev=1) — not the neon-marker look
 * - SVG keeps native aspect ratio (xMidYMid slice) to match the object-cover video crop
 * - Arrows render as paths with optional `curve` field (Bezier control point offset
 *   perpendicular to direction) so multiple converging arrows can look like a true
 *   press, not racing stripes
 */

const COLOR_MAP: Record<string, string> = {
  coral: "#d97757",
  yellow: "#f2c94c",
  blue: "#5b8def",
  green: "#3f8a50",
  white: "#faf7ee",
};

const VIEW_W = 1000;
const VIEW_H = 562;

interface OverlayCanvasProps {
  moment: TacticalMoment | null;
  className?: string;
  preserveAspectRatio?: string;
}

export function OverlayCanvas({
  moment,
  className = "",
  preserveAspectRatio = "xMidYMid slice",
}: OverlayCanvasProps) {
  return (
    <svg
      role="img"
      aria-label={moment?.title ?? "Tactical overlay (idle)"}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio={preserveAspectRatio}
    >
      {moment && <desc>{moment.summary}</desc>}
      <defs>
        <filter id="tiki-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {(["coral", "yellow", "blue", "green", "white"] as const).map((c) => (
          <marker
            key={c}
            id={`arrowhead-${c}`}
            markerWidth="7"
            markerHeight="7"
            refX="5.5"
            refY="3.5"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path d="M 0 0 L 7 3.5 L 0 7 z" fill={COLOR_MAP[c]} />
          </marker>
        ))}
      </defs>

      <AnimatePresence mode="popLayout">
        {moment?.overlays.map((o, i) => (
          <OverlayNode key={`${moment.id}:${i}`} overlay={o} index={i} />
        ))}
      </AnimatePresence>
    </svg>
  );
}

/**
 * Build a Bezier path from (x1,y1) to (x2,y2). If curve != 0 the path bends by
 * `curve` units of half-length perpendicular to the line direction.
 */
function arrowPath(x1: number, y1: number, x2: number, y2: number, curve: number): string {
  if (!curve) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return `M ${x1} ${y1} L ${x2} ${y2}`;
  // Perpendicular unit vector (rotated +90°).
  const nx = -dy / len;
  const ny = dx / len;
  const offset = curve * len * 0.35;
  const cx = (x1 + x2) / 2 + nx * offset;
  const cy = (y1 + y2) / 2 + ny * offset;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

function OverlayNode({ overlay, index }: { overlay: Overlay; index: number }) {
  if (overlay.kind === "arrow") {
    const color = COLOR_MAP[overlay.color] ?? "#d97757";
    const x1 = overlay.from.x * VIEW_W;
    const y1 = overlay.from.y * VIEW_H;
    const x2 = overlay.to.x * VIEW_W;
    const y2 = overlay.to.y * VIEW_H;
    const d = arrowPath(x1, y1, x2, y2, overlay.curve ?? 0);
    const markerColor = overlay.color in COLOR_MAP ? overlay.color : "coral";
    return (
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ delay: 0.08 * index, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          filter="url(#tiki-glow)"
          markerEnd={`url(#arrowhead-${markerColor})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.6, delay: 0.08 * index + 0.05, ease: [0.16, 1, 0.3, 1] }}
        />
        {overlay.label && (
          // Label sits at the START of the arrow, not the end. This avoids the
          // mashup that happens when N arrows converge to the same destination
          // (e.g. press scenes where every runner ends at the keeper).
          <motion.text
            x={x1 - 6}
            y={y1 + 4}
            textAnchor="end"
            fontFamily="var(--font-jetbrains)"
            fontSize="13"
            fontWeight="600"
            fill={color}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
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
    const points = overlay.polygon.map((p) => `${p.x * VIEW_W},${p.y * VIEW_H}`).join(" ");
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
          fillOpacity={overlay.opacity ?? 0.3}
          stroke={color}
          strokeWidth={1.5}
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          style={{ transformOrigin: "center" }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        />
        {overlay.label && (
          <text
            x={overlay.polygon[0].x * VIEW_W + 8}
            y={overlay.polygon[0].y * VIEW_H + 18}
            fontFamily="var(--font-jetbrains)"
            fontSize="13"
            fontWeight="600"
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
          cx={overlay.position.x * VIEW_W}
          cy={overlay.position.y * VIEW_H}
          r={11}
          fill={teamColor}
          stroke="#faf7ee"
          strokeWidth={1.5}
        />
        {overlay.jersey && (
          <text
            x={overlay.position.x * VIEW_W}
            y={overlay.position.y * VIEW_H + 4}
            textAnchor="middle"
            fontFamily="var(--font-jetbrains)"
            fontSize="12"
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
