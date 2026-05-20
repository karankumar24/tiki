import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCachedVoice, setCachedVoice } from "@/lib/voice-cache";
import { POST } from "@/app/api/voice/route";

vi.mock("@/lib/voice-cache", () => ({
  getCachedVoice: vi.fn(),
  setCachedVoice: vi.fn(),
}));

let ipCounter = 0;

function voiceRequest(body: unknown): Request {
  ipCounter += 1;
  return new Request("http://localhost/api/voice", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `192.0.2.${ipCounter}`,
    },
    body: JSON.stringify(body),
  });
}

describe("/api/voice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubGlobal("fetch", vi.fn());
    vi.mocked(getCachedVoice).mockResolvedValue(null);
    vi.mocked(setCachedVoice).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("serves cached audio with its stored content type and private cache headers", async () => {
    vi.mocked(getCachedVoice).mockResolvedValueOnce({
      audio: new Uint8Array([1, 2, 3]).buffer,
      contentType: "audio/mpeg",
    });

    const response = await POST(voiceRequest({ text: "Near-post run.", voice: "architect" }));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(response.headers.get("x-cache")).toBe("HIT");
    expect(response.headers.get("cache-control")).toBe("private, max-age=300");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("caches Deepgram fallback audio as MPEG and keeps the response private", async () => {
    vi.stubEnv("DEEPGRAM_API_KEY", "dg-test-key");
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(new Uint8Array([9, 8, 7]), { status: 200 }),
    );

    const response = await POST(voiceRequest({ text: "The lane opens wide.", voice: "poet" }));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(response.headers.get("x-source")).toBe("deepgram");
    expect(response.headers.get("cache-control")).toBe("private, max-age=300");
    expect(setCachedVoice).toHaveBeenCalledWith(
      "The lane opens wide.",
      "poet",
      expect.any(ArrayBuffer),
      "audio/mpeg",
    );
  });

  it("rejects invalid request bodies before provider or cache work", async () => {
    const response = await POST(voiceRequest({ text: "", voice: "architect" }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "invalid body" });
    expect(getCachedVoice).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
