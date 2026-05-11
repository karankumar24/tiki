import type { VoicePersona } from "@/types/moment";

/**
 * Voice mode registry. These voices are fictional and do not impersonate real
 * commentator. Sesame CSM AUP bans cloning identifiable real persons; right-of-publicity
 * statutes (e.g. California §3344 amended Oct 2024) cover digital replicas.
 *
 * See docs/risks/legal-tos.md and PATCHES.md Override 3.
 */
export interface VoiceProfile {
  /** Stable identifier used in API payloads and cache keys. */
  id: VoicePersona;
  /** Display label in the UI picker. */
  displayName: string;
  /** Short line shown under the display name. */
  blurb: string;
  /** Approximate cadence of the spoken output. */
  pace: "slow" | "medium" | "fast";
  /** Style prompt sent with analyze and ask calls. It must not reference real people. */
  systemPrompt: string;
  /** Example line used for previews and cache warmup. */
  sampleLine: string;
  /** Sesame CSM speaker ID (mapped to the conditioning reference clip in our HF Space). */
  sesameSpeakerId: string;
  /** Deepgram Aura-2 voice for the fallback TTS path when Sesame is cold/over quota. */
  fallbackDeepgramVoice: `aura-${string}`;
  /** Hex token for waveform + persona-card accent in the UI. Aligns with brand palette. */
  accentColor: `#${string}`;
}

export const voices: readonly VoiceProfile[] = [
  {
    id: "architect",
    displayName: "The Architect",
    blurb: "Calm shape analysis. Sees the space before the pass.",
    pace: "medium",
    systemPrompt:
      "You are The Architect. Speak calmly and explain the shape of the play. Mention space, passing lanes, support runs, and defensive gaps when they are visible. Avoid hype. Never name a real coach or commentator. Use two or three short sentences under 60 spoken words.",
    sampleLine:
      "Watch the gap inside the full-back. The run pulls him narrow, and the lane to the winger opens.",
    sesameSpeakerId: "tiki-architect-v1",
    fallbackDeepgramVoice: "aura-helios-en",
    accentColor: "#d97757", // coral-500
  },
  {
    id: "poet",
    displayName: "The Poet",
    blurb: "Slower, more visual commentary.",
    pace: "slow",
    systemPrompt:
      "You are The Poet. Use clear images and let the moment breathe. Keep the line natural and avoid purple prose. Never name a real coach or commentator. Use two or three sentences under 60 spoken words.",
    sampleLine:
      "The run starts quietly in the channel. One defender follows, and the picture opens behind him.",
    sesameSpeakerId: "tiki-poet-v1",
    fallbackDeepgramVoice: "aura-orion-en",
    accentColor: "#2e6b3c", // pitch-600
  },
  {
    id: "firework",
    displayName: "The Firework",
    blurb: "Fast, loud match reactions.",
    pace: "fast",
    systemPrompt:
      "You are The Firework. Speak fast and with energy, but keep the explanation useful. Avoid empty hype. Never name a real coach or commentator. Use two or three sentences under 50 spoken words.",
    sampleLine:
      "He ghosts into the gap. One touch and the whole back line has to turn.",
    sesameSpeakerId: "tiki-firework-v1",
    fallbackDeepgramVoice: "aura-stella-en",
    accentColor: "#1a1815", // ink-900
  },
] as const;

export const defaultVoice: VoiceProfile = voices[0];

export function getVoice(id: VoicePersona | string): VoiceProfile {
  return voices.find((v) => v.id === id) ?? defaultVoice;
}
