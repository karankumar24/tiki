/**
 * 8x8 difference-hash (dHash) — perceptual hash for cheap "is this near-duplicate"
 * checks. Per docs/implementation/smart-sampler.md, dHash + hamming threshold ~5
 * skips ~70% of redundant frames during pause/seek before the LLM gate.
 *
 * Caller is expected to first downscale a video frame to 9x8 luminance via canvas:
 *   ctx.drawImage(video, 0, 0, 9, 8);
 *   const img = ctx.getImageData(0, 0, 9, 8);
 *   const hash = dHashFromImageData(img);
 *
 * Output is a 64-bit hex string (16 chars).
 */

export function dHashFromImageData(img: ImageData): string {
  const w = img.width;
  const h = img.height;
  if (w < 2 || h < 1) return "0".repeat(16);

  // Convert to grayscale row-major. Use BT.601 luma weights.
  const lum = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < img.data.length; i += 4, j++) {
    lum[j] = (img.data[i] * 299 + img.data[i + 1] * 587 + img.data[i + 2] * 114 + 500) / 1000;
  }

  // For each row, compare adjacent pixels left→right: bit=1 if left brighter than right.
  // Expect input shaped 9×8 → 8×8 bits = 64 bits. Use two 32-bit halves to avoid BigInt
  // (keeps ES2017 target in tsconfig happy).
  const cols = w - 1;
  let lo = 0; // bits 0..31
  let hi = 0; // bits 32..63
  let bitIdx = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < cols; x++) {
      const a = lum[y * w + x];
      const b = lum[y * w + x + 1];
      if (a > b) {
        if (bitIdx < 32) lo |= 1 << bitIdx;
        else hi |= 1 << (bitIdx - 32);
      }
      bitIdx++;
    }
  }
  const hiHex = (hi >>> 0).toString(16).padStart(8, "0");
  const loHex = (lo >>> 0).toString(16).padStart(8, "0");
  return hiHex + loHex;
}

const POP: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (let i = 0; i < 16; i++) {
    let c = 0;
    let n = i;
    while (n) {
      c += n & 1;
      n >>= 1;
    }
    map[i.toString(16)] = c;
  }
  return map;
})();

/**
 * Hamming distance between two same-length hex hashes. Counts bit differences.
 * Returns Infinity on length mismatch.
 */
export function hamming(a: string, b: string): number {
  if (a.length !== b.length) return Infinity;
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    total += POP[xor.toString(16)];
  }
  return total;
}

export function similar(a: string, b: string, maxHamming = 5): boolean {
  return hamming(a, b) <= maxHamming;
}
