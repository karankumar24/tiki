import { describe, it, expect, beforeEach } from "vitest";
import { loadMoments, saveMoments, clearMoments } from "@/lib/moment-store";
import type { TacticalMoment } from "@/types/moment";

function moment(id: string): TacticalMoment {
  return {
    id,
    tMs: 1000,
    title: "t",
    summary: "s",
    overlays: [],
    voiceScript: "v",
    voicePersona: "architect",
    confidence: 0.7,
  };
}

describe("moment-store", () => {
  beforeEach(() => {
    globalThis.localStorage?.clear?.();
  });

  it("returns empty when nothing saved", () => {
    expect(loadMoments()).toEqual([]);
  });

  it("round-trips moments", () => {
    saveMoments([moment("a"), moment("b")]);
    expect(loadMoments().map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("trims to last 20 on save", () => {
    const big = Array.from({ length: 30 }, (_, i) => moment(`m${i}`));
    saveMoments(big);
    const out = loadMoments();
    expect(out).toHaveLength(20);
    expect(out[0].id).toBe("m10");
    expect(out[19].id).toBe("m29");
  });

  it("clears", () => {
    saveMoments([moment("x")]);
    clearMoments();
    expect(loadMoments()).toEqual([]);
  });

  it("returns empty on malformed JSON", () => {
    globalThis.localStorage.setItem("tiki:moments:v1", "{not-json");
    expect(loadMoments()).toEqual([]);
  });
});
