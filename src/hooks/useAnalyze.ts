"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TacticalMomentSchema, type TacticalMoment, type VoicePersona } from "@/types/moment";
import type { SampledFrame } from "@/lib/frame-sampler";
import { rollingHashFromBlob, similar } from "@/lib/phash";

interface UseAnalyzeOpts {
  voicePersona: VoicePersona;
  focusTeam?: string;
  enabled: boolean;
  onMoment: (m: TacticalMoment) => void;
  /** Min ms between successful analyze fires. Default 4000. */
  cooldownMs?: number;
  /** Min confidence required to surface a moment. Default 0.6. */
  minConfidence?: number;
}

export function useAnalyze(opts: UseAnalyzeOpts) {
  const [busy, setBusy] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const lastFiredAt = useRef(0);
  const lastHash = useRef<string>("");
  const inFlight = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const enabledRef = useRef(opts.enabled);

  const cooldownMs = opts.cooldownMs ?? 4000;
  const minConfidence = opts.minConfidence ?? 0.6;

  useEffect(() => {
    enabledRef.current = opts.enabled;
  }, [opts.enabled]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const submit = useCallback(
    async (frame: SampledFrame) => {
      if (!opts.enabled) return;
      if (inFlight.current) return;
      const now = Date.now();
      if (now - lastFiredAt.current < cooldownMs) return;

      inFlight.current = true;
      const requestSeq = requestSeqRef.current + 1;
      requestSeqRef.current = requestSeq;
      const controller = new AbortController();
      abortRef.current = controller;

      if (mountedRef.current) {
        setBusy(true);
        setLastError(null);
      }

      try {
        const h = await rollingHashFromBlob(frame.blob);
        if (similar(h, lastHash.current, 1)) return;

        const fd = new FormData();
        fd.append("frame", frame.blob, "frame.jpg");
        fd.append("tMs", String(frame.tMs));
        fd.append("voicePersona", opts.voicePersona);
        if (opts.focusTeam) fd.append("focusTeam", opts.focusTeam);

        const res = await fetch("/api/analyze", {
          method: "POST",
          body: fd,
          signal: controller.signal,
        });
        lastFiredAt.current = Date.now();
        if (!res.ok) {
          if (mountedRef.current && requestSeqRef.current === requestSeq) {
            setLastError(`analyze ${res.status}`);
          }
          return;
        }
        const j = (await res.json()) as unknown;
        if (!mountedRef.current || requestSeqRef.current !== requestSeq) return;
        if (typeof j === "object" && j !== null && "skip" in j) return;
        const m = TacticalMomentSchema.parse(j);
        if (m.confidence < minConfidence) return;
        if (!enabledRef.current) return;
        lastHash.current = h;
        opts.onMoment(m);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        if (mountedRef.current && requestSeqRef.current === requestSeq) {
          setLastError(e instanceof Error ? e.message : "analyze failed");
        }
      } finally {
        if (requestSeqRef.current === requestSeq) {
          inFlight.current = false;
          abortRef.current = null;
          if (mountedRef.current) setBusy(false);
        }
      }
    },
    [opts, cooldownMs, minConfidence],
  );

  return { submit, busy, lastError };
}
