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

  it("drops persisted moments that fail the runtime schema", () => {
    globalThis.localStorage.setItem(
      "tiki:moments:v1",
      JSON.stringify([
        moment("valid"),
        { id: "bad", overlays: "not-an-array" },
        { ...moment("bad-confidence"), confidence: Number.POSITIVE_INFINITY },
      ]),
    );
    expect(loadMoments().map((m) => m.id)).toEqual(["valid"]);
  });

  it("validates runtime input before saving", () => {
    saveMoments([
      moment("valid"),
      { ...moment("bad-time"), tMs: Number.NaN },
    ]);

    const raw = globalThis.localStorage.getItem("tiki:moments:v1");
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? "[]").map((m: TacticalMoment) => m.id)).toEqual(["valid"]);
  });
});
