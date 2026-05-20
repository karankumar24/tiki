"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * useStreamSource — dual-mode media-stream hook.
 *
 * PRIMARY surface (mobile, daily-use): `mode: "camera"` — phone camera pointed at a
 * TV/laptop showing a match. Lowest legal exposure (we never touch the broadcast
 * bytes — just photons off a screen), DRM-immune, universal.
 *
 * SECONDARY surface (desktop, convenience): `mode: "display"` — user shares the
 * browser tab streaming the match via `getDisplayMedia`. Works on free/public
 * streams (YouTube, a third-party streaming site, Vix free) but DRM services return a black frame.
 *
 * See PATCHES.md Override 2, docs/implementation/mobile-web.md, and
 * docs/implementation/tab-capture.md.
 */
export type StreamMode = "camera" | "display";

export type StreamStatus = "idle" | "requesting" | "streaming" | "denied" | "error";

export interface UseStreamSourceReturn {
  status: StreamStatus;
  mode: StreamMode | null;
  stream: MediaStream | null;
  error: string | null;
  /** Start a capture in the requested mode. */
  start: (mode: StreamMode) => Promise<void>;
  /** Stop all tracks + reset to idle. */
  stop: () => void;
}

const LAST_MODE_KEY = "tiki:last-mode";

export function useStreamSource(): UseStreamSourceReturn {
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [mode, setMode] = useState<StreamMode | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestSeqRef = useRef(0);

  const stop = useCallback(() => {
    requestSeqRef.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setStatus("idle");
    setMode(null);
    setError(null);
  }, []);

  const start = useCallback(async (next: StreamMode) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setStatus("error");
      setError("Media APIs not available in this browser.");
      return;
    }
    const md = navigator.mediaDevices;

    if (next === "camera" && typeof md.getUserMedia !== "function") {
      setStatus("error");
      setError("Camera API not available in this browser.");
      return;
    }
    if (next === "display" && typeof md.getDisplayMedia !== "function") {
      setStatus("error");
      setError("Screen-sharing API not available in this browser.");
      return;
    }

    requestSeqRef.current++;
    const requestSeq = requestSeqRef.current;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setStatus("requesting");
    setError(null);
    setMode(next);

    try {
      let s: MediaStream;
      if (next === "camera") {
        let deviceId: string | undefined;
        try {
          const devices = await md.enumerateDevices();
          const back = devices
            .filter((d) => d.kind === "videoinput")
            .find((d) => /back|rear|environment/i.test(d.label));
          deviceId = back?.deviceId;
        } catch {
          // ignore — fall through to facingMode hint
        }
        s = await md.getUserMedia({
          video: deviceId
            ? {
                deviceId,
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                frameRate: { ideal: 30 },
              }
            : {
                facingMode: "environment",
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                frameRate: { ideal: 30 },
              },
          audio: false,
        });
      } else {
        s = await md.getDisplayMedia({
          video: {
            displaySurface: "browser",
            frameRate: { ideal: 30 },
          },
          audio: false,
        } as DisplayMediaStreamOptions);
      }

      if (requestSeqRef.current !== requestSeq) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = s;
      setStream(s);
      setStatus("streaming");
      try {
        globalThis.localStorage?.setItem(LAST_MODE_KEY, next);
      } catch {
        // private mode / no storage — ignore
      }

      // Detect user-stopped sharing on any track (e.g. clicking "Stop sharing" in browser chrome).
      // Guard against test/headless mocks that omit addEventListener on tracks.
      s.getTracks().forEach((track) => {
        if (typeof track.addEventListener === "function") {
          track.addEventListener("ended", () => {
            if (streamRef.current === s) stop();
          });
        }
      });
    } catch (e) {
      if (requestSeqRef.current !== requestSeq) return;
      const err = e as DOMException;
      if (
        err.name === "NotAllowedError" ||
        err.name === "PermissionDeniedError" ||
        err.name === "SecurityError"
      ) {
        setStatus("denied");
      } else {
        setStatus("error");
      }
      setError(err.message || "Capture failed");
    }
  }, [stop]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return { status, mode, stream, error, start, stop };
}

export function getLastUsedMode(): StreamMode | null {
  if (typeof globalThis.localStorage === "undefined") return null;
  const v = globalThis.localStorage.getItem(LAST_MODE_KEY);
  return v === "camera" || v === "display" ? v : null;
}
