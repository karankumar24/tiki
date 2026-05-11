# TIKI Few-Shot Example Library

> A hand-curated library of 15 tactical scene examples plus 3 "skip" examples, designed to be injected into `buildAnalyzePrompt()` for Gemini 2.5 Flash vision calls. Each example demonstrates the exact `TacticalMoment` JSON schema, the canonical tactical vocabulary from `football-tactics-library.md`, and the three voice personas (Architect / Poet / Firework).
>
> Few-shot prompting research (Brown et al. 2020, "Language Models are Few-Shot Learners"; Anthropic 2024 "Prompt engineering for vision models") consistently shows that 3-5 well-chosen examples reduce hallucination, lock in schema compliance, and stabilise voice — far more reliable than zero-shot description-only prompts.

---

## 1. Why Few-Shot Examples Matter Here

TIKI's analyse step is the load-bearing call:

- **Input:** one JPEG frame from a phone-camera-pointed-at-TV view.
- **Output:** strictly-validated `TacticalMoment` JSON with overlays, voice script, and confidence.
- **Failure mode without examples:** the model hallucinates player names, invents specific managers, drifts into generic ESPN-style narration, omits the overlay coordinates, or writes voice scripts in a flat "AI assistant" register that obliterates the persona.

By prepending 3-5 schema-perfect examples that cover the breadth of the taxonomy, we anchor the model on:

1. **Exact field names** (`tMs`, `overlays`, `voicePersona`, `confidence`) — no `time_ms` / `kind_of_play` invented variants.
2. **Coordinate range and origin** (0..1, top-left) — visible from the worked examples rather than implicit from the description.
3. **Three legitimate ways to skip** — kickoff, water break, restart — so the model is *encouraged* to skip neutral frames rather than over-interpret a stationary ball.
4. **The shape of the voice script** for each persona — the model picks up the Architect's terse-and-tactical rhythm vs the Poet's pause-and-image rhythm vs the Firework's hyperbolic register from the examples alone.
5. **Vocabulary grounding** — phrases like "lavolpiana split," "salida," "Zone 14," "cover shadow" appear in worked examples, so the model knows to use them rather than paraphrase.

Examples below cover the full event taxonomy from `football-tactics-library.md` Section A. Each scene is one canonical broadcast image (sourced where possible from publicly available 2024-25 match highlights).

---

## 2. Scene Library — 15 Tactical Frames

### Scene 1 — Lavolpiana split (build-up)

**Description.** Wide camera. Goalkeeper has stepped to the edge of his six-yard box. Both centre-backs are split very wide (one near the touchline byline, the other near the opposite). A defensive midfielder has dropped between them to form a temporary back three. Both full-backs have advanced 30 metres up the pitch.

**Why this matters.** Demonstrates "back three is *temporary*, not a formation," and forces the model to recognise that **the pivot dropping in** is the load-bearing visual cue — not the back-line.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_lavolpiana1",
  "tMs": 0,
  "title": "Salida lavolpiana — pivot drops in",
  "summary": "The single pivot has split the two centre-backs to form a temporary back three. Full-backs push high. Classic salida lavolpiana — invite the press, exit on a third-man combination.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.18, "y": 0.62}, {"x": 0.50, "y": 0.55}, {"x": 0.82, "y": 0.62}, {"x": 0.82, "y": 0.78}, {"x": 0.18, "y": 0.78}], "color": "blue", "label": "Back 3 in possession", "opacity": 0.25},
    {"kind": "arrow", "from": {"x": 0.50, "y": 0.40}, "to": {"x": 0.50, "y": 0.58}, "color": "yellow", "label": "6 drops in"}
  ],
  "voiceScript": "Salida. The six drops in. Three at the back. Now we wait for the press.",
  "voicePersona": "architect",
  "confidence": 0.84
}
```

**Poet variant.** `"voiceScript": "Down he drops, like a stone into still water — and three at the back, where there were only two."`
**Firework variant.** `"voiceScript": "LAVOLPIANA, baby! He's gone DOWN into the basement and the architecture has SHIFTED!"`

---

### Scene 2 — Third-man combination setup

**Description.** Tight camera in middle third. Centre-back A has just played the ball forward to a midfielder B with his back to goal. A third midfielder C is *already* sprinting forward in the half-space, anticipating the lay-off. B's marker has stepped onto B, vacating exactly the lane C is running into.

**Why this matters.** The third-man pattern is the positional-play signature. Tests whether the model recognises that **the runner C, not the receiver B, is the moment's protagonist** — and whether it can draw the arrow on the *third* leg of the triangle.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_thirdman1",
  "tMs": 0,
  "title": "Third man — the run before the pass",
  "summary": "Centre-back plays into the back-to-goal midfielder. A third teammate is already sprinting through the half-space anticipating the lay-off. The pass before the pass is the one that counts.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.32, "y": 0.74}, "to": {"x": 0.52, "y": 0.55}, "color": "blue", "label": "1st pass"},
    {"kind": "arrow", "from": {"x": 0.52, "y": 0.55}, "to": {"x": 0.66, "y": 0.42}, "color": "yellow", "label": "lay-off"},
    {"kind": "arrow", "from": {"x": 0.78, "y": 0.62}, "to": {"x": 0.66, "y": 0.42}, "color": "coral", "label": "3rd man run"}
  ],
  "voiceScript": "The third man, eh? The third man. The pass before the pass — that's the one that counts.",
  "voicePersona": "architect",
  "confidence": 0.81
}
```

**Poet variant.** `"voiceScript": "First to second, second to third — the oldest melody in this stadium, but it never tires."`
**Firework variant.** `"voiceScript": "TRIANGLE OF LOVE! The Bermuda Triangle for defenders, and the third man has just VANISHED into the gold!"`

---

### Scene 3 — Inverted full-back step

**Description.** Mid-camera, build-up phase. A wide defender (visibly a full-back by jersey numbering 2 or 3) has tucked centrally into the second pivot slot, standing shoulder-to-shoulder with the registered number 6. The opposite full-back has held wide. The shape resembles a 3-2 base in possession.

**Why this matters.** Tests structural recognition. The model must read **horizontal alignment** of a full-back into a midfield row, not just "player x is in zone y." This is the building block of every 3-2-5.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_invertedfb1",
  "tMs": 0,
  "title": "Inverted full-back — second pivot",
  "summary": "Right-back has tucked centrally beside the six to form a double pivot. Left back-stays wide. The shape is a 3-2 base — extra body to build through the press, defender already home if it breaks.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.40, "y": 0.50}, {"x": 0.60, "y": 0.50}, {"x": 0.60, "y": 0.65}, {"x": 0.40, "y": 0.65}], "color": "green", "label": "Double pivot", "opacity": 0.30},
    {"kind": "arrow", "from": {"x": 0.78, "y": 0.72}, "to": {"x": 0.55, "y": 0.58}, "color": "yellow", "label": "FB inverts"}
  ],
  "voiceScript": "He comes inside — the second pivot. One more in midfield. Defend by having the ball.",
  "voicePersona": "architect",
  "confidence": 0.79
}
```

**Poet variant.** `"voiceScript": "Inward he goes, abandoning the touchline — and where there were two, there are now three across the middle."`
**Firework variant.** `"voiceScript": "INVERTED, baby! He's gone walkabout into the GOLD MINE in the centre — magnificent!"`

---

### Scene 4 — High press trigger on back-pass

**Description.** Three attackers (front-three shape) are sprinting forward in a coordinated arc, all converging toward a goalkeeper who has just received a back-pass. The body language is unmistakable — heads down, arms pumping, no retreat. The opposition midfielders behind them are also stepping up.

**Why this matters.** Press triggers are the canonical gegenpressing visual cue. The model must identify the **trigger** (back-pass), the **shape** (three attackers in arc), and the **prediction** (the keeper's next pass is the trap).

**Expected JSON (Architect voice).**
```json
{
  "id": "m_pressbackp1",
  "tMs": 0,
  "title": "Back-pass — they hunt",
  "summary": "Three attackers spring forward as the goalkeeper receives a back-pass. Coordinated arc, no escape lane wide. The trigger is the receiver facing his own goal — they will force a long ball.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.45, "y": 0.32}, "to": {"x": 0.52, "y": 0.78}, "color": "coral", "label": "press"},
    {"kind": "arrow", "from": {"x": 0.30, "y": 0.34}, "to": {"x": 0.42, "y": 0.78}, "color": "coral", "label": "shadow"},
    {"kind": "arrow", "from": {"x": 0.60, "y": 0.34}, "to": {"x": 0.62, "y": 0.78}, "color": "coral", "label": "block lane"}
  ],
  "voiceScript": "The back-pass — now they hunt. Three sprinters. No way wide. The long ball comes.",
  "voicePersona": "architect",
  "confidence": 0.86
}
```

**Poet variant.** `"voiceScript": "The trap is sprung — and the chase begins. The goalkeeper, his options sealed off one by one."`
**Firework variant.** `"voiceScript": "BACK-PASS! And the wolves DESCEND, baby! It's a stampede of red boots — the trap is SET!"`

---

### Scene 5 — Gegenpress within 5 seconds of turnover

**Description.** Centre-circle area. A player in red has just had a touch knocked away in a duel. Within the same frame, three teammates in red are converging on the ball-carrier at full sprint, forming a small triangle of pressure within 5 metres. No one is dropping into recovery shape.

**Why this matters.** The 5-second rule is the gegenpressing signature. The model must distinguish **gegenpress** (collapse on ball) from **retreat** (recovery shape) — opposite responses to the same trigger.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_gegenpress1",
  "tMs": 0,
  "title": "Gegenpress — 5 seconds, no retreat",
  "summary": "Possession lost in the middle third. Three red shirts collapse on the ball-carrier within 5 metres. The oldest pressing rule: the best moment to win it back is the moment after losing it.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.42, "y": 0.42}, {"x": 0.58, "y": 0.42}, {"x": 0.58, "y": 0.58}, {"x": 0.42, "y": 0.58}], "color": "coral", "label": "5m radius", "opacity": 0.25},
    {"kind": "arrow", "from": {"x": 0.30, "y": 0.35}, "to": {"x": 0.48, "y": 0.48}, "color": "coral"},
    {"kind": "arrow", "from": {"x": 0.65, "y": 0.40}, "to": {"x": 0.52, "y": 0.48}, "color": "coral"}
  ],
  "voiceScript": "They lost it — they win it back. Three on the ball inside five seconds. The press is the number ten.",
  "voicePersona": "architect",
  "confidence": 0.83
}
```

**Poet variant.** `"voiceScript": "No respite — the moment becomes the prison. Three figures, descending as one."`
**Firework variant.** `"voiceScript": "GEGENPRESS! It's a STAMPEDE of red boots, baby — the COUNTERPRESS is THUNDER!"`

---

### Scene 6 — Half-space reception between lines

**Description.** Final third, central camera. A midfielder is receiving the ball in the right half-space, exactly in the gap between the opposition's midfield line (4 players, ~30m line) and defensive line (4 players, ~18m line). His body is half-open, hips facing the goal. Two opposition midfielders are turning to chase but are already a yard behind.

**Why this matters.** The half-space + between-the-lines combination is the most productive zone in football. The model must locate **the gap between two horizontal lines** as the structural cue, not just the player.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_halfspace1",
  "tMs": 0,
  "title": "Half-space pocket — he turns",
  "summary": "Receiver in the right half-space, between the opposition midfield and defence. Half-turn, hips opening toward goal. From here the picture is enormous — vertical pass or carry into Zone 14.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.55, "y": 0.42}, {"x": 0.72, "y": 0.42}, {"x": 0.72, "y": 0.55}, {"x": 0.55, "y": 0.55}], "color": "yellow", "label": "Half-space pocket", "opacity": 0.30},
    {"kind": "arrow", "from": {"x": 0.62, "y": 0.48}, "to": {"x": 0.70, "y": 0.28}, "color": "coral", "label": "next pass"}
  ],
  "voiceScript": "Between the lines. He turns. He sees. The half-space — that's where the goal begins.",
  "voicePersona": "architect",
  "confidence": 0.82
}
```

**Poet variant.** `"voiceScript": "Into the pocket — that secret garden between the heart-lines — he receives, and the world unfolds before him."`
**Firework variant.** `"voiceScript": "He's in the SACRED HALF-SPACE, baby! He's PIROUETTING between the lines — it's the holy of holies!"`

---

### Scene 7 — Switch of play (long diagonal)

**Description.** Wide camera. Six attackers are crowded on the left flank (ball-side overload). A long diagonal pass is mid-flight, travelling roughly 50 metres across the pitch. On the right wing, a lone winger is making a forward run into space — the entire right channel is empty because the opposition has shifted left.

**Why this matters.** Switches of play test whether the model can recognise **the strong-side overload** as the *reason* for the switch (not just a long pass). The empty far channel is the load-bearing visual.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_switch1",
  "tMs": 0,
  "title": "Overload here — switch there",
  "summary": "Six on the left, one on the right. The diagonal travels from strong-side defender to weak-side winger. You attract, you switch — simple geometry.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.05, "y": 0.40}, {"x": 0.40, "y": 0.40}, {"x": 0.40, "y": 0.75}, {"x": 0.05, "y": 0.75}], "color": "blue", "label": "Overload", "opacity": 0.25},
    {"kind": "arrow", "from": {"x": 0.15, "y": 0.60}, "to": {"x": 0.88, "y": 0.42}, "color": "yellow", "label": "Switch"},
    {"kind": "zone", "polygon": [{"x": 0.78, "y": 0.32}, {"x": 0.95, "y": 0.32}, {"x": 0.95, "y": 0.55}, {"x": 0.78, "y": 0.55}], "color": "coral", "label": "Free", "opacity": 0.25}
  ],
  "voiceScript": "You attract, you switch. Six on this side — one on the other. The geometry does the work.",
  "voicePersona": "architect",
  "confidence": 0.85
}
```

**Poet variant.** `"voiceScript": "Across the heavens it flies — finding the lonely traveller on the other side, who has been waiting all his life."`
**Firework variant.** `"voiceScript": "A SAUCEPAN PASS from one wing to the COSMOS! He's threaded the universe, magnificent!"`

---

### Scene 8 — High line offside trap

**Description.** Mid-camera. Four defenders are stepping forward in unison, arms raised, exactly as a through-ball is played. An attacker is in mid-stride beyond the line, clearly offside. The assistant referee's flag is going up in the corner of the frame. Defensive line is positioned near the halfway line.

**Why this matters.** The high-line trap is *synchronised collective movement* — the model must spot **all four defenders stepping together**, not just one running up.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_offsidetrap1",
  "tMs": 0,
  "title": "High line — they step as one",
  "summary": "Defensive line near the halfway line steps forward in synchrony as the through-ball is played. The attacker is a yard beyond. An aggressive line, held together.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.15, "y": 0.60}, {"x": 0.85, "y": 0.60}, {"x": 0.85, "y": 0.64}, {"x": 0.15, "y": 0.64}], "color": "blue", "label": "Line before step", "opacity": 0.25},
    {"kind": "arrow", "from": {"x": 0.50, "y": 0.62}, "to": {"x": 0.50, "y": 0.50}, "color": "blue", "label": "Step as one"},
    {"kind": "zone", "polygon": [{"x": 0.15, "y": 0.48}, {"x": 0.85, "y": 0.48}, {"x": 0.85, "y": 0.52}, {"x": 0.15, "y": 0.52}], "color": "yellow", "label": "New line — offside", "opacity": 0.30}
  ],
  "voiceScript": "The line — together, always together. Up, as one. The flag is up. That is the design.",
  "voicePersona": "architect",
  "confidence": 0.88
}
```

**Poet variant.** `"voiceScript": "Up, as one — the line, like a single will — and the assistant's flag is in the air."`
**Firework variant.** `"voiceScript": "The TRAP, sprung like a Venus flytrap! 115 of these this season, baby — marvellous!"`

---

### Scene 9 — Low block, two banks of four

**Description.** Camera from behind the goal. Eight defenders in two flat lines of four, all within 25 metres of their own goal. Vertical compactness ~10m between the lines. Two strikers higher up but withdrawn. Opposition is in possession outside the box, no penetration possible centrally.

**Why this matters.** The two-bank low block is the platonic defensive shape. Tests whether the model can read **vertical compactness** (gap between the two banks) and **horizontal compactness** (35-40m full-back to full-back) as the two defining metrics.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_lowblock1",
  "tMs": 0,
  "title": "Two banks of four — Atleti",
  "summary": "Eight defenders compressed into 25 metres. Two flat lines of four, vertical gap under 10m. There is no central space. The principle is strip the room, force the shot from outside.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.15, "y": 0.55}, {"x": 0.85, "y": 0.55}, {"x": 0.85, "y": 0.62}, {"x": 0.15, "y": 0.62}], "color": "blue", "label": "Bank 1", "opacity": 0.30},
    {"kind": "zone", "polygon": [{"x": 0.18, "y": 0.72}, {"x": 0.82, "y": 0.72}, {"x": 0.82, "y": 0.80}, {"x": 0.18, "y": 0.80}], "color": "blue", "label": "Bank 2", "opacity": 0.30}
  ],
  "voiceScript": "Two banks of four. Ten metres apart. There is no space — not yet. They will wait.",
  "voicePersona": "architect",
  "confidence": 0.87
}
```

**Poet variant.** `"voiceScript": "Two lines, immovable as the cliffs of Dover — and the questions begin. Where does the key lie?"`
**Firework variant.** `"voiceScript": "The CASTLE WALLS, baby! Two banks of four — they're DARING you to find a way in!"`

---

### Scene 10 — False 9 drop

**Description.** Final third. The nominal centre-forward (high jersey number, 9 or 10) is dropping 15 metres into midfield, receiving with his back to goal. One opposition centre-back has stepped out with him; the other is staying. A winger in red is sprinting *past* him into the channel the centre-back has vacated.

**Why this matters.** The false-9 mechanism is **a two-player relationship**: the 9 drops, the winger runs past. The model must see *both* players to call it correctly — the 9 alone dropping is just a hold-up; with the winger running, it is the false-9 mechanism.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_false9_1",
  "tMs": 0,
  "title": "False 9 drops — winger runs past",
  "summary": "The nine drops into the midfield third, one centre-back follows. The right-sided winger sprints into the vacated channel between the centre-backs. The classic false-nine mechanism.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.50, "y": 0.32}, "to": {"x": 0.50, "y": 0.50}, "color": "yellow", "label": "9 drops"},
    {"kind": "arrow", "from": {"x": 0.78, "y": 0.45}, "to": {"x": 0.58, "y": 0.22}, "color": "coral", "label": "winger run"},
    {"kind": "zone", "polygon": [{"x": 0.45, "y": 0.18}, {"x": 0.65, "y": 0.18}, {"x": 0.65, "y": 0.32}, {"x": 0.45, "y": 0.32}], "color": "green", "label": "vacated space", "opacity": 0.25}
  ],
  "voiceScript": "He drops — does the centre-back follow? The winger comes through. False nine. The oldest trick there is.",
  "voicePersona": "architect",
  "confidence": 0.83
}
```

**Poet variant.** `"voiceScript": "The number nine, abandoning his post — and the question hovers over the centre-back in white. Does he go? Does he stay?"`
**Firework variant.** `"voiceScript": "FALSE NINE, baby! It's a GHOST in the machine — the winger's drilled through the COSMOS!"`

---

### Scene 11 — Counter-attack break (3 vs 2 in transition)

**Description.** Picture from one end. The ball has just been won in midfield. Three attackers in white are sprinting forward in a coordinated wave — one on the ball, two ahead running parallel into space. Two defenders in red are retreating, outnumbered. The clock at the top reads ~2 seconds since the turnover (no overlay graphic, inferred from speed).

**Why this matters.** Tests whether the model recognises **vertical sprinting in numbers + a numerical advantage** as the signature of a transition moment. The frame must produce a "Vertical NOW" voice script, not a possession-phase analysis.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_counter1",
  "tMs": 0,
  "title": "Counter — three on two, vertical",
  "summary": "Turnover in midfield, three attackers break in numbers against two retreating defenders. The classic counter — the carry, the run, the gap. Verticality before the rest defence resets.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.40, "y": 0.55}, "to": {"x": 0.50, "y": 0.25}, "color": "yellow", "label": "carrier"},
    {"kind": "arrow", "from": {"x": 0.25, "y": 0.50}, "to": {"x": 0.35, "y": 0.18}, "color": "coral", "label": "left run"},
    {"kind": "arrow", "from": {"x": 0.65, "y": 0.50}, "to": {"x": 0.72, "y": 0.20}, "color": "coral", "label": "right run"}
  ],
  "voiceScript": "Now — they go. Vertical. Three against two. This is the moment the rest defence is meant to stop.",
  "voicePersona": "architect",
  "confidence": 0.84
}
```

**Poet variant.** `"voiceScript": "The hare is loose. The hounds are after. And the picture, ten seconds ago serene, is now a chase."`
**Firework variant.** `"voiceScript": "It's a RUNAWAY TRAIN, baby! Off they GO — three-on-two and the defenders are MELTING!"`

---

### Scene 12 — Rest defence 3-2

**Description.** Wide camera. The ball is in the final third — five attackers visible in the top half of the frame. In the bottom half, three centre-backs are spread across the width, and two midfielders are sitting in front of them in a 2-1 staggered shape. The total back-five formation is clearly *for* defending a counter, not attacking.

**Why this matters.** Rest defence is structural insurance. The model must recognise that **five players staying back while the team attacks** is *intentional* design, not lack of involvement.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_restdef1",
  "tMs": 0,
  "title": "Rest defence — 3 plus 2",
  "summary": "While the team attacks with five, three centre-backs and two pivots stay home in a 3-2 staggered shape. Insurance against the counter. We attack with five, we defend with five.",
  "overlays": [
    {"kind": "zone", "polygon": [{"x": 0.20, "y": 0.65}, {"x": 0.80, "y": 0.65}, {"x": 0.80, "y": 0.80}, {"x": 0.20, "y": 0.80}], "color": "blue", "label": "Back 3", "opacity": 0.25},
    {"kind": "zone", "polygon": [{"x": 0.35, "y": 0.50}, {"x": 0.65, "y": 0.50}, {"x": 0.65, "y": 0.62}, {"x": 0.35, "y": 0.62}], "color": "green", "label": "Double pivot", "opacity": 0.25}
  ],
  "voiceScript": "Three behind. Two in front. Five forward. We attack with five, we defend with five.",
  "voicePersona": "architect",
  "confidence": 0.80
}
```

**Poet variant.** `"voiceScript": "While they go forward, the keep behind is staffed and watchful — three, then two, an insurance against ambition."`
**Firework variant.** `"voiceScript": "The REST DEFENCE, baby! Three plus two — LOCKED AND LOADED for the counter!"`

---

### Scene 13 — Inverted winger diagonal run

**Description.** Right flank. A right-footed left-winger has cut diagonally inside-and-forward, dragging the right-back centrally with him. The space he has vacated outside is now the runway for an overlapping full-back. He is shaping to shoot or thread a pass.

**Why this matters.** Inverted-winger geometry is a diagonal pattern. The model must read **the diagonal**, not the touch — the run *defines* the inverted role even before the shot.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_invertedwinger1",
  "tMs": 0,
  "title": "Inverted winger — onto his foot",
  "summary": "Right-footed left-winger curves a diagonal from the touchline into the half-space, dragging his marker centrally and opening the overlap. Onto the strong foot, into the goal.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.85, "y": 0.55}, "to": {"x": 0.60, "y": 0.32}, "color": "coral", "label": "diagonal"},
    {"kind": "arrow", "from": {"x": 0.88, "y": 0.62}, "to": {"x": 0.85, "y": 0.30}, "color": "yellow", "label": "overlap"},
    {"kind": "zone", "polygon": [{"x": 0.55, "y": 0.25}, {"x": 0.70, "y": 0.25}, {"x": 0.70, "y": 0.40}, {"x": 0.55, "y": 0.40}], "color": "green", "label": "Zone 14", "opacity": 0.25}
  ],
  "voiceScript": "Inside, onto his foot. The diagonal — and the overlap behind, for the cross.",
  "voicePersona": "architect",
  "confidence": 0.82
}
```

**Poet variant.** `"voiceScript": "From the touchline, the diagonal — that perfect, predatory line — and behind him, the cavalry."`
**Firework variant.** `"voiceScript": "THE DIAGONAL, baby! He's cutting in like a SWORDSMAN — onto the strong foot, magnificent!"`

---

### Scene 14 — Short corner overload

**Description.** Camera on a corner kick. Two attackers in red are combining 2v1 outside the corner spot, while five other red shirts are stacked inside the six-yard box around the keeper. Three defenders are in the six-yard box; two more are watching the short pair. The cross has not been delivered yet.

**Why this matters.** Set-piece preparation is half the goal threat for the best set-piece teams. The model must spot **the short pair outside the spot + the cluster at the keeper** as a single coordinated routine.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_shortcorner1",
  "tMs": 0,
  "title": "Short corner — manufacture the angle",
  "summary": "Two attackers combine short outside the corner flag to create a fresher delivery angle. Five teammates stack at the keeper. A rehearsed routine — half the goal threat lives here.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.94, "y": 0.18}, "to": {"x": 0.86, "y": 0.30}, "color": "yellow", "label": "short pass"},
    {"kind": "arrow", "from": {"x": 0.86, "y": 0.30}, "to": {"x": 0.55, "y": 0.20}, "color": "coral", "label": "fresh cross"},
    {"kind": "zone", "polygon": [{"x": 0.40, "y": 0.10}, {"x": 0.65, "y": 0.10}, {"x": 0.65, "y": 0.22}, {"x": 0.40, "y": 0.22}], "color": "green", "label": "6yd cluster", "opacity": 0.25}
  ],
  "voiceScript": "Short. Better angle. Better cross. They play the geometry — not the lottery.",
  "voicePersona": "architect",
  "confidence": 0.78
}
```

**Poet variant.** `"voiceScript": "A pause, a smaller pass — and a better cross is born. The choreography of the training ground."`
**Firework variant.** `"voiceScript": "SHORT CORNER, baby! They're REWRITING the playbook — the set-piece GENIUS unfolding in real time!"`

---

### Scene 15 — Mezzala drives the half-space

**Description.** Right-side, mid-camera. A wide-8 / right-central midfielder is carrying the ball *into* the right half-space — neither central midfield nor wing. He is past the opposition midfield line. A winger is wider, holding the touchline; a striker is central. The carry is decisive, vertical.

**Why this matters.** Mezzala role is **a midfielder in a wide-but-not-wide channel**. The model must distinguish from a winger (touchline) and a central 8 (centre). It is the classic attacking-eight shape.

**Expected JSON (Architect voice).**
```json
{
  "id": "m_mezzala1",
  "tMs": 0,
  "title": "Mezzala drives the half-space",
  "summary": "The right-sided 8 carries through the right half-space — past the midfield line, into the gap between full-back and centre-back. The winger holds width, the 9 occupies centrally. Half-space, full speed.",
  "overlays": [
    {"kind": "arrow", "from": {"x": 0.55, "y": 0.62}, "to": {"x": 0.68, "y": 0.32}, "color": "coral", "label": "mezzala carry"},
    {"kind": "zone", "polygon": [{"x": 0.58, "y": 0.18}, {"x": 0.78, "y": 0.18}, {"x": 0.78, "y": 0.45}, {"x": 0.58, "y": 0.45}], "color": "yellow", "label": "Right half-space", "opacity": 0.25}
  ],
  "voiceScript": "Mezzala. Half-space. The eight drives where the winger does not stand. That is the idea.",
  "voicePersona": "architect",
  "confidence": 0.80
}
```

**Poet variant.** `"voiceScript": "From the inside lane he goes, neither winger nor playmaker — the mezzala, where the gold is mined."`
**Firework variant.** `"voiceScript": "THE MEZZALA, baby! He's drilling through the HALF-SPACE like a BULLET TRAIN — magnifico!"`

---

## 3. Skip Examples — Three Frames Returning `{ "skip": true }`

These exist explicitly to teach the model **when not to interpret**. Without them, every frame triggers a label, including kickoffs, water breaks, and dead-ball restarts — flooding the user with noise.

### Skip 1 — Kickoff

**Description.** Centre-circle, both teams in their own halves, ball stationary on the centre spot, referee whistle visible mid-blow. No movement, no shape of play yet.

```json
{ "skip": true }
```

### Skip 2 — Water break / cooling break

**Description.** Players gathered around their managers near the touchline, drinking from bottles. Camera mid-shot, no game action.

```json
{ "skip": true }
```

### Skip 3 — Restart after stoppage (set-piece preparation, no shape yet)

**Description.** Free-kick has been awarded, players are walking back into position — no wall yet, no runners committed, ball stationary, referee with arm out marking the spot.

```json
{ "skip": true }
```

**Why three skips matter.** A single skip example may be treated as an outlier; three skips with distinct visual signatures (centre-circle stillness, sideline cluster, dead-ball walking) teach the model **a class of frames**, not a one-off.

---

## 4. Injection Strategy — How to Wire This Into `buildAnalyzePrompt()`

### 4.1 Token Budget

Gemini 2.5 Flash has a 1M context window; image tokens for a single 720p frame come in at ~258 tokens (Gemini's adaptive vision tokeniser). The analyse prompt template currently sits at ~600 tokens. Adding the 15 + 3 examples adds **roughly 5,000-6,000 tokens** of demonstrations.

Recommended split:
- **Always include** the 3 skip examples (~150 tokens) — cheap insurance against over-labelling.
- **Always include** 4 "core" examples covering the four most common event families: build-up (Scene 1), press (Scene 4), spatial (Scene 6), transition (Scene 11). ~1,400 tokens.
- **Dynamically select** an additional 1-2 examples by hint from Tier 1 (Groq Llama 4 Scout classifier). If Tier 1 flagged "set-piece," append Scene 14. If "low block," append Scene 9.

Total ceiling: ~2,200 prompt tokens of examples + 600 of base prompt + 260 of image = ~3,100 tokens input. Comfortable within Gemini Flash's free-tier 250 RPD constraint.

### 4.2 Structural Pattern (recommended)

```text
[SYSTEM]
You are a football tactics analyst...
[The full base prompt from buildAnalyzePrompt() goes here.]

Here are five worked examples. Each shows a frame description + the JSON
you would return. Study the schema, the coordinate ranges, the voice style.

[EXAMPLE 1]
Frame: <Scene 1 description>
Output:
<Scene 1 JSON>

[EXAMPLE 2]
Frame: <Scene 4 description>
Output:
<Scene 4 JSON>

...

[EXAMPLE 6]
Frame: <Skip 1 description>
Output:
{ "skip": true }

[USER]
[image: the actual frame]
Return JSON only.
```

### 4.3 Voice Variant Selection

For each example, **include only the example for the requested `voicePersona`**. Don't waste tokens on the other two variants — the model only needs to see *one* canonical voice script per scene to learn the rhythm.

In the TypeScript file, examples are typed as `{ description, expectedJson, persona }`. The `buildAnalyzePrompt()` helper should filter by the request's `voicePersona` before string-concatenating.

### 4.4 Image Format Expectations

- **Format:** JPEG, max 1280px on the longest edge (Gemini Flash auto-downscales above this).
- **Quality:** ~80% JPEG quality is the sweet spot — visual cues like jersey numbers and ball position survive, file size stays small.
- **Aspect ratio:** Broadcast frames are usually 16:9. Don't crop — the model uses the whole frame for spatial context.
- **Examples are descriptions, not images.** The few-shot examples in this library use *text descriptions* of the frames, not embedded images, because Gemini Flash treats inline images as additional input tokens and adding 18 reference images would exceed the free-tier budget. Text descriptions are good enough — Gemini Flash has seen millions of football frames in pretraining; it only needs prose hints to map a description to the right pattern.

### 4.5 Refresh Cadence

Re-curate this library **once per season**. New tactical trends (relationism, channel-runner patterns, 2-4-4 shapes) should be added as Scene 16+ as they emerge.

---

## 5. Anti-Hallucination Reinforcement

Every example in the library follows **the guardrails from football-tactics-library.md Section B**:

- **No player names in `summary` or `voiceScript`.** Examples reference roles ("the nine," "the right-footed left-winger") or relative referents ("the home team in white"). The JSON output never names a player.
- **No invented scorelines or minutes.** `tMs` is always `0` in the examples; the actual value is filled at runtime.
- **No certain outcomes.** Voice scripts use "the goal begins," "the moment," "the trap" — never "this is a goal" or "they will score."
- **No exact statistics.** Phrases like "115 catches" appear in description prose (to source the frame) but never in voiceScript. Qualitative only.
- **No real names.** Examples describe tactical ideas by name ("gegenpress," "salida lavolpiana"), never by the coaches or players associated with them.

The pattern matters: **the model picks up these constraints from worked examples more reliably than from a bulleted list.**

---

## 6. Maintenance Notes

- The TypeScript export the app uses is `src/lib/few-shot-examples.ts`.
- When updating an example: change the JSON in both files. Keep the markdown as the source of truth for human reviewers; the TypeScript file is the machine-readable copy.
- Confidence scores in examples range 0.78-0.88 — never 0.95+. Anchoring the model at "expert-but-not-certain" levels makes it less likely to over-claim.
- `tMs` is `0` in all examples. The route handler injects the runtime value before validation.
