"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VoicePersona } from "@/types/moment";

export interface UseVoiceReturn {
  speak: (text: string, voice: VoicePersona) => Promise<void>;
  stop: () => void;
  speaking: boolean;
  /** Audio element exposed for AnalyserNode hookups (waveform vis). */
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

export function useVoice(): UseVoiceReturn {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const currentUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const stop = useCallback(() => {
    requestSeqRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
      a.removeAttribute?.("src");
      a.load?.();
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
    if (mountedRef.current) setSpeaking(false);
  }, []);

  const speak = useCallback(
    async (text: string, voice: VoicePersona) => {
      stop();
      const requestSeq = requestSeqRef.current + 1;
      requestSeqRef.current = requestSeq;
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch("/api/voice", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, voice }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const blob = await res.blob();
        if (requestSeqRef.current !== requestSeq) return;
        const url = URL.createObjectURL(blob);
        currentUrlRef.current = url;
        const a = audioRef.current ?? new Audio();
        audioRef.current = a;
        // Imperative audio element control is the browser API boundary for playback.
        // eslint-disable-next-line react-hooks/immutability
        a.src = url;
        a.onended = () => {
          if (requestSeqRef.current !== requestSeq) return;
          if (mountedRef.current) setSpeaking(false);
          URL.revokeObjectURL(url);
          if (currentUrlRef.current === url) currentUrlRef.current = null;
        };
        a.onerror = () => {
          if (requestSeqRef.current !== requestSeq) return;
          if (mountedRef.current) setSpeaking(false);
          URL.revokeObjectURL(url);
          if (currentUrlRef.current === url) currentUrlRef.current = null;
        };
        if (mountedRef.current) setSpeaking(true);
        await a.play().catch(() => {
          if (requestSeqRef.current !== requestSeq) return;
          if (mountedRef.current) setSpeaking(false);
          URL.revokeObjectURL(url);
          if (currentUrlRef.current === url) currentUrlRef.current = null;
        });
      } catch {
        if (requestSeqRef.current === requestSeq && mountedRef.current) setSpeaking(false);
      } finally {
        if (requestSeqRef.current === requestSeq) abortRef.current = null;
      }
    },
    [stop],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stop();
    };
  }, [stop]);

  return { speak, stop, speaking, audioRef };
}
