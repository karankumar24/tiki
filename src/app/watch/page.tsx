"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStreamSource, type StreamMode } from "@/hooks/useStreamSource";
import { useSmartFrameSampler } from "@/hooks/useSmartFrameSampler";
import { useAnalyze } from "@/hooks/useAnalyze";
import { useVoice } from "@/hooks/useVoice";
import { OverlayCanvas } from "@/components/OverlayCanvas";
import { PauseAndAsk } from "@/components/PauseAndAsk";
import { MomentHistory } from "@/components/MomentHistory";
import { CameraTips } from "@/components/CameraTips";
import { HealthBanner } from "@/components/HealthBanner";
import { VoiceWaveform } from "@/components/VoiceWaveform";
import { getVoice } from "@/lib/voices";
import { voices } from "@/lib/voices";
import { loadMoments, saveMoments } from "@/lib/moment-store";
import type { TacticalMoment, VoicePersona } from "@/types/moment";

const MOMENT_SHELF_LIFE_MS = 6500;

export default function WatchPage() {
  const { status, mode, stream, error, start, stop } = useStreamSource();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [voicePersona, setVoicePersona] = useState<VoicePersona>("architect");
  const [moments, setMoments] = useState<TacticalMoment[]>([]);
  const [activeMoment, setActiveMoment] = useState<TacticalMoment | null>(null);
  const [isMobile, setIsMobile] = useState(true);
  const [askOpen, setAskOpen] = useState(false);
  const [samplerState, setSamplerState] = useState<{ state: string; intervalMs: number; framesSeen: number }>({ state: "IDLE", intervalMs: 4000, framesSeen: 0 });
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeMomentTimerRef = useRef<number | null>(null);
  const { speak, speaking, audioRef } = useVoice();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => {
      setIsMobile(window.matchMedia("(pointer: coarse), (max-width: 768px)").matches);
      const restored = loadMoments();
      if (restored.length > 0) setMoments(restored);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (moments.length > 0) saveMoments(moments);
  }, [moments]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
        video.play().catch(() => undefined);
      }
      return;
    }
    if (video.srcObject) video.srcObject = null;
  }, [stream]);

  useEffect(() => {
    return () => {
      if (activeMomentTimerRef.current) window.clearTimeout(activeMomentTimerRef.current);
    };
  }, []);

  const scheduleMomentExpiry = useCallback((momentId: string) => {
    if (activeMomentTimerRef.current) window.clearTimeout(activeMomentTimerRef.current);
    activeMomentTimerRef.current = window.setTimeout(() => {
      setActiveMoment((cur) => (cur?.id === momentId ? null : cur));
      activeMomentTimerRef.current = null;
    }, MOMENT_SHELF_LIFE_MS);
  }, []);

  const onMomentFire = useCallback(
    (m: TacticalMoment) => {
      setMoments((prev) => [...prev, m].slice(-20));
      setActiveMoment(m);
      void speak(m.voiceScript, m.voicePersona);
      scheduleMomentExpiry(m.id);
    },
    [scheduleMomentExpiry, speak],
  );

  const replayMoment = useCallback(
    (m: TacticalMoment) => {
      setActiveMoment(m);
      void speak(m.voiceScript, m.voicePersona);
      scheduleMomentExpiry(m.id);
    },
    [scheduleMomentExpiry, speak],
  );

  const { submit } = useAnalyze({
    voicePersona,
    focusTeam: "Barcelona",
    enabled: status === "streaming" && !askOpen,
    cooldownMs: 4500,
    onMoment: onMomentFire,
  });

  const getCurrentFrame = useCallback(async (): Promise<Blob | null> => {
    const v = videoRef.current;
    if (!v || v.readyState < 2) return null;
    if (!frameCanvasRef.current) frameCanvasRef.current = document.createElement("canvas");
    const c = frameCanvasRef.current;
    const ratio = v.videoHeight / v.videoWidth;
    const w = Math.min(1024, v.videoWidth);
    c.width = w;
    c.height = Math.round(w * ratio);
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    try {
      ctx.drawImage(v, 0, 0, c.width, c.height);
      return await new Promise<Blob | null>((resolve) =>
        c.toBlob(resolve, "image/jpeg", 0.8),
      );
    } catch {
      return null;
    }
  }, []);

  const samplerStateOpts = useMemo(
    () => ({ idleFps: 0.25, activeFps: 1.5, activeDecayFrames: 4 }),
    [],
  );

  useSmartFrameSampler(videoRef, {
    enabled: status === "streaming" && !askOpen,
    maxWidth: 768,
    quality: 0.7,
    sceneChangeThreshold: 6,
    state: samplerStateOpts,
    onNovelFrame: submit,
    onState: setSamplerState,
  });

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-ink-900 text-cream-50">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${activeMoment ? "opacity-80" : "opacity-100"}`}
      />

      <OverlayCanvas moment={activeMoment} />

      <AnimatePresence>
        {status === "idle" && (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-cream-100/95 text-ink-900 p-8 backdrop-blur"
          >
            <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600 mb-4">
              tiki · choose a surface
            </p>
            <h1 className="font-serif text-4xl md:text-6xl text-center mb-3 leading-tight max-w-xl">
              A tactician in your ear.
            </h1>
            <p className="text-base text-ink-700 text-center max-w-md mb-10">
              {isMobile
                ? "Point your camera at the screen showing the match."
                : "Share the tab where the match is streaming."}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-md">
              <ModeButton
                primary={isMobile}
                title="Camera at screen"
                hint="Mobile · DRM-safe · universal"
                onClick={() => start("camera")}
              />
              <ModeButton
                primary={!isMobile}
                title="Share a tab"
                hint="Desktop · for free streams"
                onClick={() => start("display")}
              />
            </div>
          </motion.div>
        )}

        {status === "requesting" && (
          <motion.div
            key="req"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-cream-100/90 text-ink-900 p-8"
          >
            <p className="font-mono text-sm uppercase tracking-widest text-coral-600">
              waiting for permission…
            </p>
            <button
              onClick={stop}
              className="mt-6 rounded-full border border-ink-900/20 px-5 py-2 text-sm text-ink-800 transition-colors hover:bg-cream-200"
            >
              Cancel
            </button>
          </motion.div>
        )}

        {(status === "denied" || status === "error") && (
          <motion.div
            key="err"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-cream-100 text-ink-900 p-8"
          >
            <h2 className="font-serif text-3xl mb-3">
              {status === "denied" ? "Permission needed" : "Couldn’t start the capture"}
            </h2>
            <p className="text-sm text-ink-700 max-w-sm text-center mb-6">
              {status === "denied"
                ? "Enable camera or screen-sharing in your browser settings, then try again."
                : error ?? "Try a different surface."}
            </p>
            <button
              onClick={() => {
                stop();
              }}
              className="rounded-full bg-coral-600 hover:bg-coral-700 text-cream-50 px-5 py-2 text-sm transition-colors"
            >
              Back to choices
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice picker pinned bottom */}
      {status === "streaming" && (
        <div className="absolute bottom-4 left-4 right-4 flex gap-2 z-10">
          {voices.map((v) => (
            <button
              key={v.id}
              onClick={() => setVoicePersona(v.id)}
              className={`flex-1 rounded-full px-4 py-3 text-xs font-mono uppercase tracking-wider transition-colors ${
                voicePersona === v.id
                  ? "bg-coral-600 text-cream-50"
                  : "bg-cream-100/95 text-ink-900 hover:bg-cream-200"
              }`}
            >
              {v.displayName.replace(/^The /, "")}
            </button>
          ))}
        </div>
      )}

      {/* Counter + mode badge */}
      {status === "streaming" && (
        <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
          <span className="rounded-full bg-cream-100/90 text-ink-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider">
            {mode === "camera" ? "camera" : "share-tab"}
          </span>
          <a
            href="/recap"
            className="rounded-full bg-cream-100/90 hover:bg-cream-200 text-ink-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors"
            title="open recap"
          >
            {moments.length} moment{moments.length === 1 ? "" : "s"}
          </a>
          <span
            className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider ${
              samplerState.state === "ACTIVE"
                ? "bg-coral-600 text-cream-50"
                : "bg-cream-100/70 text-ink-700"
            }`}
            title={`sampler ${samplerState.state} · ${Math.round(1000 / Math.max(samplerState.intervalMs, 1))} fps · ${samplerState.framesSeen} frames`}
          >
            {samplerState.state === "ACTIVE" ? "live" : "idle"}
          </span>
        </div>
      )}

      {/* Ask + speaking indicator pinned top-right */}
      {status === "streaming" && (
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          {speaking && (
            <div className="rounded-full bg-cream-100/95 px-3 py-1.5 flex items-center gap-2">
              <VoiceWaveform
                audioRef={audioRef}
                speaking={speaking}
                color={getVoice(voicePersona).accentColor}
              />
            </div>
          )}
          <button
            onClick={() => {
              videoRef.current?.pause();
              setAskOpen(true);
            }}
            className="rounded-full bg-cream-100/95 hover:bg-cream-200 text-ink-900 px-4 py-2 font-mono text-[10px] uppercase tracking-widest transition-colors"
          >
            ask
          </button>
        </div>
      )}

      <PauseAndAsk
        open={askOpen}
        onClose={() => {
          setAskOpen(false);
          videoRef.current?.play().catch(() => undefined);
        }}
        onAnswer={(m) => onMomentFire(m)}
        voicePersona={voicePersona}
        getCurrentFrame={getCurrentFrame}
      />

      {status === "streaming" && (
        <MomentHistory
          moments={moments}
          activeId={activeMoment?.id}
          onReplay={replayMoment}
        />
      )}

      <CameraTips
        show={status === "streaming" && mode === "camera"}
        onDismiss={() => undefined}
      />

      {status === "streaming" && <HealthBanner />}

      <AnimatePresence>
        {activeMoment && (
          <motion.div
            key={activeMoment.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-24 left-4 right-4 rounded-2xl bg-cream-100/95 p-4 text-ink-900 shadow-2xl backdrop-blur z-20"
          >
            <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600 mb-1">
              moment · {Math.round(activeMoment.confidence * 100)}%
            </p>
            <h2 className="font-serif text-xl leading-tight mb-1">{activeMoment.title}</h2>
            <p className="text-sm text-ink-700">{activeMoment.summary}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function ModeButton({
  primary,
  title,
  hint,
  onClick,
}: {
  primary: boolean;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl px-5 py-5 text-left transition-colors ${
        primary
          ? "bg-coral-600 hover:bg-coral-700 text-cream-50"
          : "bg-cream-200 hover:bg-cream-300 text-ink-900"
      }`}
    >
      <div className="font-serif text-xl mb-1">{title}</div>
      <div className="font-mono text-[10px] uppercase tracking-widest opacity-80">
        {hint}
      </div>
    </button>
  );
}

// StreamMode kept exported for downstream tests / pages
export type { StreamMode };
