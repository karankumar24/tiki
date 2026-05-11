import { describe, it, expect } from "vitest";
import { voices, getVoice, defaultVoice } from "@/lib/voices";

describe("voices", () => {
  it("exposes three personas in canonical order", () => {
    expect(voices.map((v) => v.id)).toEqual(["architect", "poet", "firework"]);
  });

  it("each persona has a system prompt, sample line, Sesame speaker id, Deepgram fallback", () => {
    for (const v of voices) {
      expect(v.systemPrompt.length).toBeGreaterThan(80);
      expect(v.sampleLine.length).toBeGreaterThan(10);
      expect(typeof v.sesameSpeakerId).toBe("string");
      expect(v.fallbackDeepgramVoice).toMatch(/^aura/);
    }
  });

  it("default persona is The Architect", () => {
    expect(defaultVoice.id).toBe("architect");
    expect(defaultVoice.displayName).toMatch(/Architect/i);
  });

  it("getVoice resolves a known id", () => {
    expect(getVoice("poet").id).toBe("poet");
    expect(getVoice("firework").id).toBe("firework");
  });

  it("getVoice falls back to default for unknown id", () => {
    expect(getVoice("zzz" as unknown as "architect").id).toBe("architect");
  });

  it("system prompts NEVER name real persons (legal-safe per Sesame ToS)", () => {
    const banned = [
      /\bpep\b/i,
      /\bguardiola\b/i,
      /\bdrury\b/i,
      /\bhudson\b/i,
      /\bray hudson\b/i,
      /\bpeter drury\b/i,
    ];
    for (const v of voices) {
      for (const re of banned) {
        expect(re.test(v.systemPrompt), `system prompt for ${v.id} contains banned token ${re}`).toBe(false);
        expect(re.test(v.sampleLine), `sample line for ${v.id} contains banned token ${re}`).toBe(false);
        expect(re.test(v.displayName), `displayName for ${v.id} contains banned token ${re}`).toBe(false);
      }
    }
  });
});
