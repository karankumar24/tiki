import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";

const VERSION = "v1";
const TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

let _redis: Redis | null = null;
function redis(): Redis | null {
  if (_redis) return _redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  _redis = new Redis({ url, token });
  return _redis;
}

interface CachedVoice {
  contentType: string;
  audioBase64: string;
}

function keyFor(text: string, voice: string): string {
  const digest = createHash("sha256").update(`${voice}\0${text}`).digest("hex");
  return `tiki:voice:${VERSION}:${voice}:${digest}`;
}

export async function getCachedVoice(
  text: string,
  voice: string,
): Promise<{ audio: ArrayBuffer; contentType: string } | null> {
  const r = redis();
  if (!r) return null;
  const cached = await r.get<string | CachedVoice>(keyFor(text, voice));
  if (!cached) return null;

  const audioBase64 = typeof cached === "string" ? cached : cached.audioBase64;
  const contentType = typeof cached === "string" ? "audio/wav" : cached.contentType;

  // Stored as base64 string
  const bin = atob(audioBase64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return { audio: buf.buffer, contentType };
}

export async function setCachedVoice(
  text: string,
  voice: string,
  audio: ArrayBuffer,
  contentType: string,
): Promise<void> {
  const r = redis();
  if (!r) return;
  const u8 = new Uint8Array(audio);
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  await r.set(
    keyFor(text, voice),
    { contentType, audioBase64: btoa(s) } satisfies CachedVoice,
    { ex: TTL_SECONDS },
  );
}
