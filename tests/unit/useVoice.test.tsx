import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVoice } from "@/hooks/useVoice";

class MockAudio {
  currentTime = 0;
  load = vi.fn();
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  pause = vi.fn();
  play = vi.fn().mockResolvedValue(undefined);
  removeAttribute = vi.fn();
  src = "";
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function voiceResponse(contents: string): Response {
  return {
    ok: true,
    blob: vi.fn().mockResolvedValue(new Blob([contents], { type: "audio/mpeg" })),
  } as unknown as Response;
}

describe("useVoice", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "Audio", {
      configurable: true,
      value: MockAudio,
    });
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      (blob) => `blob:${(blob as Blob).size}:${Math.random()}`,
    );
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ignores an older voice response when a newer speak call wins the race", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    vi.spyOn(globalThis, "fetch")
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(() => useVoice());

    await act(async () => {
      const firstSpeak = result.current.speak("old", "architect");
      const secondSpeak = result.current.speak("new", "poet");
      second.resolve(voiceResponse("new-audio"));
      await secondSpeak;
      first.resolve(voiceResponse("old-audio"));
      await firstSpeak;
    });

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(result.current.audioRef.current?.src).toContain("blob:9");
  });

  it("revokes the current object URL when audio playback errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(voiceResponse("bad-audio"));
    const { result } = renderHook(() => useVoice());

    await act(async () => {
      await result.current.speak("bad", "architect");
    });

    const url = result.current.audioRef.current?.src;

    act(() => {
      result.current.audioRef.current?.onerror?.(new Event("error"));
    });

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(url);
    expect(result.current.speaking).toBe(false);
  });
});
