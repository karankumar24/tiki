import { describe, expect, it, vi, beforeEach } from "vitest";
import { generateObject } from "ai";
import { POST } from "@/app/api/ask/route";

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

function requestWithForm(form: FormData): Request {
  ipCounter += 1;
  return new Request("http://localhost/api/ask", {
    method: "POST",
    headers: { "x-forwarded-for": `203.0.113.${ipCounter}` },
    body: form,
  });
}

describe("/api/ask", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-string questions without throwing", async () => {
    const form = new FormData();
    form.set("frame", new Blob([blobPart(jpegBytes)], { type: "image/jpeg" }));
    form.set("question", new Blob(["what is this?"], { type: "text/plain" }));

    const response = await POST(requestWithForm(form));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "question 4..280 chars required" });
    expect(generateObject).not.toHaveBeenCalled();
  });

  it("rejects images whose bytes do not match their declared media type", async () => {
    const form = new FormData();
    form.set("frame", new Blob([blobPart(pngBytes)], { type: "image/jpeg" }));
    form.set("question", "What shape is the defense showing?");

    const response = await POST(requestWithForm(form));

    expect(response.status).toBe(415);
    await expect(response.json()).resolves.toEqual({ error: "unsupported image frame" });
    expect(generateObject).not.toHaveBeenCalled();
  });

  it("does not leak provider error details to clients", async () => {
    vi.mocked(generateObject).mockRejectedValueOnce(new Error("upstream secret"));
    const form = new FormData();
    form.set("frame", new Blob([blobPart(jpegBytes)], { type: "image/jpeg" }));
    form.set("question", "Where is the overload?");

    const response = await POST(requestWithForm(form));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "ask failed" });
  });
});
