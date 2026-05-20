import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSmartFrameSampler } from "@/hooks/useSmartFrameSampler";
import { sampleFrame, type SampledFrame } from "@/lib/frame-sampler";

vi.mock("@/lib/frame-sampler", () => ({
  sampleFrame: vi.fn(),
}));

const sampledFrame: SampledFrame = {
  blob: new Blob(["frame"], { type: "image/jpeg" }),
  tMs: 1000,
  width: 10,
  height: 10,
};

describe("useSmartFrameSampler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(sampleFrame).mockResolvedValue(sampledFrame);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () =>
        ({
          drawImage: vi.fn(),
          getImageData: vi.fn(() => ({
            width: 9,
            height: 8,
            data: new Uint8ClampedArray(9 * 8 * 4),
          })),
        }) as unknown as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reports HUD state only on sampler state transitions", async () => {
    const onNovelFrame = vi.fn();
    const onState = vi.fn();
    const videoRef = { current: { readyState: 2 } as HTMLVideoElement };

    renderHook(() =>
      useSmartFrameSampler(videoRef, {
        enabled: true,
        onNovelFrame,
        onState,
        state: { idleFps: 1, activeFps: 1, activeDecayFrames: 2 },
      }),
    );

    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(onState.mock.calls.map(([s]) => s.state)).toEqual(["ACTIVE", "IDLE"]);
  });

  it("continues sampling after a transient frame capture failure", async () => {
    const onNovelFrame = vi.fn();
    const videoRef = { current: { readyState: 2 } as HTMLVideoElement };
    vi.mocked(sampleFrame)
      .mockRejectedValueOnce(new Error("canvas busy"))
      .mockResolvedValue(sampledFrame);

    renderHook(() =>
      useSmartFrameSampler(videoRef, {
        enabled: true,
        onNovelFrame,
        state: { idleFps: 1, activeFps: 1, activeDecayFrames: 3 },
      }),
    );

    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(vi.mocked(sampleFrame).mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(onNovelFrame).toHaveBeenCalledWith(sampledFrame);
  });
});
