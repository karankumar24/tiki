/**
 * Few-shot example library for TIKI's buildAnalyzePrompt().
 *
 * 15 tactical scenes + 3 skip scenes, hand-curated to cover the breadth of the
 * tactical-event taxonomy in `docs/prompts/football-tactics-library.md`.
 *
 * Each example provides:
 *   - description: a 1-2 sentence prose hint of what's visible in the frame.
 *   - expectedJson: a schema-compliant TacticalMoment JSON object (or { skip: true }).
 *   - persona: the voice persona this example demonstrates (architect | poet | firework | "skip").
 *   - tags: tactical-event-taxonomy tags for dynamic example selection (e.g. by Tier-1
 *           classifier hints).
 *
 * Usage in `src/lib/vision-prompts.ts`:
 *
 *   import { fewShotExamples, pickExamples } from "@/lib/few-shot-examples";
 *
 *   const examples = pickExamples({
 *     voicePersona: "architect",
 *     tier1Hint: "build_up", // optional, from upstream classifier
 *     maxExamples: 5,
 *   });
 *   const exampleBlock = examples
 *     .map((e, i) => `[EXAMPLE ${i + 1}]\nFrame: ${e.description}\nOutput:\n${JSON.stringify(e.expectedJson, null, 2)}`)
 *     .join("\n\n");
 *
 * Token budget guidance: ~5 examples ≈ 1,600-2,200 input tokens. Keep skips always.
 */

export type FewShotPersona = "architect" | "poet" | "firework" | "skip";

export type FewShotTag =
  | "build_up"
  | "pressing"
  | "spatial"
  | "defensive"
  | "transition"
  | "set_piece"
  | "role"
  | "skip";

export interface FewShotExample {
  /** Short stable identifier — also used to dedupe. */
  id: string;
  /** 1-2 sentence prose description of what's visible in the frame. */
  description: string;
  /** Schema-compliant TacticalMoment JSON, or { skip: true }. */
  expectedJson: Record<string, unknown>;
  /** Voice persona this example demonstrates. */
  persona: FewShotPersona;
  /** Taxonomy tags for dynamic selection by Tier 1 classifier. */
  tags: FewShotTag[];
}

// ---------------------------------------------------------------------------
// Scene 1 — Lavolpiana split (build-up)
// ---------------------------------------------------------------------------

export const sceneLavolpianaArchitect: FewShotExample = {
  id: "m_lavolpiana1",
  description:
    "Wide camera, build-up. Goalkeeper steps to the edge of his six-yard box; both centre-backs split very wide to the touchlines; the defensive midfielder has dropped between them to form a temporary back three. Both full-backs have advanced 30m up the pitch.",
  expectedJson: {
    id: "m_lavolpiana1",
    tMs: 0,
    title: "Pivot drops into the back line",
    summary:
      "The holding midfielder drops between the centre-backs, turning the build-up into a back three. The full-backs move higher, so the team can invite pressure and pass through it.",
    overlays: [
      // Coords rotated 90° CW from original vertical-pitch authoring to match the
      // horizontal broadcast pitch on /demo. (x,y) → (1-y, x).
      {
        kind: "zone",
        polygon: [
          { x: 0.38, y: 0.18 },
          { x: 0.45, y: 0.5 },
          { x: 0.38, y: 0.82 },
          { x: 0.22, y: 0.82 },
          { x: 0.22, y: 0.18 },
        ],
        color: "blue",
        label: "Back 3 in possession",
        opacity: 0.35,
      },
      {
        kind: "arrow",
        from: { x: 0.6, y: 0.5 },
        to: { x: 0.42, y: 0.5 },
        color: "yellow",
        label: "6 drops in",
      },
    ],
    voiceScript:
      "The six drops between the centre-backs. That gives them three at the back and a cleaner first pass.",
    voicePersona: "architect",
    confidence: 0.84,
  },
  persona: "architect",
  tags: ["build_up"],
};

// ---------------------------------------------------------------------------
// Scene 2 — Third-man combination setup
// ---------------------------------------------------------------------------

export const sceneThirdManArchitect: FewShotExample = {
  id: "m_thirdman1",
  description:
    "Tight camera in middle third. Centre-back A has played forward to a midfielder B with his back to goal; a third midfielder C is already sprinting forward in the half-space, anticipating the lay-off. B's marker has stepped onto B, vacating the lane C is running into.",
  expectedJson: {
    id: "m_thirdman1",
    tMs: 0,
    title: "Third man — the run before the pass",
    summary:
      "Centre-back plays into the back-to-goal midfielder. A third teammate is already sprinting through the half-space anticipating the lay-off. The pass before the pass is the one that counts.",
    overlays: [
      {
        kind: "arrow",
        from: { x: 0.32, y: 0.74 },
        to: { x: 0.52, y: 0.55 },
        color: "blue",
        label: "1st pass",
      },
      {
        kind: "arrow",
        from: { x: 0.52, y: 0.55 },
        to: { x: 0.66, y: 0.42 },
        color: "yellow",
        label: "lay-off",
      },
      {
        kind: "arrow",
        from: { x: 0.78, y: 0.62 },
        to: { x: 0.66, y: 0.42 },
        color: "coral",
        label: "3rd man run",
      },
    ],
    voiceScript:
      "The third man, eh? The third man. The pass before the pass — that's the one that counts.",
    voicePersona: "architect",
    confidence: 0.81,
  },
  persona: "architect",
  tags: ["build_up", "spatial"],
};

export const sceneThirdManPoet: FewShotExample = {
  ...sceneThirdManArchitect,
  id: "m_thirdman1_drury",
  expectedJson: {
    ...sceneThirdManArchitect.expectedJson,
    voiceScript:
      "First to second, second to third — the oldest melody in this stadium, but it never tires.",
    voicePersona: "poet",
  },
  persona: "poet",
};

export const sceneThirdManFirework: FewShotExample = {
  ...sceneThirdManArchitect,
  id: "m_thirdman1_hudson",
  expectedJson: {
    ...sceneThirdManArchitect.expectedJson,
    voiceScript:
      "TRIANGLE OF LOVE! The Bermuda Triangle for defenders, and the third man has just VANISHED into the gold!",
    voicePersona: "firework",
  },
  persona: "firework",
};

// ---------------------------------------------------------------------------
// Scene 3 — Inverted full-back step
// ---------------------------------------------------------------------------

export const sceneInvertedFullbackArchitect: FewShotExample = {
  id: "m_invertedfb1",
  description:
    "Mid-camera, build-up. A wide defender (jersey number 2 or 3) has tucked centrally into the second pivot slot, standing shoulder-to-shoulder with the registered number 6. The opposite full-back holds wide. The shape is a 3-2 base in possession.",
  expectedJson: {
    id: "m_invertedfb1",
    tMs: 0,
    title: "Inverted full-back — second pivot",
    summary:
      "Right-back has tucked centrally beside the six to form a double pivot. Left-back stays wide. The shape is a 3-2 base — extra body to build through the press, defender already home if it breaks.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.4, y: 0.5 },
          { x: 0.6, y: 0.5 },
          { x: 0.6, y: 0.65 },
          { x: 0.4, y: 0.65 },
        ],
        color: "green",
        label: "Double pivot",
        opacity: 0.3,
      },
      {
        kind: "arrow",
        from: { x: 0.78, y: 0.72 },
        to: { x: 0.55, y: 0.58 },
        color: "yellow",
        label: "FB inverts",
      },
    ],
    voiceScript:
      "He comes inside — the second pivot. One more in midfield. Full-back inside, centre-back wide — that idea.",
    voicePersona: "architect",
    confidence: 0.79,
  },
  persona: "architect",
  tags: ["build_up", "role"],
};

// ---------------------------------------------------------------------------
// Scene 4 — High press trigger on back-pass
// ---------------------------------------------------------------------------

export const scenePressBackpassArchitect: FewShotExample = {
  id: "m_pressbackp1",
  description:
    "Three attackers (front-three shape) sprint forward in a coordinated arc, all converging on a goalkeeper who has just received a back-pass. Heads down, arms pumping. Opposition midfielders behind them are also stepping up.",
  expectedJson: {
    id: "m_pressbackp1",
    tMs: 0,
    title: "Back-pass starts the press",
    summary:
      "The goalkeeper receives a back-pass and the front three jump together. One player presses the ball, while the others block the short exits.",
    overlays: [
      // Us attacking right: front three press the opp keeper on the right.
      // Arrows flow from each presser's starting position toward a convergence
      // point near the keeper, curving inward so they read as a coordinated
      // press, not parallel racing stripes.
      {
        kind: "arrow",
        from: { x: 0.32, y: 0.45 },
        to: { x: 0.82, y: 0.5 },
        color: "coral",
        label: "press",
        curve: 0,
      },
      {
        kind: "arrow",
        from: { x: 0.34, y: 0.28 },
        to: { x: 0.82, y: 0.5 },
        color: "coral",
        label: "shadow",
        curve: 0.25,
      },
      {
        kind: "arrow",
        from: { x: 0.34, y: 0.62 },
        to: { x: 0.82, y: 0.5 },
        color: "coral",
        label: "block lane",
        curve: -0.25,
      },
    ],
    voiceScript: "That back-pass is the trigger. The front three go together and take away the easy pass wide.",
    voicePersona: "architect",
    confidence: 0.86,
  },
  persona: "architect",
  tags: ["pressing"],
};

// ---------------------------------------------------------------------------
// Scene 5 — Gegenpress within 5 seconds of turnover
// ---------------------------------------------------------------------------

export const sceneGegenpressArchitect: FewShotExample = {
  id: "m_gegenpress1",
  description:
    "Centre-circle area. A player in red has just been dispossessed in a duel. In the same frame, three teammates in red converge on the ball-carrier at full sprint, forming a triangle of pressure within 5 metres. No one is dropping into recovery shape.",
  expectedJson: {
    id: "m_gegenpress1",
    tMs: 0,
    title: "Gegenpress — 5 seconds, no retreat",
    summary:
      "Possession lost in the middle third. Three red shirts collapse on the ball-carrier within 5 metres. The counter-press rule — the best moment to win it back is the moment after losing it.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.42, y: 0.42 },
          { x: 0.58, y: 0.42 },
          { x: 0.58, y: 0.58 },
          { x: 0.42, y: 0.58 },
        ],
        color: "coral",
        label: "5m radius",
        opacity: 0.25,
      },
      {
        kind: "arrow",
        from: { x: 0.3, y: 0.35 },
        to: { x: 0.48, y: 0.48 },
        color: "coral",
      },
      {
        kind: "arrow",
        from: { x: 0.65, y: 0.4 },
        to: { x: 0.52, y: 0.48 },
        color: "coral",
      },
    ],
    voiceScript:
      "They lost it — they win it back. Three on the ball inside five seconds. The press is the number ten.",
    voicePersona: "architect",
    confidence: 0.83,
  },
  persona: "architect",
  tags: ["pressing", "transition"],
};

// ---------------------------------------------------------------------------
// Scene 6 — Half-space reception between lines
// ---------------------------------------------------------------------------

export const sceneHalfSpaceArchitect: FewShotExample = {
  id: "m_halfspace1",
  description:
    "Final third, central camera. A midfielder receives the ball in the right half-space, in the gap between the opposition's midfield line and defensive line. Body is half-open, hips facing the goal. Two opposition midfielders turning to chase, already a yard behind.",
  expectedJson: {
    id: "m_halfspace1",
    tMs: 0,
    title: "He turns between the lines",
    summary:
      "He receives between midfield and defence with his body open. That first touch gives him a forward pass, a carry, or a shot setup near the edge of the box.",
    overlays: [
      // Hand-rewritten for horizontal pitch (was a midfield-square on the vertical
      // authoring). Half-space = narrow vertical channel between full-back and
      // centre-back, in the attacking final third (right side when attacking right).
      {
        kind: "zone",
        polygon: [
          { x: 0.62, y: 0.22 },
          { x: 0.75, y: 0.22 },
          { x: 0.75, y: 0.55 },
          { x: 0.62, y: 0.55 },
        ],
        color: "yellow",
        label: "Half-space pocket",
        opacity: 0.3,
      },
      {
        kind: "arrow",
        from: { x: 0.7, y: 0.4 },
        to: { x: 0.85, y: 0.42 },
        color: "coral",
        label: "next pass",
      },
    ],
    voiceScript:
      "He turns between the lines. Now the defence has to step out, and that opens the next pass.",
    voicePersona: "architect",
    confidence: 0.82,
  },
  persona: "architect",
  tags: ["spatial"],
};

export const sceneHalfSpacePoet: FewShotExample = {
  ...sceneHalfSpaceArchitect,
  id: "m_halfspace1_drury",
  expectedJson: {
    ...sceneHalfSpaceArchitect.expectedJson,
    voiceScript:
      "Into the pocket — that secret garden between the heart-lines — he receives, and the world unfolds before him.",
    voicePersona: "poet",
  },
  persona: "poet",
};

export const sceneHalfSpaceFirework: FewShotExample = {
  ...sceneHalfSpaceArchitect,
  id: "m_halfspace1_hudson",
  expectedJson: {
    ...sceneHalfSpaceArchitect.expectedJson,
    voiceScript:
      "He's in the SACRED HALF-SPACE, baby! He's PIROUETTING between the lines — it's the holy of holies!",
    voicePersona: "firework",
  },
  persona: "firework",
};

// ---------------------------------------------------------------------------
// Scene 7 — Switch of play (long diagonal)
// ---------------------------------------------------------------------------

export const sceneSwitchArchitect: FewShotExample = {
  id: "m_switch1",
  description:
    "Wide camera. Six attackers crowded on the left flank (ball-side overload). A long diagonal pass mid-flight, travelling roughly 50m across the pitch. On the right wing, a lone winger makes a forward run into space — the entire right channel is empty.",
  expectedJson: {
    id: "m_switch1",
    tMs: 0,
    title: "Overload left, switch right",
    summary:
      "Most of the attack is crowded on the left, which pulls the defence across. The long diagonal finds the winger on the open side.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.05, y: 0.4 },
          { x: 0.4, y: 0.4 },
          { x: 0.4, y: 0.75 },
          { x: 0.05, y: 0.75 },
        ],
        color: "blue",
        label: "Overload",
        opacity: 0.35,
      },
      {
        kind: "arrow",
        from: { x: 0.15, y: 0.6 },
        to: { x: 0.88, y: 0.42 },
        color: "yellow",
        label: "Switch",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.78, y: 0.32 },
          { x: 0.95, y: 0.32 },
          { x: 0.95, y: 0.55 },
          { x: 0.78, y: 0.55 },
        ],
        color: "coral",
        label: "Free",
        opacity: 0.35,
      },
    ],
    voiceScript:
      "They pull the defence to one side, then switch. The winger has space because everyone else moved left.",
    voicePersona: "architect",
    confidence: 0.85,
  },
  persona: "architect",
  tags: ["spatial", "build_up"],
};

// ---------------------------------------------------------------------------
// Scene 8 — High line offside trap
// ---------------------------------------------------------------------------

export const sceneOffsideTrapArchitect: FewShotExample = {
  id: "m_offsidetrap1",
  description:
    "Mid-camera. Four defenders step forward in unison, arms raised, exactly as a through-ball is played. An attacker is in mid-stride beyond the line, clearly offside. Assistant referee's flag is going up. Defensive line positioned near the halfway line.",
  expectedJson: {
    id: "m_offsidetrap1",
    tMs: 0,
    title: "High line — they step as one",
    summary:
      "Defensive line near the halfway line steps forward in synchrony as the through-ball is played. The attacker is a yard beyond. A high-line philosophy — aggressive line, statistical brutality.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.15, y: 0.6 },
          { x: 0.85, y: 0.6 },
          { x: 0.85, y: 0.64 },
          { x: 0.15, y: 0.64 },
        ],
        color: "blue",
        label: "Line before step",
        opacity: 0.25,
      },
      {
        kind: "arrow",
        from: { x: 0.5, y: 0.62 },
        to: { x: 0.5, y: 0.5 },
        color: "blue",
        label: "Step as one",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.15, y: 0.48 },
          { x: 0.85, y: 0.48 },
          { x: 0.85, y: 0.52 },
          { x: 0.15, y: 0.52 },
        ],
        color: "yellow",
        label: "New line — offside",
        opacity: 0.3,
      },
    ],
    voiceScript: "The line — together, always together. Up, as one. The flag is up. That is the design.",
    voicePersona: "architect",
    confidence: 0.88,
  },
  persona: "architect",
  tags: ["defensive"],
};

// ---------------------------------------------------------------------------
// Scene 9 — Low block, two banks of four
// ---------------------------------------------------------------------------

export const sceneLowBlockArchitect: FewShotExample = {
  id: "m_lowblock1",
  description:
    "Camera from behind the goal. Eight defenders in two flat lines of four, all within 25 metres of their own goal. Vertical compactness ~10m between the lines. Two strikers higher, withdrawn. Opposition in possession outside the box, no central penetration possible.",
  expectedJson: {
    id: "m_lowblock1",
    tMs: 0,
    title: "Two banks of four — Atleti",
    summary:
      "Eight defenders compressed into 25 metres. Two flat lines of four, vertical gap under 10m. There is no central space. The principle is strip the room, force the shot from outside.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.15, y: 0.55 },
          { x: 0.85, y: 0.55 },
          { x: 0.85, y: 0.62 },
          { x: 0.15, y: 0.62 },
        ],
        color: "blue",
        label: "Bank 1",
        opacity: 0.3,
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.18, y: 0.72 },
          { x: 0.82, y: 0.72 },
          { x: 0.82, y: 0.8 },
          { x: 0.18, y: 0.8 },
        ],
        color: "blue",
        label: "Bank 2",
        opacity: 0.3,
      },
    ],
    voiceScript: "Two banks of four. Ten metres apart. There is no space — not yet. They will wait.",
    voicePersona: "architect",
    confidence: 0.87,
  },
  persona: "architect",
  tags: ["defensive"],
};

export const sceneLowBlockFirework: FewShotExample = {
  ...sceneLowBlockArchitect,
  id: "m_lowblock1_hudson",
  expectedJson: {
    ...sceneLowBlockArchitect.expectedJson,
    voiceScript:
      "The CASTLE WALLS, baby! Two banks of four — they're DARING you to find a way in!",
    voicePersona: "firework",
  },
  persona: "firework",
};

// ---------------------------------------------------------------------------
// Scene 10 — False 9 drop
// ---------------------------------------------------------------------------

export const sceneFalse9Architect: FewShotExample = {
  id: "m_false9_1",
  description:
    "Final third. The nominal centre-forward (9 or 10) drops 15 metres into midfield, receiving with his back to goal. One opposition centre-back has stepped out; the other is staying. A winger sprints past him into the channel the centre-back has vacated.",
  expectedJson: {
    id: "m_false9_1",
    tMs: 0,
    title: "False 9 drops — winger runs past",
    summary:
      "The nine drops into the midfield third, one centre-back follows. The right-sided winger sprints into the vacated channel between the centre-backs. The false-nine echo, weaponised.",
    overlays: [
      {
        kind: "arrow",
        from: { x: 0.5, y: 0.32 },
        to: { x: 0.5, y: 0.5 },
        color: "yellow",
        label: "9 drops",
      },
      {
        kind: "arrow",
        from: { x: 0.78, y: 0.45 },
        to: { x: 0.58, y: 0.22 },
        color: "coral",
        label: "winger run",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.45, y: 0.18 },
          { x: 0.65, y: 0.18 },
          { x: 0.65, y: 0.32 },
          { x: 0.45, y: 0.32 },
        ],
        color: "green",
        label: "vacated space",
        opacity: 0.25,
      },
    ],
    voiceScript:
      "He drops — does the centre-back follow? The winger comes through. False nine. The old false-nine lesson.",
    voicePersona: "architect",
    confidence: 0.83,
  },
  persona: "architect",
  tags: ["role", "spatial"],
};

export const sceneFalse9Poet: FewShotExample = {
  ...sceneFalse9Architect,
  id: "m_false9_1_drury",
  expectedJson: {
    ...sceneFalse9Architect.expectedJson,
    voiceScript:
      "The number nine, abandoning his post — and the question hovers over Cubarsí's twin in white. Does he go? Does he stay?",
    voicePersona: "poet",
  },
  persona: "poet",
};

// ---------------------------------------------------------------------------
// Scene 11 — Counter-attack break (3v2)
// ---------------------------------------------------------------------------

export const sceneCounterAttackArchitect: FewShotExample = {
  id: "m_counter1",
  description:
    "Picture from one end. Ball has just been won in midfield. Three attackers in white sprint forward in a coordinated wave — one on the ball, two ahead running parallel. Two defenders in red are retreating, outnumbered.",
  expectedJson: {
    id: "m_counter1",
    tMs: 0,
    title: "Three runners against two",
    summary:
      "The ball turns over in midfield and three attackers run at two defenders. The carrier can commit one defender, then release either runner.",
    overlays: [
      // Coords rotated 90° CW from original vertical-pitch authoring. (x,y) → (1-y, x).
      {
        kind: "arrow",
        from: { x: 0.45, y: 0.4 },
        to: { x: 0.75, y: 0.5 },
        color: "yellow",
        label: "carrier",
      },
      // On horizontal pitch attacking right: the top half is the right wing
      // (looking from behind our goal), the bottom half is the left wing.
      {
        kind: "arrow",
        from: { x: 0.5, y: 0.25 },
        to: { x: 0.82, y: 0.35 },
        color: "coral",
        label: "right run",
      },
      {
        kind: "arrow",
        from: { x: 0.5, y: 0.65 },
        to: { x: 0.8, y: 0.72 },
        color: "coral",
        label: "left run",
      },
    ],
    voiceScript:
      "Three against two. The carrier needs to draw one defender, then play the runner at the right moment.",
    voicePersona: "architect",
    confidence: 0.84,
  },
  persona: "architect",
  tags: ["transition"],
};

export const sceneCounterAttackFirework: FewShotExample = {
  ...sceneCounterAttackArchitect,
  id: "m_counter1_hudson",
  expectedJson: {
    ...sceneCounterAttackArchitect.expectedJson,
    voiceScript:
      "It's a RUNAWAY TRAIN, baby! Off they GO — three-on-two and the defenders are MELTING!",
    voicePersona: "firework",
  },
  persona: "firework",
};

// ---------------------------------------------------------------------------
// Scene 12 — Rest defence 3-2
// ---------------------------------------------------------------------------

export const sceneRestDefenceArchitect: FewShotExample = {
  id: "m_restdef1",
  description:
    "Wide camera. Ball is in the final third — five attackers visible in the top half of the frame. In the bottom half, three centre-backs are spread across the width, and two midfielders sit in front of them in a 2-1 staggered shape.",
  expectedJson: {
    id: "m_restdef1",
    tMs: 0,
    title: "Rest defence — 3 plus 2",
    summary:
      "While the team attacks with five, three centre-backs and two pivots stay home in a 3-2 staggered shape. Insurance against the counter. We attack with five, we defend with five.",
    overlays: [
      {
        kind: "zone",
        polygon: [
          { x: 0.2, y: 0.65 },
          { x: 0.8, y: 0.65 },
          { x: 0.8, y: 0.8 },
          { x: 0.2, y: 0.8 },
        ],
        color: "blue",
        label: "Back 3",
        opacity: 0.25,
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.35, y: 0.5 },
          { x: 0.65, y: 0.5 },
          { x: 0.65, y: 0.62 },
          { x: 0.35, y: 0.62 },
        ],
        color: "green",
        label: "Double pivot",
        opacity: 0.25,
      },
    ],
    voiceScript:
      "Three behind. Two in front. Five forward. We attack with five, we defend with five.",
    voicePersona: "architect",
    confidence: 0.8,
  },
  persona: "architect",
  tags: ["defensive", "transition"],
};

// ---------------------------------------------------------------------------
// Scene 13 — Inverted winger diagonal run
// ---------------------------------------------------------------------------

export const sceneInvertedWingerArchitect: FewShotExample = {
  id: "m_invertedwinger1",
  description:
    "Right flank. A right-footed left-winger has cut diagonally inside-and-forward, dragging the right-back centrally with him. The vacated outside space is the runway for an overlapping full-back. He's shaping to shoot or thread a pass.",
  expectedJson: {
    id: "m_invertedwinger1",
    tMs: 0,
    title: "Inverted winger — onto his foot",
    summary:
      "Right-footed left-winger curves a diagonal from the touchline into the half-space, dragging his marker centrally and opening the overlap. The inverted-winger idea — onto the strong foot, into the goal.",
    overlays: [
      {
        kind: "arrow",
        from: { x: 0.85, y: 0.55 },
        to: { x: 0.6, y: 0.32 },
        color: "coral",
        label: "diagonal",
      },
      {
        kind: "arrow",
        from: { x: 0.88, y: 0.62 },
        to: { x: 0.85, y: 0.3 },
        color: "yellow",
        label: "overlap",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.55, y: 0.25 },
          { x: 0.7, y: 0.25 },
          { x: 0.7, y: 0.4 },
          { x: 0.55, y: 0.4 },
        ],
        color: "green",
        label: "Zone 14",
        opacity: 0.25,
      },
    ],
    voiceScript:
      "Inside, onto his foot. The classic inverted winger. The diagonal — and the overlap behind, for the cross.",
    voicePersona: "architect",
    confidence: 0.82,
  },
  persona: "architect",
  tags: ["role", "spatial"],
};

// ---------------------------------------------------------------------------
// Scene 14 — Short corner overload
// ---------------------------------------------------------------------------

export const sceneShortCornerArchitect: FewShotExample = {
  id: "m_shortcorner1",
  description:
    "Camera on a corner kick. Two attackers combine 2v1 outside the corner spot, while five teammates stack inside the six-yard box around the keeper. Three defenders are in the six-yard box; two more watch the short pair. Cross not yet delivered.",
  expectedJson: {
    id: "m_shortcorner1",
    tMs: 0,
    title: "Short corner — manufacture the angle",
    summary:
      "Two attackers combine short outside the corner flag to create a fresher delivery angle. Five teammates stack at the keeper. A set-piece signature — half the goal threat lives here.",
    overlays: [
      {
        kind: "arrow",
        from: { x: 0.94, y: 0.18 },
        to: { x: 0.86, y: 0.3 },
        color: "yellow",
        label: "short pass",
      },
      {
        kind: "arrow",
        from: { x: 0.86, y: 0.3 },
        to: { x: 0.55, y: 0.2 },
        color: "coral",
        label: "fresh cross",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.4, y: 0.1 },
          { x: 0.65, y: 0.1 },
          { x: 0.65, y: 0.22 },
          { x: 0.4, y: 0.22 },
        ],
        color: "green",
        label: "6yd cluster",
        opacity: 0.25,
      },
    ],
    voiceScript:
      "Short. Better angle. Better cross. Arsenal play the geometry — not the lottery.",
    voicePersona: "architect",
    confidence: 0.78,
  },
  persona: "architect",
  tags: ["set_piece"],
};

// ---------------------------------------------------------------------------
// Scene 15 — Mezzala drives the half-space
// ---------------------------------------------------------------------------

export const sceneMezzalaArchitect: FewShotExample = {
  id: "m_mezzala1",
  description:
    "Right-side, mid-camera. A wide-8 / right-central midfielder carries the ball into the right half-space — neither central midfield nor wing. He's past the opposition midfield line. A winger is wider, holding the touchline; a striker is central.",
  expectedJson: {
    id: "m_mezzala1",
    tMs: 0,
    title: "Mezzala drives the half-space",
    summary:
      "The right-sided 8 carries through the right half-space — past the midfield line, into the gap between full-back and centre-back. The winger holds width, the 9 occupies centrally. Half-space, full speed.",
    overlays: [
      {
        kind: "arrow",
        from: { x: 0.55, y: 0.62 },
        to: { x: 0.68, y: 0.32 },
        color: "coral",
        label: "mezzala carry",
      },
      {
        kind: "zone",
        polygon: [
          { x: 0.58, y: 0.18 },
          { x: 0.78, y: 0.18 },
          { x: 0.78, y: 0.45 },
          { x: 0.58, y: 0.45 },
        ],
        color: "yellow",
        label: "Right half-space",
        opacity: 0.25,
      },
    ],
    voiceScript:
      "Mezzala. Half-space. The eight drives where the winger does not stand. The classic mezzala idea.",
    voicePersona: "architect",
    confidence: 0.8,
  },
  persona: "architect",
  tags: ["role", "spatial"],
};

// ---------------------------------------------------------------------------
// Skip examples — return { skip: true }
// ---------------------------------------------------------------------------

export const skipKickoff: FewShotExample = {
  id: "skip_kickoff",
  description:
    "Centre-circle, both teams in their own halves, ball stationary on the centre spot, referee whistle visible mid-blow. No movement, no shape of play yet.",
  expectedJson: { skip: true },
  persona: "skip",
  tags: ["skip"],
};

export const skipWaterBreak: FewShotExample = {
  id: "skip_waterbreak",
  description:
    "Players gathered around their managers near the touchline, drinking from bottles. Camera mid-shot, no game action.",
  expectedJson: { skip: true },
  persona: "skip",
  tags: ["skip"],
};

export const skipRestart: FewShotExample = {
  id: "skip_restart",
  description:
    "Free-kick has been awarded, players walking back into position — no wall yet, no runners committed, ball stationary, referee with arm out marking the spot.",
  expectedJson: { skip: true },
  persona: "skip",
  tags: ["skip"],
};

// ---------------------------------------------------------------------------
// Master export — full library
// ---------------------------------------------------------------------------

export const fewShotExamples: FewShotExample[] = [
  // Build-up (3 scenes)
  sceneLavolpianaArchitect,
  sceneThirdManArchitect,
  sceneThirdManPoet,
  sceneThirdManFirework,
  sceneInvertedFullbackArchitect,
  // Pressing (2 scenes)
  scenePressBackpassArchitect,
  sceneGegenpressArchitect,
  // Spatial (2 scenes — half-space in 3 personas + switch)
  sceneHalfSpaceArchitect,
  sceneHalfSpacePoet,
  sceneHalfSpaceFirework,
  sceneSwitchArchitect,
  // Defensive (2 scenes)
  sceneOffsideTrapArchitect,
  sceneLowBlockArchitect,
  sceneLowBlockFirework,
  // Roles (3 scenes)
  sceneFalse9Architect,
  sceneFalse9Poet,
  sceneInvertedWingerArchitect,
  sceneMezzalaArchitect,
  // Transitions (2 scenes)
  sceneCounterAttackArchitect,
  sceneCounterAttackFirework,
  sceneRestDefenceArchitect,
  // Set pieces (1 scene)
  sceneShortCornerArchitect,
  // Skips (3 scenes)
  skipKickoff,
  skipWaterBreak,
  skipRestart,
];

// ---------------------------------------------------------------------------
// Selection helper — pick the right examples for a given request
// ---------------------------------------------------------------------------

export interface PickExamplesOpts {
  /** The voice persona requested by the user. Filters Architect/Poet/Firework variants. */
  voicePersona: "architect" | "poet" | "firework";
  /** Optional hint from a Tier-1 classifier (e.g. "pressing", "set_piece"). */
  tier1Hint?: FewShotTag;
  /** Max number of examples to include. Default 5 (3 core + 2 skips, plus optional hint). */
  maxExamples?: number;
  /** Whether to always include the 3 skip examples. Default true. */
  includeSkips?: boolean;
}

/**
 * Returns a focused subset of the few-shot library tailored to the request.
 *
 * Strategy:
 *   1. Always include the 3 skip examples (cheap, ~120 tokens, prevents over-labelling).
 *   2. Include 4 "core" examples covering the major taxonomies: build-up, pressing,
 *      spatial, transition — using the requested voice persona where a variant exists.
 *   3. If a tier1Hint is provided, add 1 more example matching that tag.
 *
 * Filters out non-matching persona variants so the model only sees one voice.
 */
export function pickExamples(opts: PickExamplesOpts): FewShotExample[] {
  const { voicePersona, tier1Hint, maxExamples = 8, includeSkips = true } = opts;

  // Default core set: one example per primary taxonomy family.
  const coreIds = [
    "m_lavolpiana1", // build-up
    "m_pressbackp1", // pressing
    "m_halfspace1", // spatial
    "m_counter1", // transition
  ];

  // Resolve persona for each core (use the requested persona if a variant exists).
  const findPersonaVariant = (baseId: string): FewShotExample => {
    const variant = fewShotExamples.find(
      (e) => e.id.startsWith(baseId) && e.persona === voicePersona,
    );
    if (variant) return variant;
    // Fall back to the Architect canonical for anything that lacks the requested variant.
    return (
      fewShotExamples.find((e) => e.id === baseId) ??
      fewShotExamples.find((e) => e.id.startsWith(baseId))!
    );
  };

  const core = coreIds.map(findPersonaVariant);

  const out: FewShotExample[] = [...core];

  // Optional hint-driven example.
  if (tier1Hint && tier1Hint !== "skip") {
    const hinted = fewShotExamples.find(
      (e) =>
        e.tags.includes(tier1Hint) &&
        !out.some((c) => c.id === e.id) &&
        (e.persona === voicePersona || e.persona === "architect"),
    );
    if (hinted) out.push(hinted);
  }

  if (includeSkips) {
    out.push(skipKickoff, skipWaterBreak, skipRestart);
  }

  return out.slice(0, maxExamples);
}

/**
 * Render examples as a prompt-ready text block to inject into buildAnalyzePrompt().
 *
 * Format:
 *   [EXAMPLE 1]
 *   Frame: <description>
 *   Output:
 *   <pretty-printed JSON>
 *
 *   [EXAMPLE 2]
 *   ...
 */
export function renderExampleBlock(examples: FewShotExample[]): string {
  return examples
    .map(
      (e, i) =>
        `[EXAMPLE ${i + 1}]\nFrame: ${e.description}\nOutput:\n${JSON.stringify(e.expectedJson, null, 2)}`,
    )
    .join("\n\n");
}
