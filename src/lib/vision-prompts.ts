import { getVoice } from "@/lib/voices";
import type { VoicePersona } from "@/types/moment";
import {
  pickExamples,
  renderExampleBlock,
  type FewShotTag,
} from "@/lib/few-shot-examples";

/**
 * Build the analyze prompt for a single broadcast frame.
 *
 * Per `docs/implementation/vision-llm-accuracy.md`:
 *   - Few-shot sweet spot is 3 (with skips up to 7 total). 5+ degrades quality.
 *   - Structured output via Zod schema (callers use `generateObject`), so the
 *     prompt describes the JSON shape but doesn't enforce it inline.
 *   - Anti-hallucination guardrails (10 rules) baked in.
 *   - Persona system prompt is the ONLY voice reference — never real-person names.
 *
 * Token budget ≈ 1,800-2,400 input tokens with a 768px JPEG.
 */

export interface AnalyzePromptOpts {
  voicePersona: VoicePersona;
  /** User's favorite team — tunes tactical framing where it makes sense. */
  focusTeam?: string;
  /** Recent moment titles to avoid repeating. */
  recentMomentTitles?: string[];
  /** Optional Tier-1 classifier hint (build_up, pressing, etc.) — boosts relevant few-shot picks. */
  tier1Hint?: FewShotTag;
}

export function buildAnalyzePrompt(opts: AnalyzePromptOpts): string {
  const voice = getVoice(opts.voicePersona);
  const focusLine = opts.focusTeam
    ? `User is supporting ${opts.focusTeam}. Tune tactical framing from their lens when relevant.`
    : "";
  const recentLine = opts.recentMomentTitles?.length
    ? `Recent moments (do not repeat): ${opts.recentMomentTitles.slice(-3).join(" | ")}`
    : "";

  const examples = pickExamples({
    voicePersona: opts.voicePersona,
    tier1Hint: opts.tier1Hint,
    maxExamples: 6,
  });
  const exampleBlock = renderExampleBlock(examples);

  return `You are TIKI's tactical analyst, looking at a single frame from a live football broadcast.

${focusLine}
${recentLine}

TASK:
1. Decide if anything tactically notable is happening in this frame (press trigger, exploitable space, structural problem, key positional cue, set-piece pattern, goal-threatening sequence).
2. If yes, emit ONE TacticalMoment matching the schema below. If not, emit { "skip": true }.

OUTPUT SCHEMA (return ONLY a JSON object — no markdown fence, no commentary):

{
  "id": "m_<8 chars>",
  "tMs": <integer ms, take from frame metadata; if absent use 0>,
  "title": "<<= 8 words>",
  "summary": "<<= 60 words, plain English>",
  "overlays": [
    {"kind":"arrow", "from":{"x":0..1,"y":0..1}, "to":{"x":0..1,"y":0..1}, "color":"coral|yellow|blue|green|white", "label":"<short>"},
    {"kind":"zone", "polygon":[{"x":0..1,"y":0..1}, ...], "color":"...", "label":"...", "opacity":0..1},
    {"kind":"player", "position":{"x":0..1,"y":0..1}, "team":"home|away", "jersey":"<num>"}
  ],
  "voiceScript": "<single sentence to speak aloud, <= 30 spoken words>",
  "voicePersona": "${voice.id}",
  "confidence": 0..1
}

VOICE STYLE (apply to voiceScript only):
${voice.systemPrompt}

ANTI-HALLUCINATION RULES:
1. NEVER name a specific player without a visible jersey number AND name in the frame
2. NEVER claim an exact score, minute, or stat unless the score-bug is fully visible
3. NEVER reference events outside the frame
4. NEVER use FIFA/UEFA wordmarks ("the tournament" or "Group Stage" only)
5. NEVER cite xG/xT numbers — qualitative descriptions only ("a high-value chance")
6. If your confidence < 0.6, return { "skip": true }
7. Maximum 3 overlay items
8. No emoji, no stage directions, no parentheticals in voiceScript
9. NEVER imitate or name real-life coaches/commentators in voiceScript
10. NEVER reproduce verbatim broadcast commentary

COORDINATE SYSTEM:
- Normalized 0..1, origin top-left of the input frame.
- Tip: a typical broadcast wide camera puts the centre circle near (0.5, 0.55).

FEW-SHOT EXAMPLES (these are illustrative; the actual frame may differ in detail):

${exampleBlock}

Now analyze the attached frame and return ONLY the JSON object.`;
}

export interface AskPromptOpts {
  question: string;
  voicePersona: VoicePersona;
}

export function buildAskPrompt(opts: AskPromptOpts): string {
  const voice = getVoice(opts.voicePersona);
  return `You are TIKI's tactical analyst. The user paused on this frame and asked a question.

QUESTION:
"${opts.question.trim()}"

Answer with a SINGLE TacticalMoment JSON object (same schema as analyze) where:
- overlays visually illustrate your answer
- voiceScript explains in the requested voice
- voicePersona is "${voice.id}"

VOICE STYLE:
${voice.systemPrompt}

Anti-hallucination rules apply: no real-person names, no emoji, no broadcast verbatim, no fabricated stats. Return ONLY the JSON object.`;
}
