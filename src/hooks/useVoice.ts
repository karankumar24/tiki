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

  const stop = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    async (text: string, voice: VoicePersona) => {
      stop();
      try {
        const res = await fetch("/api/voice", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, voice }),
        });
        if (!res.ok) return;
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        currentUrlRef.current = url;
        const a = audioRef.current ?? new Audio();
        audioRef.current = a;
        a.src = url;
        a.onended = () => {
          setSpeaking(false);
          URL.revokeObjectURL(url);
          if (currentUrlRef.current === url) currentUrlRef.current = null;
        };
        a.onerror = () => {
          setSpeaking(false);
        };
        setSpeaking(true);
        await a.play().catch(() => setSpeaking(false));
      } catch {
        setSpeaking(false);
      }
    },
    [stop],
  );

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return { speak, stop, speaking, audioRef };
}
