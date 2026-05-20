import { beforeEach, describe, expect, it, vi } from "vitest";

describe("voice-cache", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.doUnmock("@upstash/redis");
  });

  it("hashes user text in Redis keys and preserves cached content type", async () => {
    const store = new Map<string, unknown>();
    const get = vi.fn(async (key: string) => store.get(key));
    const set = vi.fn(async (key: string, value: unknown) => {
      store.set(key, value);
    });

    vi.doMock("@upstash/redis", () => ({
      Redis: vi.fn(function Redis() {
        return { get, set };
      }),
    }));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");

    const { getCachedVoice, setCachedVoice } = await import("@/lib/voice-cache");

    await setCachedVoice(
      "private tactical note",
      "firework",
      new Uint8Array([4, 5, 6]).buffer,
      "audio/mpeg",
    );

    const [key] = [...store.keys()];
    expect(key).toMatch(/^tiki:voice:v1:firework:[a-f0-9]{64}$/);
    expect(key).not.toContain("private tactical note");

    const cached = await getCachedVoice("private tactical note", "firework");
    expect(cached?.contentType).toBe("audio/mpeg");
    expect(new Uint8Array(cached?.audio ?? new ArrayBuffer(0))).toEqual(new Uint8Array([4, 5, 6]));
  });

  it("keeps compatibility with legacy base64-only cache values as WAV", async () => {
    const encoded = btoa(String.fromCharCode(1, 2));
    const get = vi.fn(async () => encoded);
    const set = vi.fn();

    vi.doMock("@upstash/redis", () => ({
      Redis: vi.fn(function Redis() {
        return { get, set };
      }),
    }));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://upstash.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");

    const { getCachedVoice } = await import("@/lib/voice-cache");

    const cached = await getCachedVoice("legacy line", "architect");

    expect(cached?.contentType).toBe("audio/wav");
    expect(new Uint8Array(cached?.audio ?? new ArrayBuffer(0))).toEqual(new Uint8Array([1, 2]));
  });
});
