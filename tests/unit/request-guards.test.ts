import { describe, expect, it } from "vitest";
import {
  cleanTextField,
  hasSupportedImageSignature,
  supportedImageType,
} from "@/lib/request-guards";

describe("request guards", () => {
  it("accepts only supported image media types", () => {
    expect(supportedImageType("image/jpeg")).toBe(true);
    expect(supportedImageType("image/png")).toBe(true);
    expect(supportedImageType("image/webp")).toBe(true);
    expect(supportedImageType("text/plain")).toBe(false);
  });

  it("checks common image signatures", () => {
    expect(hasSupportedImageSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(hasSupportedImageSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
    expect(hasSupportedImageSignature(new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]))).toBe(true);
    expect(hasSupportedImageSignature(new Uint8Array([0x7b, 0x22, 0x78, 0x22]))).toBe(false);
  });

  it("normalizes text fields and rejects blobs, controls, and oversize values", () => {
    expect(cleanTextField("  why   now?  ", 20)).toBe("why now?");
    expect(cleanTextField(new File(["x"], "x.jpg"), 20)).toBeNull();
    expect(cleanTextField("bad\u0000field", 20)).toBeNull();
    expect(cleanTextField("x".repeat(21), 20)).toBeNull();
  });
});
