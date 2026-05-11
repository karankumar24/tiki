import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Tiny diagnostic — reports which provider keys are wired so the client can
 * show a non-blocking banner if analyze will silently no-op. Never leak the
 * key value, only the boolean.
 */
export async function GET(): Promise<Response> {
  const has = (k: string) => Boolean(process.env[k] && process.env[k] !== "");
  return NextResponse.json({
    ok: true,
    providers: {
      google: has("GOOGLE_GENERATIVE_AI_API_KEY"),
      anthropic: has("ANTHROPIC_API_KEY"),
      groq: has("GROQ_API_KEY"),
      cerebras: has("CEREBRAS_API_KEY"),
      sesame: has("SESAME_SPACE_URL"),
      deepgram: has("DEEPGRAM_API_KEY"),
      upstash: has("UPSTASH_REDIS_REST_URL") && has("UPSTASH_REDIS_REST_TOKEN"),
    },
  });
}
