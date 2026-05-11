import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Model routing for TIKI. See docs/implementation/ai-gateway-routing.md and
 * docs/implementation/vision-llm-accuracy.md.
 *
 * Locked ladder (May 2026):
 *   - Tier 1 (screen):       Groq Llama 4 Scout vision (1K RPD, 447 t/s, JSON mode, 33 MP image cap)
 *   - Tier 2 (deep):         Gemini 2.5 Flash vision (250 RPD free, 206 t/s)
 *   - Tier 2 spillover:      Gemini 2.5 Flash-Lite (1K RPD)
 *   - Tier 3 (hard):         Claude Opus 4.7 vision (pause-and-ask only — too slow live, 17.8s p50)
 *   - Voice script:          Groq Llama 3.3-70B (text)
 *   - Post-vision text:      Cerebras Qwen3-235B (no vision in May 2026)
 *
 * Why not Gemini 2.5 Pro by default: Google slashed free RPD 80% Dec 2025 (500 → 100).
 * Flash (250 RPD) is the new daily-driver.
 */

export const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "",
});

export const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
});

export const groq = createOpenAICompatible({
  name: "groq",
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY ?? "",
});

export const cerebras = createOpenAICompatible({
  name: "cerebras",
  baseURL: "https://api.cerebras.ai/v1",
  apiKey: process.env.CEREBRAS_API_KEY ?? "",
});

export type TaskTier = "screen" | "deep" | "spillover" | "hard" | "voice-script" | "text-post";

export function pickModel(tier: TaskTier) {
  switch (tier) {
    case "screen":
      return groq("meta-llama/llama-4-scout-17b-16e-instruct");
    case "deep":
      return google("gemini-2.5-flash");
    case "spillover":
      return google("gemini-2.5-flash-lite");
    case "hard":
      return anthropic("claude-opus-4-7");
    case "voice-script":
      return groq("llama-3.3-70b-versatile");
    case "text-post":
      return cerebras("qwen-3-235b-instruct");
  }
}

/**
 * Gateway fallback config for AI SDK 6 `providerOptions.gateway.models[]`.
 * Order matters: cheapest+fastest first, escalate on error.
 *
 * NOTE: per `ai-sdk-6-patterns.md`, only used when the call goes through the
 * AI Gateway route. Direct provider calls (BYOK) skip this.
 */
export function gatewayFallback(tier: TaskTier): string[] {
  switch (tier) {
    case "deep":
      return ["google/gemini-2.5-flash", "google/gemini-2.5-flash-lite", "groq/llama-4-scout-17b-16e-instruct"];
    case "hard":
      return ["anthropic/claude-opus-4-7", "google/gemini-2.5-pro", "google/gemini-2.5-flash"];
    case "screen":
      return ["groq/llama-4-scout-17b-16e-instruct", "google/gemini-2.5-flash-lite"];
    default:
      return [];
  }
}
