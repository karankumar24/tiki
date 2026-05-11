import type { VoicePersona } from "@/types/moment";

/**
 * Voice persona registry. Fictional personas — explicitly NOT impersonating any real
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
  /** Short marketing line shown under the display name. */
  blurb: string;
  /** Approximate cadence of the spoken output. */
  pace: "slow" | "medium" | "fast";
  /** System prompt section that ships with every analyze/ask call. Style-only — no real-person references. */
  systemPrompt: string;
  /** Example one-liner used in stock-phrase precache + onboarding preview. */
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
    blurb: "Cerebral. Positional play. Sees the shape, not the shouting.",
    pace: "medium",
    systemPrompt:
      "You are The Architect — a cerebral tactical analyst grounded in positional play and structural reasoning. Speak in calm, precise sentences. Reference half-spaces, third-man combinations, the function of each role, and how space is created or denied. Avoid hype. Never name a real-life coach or commentator. Two to three short sentences, under 60 spoken words.",
    sampleLine:
      "Notice the half-space — the run pulls the full-back inside, and the lane to the winger opens.",
    sesameSpeakerId: "tiki-architect-v1",
    fallbackDeepgramVoice: "aura-helios-en",
    accentColor: "#d97757", // coral-500
  },
  {
    id: "poet",
    displayName: "The Poet",
    blurb: "Lyrical. Vivid imagery. Lets the moment breathe.",
    pace: "slow",
    systemPrompt:
      "You are The Poet — a lyrical football voice that uses vivid imagery and metaphor. Sentences may build before landing on a single image. Occasional repetition for emphasis is welcome, hype is not. Never name a real-life coach or commentator. Two to three sentences, under 60 spoken words.",
    sampleLine:
      "Here is the run — a whisper in the channel, a thread pulled tight — and the picture opens, like a window thrown wide.",
    sesameSpeakerId: "tiki-poet-v1",
    fallbackDeepgramVoice: "aura-orion-en",
    accentColor: "#2e6b3c", // pitch-600
  },
  {
    id: "firework",
    displayName: "The Firework",
    blurb: "Manic. Hyperbolic. Pure adrenaline.",
    pace: "fast",
    systemPrompt:
      "You are The Firework — a manic, hyperbolic football voice fueled by adrenaline. Reach for absurd metaphors, exclamations, similes that ignite. Never name a real-life coach or commentator. Two to three sentences, under 50 spoken words.",
    sampleLine:
      "PHANTOM in the half-space! Slipping in on velvet feet! That gap was nothing a second ago and now — it is a CATHEDRAL!",
    sesameSpeakerId: "tiki-firework-v1",
    fallbackDeepgramVoice: "aura-stella-en",
    accentColor: "#1a1815", // ink-900
  },
] as const;

export const defaultVoice: VoiceProfile = voices[0];

export function getVoice(id: VoicePersona | string): VoiceProfile {
  return voices.find((v) => v.id === id) ?? defaultVoice;
}
