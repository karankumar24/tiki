import { describe, it, expect } from "vitest";
import { SamplerState, createSamplerStateMachine } from "@/lib/sampler-state";

describe("sampler state machine", () => {
  it("starts in IDLE with idle fps", () => {
    const sm = createSamplerStateMachine();
    expect(sm.state).toBe(SamplerState.IDLE);
    expect(sm.intervalMs()).toBe(4000); // 0.25 fps
  });

  it("transitions IDLE → ACTIVE on scene change", () => {
    const sm = createSamplerStateMachine();
    sm.onFrame({ sceneChanged: true });
    expect(sm.state).toBe(SamplerState.ACTIVE);
    expect(sm.intervalMs()).toBe(500); // 2 fps
  });

  it("ACTIVE → IDLE after N consecutive non-novel frames", () => {
    const sm = createSamplerStateMachine({ activeDecayFrames: 3 });
    sm.onFrame({ sceneChanged: true });
    expect(sm.state).toBe(SamplerState.ACTIVE);
    sm.onFrame({ sceneChanged: false });
    sm.onFrame({ sceneChanged: false });
    expect(sm.state).toBe(SamplerState.ACTIVE);
    sm.onFrame({ sceneChanged: false });
    expect(sm.state).toBe(SamplerState.IDLE);
  });

  it("scene-change resets decay counter", () => {
    const sm = createSamplerStateMachine({ activeDecayFrames: 3 });
    sm.onFrame({ sceneChanged: true });
    sm.onFrame({ sceneChanged: false });
    sm.onFrame({ sceneChanged: false });
    sm.onFrame({ sceneChanged: true }); // reset
    sm.onFrame({ sceneChanged: false });
    expect(sm.state).toBe(SamplerState.ACTIVE);
  });

  it("respects custom fps targets", () => {
    const sm = createSamplerStateMachine({ idleFps: 0.5, activeFps: 4 });
    expect(sm.intervalMs()).toBe(2000);
    sm.onFrame({ sceneChanged: true });
    expect(sm.intervalMs()).toBe(250);
  });

  it("stats() exposes counters", () => {
    const sm = createSamplerStateMachine();
    sm.onFrame({ sceneChanged: true });
    sm.onFrame({ sceneChanged: false });
    const s = sm.stats();
    expect(s.framesSeen).toBe(2);
    expect(s.sceneChanges).toBe(1);
  });
});
