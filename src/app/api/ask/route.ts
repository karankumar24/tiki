import { NextResponse } from "next/server";
import { generateObject } from "ai";
import {
  TacticalMomentSchema,
  VoicePersonaSchema,
} from "@/types/moment";
import { pickModel } from "@/lib/ai-gateway";
import { buildAskPrompt } from "@/lib/vision-prompts";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FRAME_BYTES = 2 * 1024 * 1024;
const MAX_Q = 280;

export async function POST(req: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400 });
  }
  const frame = form.get("frame");
  const q = (form.get("question") ?? "") as string;
  if (!(frame instanceof Blob)) {
    return NextResponse.json({ error: "frame required" }, { status: 400 });
  }
  if (frame.size > MAX_FRAME_BYTES) {
    return NextResponse.json({ error: "frame too large" }, { status: 413 });
  }
  if (!q || q.length < 4 || q.length > MAX_Q) {
    return NextResponse.json({ error: "question 4..280 chars required" }, { status: 400 });
  }
  const personaParsed = VoicePersonaSchema.safeParse(form.get("voicePersona") ?? "architect");
  const voicePersona = personaParsed.success ? personaParsed.data : "architect";

  const prompt = buildAskPrompt({ question: q.trim(), voicePersona });
  const bytes = new Uint8Array(await frame.arrayBuffer());
  const mediaType = (frame.type && frame.type.startsWith("image/")) ? frame.type : "image/jpeg";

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
  } catch (err) {
    const e = err as Error;
    return NextResponse.json({ error: e.message ?? "ask failed" }, { status: 502 });
  }
}
