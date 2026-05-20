const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function supportedImageType(type: string): boolean {
  return SUPPORTED_IMAGE_TYPES.has(type.toLowerCase());
}

export function hasSupportedImageSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;

  return (
    hasImageSignature("image/jpeg", bytes) ||
    hasImageSignature("image/png", bytes) ||
    hasImageSignature("image/webp", bytes)
  );
}

export function hasMatchingImageSignature(type: string, bytes: Uint8Array): boolean {
  const normalized = type.toLowerCase();
  return supportedImageType(normalized) && hasImageSignature(normalized, bytes);
}

function hasImageSignature(type: string, bytes: Uint8Array): boolean {
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (type === "image/jpeg") return isJpeg;
  if (type === "image/png") return isPng;
  if (type === "image/webp") return isWebp;
  return false;
}

export function cleanTextField(value: FormDataEntryValue | null, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > maxLength) return null;
  if (/[\u0000-\u001f\u007f]/.test(cleaned)) return null;
  return cleaned;
}
