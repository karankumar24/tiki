"use client";

import { useCallback, useRef, useState } from "react";
import type { TacticalMoment, VoicePersona } from "@/types/moment";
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

  const cooldownMs = opts.cooldownMs ?? 4000;
  const minConfidence = opts.minConfidence ?? 0.6;

  const submit = useCallback(
    async (frame: SampledFrame) => {
      if (!opts.enabled) return;
      if (inFlight.current) return;
      const now = Date.now();
      if (now - lastFiredAt.current < cooldownMs) return;

      const h = await rollingHashFromBlob(frame.blob);
      if (similar(h, lastHash.current, 1)) return;
      lastHash.current = h;

      inFlight.current = true;
      setBusy(true);
      try {
        const fd = new FormData();
        fd.append("frame", frame.blob, "frame.jpg");
        fd.append("tMs", String(frame.tMs));
        fd.append("voicePersona", opts.voicePersona);
        if (opts.focusTeam) fd.append("focusTeam", opts.focusTeam);

        const res = await fetch("/api/analyze", { method: "POST", body: fd });
        if (!res.ok) {
          setLastError(`analyze ${res.status}`);
          return;
        }
        const j = (await res.json()) as TacticalMoment | { skip: true };
        if ("skip" in j) return;
        const m = j as TacticalMoment;
        if (m.confidence < minConfidence) return;
        opts.onMoment(m);
        lastFiredAt.current = Date.now();
      } catch (e) {
        setLastError((e as Error).message);
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [opts, cooldownMs, minConfidence],
  );

  return { submit, busy, lastError };
}
