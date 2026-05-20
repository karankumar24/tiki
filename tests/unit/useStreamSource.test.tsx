import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useStreamSource } from "@/hooks/useStreamSource";

function makeMockStream(): MediaStream {
  return {
    getTracks: () => [{ stop: vi.fn() }],
  } as unknown as MediaStream;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useStreamSource", () => {
  let getUserMedia: ReturnType<typeof vi.fn>;
  let getDisplayMedia: ReturnType<typeof vi.fn>;
  let enumerateDevices: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getUserMedia = vi.fn().mockResolvedValue(makeMockStream());
    getDisplayMedia = vi.fn().mockResolvedValue(makeMockStream());
    enumerateDevices = vi.fn().mockResolvedValue([
      { kind: "videoinput", deviceId: "front-1", label: "Front Camera" },
      { kind: "videoinput", deviceId: "back-1", label: "Back Camera (environment)" },
    ]);
    Object.defineProperty(globalThis.navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia, getDisplayMedia, enumerateDevices },
    });
    globalThis.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts idle", () => {
    const { result } = renderHook(() => useStreamSource());
    expect(result.current.status).toBe("idle");
    expect(result.current.stream).toBeNull();
    expect(result.current.mode).toBeNull();
  });

  it("camera mode prefers a back-camera deviceId over facingMode hint", async () => {
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("camera");
    });
    expect(getUserMedia).toHaveBeenCalled();
    const callArgs = getUserMedia.mock.calls[0][0];
    expect(callArgs.video).toBeDefined();
    expect(callArgs.video.deviceId).toBe("back-1");
    expect(callArgs.audio).toBe(false);
    await waitFor(() => expect(result.current.status).toBe("streaming"));
    expect(result.current.mode).toBe("camera");
  });

  it("display mode calls getDisplayMedia with displaySurface browser hint", async () => {
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("display");
    });
    expect(getDisplayMedia).toHaveBeenCalled();
    const opts = getDisplayMedia.mock.calls[0][0];
    expect(opts.video.displaySurface).toBe("browser");
    expect(opts.audio).toBe(false);
    await waitFor(() => expect(result.current.status).toBe("streaming"));
    expect(result.current.mode).toBe("display");
  });

  it("falls back gracefully when enumerateDevices returns nothing for camera mode", async () => {
    enumerateDevices.mockResolvedValueOnce([]);
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("camera");
    });
    const callArgs = getUserMedia.mock.calls[0][0];
    expect(callArgs.video.facingMode).toBe("environment");
    await waitFor(() => expect(result.current.status).toBe("streaming"));
  });

  it("stop() releases tracks and resets to idle", async () => {
    const stop = vi.fn();
    getUserMedia.mockResolvedValueOnce({ getTracks: () => [{ stop }] } as unknown as MediaStream);
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("camera");
    });
    await act(async () => {
      result.current.stop();
    });
    expect(stop).toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.stream).toBeNull();
  });

  it("captures NotAllowedError as denied", async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("camera");
    });
    expect(result.current.status).toBe("denied");
  });

  it("captures NotFoundError as error", async () => {
    getUserMedia.mockRejectedValueOnce(new DOMException("nope", "NotFoundError"));
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("camera");
    });
    expect(result.current.status).toBe("error");
  });

  it("flags missing browser API as error", async () => {
    Object.defineProperty(globalThis.navigator, "mediaDevices", {
      configurable: true,
      value: {},
    });
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("display");
    });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toMatch(/not available/i);
  });

  it("persists last-used mode to localStorage", async () => {
    const { result } = renderHook(() => useStreamSource());
    await act(async () => {
      await result.current.start("display");
    });
    expect(globalThis.localStorage.getItem("tiki:last-mode")).toBe("display");
  });

  it("can cancel a pending display permission request and ignore a late stream", async () => {
    const pending = deferred<MediaStream>();
    const lateStop = vi.fn();
    getDisplayMedia.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useStreamSource());

    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.start("display");
    });
    await waitFor(() => expect(result.current.status).toBe("requesting"));

    await act(async () => {
      result.current.stop();
    });
    expect(result.current.status).toBe("idle");

    await act(async () => {
      pending.resolve({ getTracks: () => [{ stop: lateStop }] } as unknown as MediaStream);
      await startPromise;
    });

    expect(lateStop).toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.stream).toBeNull();
  });
});
