import { NextResponse } from "next/server";
import { generateObject } from "ai";
import {
  TacticalMomentSchema,
  VoicePersonaSchema,
} from "@/types/moment";
import { pickModel } from "@/lib/ai-gateway";
import { buildAskPrompt } from "@/lib/vision-prompts";
import { clientAddress, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { cleanTextField, hasMatchingImageSignature } from "@/lib/request-guards";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FRAME_BYTES = 2 * 1024 * 1024;
const MAX_Q = 280;
const ASK_LIMIT = 12;
const ASK_WINDOW_MS = 60_000;

export async function POST(req: Request): Promise<Response> {
  const limited = rateLimit(`ask:${clientAddress(req)}`, ASK_LIMIT, ASK_WINDOW_MS);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "too many ask requests" },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400 });
  }
  const frame = form.get("frame");
  const q = cleanTextField(form.get("question"), MAX_Q);
  if (!(frame instanceof Blob)) {
    return NextResponse.json({ error: "frame required" }, { status: 400 });
  }
  if (frame.size > MAX_FRAME_BYTES) {
    return NextResponse.json({ error: "frame too large" }, { status: 413 });
  }
  if (!q || q.length < 4) {
    return NextResponse.json({ error: "question 4..280 chars required" }, { status: 400 });
  }
  const personaParsed = VoicePersonaSchema.safeParse(form.get("voicePersona") ?? "architect");
  const voicePersona = personaParsed.success ? personaParsed.data : "architect";

  const prompt = buildAskPrompt({ question: q, voicePersona });
  const bytes = new Uint8Array(await frame.arrayBuffer());
  const mediaType = frame.type || "image/jpeg";
  if (!hasMatchingImageSignature(mediaType, bytes)) {
    return NextResponse.json({ error: "unsupported image frame" }, { status: 415 });
  }

  try {
    const result = await generateObject({
      // Keep ask-mode on Gemini Flash for the free/local path. Anthropic is
      // optional later, not required for the first working demo.
      model: pickModel("deep") as never,
      schema: TacticalMomentSchema,
      maxOutputTokens: 800,
      temperature: 0.25,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image", image: bytes, mediaType },
          ],
        },
      ],
    });
    return NextResponse.json(result.object);
  } catch {
    return NextResponse.json({ error: "ask failed" }, { status: 502 });
  }
}
