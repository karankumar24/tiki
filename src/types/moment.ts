import { z } from "zod";

export const PointSchema = z.object({
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
});

const OverlayColor = z.enum(["coral", "yellow", "blue", "green", "white"]);

export const ArrowSchema = z.object({
  kind: z.literal("arrow"),
  from: PointSchema,
  to: PointSchema,
  color: OverlayColor,
  label: z.string().min(1).max(40).optional(),
  curve: z.number().finite().min(-1).max(1).optional(),
});

export const ZoneSchema = z.object({
  kind: z.literal("zone"),
  polygon: z.array(PointSchema).min(3).max(12),
  color: OverlayColor,
  label: z.string().min(1).max(40).optional(),
  opacity: z.number().finite().min(0).max(1).optional(),
});

export const PlayerMarkerSchema = z.object({
  kind: z.literal("player"),
  position: PointSchema,
  team: z.enum(["home", "away"]),
  jersey: z.string().min(1).max(3).optional(),
  label: z.string().min(1).max(40).optional(),
});

export const OverlaySchema = z.discriminatedUnion("kind", [
  ArrowSchema,
  ZoneSchema,
  PlayerMarkerSchema,
]);

/**
 * Voice persona names — fictional, legal-safe per Sesame CSM ToS.
 * Never reference real people inside generated content.
 * See docs/risks/legal-tos.md and PATCHES.md Override 3.
 */
export const VoicePersonaSchema = z.enum(["architect", "poet", "firework"]);

export const TacticalMomentSchema = z.object({
  id: z.string().min(1).max(40),
  tMs: z.number().finite().nonnegative(),
  title: z.string().min(1).max(80),
  summary: z.string().min(1).max(400),
  overlays: z.array(OverlaySchema).max(3),
  voiceScript: z
    .string()
    .min(1)
    .max(280)
    .refine((s) => !/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(s), {
      message: "voiceScript must not contain emoji",
    }),
  voicePersona: VoicePersonaSchema,
  confidence: z.number().finite().min(0).max(1),
});

export const SkipSchema = z.object({ skip: z.literal(true) });

export const AnalyzeResponseSchema = z.union([TacticalMomentSchema, SkipSchema]);

export type Point = z.infer<typeof PointSchema>;
export type Arrow = z.infer<typeof ArrowSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type PlayerMarker = z.infer<typeof PlayerMarkerSchema>;
export type Overlay = z.infer<typeof OverlaySchema>;
export type VoicePersona = z.infer<typeof VoicePersonaSchema>;
export type TacticalMoment = z.infer<typeof TacticalMomentSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export function isArrow(v: unknown): v is Arrow {
  return ArrowSchema.safeParse(v).success;
}

export function isZone(v: unknown): v is Zone {
  return ZoneSchema.safeParse(v).success;
}

export function isPlayerMarker(v: unknown): v is PlayerMarker {
  return PlayerMarkerSchema.safeParse(v).success;
}

export function isOverlay(v: unknown): v is Overlay {
  return OverlaySchema.safeParse(v).success;
}

export function isTacticalMoment(v: unknown): v is TacticalMoment {
  return TacticalMomentSchema.safeParse(v).success;
}
