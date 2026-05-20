import { describe, it, expect } from "vitest";
import {
  isArrow,
  isZone,
  isPlayerMarker,
  isTacticalMoment,
  TacticalMomentSchema,
  type Arrow,
  type Zone,
  type PlayerMarker,
  type TacticalMoment,
} from "@/types/moment";

describe("type guards", () => {
  it("isArrow accepts a valid Arrow", () => {
    const a: Arrow = {
      kind: "arrow",
      from: { x: 0.2, y: 0.4 },
      to: { x: 0.4, y: 0.3 },
      color: "coral",
      label: "Midfield run",
    };
    expect(isArrow(a)).toBe(true);
  });

  it("isArrow rejects malformed", () => {
    expect(isArrow({ kind: "arrow" })).toBe(false);
    expect(isArrow(null)).toBe(false);
    expect(isArrow({ kind: "arrow", from: { x: 2, y: 0.5 }, to: { x: 0.1, y: 0.1 }, color: "coral" })).toBe(false); // x out of range
    expect(isArrow({ kind: "arrow", from: { x: 0.2, y: 0.4 }, to: { x: 0.4, y: 0.3 }, color: "pink" })).toBe(false); // unknown color
  });

  it("isZone accepts a valid Zone with >= 3 points", () => {
    const z: Zone = {
      kind: "zone",
      polygon: [
        { x: 0, y: 0 },
        { x: 0.2, y: 0 },
        { x: 0.2, y: 0.2 },
        { x: 0, y: 0.2 },
      ],
      color: "yellow",
      label: "half-space",
      opacity: 0.3,
    };
    expect(isZone(z)).toBe(true);
  });

  it("isZone rejects polygon with < 3 points", () => {
    expect(
      isZone({
        kind: "zone",
        polygon: [{ x: 0, y: 0 }, { x: 0.2, y: 0.2 }],
        color: "yellow",
      }),
    ).toBe(false);
  });

  it("isPlayerMarker accepts a valid PlayerMarker", () => {
    const p: PlayerMarker = {
      kind: "player",
      position: { x: 0.5, y: 0.5 },
      team: "home",
      jersey: "8",
    };
    expect(isPlayerMarker(p)).toBe(true);
  });

  it("isTacticalMoment validates a complete moment", () => {
    const m: TacticalMoment = {
      id: "m_abc12345",
      tMs: 12340,
      title: "The eight ghosts in",
      summary: "Lamine drags the fullback wide; the half-space opens behind.",
      overlays: [
        {
          kind: "arrow",
          from: { x: 0.3, y: 0.5 },
          to: { x: 0.5, y: 0.4 },
          color: "coral",
          label: "Midfielder",
        },
      ],
      voiceScript: "Watch the eight occupy the half-space here.",
      voicePersona: "architect",
      confidence: 0.82,
    };
    expect(isTacticalMoment(m)).toBe(true);
  });

  it("isTacticalMoment rejects > 3 overlays", () => {
    const overlays = Array.from({ length: 4 }).map<Arrow>(() => ({
      kind: "arrow",
      from: { x: 0.1, y: 0.1 },
      to: { x: 0.2, y: 0.2 },
      color: "coral",
    }));
    expect(
      isTacticalMoment({
        id: "m_x",
        tMs: 0,
        title: "x",
        summary: "y",
        overlays,
        voiceScript: "z",
        voicePersona: "architect",
        confidence: 0.7,
      }),
    ).toBe(false);
  });

  it("voicePersona enum is locked to architect | poet | firework (legal rebrand)", () => {
    expect(
      isTacticalMoment({
        id: "m",
        tMs: 0,
        title: "t",
        summary: "s",
        overlays: [],
        voiceScript: "v",
        voicePersona: "unknown-persona" as unknown as TacticalMoment["voicePersona"],
        confidence: 0.7,
      }),
    ).toBe(false);
  });

  it("TacticalMomentSchema.parse round-trips a valid object", () => {
    const m = {
      id: "m_xyz",
      tMs: 1000,
      title: "Press trigger",
      summary: "Back-pass under pressure invites the press.",
      overlays: [
        {
          kind: "zone" as const,
          polygon: [
            { x: 0.2, y: 0.4 },
            { x: 0.5, y: 0.4 },
            { x: 0.5, y: 0.7 },
            { x: 0.2, y: 0.7 },
          ],
          color: "coral" as const,
          label: "press zone",
          opacity: 0.3,
        },
      ],
      voiceScript: "The trigger is the back-pass.",
      voicePersona: "architect" as const,
      confidence: 0.78,
    };
    const parsed = TacticalMomentSchema.parse(m);
    expect(parsed.id).toBe("m_xyz");
    expect(parsed.overlays).toHaveLength(1);
  });

  it("rejects non-finite numeric fields", () => {
    expect(() =>
      TacticalMomentSchema.parse({
        id: "m_inf",
        tMs: Number.POSITIVE_INFINITY,
        title: "x",
        summary: "y",
        overlays: [],
        voiceScript: "z",
        voicePersona: "architect",
        confidence: 0.7,
      }),
    ).toThrow();

    expect(isArrow({
      kind: "arrow",
      from: { x: Number.NaN, y: 0.4 },
      to: { x: 0.4, y: 0.3 },
      color: "coral",
    })).toBe(false);

    expect(isArrow({
      kind: "arrow",
      from: { x: 0.2, y: 0.4 },
      to: { x: 0.4, y: 0.3 },
      color: "coral",
      curve: Number.NEGATIVE_INFINITY,
    })).toBe(false);

    expect(isZone({
      kind: "zone",
      polygon: [
        { x: 0, y: 0 },
        { x: 0.2, y: 0 },
        { x: 0.2, y: 0.2 },
      ],
      color: "yellow",
      opacity: Number.POSITIVE_INFINITY,
    })).toBe(false);

    expect(isTacticalMoment({
      id: "m_confidence",
      tMs: 0,
      title: "x",
      summary: "y",
      overlays: [],
      voiceScript: "z",
      voicePersona: "architect",
      confidence: Number.NaN,
    })).toBe(false);
  });
});
