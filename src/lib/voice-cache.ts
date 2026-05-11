import { Redis } from "@upstash/redis";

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

function keyFor(text: string, voice: string): string {
  return `tiki:voice:${VERSION}:${voice}:${text}`;
}

export async function getCachedVoice(text: string, voice: string): Promise<ArrayBuffer | null> {
  const r = redis();
  if (!r) return null;
  const cached = await r.get<string>(keyFor(text, voice));
  if (!cached) return null;
  // Stored as base64 string
  const bin = atob(cached);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

export async function setCachedVoice(text: string, voice: string, audio: ArrayBuffer): Promise<void> {
  const r = redis();
  if (!r) return;
  const u8 = new Uint8Array(audio);
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  await r.set(keyFor(text, voice), btoa(s), { ex: TTL_SECONDS });
}
