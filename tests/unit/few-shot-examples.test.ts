import { describe, it, expect } from "vitest";
import { TacticalMomentSchema, SkipSchema } from "@/types/moment";
import {
  fewShotExamples,
  pickExamples,
  renderExampleBlock,
} from "@/lib/few-shot-examples";

describe("few-shot examples", () => {
  it("every non-skip example parses TacticalMomentSchema", () => {
    for (const e of fewShotExamples) {
      if (e.persona === "skip") {
        expect(SkipSchema.safeParse(e.expectedJson).success).toBe(true);
        continue;
      }
      const result = TacticalMomentSchema.safeParse(e.expectedJson);
      if (!result.success) {
        console.error(`${e.id} failed:`, result.error.issues);
      }
      expect(result.success, `${e.id} failed schema validation`).toBe(true);
    }
  });

  it("persona values are locked to the legal-rebrand enum", () => {
    const allowed = new Set(["architect", "poet", "firework", "skip"]);
    for (const e of fewShotExamples) {
      expect(allowed.has(e.persona)).toBe(true);
    }
  });

  it("pickExamples returns 4 core + tier1Hint + 3 skips by default", () => {
    const picked = pickExamples({ voicePersona: "architect", tier1Hint: "set_piece" });
    expect(picked.length).toBeGreaterThanOrEqual(4);
    expect(picked.length).toBeLessThanOrEqual(8);
    const skipCount = picked.filter((e) => e.persona === "skip").length;
    expect(skipCount).toBe(3);
  });

  it("renderExampleBlock emits non-empty text including EXAMPLE tags", () => {
    const block = renderExampleBlock(pickExamples({ voicePersona: "architect" }));
    expect(block.length).toBeGreaterThan(200);
    expect(block).toMatch(/EXAMPLE 1/);
  });
});
