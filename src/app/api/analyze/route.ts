import { NextResponse } from "next/server";
import { generateObject } from "ai";
import {
  TacticalMomentSchema,
  AnalyzeResponseSchema,
  VoicePersonaSchema,
  type AnalyzeResponse,
} from "@/types/moment";
import { pickModel } from "@/lib/ai-gateway";
import { buildAnalyzePrompt } from "@/lib/vision-prompts";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FRAME_BYTES = 2 * 1024 * 1024; // 2 MB cap per vision-llm-accuracy dossier

export async function POST(req: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400 });
  }

  const frame = form.get("frame");
  if (!(frame instanceof Blob)) {
    return NextResponse.json({ error: "frame (image blob) is required" }, { status: 400 });
  }
  if (frame.size > MAX_FRAME_BYTES) {
    return NextResponse.json({ error: `frame exceeds ${MAX_FRAME_BYTES} bytes` }, { status: 413 });
  }

  const tMsRaw = form.get("tMs");
  const tMs = typeof tMsRaw === "string" ? Math.max(0, Number(tMsRaw) || 0) : 0;

  const personaParsed = VoicePersonaSchema.safeParse(form.get("voicePersona") ?? "architect");
  const voicePersona = personaParsed.success ? personaParsed.data : "architect";

  const focusTeam = (() => {
    const v = form.get("focusTeam");
    return typeof v === "string" && v.length > 0 && v.length <= 40 ? v : undefined;
  })();

  const prompt = buildAnalyzePrompt({ voicePersona, focusTeam });
  const bytes = new Uint8Array(await frame.arrayBuffer());
  const mediaType = (frame.type && frame.type.startsWith("image/")) ? frame.type : "image/jpeg";

  try {
    const result = await generateObject({
      model: pickModel("deep") as never,
      schema: AnalyzeResponseSchema,
      maxOutputTokens: 600,
      temperature: 0.2,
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

    const obj = result.object as AnalyzeResponse;
    if ("skip" in obj) {
      return NextResponse.json({ skip: true });
    }
    const moment = TacticalMomentSchema.parse({ ...obj, tMs });
    return NextResponse.json(moment);
  } catch (err) {
    const e = err as Error;
    // Soft-fail: treat as skip so the client doesn't hammer the route on bad frames.
    return NextResponse.json(
      { skip: true, error: e.message ?? "analyze failed" },
      { status: 200 },
    );
  }
}
