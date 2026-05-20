import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAnalyze } from "@/hooks/useAnalyze";
import type { SampledFrame } from "@/lib/frame-sampler";

function frame(contents: string, tMs: number): SampledFrame {
  return {
    blob: new Blob([contents], { type: "image/jpeg" }),
    tMs,
    width: 10,
    height: 10,
  };
}

describe("useAnalyze", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ skip: true }),
    } as unknown as Response);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not start a second analyze request while hashing the first frame", async () => {
    const { result } = renderHook(() =>
      useAnalyze({
        voicePersona: "architect",
        enabled: true,
        cooldownMs: 0,
        onMoment: vi.fn(),
      }),
    );

    await act(async () => {
      await Promise.all([
        result.current.submit(frame("first-frame", 100)),
        result.current.submit(frame("second-frame", 200)),
      ]);
    });

    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
