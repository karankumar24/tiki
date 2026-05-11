import { describe, it, expect } from "vitest";
import { buildAnalyzePrompt, buildAskPrompt } from "@/lib/vision-prompts";

describe("vision-prompts", () => {
  it("buildAnalyzePrompt includes voice persona system prompt", () => {
    const p = buildAnalyzePrompt({ voicePersona: "architect" });
    expect(p).toMatch(/Architect/i);
    expect(p).toMatch(/positional/i);
    expect(p.length).toBeLessThan(15000); // token budget guardrail
  });

  it("buildAnalyzePrompt embeds few-shot example block with EXAMPLE 1", () => {
    const p = buildAnalyzePrompt({ voicePersona: "architect" });
    expect(p).toMatch(/EXAMPLE 1/);
  });

  it("buildAnalyzePrompt mentions JSON schema constraints", () => {
    const p = buildAnalyzePrompt({ voicePersona: "poet" });
    expect(p).toMatch(/"kind"\s*:\s*"arrow"/);
    expect(p).toMatch(/"voicePersona"\s*:\s*"poet"/);
    expect(p).toMatch(/0\.\.1/);
  });

  it("buildAnalyzePrompt enforces anti-hallucination guardrails", () => {
    const p = buildAnalyzePrompt({ voicePersona: "architect" });
    expect(p).toMatch(/never name/i);
    expect(p).toMatch(/no emoji/i);
    expect(p).toMatch(/confidence/i);
  });

  it("buildAskPrompt includes the question and persona", () => {
    const p = buildAskPrompt({ question: "Why did Lewa drop deep?", voicePersona: "poet" });
    expect(p).toContain("Why did Lewa drop deep?");
    expect(p).toMatch(/poet/i);
  });

  it("buildAnalyzePrompt bans real-person names in the model voice", () => {
    const banned = [/\bPep\b/, /\bGuardiola\b/, /\bDrury\b/, /\bRay Hudson\b/];
    const p = buildAnalyzePrompt({ voicePersona: "firework" });
    for (const re of banned) expect(re.test(p), `prompt contains banned name ${re}`).toBe(false);
  });
});
