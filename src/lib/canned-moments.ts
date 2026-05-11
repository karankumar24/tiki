import {
  sceneLavolpianaArchitect,
  sceneHalfSpaceArchitect,
  scenePressBackpassArchitect,
  sceneCounterAttackArchitect,
  sceneSwitchArchitect,
} from "@/lib/few-shot-examples";
import type { TacticalMoment } from "@/types/moment";

/**
 * Demo moments for `/demo`, shown before API keys are wired.
 * Each one still passes the TacticalMoment schema.
 */
export const cannedDemoMoments: TacticalMoment[] = [
  sceneLavolpianaArchitect.expectedJson as TacticalMoment,
  scenePressBackpassArchitect.expectedJson as TacticalMoment,
  sceneHalfSpaceArchitect.expectedJson as TacticalMoment,
  sceneSwitchArchitect.expectedJson as TacticalMoment,
  sceneCounterAttackArchitect.expectedJson as TacticalMoment,
];
