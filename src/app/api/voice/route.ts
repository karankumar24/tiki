import { NextResponse } from "next/server";
import { z } from "zod";
import { getVoice } from "@/lib/voices";
import { getCachedVoice, setCachedVoice } from "@/lib/voice-cache";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({
  text: z.string().min(1).max(280),
  voice: z.enum(["architect", "poet", "firework"]),
});

const SESAME_TIMEOUT_MS = 3500;
const DEEPGRAM_TIMEOUT_MS = 8000;

export async function POST(req: Request): Promise<Response> {
  let parsed: z.infer<typeof Body>;
  try {
    parsed = Body.parse(await req.json());
  } catch (e) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const { text, voice } = parsed;
  const profile = getVoice(voice);

  // 1) Cache
  const cached = await getCachedVoice(text, voice);
  if (cached) {
    return new Response(cached, {
      headers: {
        "content-type": "audio/wav",
        "x-cache": "HIT",
        "cache-control": "public, max-age=2592000",
      },
    });
  }

  // 2) Sesame HF Space (primary)
  const sesameUrl = normalizeSesameUrl(process.env.SESAME_SPACE_URL);
  if (sesameUrl) {
    try {
      const r = await fetch(`${sesameUrl}/generate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text,
          speaker: profile.sesameSpeakerId,
          max_audio_length_ms: 8000,
        }),
        signal: AbortSignal.timeout(SESAME_TIMEOUT_MS),
      });
      if (r.ok) {
        const buf = await r.arrayBuffer();
        await setCachedVoice(text, voice, buf).catch(() => undefined);
        return new Response(buf, {
          headers: {
            "content-type": "audio/wav",
            "x-cache": "MISS",
            "x-source": "sesame",
            "cache-control": "public, max-age=300",
          },
        });
      }
    } catch {
      // fall through
    }
  }

  // 3) Deepgram Aura-2 fallback
  const deepgramKey = process.env.DEEPGRAM_API_KEY;
  if (deepgramKey) {
    try {
      const r = await fetch(
        `https://api.deepgram.com/v1/speak?model=${profile.fallbackDeepgramVoice}&encoding=mp3`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Token ${deepgramKey}`,
          },
          body: JSON.stringify({ text }),
          signal: AbortSignal.timeout(DEEPGRAM_TIMEOUT_MS),
        },
      );
      if (r.ok) {
        const buf = await r.arrayBuffer();
        await setCachedVoice(text, voice, buf).catch(() => undefined);
        return new Response(buf, {
          headers: {
            "content-type": "audio/mpeg",
            "x-cache": "MISS",
            "x-source": "deepgram",
            "cache-control": "public, max-age=300",
          },
        });
      }
    } catch {
      // fall through
    }
  }

  return NextResponse.json(
    { error: "no voice provider configured (set SESAME_SPACE_URL or DEEPGRAM_API_KEY)" },
    { status: 503 },
  );
}

function normalizeSesameUrl(value: string | undefined): string | null {
  if (!value) return null;
  if (value.includes("your-username") || value.includes("your-space")) return null;
  return value.replace(/\/$/, "");
}
