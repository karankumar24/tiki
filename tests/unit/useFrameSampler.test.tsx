import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFrameSampler } from "@/hooks/useFrameSampler";
import { sampleFrame, type SampledFrame } from "@/lib/frame-sampler";

vi.mock("@/lib/frame-sampler", () => ({
  sampleFrame: vi.fn(),
}));

const sampledFrame: SampledFrame = {
  blob: new Blob(["frame"], { type: "image/jpeg" }),
  tMs: 2000,
  width: 10,
  height: 10,
};

describe("useFrameSampler", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not restart requestVideoFrameCallback when only callbacks change", async () => {
    let videoFrameCallback: (() => void) | undefined;
    const requestVideoFrameCallback = vi.fn((cb: () => void) => {
      videoFrameCallback = cb;
      return 42;
    });
    const cancelVideoFrameCallback = vi.fn();
    const videoRef = {
      current: {
        requestVideoFrameCallback,
        cancelVideoFrameCallback,
      } as unknown as HTMLVideoElement,
    };
    const firstOnFrame = vi.fn();
    const latestOnFrame = vi.fn();
    vi.spyOn(performance, "now").mockReturnValue(2000);
    vi.mocked(sampleFrame).mockResolvedValue(sampledFrame);

    const { rerender } = renderHook(
      ({ onFrame }) =>
        useFrameSampler(videoRef, {
          enabled: true,
          fps: 1,
          maxWidth: 320,
          onFrame,
        }),
      { initialProps: { onFrame: firstOnFrame } },
    );

    expect(requestVideoFrameCallback).toHaveBeenCalledTimes(1);

    rerender({ onFrame: latestOnFrame });

    expect(requestVideoFrameCallback).toHaveBeenCalledTimes(1);

    await act(async () => {
      videoFrameCallback?.();
      await Promise.resolve();
    });

    expect(firstOnFrame).not.toHaveBeenCalled();
    expect(latestOnFrame).toHaveBeenCalledWith(sampledFrame);

    expect(cancelVideoFrameCallback).not.toHaveBeenCalled();
  });

  it("cancels a pending requestVideoFrameCallback on unmount", () => {
    const requestVideoFrameCallback = vi.fn(() => 42);
    const cancelVideoFrameCallback = vi.fn();
    const videoRef = {
      current: {
        requestVideoFrameCallback,
        cancelVideoFrameCallback,
      } as unknown as HTMLVideoElement,
    };

    const { unmount } = renderHook(() =>
      useFrameSampler(videoRef, {
        enabled: true,
        fps: 1,
        onFrame: vi.fn(),
      }),
    );

    unmount();

    expect(cancelVideoFrameCallback).toHaveBeenCalledWith(42);
  });
});
