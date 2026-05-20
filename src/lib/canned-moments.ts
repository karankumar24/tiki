import {
  sceneLavolpianaArchitect,
  sceneHalfSpaceArchitect,
  scenePressBackpassArchitect,
  sceneCounterAttackArchitect,
  sceneSwitchArchitect,
} from "@/lib/few-shot-examples";
import { TacticalMomentSchema } from "@/types/moment";

/**
 * Demo moments for `/demo`, shown before API keys are wired.
 * Each one still passes the TacticalMoment schema.
 */
export const cannedDemoMoments = TacticalMomentSchema.array().parse([
  sceneLavolpianaArchitect.expectedJson,
  scenePressBackpassArchitect.expectedJson,
  sceneHalfSpaceArchitect.expectedJson,
  sceneSwitchArchitect.expectedJson,
  sceneCounterAttackArchitect.expectedJson,
]);
