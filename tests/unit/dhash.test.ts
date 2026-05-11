import { describe, it, expect } from "vitest";
import { dHashFromImageData, hamming } from "@/lib/dhash";

function makeImageData(w: number, h: number, fill: (x: number, y: number) => [number, number, number]): ImageData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const [r, g, b] = fill(x, y);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h, colorSpace: "srgb" } as unknown as ImageData;
}

describe("dhash", () => {
  it("returns 64-bit hex (16 chars) for any input", () => {
    const img = makeImageData(9, 8, (x) => [x * 28, x * 28, x * 28]);
    const h = dHashFromImageData(img);
    expect(h).toHaveLength(16);
    expect(/^[0-9a-f]+$/.test(h)).toBe(true);
  });

  it("identical inputs hash equal", () => {
    const a = makeImageData(9, 8, (x, y) => [x * 20 + y * 5, x * 20 + y * 5, x * 20 + y * 5]);
    const b = makeImageData(9, 8, (x, y) => [x * 20 + y * 5, x * 20 + y * 5, x * 20 + y * 5]);
    expect(dHashFromImageData(a)).toBe(dHashFromImageData(b));
  });

  it("very different inputs have hamming distance > 10", () => {
    const a = makeImageData(9, 8, () => [0, 0, 0]);
    const b = makeImageData(9, 8, (x, y) => [(x * y * 19) % 255, (x * 31) % 255, (y * 47) % 255]);
    const d = hamming(dHashFromImageData(a), dHashFromImageData(b));
    expect(d).toBeGreaterThan(10);
  });

  it("hamming counts bit differences across hex digits", () => {
    expect(hamming("ffff000000000000", "ffff000000000000")).toBe(0);
    expect(hamming("0000000000000000", "ffffffffffffffff")).toBe(64);
    expect(hamming("0000000000000001", "0000000000000000")).toBe(1);
  });
});
