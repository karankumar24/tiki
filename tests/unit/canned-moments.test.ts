import { describe, expect, it } from "vitest";
import { cannedDemoMoments } from "@/lib/canned-moments";
import { TacticalMomentSchema, type Overlay } from "@/types/moment";

describe("cannedDemoMoments", () => {
  it("exports valid tactical moments without casts", () => {
    expect(cannedDemoMoments).toHaveLength(5);
    expect(TacticalMomentSchema.array().safeParse(cannedDemoMoments).success).toBe(true);
  });

  it("keeps desktop demo directional labels semantically honest", () => {
    const counter = cannedDemoMoments.find((moment) => moment.id === "m_counter1");
    expect(counter).toBeDefined();

    const arrows = counter?.overlays.filter(
      (overlay): overlay is Extract<Overlay, { kind: "arrow" }> => overlay.kind === "arrow",
    );
    const leftRun = arrows?.find((overlay) => overlay.label === "left run");
    const rightRun = arrows?.find((overlay) => overlay.label === "right run");

    expect(leftRun?.from.y).toBeLessThan(rightRun?.from.y ?? 0);
    expect(leftRun?.to.y).toBeLessThan(rightRun?.to.y ?? 0);

    const switchMoment = cannedDemoMoments.find((moment) => moment.id === "m_switch1");
    expect(switchMoment?.title).not.toMatch(/\bleft\b|\bright\b/i);
    expect(switchMoment?.summary).not.toMatch(/\bleft\b|\bright\b/i);
    expect(switchMoment?.voiceScript).not.toMatch(/\bleft\b|\bright\b/i);
  });
});
