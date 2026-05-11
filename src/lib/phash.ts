/**
 * Tiny perceptual-hash-ish digest for cheap "is this a near-duplicate of the previous frame"
 * skips inside the smart sampler. NOT cryptographic. NOT a true pHash (no DCT). Mid-grade
 * dHash will be added in the smart-sampler upgrade per
 * `docs/implementation/smart-sampler.md`.
 */

export async function rollingHashFromBlob(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < buf.length; i++) {
    h1 = Math.imul(h1 ^ buf[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ buf[buf.length - 1 - i], 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export function similar(a: string, b: string, maxHamming = 1): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diff++;
      if (diff > maxHamming) return false;
    }
  }
  return diff <= maxHamming;
}
