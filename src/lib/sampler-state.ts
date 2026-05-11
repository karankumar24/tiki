/**
 * Adaptive sampler state machine — drives the smart-sampler frame interval per
 * docs/implementation/smart-sampler.md.
 *
 * Two-state design for v1 (BURST state deferred to v2):
 *
 *   IDLE      → 0.25 fps  (default)
 *   ACTIVE    → 2.00 fps  (after scene-change detected)
 *
 * Scene-change is decided upstream (dHash hamming > threshold OR histogram-diff
 * spike) and reported via `onFrame({ sceneChanged })`. After N consecutive
 * non-novel frames, the machine decays back to IDLE.
 */

export const SamplerState = {
  IDLE: "IDLE",
  ACTIVE: "ACTIVE",
} as const;
export type SamplerState = (typeof SamplerState)[keyof typeof SamplerState];

export interface SamplerOpts {
  /** Frames per second while IDLE. Default 0.25 (one every 4 s). */
  idleFps?: number;
  /** Frames per second while ACTIVE. Default 2 (one every 500 ms). */
  activeFps?: number;
  /** Consecutive non-novel frames to decay ACTIVE → IDLE. Default 4. */
  activeDecayFrames?: number;
}

export interface SamplerStats {
  framesSeen: number;
  sceneChanges: number;
  transitionsToActive: number;
  transitionsToIdle: number;
}

export interface SamplerMachine {
  readonly state: SamplerState;
  intervalMs(): number;
  onFrame(input: { sceneChanged: boolean }): void;
  reset(): void;
  stats(): Readonly<SamplerStats>;
}

export function createSamplerStateMachine(opts: SamplerOpts = {}): SamplerMachine {
  const idleFps = opts.idleFps ?? 0.25;
  const activeFps = opts.activeFps ?? 2;
  const decay = opts.activeDecayFrames ?? 4;

  let state: SamplerState = SamplerState.IDLE;
  let nonNovel = 0;
  const counters: SamplerStats = {
    framesSeen: 0,
    sceneChanges: 0,
    transitionsToActive: 0,
    transitionsToIdle: 0,
  };

  const m: SamplerMachine = {
    get state() {
      return state;
    },
    intervalMs() {
      const fps = state === SamplerState.ACTIVE ? activeFps : idleFps;
      return Math.max(50, Math.round(1000 / fps));
    },
    onFrame({ sceneChanged }) {
      counters.framesSeen++;
      if (sceneChanged) {
        counters.sceneChanges++;
        nonNovel = 0;
        if (state !== SamplerState.ACTIVE) {
          state = SamplerState.ACTIVE;
          counters.transitionsToActive++;
        }
        return;
      }
      if (state === SamplerState.ACTIVE) {
        nonNovel++;
        if (nonNovel >= decay) {
          state = SamplerState.IDLE;
          nonNovel = 0;
          counters.transitionsToIdle++;
        }
      }
    },
    reset() {
      state = SamplerState.IDLE;
      nonNovel = 0;
      counters.framesSeen = 0;
      counters.sceneChanges = 0;
      counters.transitionsToActive = 0;
      counters.transitionsToIdle = 0;
    },
    stats() {
      return { ...counters };
    },
  };
  return m;
}
