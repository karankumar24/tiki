import { describe, it, expect, vi } from "vitest";
import { sampleFrame } from "@/lib/frame-sampler";

describe("frame-sampler", () => {
  it("returns null if video is not ready", async () => {
    const video = { readyState: 1 } as unknown as HTMLVideoElement;
    const canvas = {} as HTMLCanvasElement;
    const result = await sampleFrame(video, canvas);
    expect(result).toBeNull();
  });

  it("draws scaled frame to canvas and emits a blob with timestamp", async () => {
    const drawImage = vi.fn();
    const toBlob = vi.fn((cb: BlobCallback) =>
      cb(new Blob(["x".repeat(120)], { type: "image/jpeg" })),
    );
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob,
    } as unknown as HTMLCanvasElement;
    const video = {
      readyState: 4,
      videoWidth: 1920,
      videoHeight: 1080,
      currentTime: 12.345,
    } as unknown as HTMLVideoElement;

    const result = await sampleFrame(video, canvas, { maxWidth: 768, quality: 0.7 });

    expect(canvas.width).toBe(768);
    expect(canvas.height).toBe(432);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(result?.blob.type).toBe("image/jpeg");
    expect(result?.tMs).toBe(12345);
    expect(result?.width).toBe(768);
    expect(result?.height).toBe(432);
  });

  it("does not upscale beyond the source width", async () => {
    const drawImage = vi.fn();
    const toBlob = vi.fn((cb: BlobCallback) =>
      cb(new Blob(["y"], { type: "image/jpeg" })),
    );
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob,
    } as unknown as HTMLCanvasElement;
    const video = {
      readyState: 4,
      videoWidth: 320,
      videoHeight: 180,
      currentTime: 0,
    } as unknown as HTMLVideoElement;
    const result = await sampleFrame(video, canvas, { maxWidth: 768 });
    expect(canvas.width).toBe(320);
    expect(canvas.height).toBe(180);
    expect(result?.width).toBe(320);
  });
});
