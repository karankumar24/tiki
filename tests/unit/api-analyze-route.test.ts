import { describe, expect, it, vi, beforeEach } from "vitest";
import { generateObject } from "ai";
import { POST } from "@/app/api/analyze/route";

vi.mock("ai", () => ({
  generateObject: vi.fn(),
}));

vi.mock("@/lib/ai-gateway", () => ({
  pickModel: vi.fn(() => ({})),
}));

const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43]);
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
let ipCounter = 0;

function blobPart(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function requestWithFrame(bytes: Uint8Array, type: string): Request {
  const form = new FormData();
  form.set("frame", new Blob([blobPart(bytes)], { type }));
  form.set("tMs", "1234");
  form.set("voicePersona", "architect");

  ipCounter += 1;
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "x-forwarded-for": `198.51.100.${ipCounter}` },
    body: form,
  });
}

describe("/api/analyze", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects supported image bytes when the declared media type does not match", async () => {
    const response = await POST(requestWithFrame(pngBytes, "image/jpeg"));

    expect(response.status).toBe(415);
    await expect(response.json()).resolves.toEqual({ error: "unsupported image frame" });
    expect(generateObject).not.toHaveBeenCalled();
  });

  it("does not leak provider error details to clients", async () => {
    vi.mocked(generateObject).mockRejectedValueOnce(new Error("secret provider stack"));

    const response = await POST(requestWithFrame(jpegBytes, "image/jpeg"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ skip: true, error: "analyze failed" });
  });
});
