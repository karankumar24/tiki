import {
  sceneLavolpianaArchitect,
  sceneHalfSpaceArchitect,
  scenePressBackpassArchitect,
  sceneCounterAttackArchitect,
  sceneSwitchArchitect,
} from "@/lib/few-shot-examples";
import type { TacticalMoment } from "@/types/moment";

/**
 * Demo moments served at `/watch?demo=1` so the AR overlay works
 * even before API keys are wired. Each is a real few-shot example, schema-validated.
 */
export const cannedDemoMoments: TacticalMoment[] = [
  sceneLavolpianaArchitect.expectedJson as TacticalMoment,
  scenePressBackpassArchitect.expectedJson as TacticalMoment,
  sceneHalfSpaceArchitect.expectedJson as TacticalMoment,
  sceneSwitchArchitect.expectedJson as TacticalMoment,
  sceneCounterAttackArchitect.expectedJson as TacticalMoment,
];
