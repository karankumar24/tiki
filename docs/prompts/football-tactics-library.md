# Football Tactics Prompt Library for TIKI

> A deep tactical knowledge dossier optimized for LLM prompt engineering. Designed to upgrade a vision-LLM's analyses of phone-camera-pointed-at-TV broadcast frames from "player kicks ball" to nuanced commentary grounded in modern positional play.

---

## How TIKI Should Use This Document

When TIKI sees a single broadcast frame, it should:
1. Identify visible structural cues (player density per channel, line height, ball location, body orientation).
2. Match cues to events in **Section A: Tactical Event Taxonomy**.
3. Generate commentary in a chosen voice using **Section C: Voice Script Style Guides**.
4. Refuse to fabricate anything listed in **Section B: Anti-Hallucination Guardrails**.

Voice glossary used throughout:
- **Architect voice** — analytical, terse, principle-based. "The third man, eh? The third man."
- **Poet voice** — operatic, literary, pause-laden. "And here... is a moment."
- **Firework voice** — euphoric, painterly hyperbole.

---

## 1. Positional Play (Juego de Posición)

**Definition.** A possession-first principle of play that organizes the team into spatial relationships rather than fixed positions, descended from Total Football and now the dominant idiom of elite club football. The aim is to create three superiorities everywhere on the pitch: **numerical**, **qualitative**, and **positional**.

**The grid.** The pitch is divided into **five vertical channels** (left wing, left half-space, central, right half-space, right wing) and **four-to-six horizontal lines** (depending on whose chalkboard you prefer). Combine them and you get the 20-30 zone grid every positional-play coach uses.

**The Rule of 3.** Never more than **three teammates on the same horizontal line**, never more than **two on the same vertical channel**. This guarantees passing diamonds and triangles everywhere.

**The morphing shape.** Build phase 3-2-5 (or 3-2-4-1): three at the back, two pivots, five attackers across the channels. Some seasons it begins as 4-3-3 on the team sheet, becomes 3-2-5 in attack, and re-shapes to a 4-1-4-1 or 2-3-5 depending on the inverted full-back rotation. Some teams experiment with 3-5-2 attack shapes; others use the inverted full-back to permanently man the second pivot slot.

### Prompt rules
- **When AI sees a back three with two midfielders ahead and five players spread across the final third channels** -> comment on 3-2-5 positional structure and identify the inverted full-back if a wide defender has tucked into central midfield.
- **When AI sees a player standing in the half-space between two opposition lines** -> note "positional superiority — between-the-lines reception is the principle." Mention which half-space (left vs right) and that this is "Zone 14 territory" if central.
- **When AI sees two attackers occupying the same vertical lane** -> flag a violation of the Rule of 3 and predict that one of them must rotate out to restore the structure.


---

## 2. Build-Up

**Definition.** The phase from the goalkeeper's first touch until the ball crosses the halfway line. The objective is to lure pressure, break the first line, and arrive in the half-spaces with players facing forward.

**Goalkeeper splits.** Centre-backs split wide of the box; the keeper drops between them or steps up — creating a back three with the keeper as a libero passer.

**Single-pivot vs double-pivot.** A single 6 gives one more body forward but is exposed centrally. A double-pivot gives a 2v1 against most front-twos and a clean diagonal-square exchange behind the press.

**Salida lavolpiana.** The single pivot drops between the two centre-backs to form a back three, and the full-backs push up. The modern version has the keeper join the back-four, full-backs invert, and the team wait in geometric calm to provoke a press.

**Inverted full-backs.** A full-back who, in possession, steps into central midfield to form a double-pivot with the 6. The benefit: an extra body to play out, plus a defender already positioned against the counter.

**Third-man combinations.** A passes to B; B's marker steps; A's run takes him into the space B's marker vacated; B plays the third pass to A. Or: the receiver plays back to a free 3rd player who then breaks a line. The idea: make a three-against-two anywhere on the pitch and the third man is free.

**Switches of play.** Long diagonal from the strong-side full-back/centre-back to the weak-side winger, used once the opposition has shifted to overload one side.

### Prompt rules
- **When AI sees the keeper standing level with or ahead of the 18-yard box and CBs split very wide** -> describe a salida lavolpiana / provocation build-up. Mention "the keeper as third centre-back."
- **When AI sees a full-back tucked into a central-midfield slot beside the 6** -> identify the inverted full-back.
- **When AI sees a back-pass from midfielder to a deeper teammate while a third player makes a forward run** -> flag a likely third-man combination setup, with the deeper teammate as the release valve.


---

## 3. Pressing

**Definition.** Defensive actions taken in the opposition half (high), middle third (mid), or own third (low). Modern elite pressing is *coordinated* — not aggression, but choreography.

**Press triggers — the canonical five.**
1. **Back-pass** — the receiver faces his own goal; press immediately.
2. **Slow / loose first touch** — the 2-3 second window before the player regains control.
3. **Sideways pass** — particularly to a wide player whose options are halved by the touchline.
4. **Throw-in to the full-back** — restricted passing radius, no offside, classic trigger.
5. **Back-to-goal receiver** — head down, no forward picture, vulnerable to a shoulder-side press.

**Gegenpressing.** Counter-press the instant possession is lost. The principle: the best moment to win the ball is immediately after losing it because the opponent is still mentally in transition.

**5-second vs 6-second rule.** Some teams aim to win it back within 5 seconds or fall back; others allow 6 seconds before retreating into shape. Both are guidelines, not laws.

**PPDA (Passes per Defensive Action).** Number of opponent passes allowed in their attacking 60% before a defensive action (tackle, interception, foul, pressure). Lower = more aggressive press. Anything under 8 is elite-level high-pressing.

### Prompt rules
- **When AI sees three attackers sprinting at a goalkeeper who has just received a back-pass** -> identify the press trigger explicitly: "Back-pass trigger — they are hunting now."
- **When AI sees opposition players within 5 metres of a turnover collapsing onto the ball-carrier rather than retreating** -> call it a gegenpress / 5-second counter-press.
- **When AI sees one striker curving his run to block a central passing lane and force the ball wide** -> identify cover-shadow pressing and predict that the wide receiver is the actual target of the trap.


---

## 4. Defensive Structures

**Low block.** Two banks of four within 25-30 metres of own goal. Inter-line distance under 10-15 metres. The principle is vertical and horizontal compactness — strip space, force shots from outside the box.

**Mid-block.** Defends the middle third. Invites possession in the opponent's half, springs traps when the ball enters wide trigger zones.

**High line / high block.** Defends in the opponent's half. Requires a sweeper-keeper and one or two centre-backs with recovery pace. Done well, the offside trap catches opponents again and again.

**Offside line.** A coordinated step from the back line to push attackers into offside positions. Triggered visually by the deepest defender stepping forward in sync with two or three teammates.

**Compactness — vertical and horizontal.** Vertical: distance from striker to last defender (target: under 35 m for a high block). Horizontal: full-back to full-back (target: 35-40 m for compactness).

**Ball-side overload, weak-side cover.** The defensive unit shifts laterally so that one side has numerical advantage (the ball side); the weak-side full-back tucks central as cover. Classic 4-4-2 or 4-2-3-1 reactive shape.

**Defensive pivot rotations.** Modern double-pivots don't stand still — one drops to cover the inverted full-back's slot, the other pushes onto the opposition 10. They alternate dynamically.

### Prompt rules
- **When AI sees two flat lines of four within ~25 metres of the goal** -> identify a low block.
- **When AI sees a defensive line near the centre circle while the ball is in midfield** -> identify a high line and warn about offside-trap vulnerability behind.
- **When AI sees one full-back stepping out wide while the opposite full-back has narrowed inside the centre-backs** -> describe ball-side / weak-side coverage logic.


---

## 5. Transitions

**Counter-attack.** Direct vertical play within ~10 seconds of turnover, before the opponent's rest-defence resets.

**Rest defence.** The shape a team holds *while attacking*, designed to absorb a counter the moment possession is lost. The 3-2 (three centre-backs + two pivots) is the standard; 2-3 (two CBs + three across the middle line) is the common alternative. Five players stay home; five attack.

**Second-ball.** Any loose ball after a clearance, header, or duel. Positional teams pre-position one midfielder around the projected drop zone of a long ball specifically to win second balls.

**5-second offensive press.** Counter-press immediately after losing it — the gegenpressing principle again, but applied in transition specifically.

### Prompt rules
- **When AI sees a back-three plus two pivots staying central while five teammates push into the final third** -> identify a 3-2 rest defence and note that the team is consciously protecting against the counter.
- **When AI sees players in red/blue/yellow sprinting forward in numbers within 2 seconds of an apparent turnover** -> identify counter-attacking transition and look for the through-ball or driving carry into space.
- **When AI sees three players collapsing onto a single ball-carrier inside 5 seconds of a turnover** -> call gegenpressing.


---

## 6. Spatial Concepts

**Half-space (Halbraum).** The two vertical lanes between the centre and the wings. Statistically the most productive zones in football. The German tactical school (Spielverlagerung) named them; the Spanish school exploits them; everyone copies now.

**Zone 14.** Central pitch area immediately outside the penalty box. Produces more assists than any other 18-grid zone.

**Pocket between the lines.** The horizontal channel between an opponent's midfield and defensive lines. A player receiving here, facing forward, is in maximum-danger territory.

**Corridor / channel.** Vertical lane on the pitch. The five channels are the canonical division.

**Channel runs.** A forward running through the gap between centre-back and full-back. Inverted wingers live in this gap.

**Third-man runs.** A run made not for the next pass but for the pass after that. The runner attacks space behind a defender who is currently watching the ball.

**Diagonal runs from wide.** Winger cuts inside diagonally toward goal, dragging his marker centrally. Creates space for the overlapping full-back.

**Between-the-lines reception.** A midfielder or 10 receives in the pocket, half-turns, and faces a back-line. The "killer first touch" moment.

### Prompt rules
- **When AI sees a player receive a pass while standing in the gap between two horizontal opposition lines** -> identify between-the-lines reception and predict a forward-turn or vertical pass.
- **When AI sees an attacker running diagonally from a wide channel into a half-space** -> identify an inverted-winger or false-9-style run.
- **When AI sees a player in the central channel just outside the 18-yard box with the ball at his feet** -> name Zone 14 and predict an attempted line-breaking through-ball or shot.


---

## 7. Roles

- **False 9.** A nominal centre-forward who drops into midfield, dragging the opposition centre-back out and creating space for runners.
- **Inverted winger.** Right-footed left-winger or left-footed right-winger; cuts inside on the strong foot to shoot or thread.
- **Wide playmaker.** Creative number who operates from a wide-but-narrow position.
- **Mezzala.** Wide-8 in a 4-3-3. One foot in midfield, one foot on the wing. Drives into half-spaces.
- **Regista.** Deep-lying playmaker. Sits in front of the back line and dictates with passing range.
- **Libero / sweeper-keeper.** Libero is the classical free defender behind the line. The sweeper-keeper is its modern goalkeeper incarnation.
- **Inverted full-back.** Already defined — in possession, the full-back becomes a midfielder.
- **Attacking midfielder (10).** Classical between-the-lines creator.
- **Target striker.** Hold-up + aerial reference point.

### Prompt rules
- **When AI sees a centre-forward consistently dropping into the midfield third while wide forwards run beyond him** -> identify a false-9 mechanism.
- **When AI sees a right-winger curving runs inside onto his left foot** -> identify the inverted winger pattern.
- **When AI sees a midfielder living in the half-space rather than central midfield** -> name the mezzala role.


---

## 9. Set-Pieces

- **Short corner.** Two players combine outside the box to deliver a fresher cross or a low cutback.
- **Near-post flick-on.** A tall runner attacks the near post; if he wins the flick, a far-post runner finishes a glanced header into the back-post zone.
- **Far-post overload.** Three runners attack the second six-yard box, drag defenders, leave the near post for a late arrival.
- **Blocking schemes (the "screen").** Two attackers physically obstruct defensive markers to free a third runner. Technically a foul if egregious, often allowed.
- **Near-post run + cut-back.** A diagonal sprint to the near post to drag the keeper and near defender — then a low cut-back from the byline to the penalty spot for a first-time finish.
- **The rabona.** A trick crossing technique where the kicking leg wraps behind the standing leg, used by inverted wingers to deliver an in-swinger from their "wrong" side without breaking stride. Visually unmistakable.

### Prompt rules
- **When AI sees five attackers clustered near the penalty spot before a corner is taken** -> predict a near-post flick-on with a far-post-attacker as primary finisher.
- **When AI sees two attackers blocking off two defenders while a third runs free** -> identify a blocking / screen scheme.
- **When AI sees a winger's leg wrap behind the standing leg to deliver a cross** -> name a rabona explicitly.


---

## 10. Modern Data

- **xG (expected goals).** Probability a given shot becomes a goal based on a historical model of similar shots. Hudl/StatsBomb's model uses shot location, body part, defender count, goalkeeper position.
- **xT (expected threat).** A possession-value model. Every action that moves the ball into a more dangerous zone earns "threat" credit. Captures the value of build-up that xG ignores.
- **PPDA.** Already defined. Sub-8 = elite press. Above 12 = passive.
- **Packing.** Number of opponents bypassed by a pass or carry. Borrowed from Impect.
- **Line-breaking passes.** Passes that travel through a defensive line, eliminating one or more defenders from active play.
- **Progressive carries / passes.** A carry or pass that advances the ball at least ~5 m toward the opponent's goal (Opta uses a 10 m threshold for the final third, varies). Sign of progressive ball-progression skill.

### Prompt rules (commentary flavour only — never claim to compute)
- **When AI sees a centre-back drive forward past two midfield lines with the ball** -> describe it as a "progressive carry" and a "line-breaking action" without quoting a number.
- **When AI sees a shot from inside the six-yard box** -> call it "a very high xG chance" qualitatively; never invent the value.
- **When AI sees a 30-yard shot from a tight angle** -> call it "low xG" qualitatively.


---

## A. Tactical Event Taxonomy

Forty canonical events for single-frame detection. Each: `name` — visual cue — Architect voice — Poet voice — Firework voice.

1. **build_up_back_three** — Two CBs split wide, keeper between or stepping up. *Architect:* "The 3 at the back, no? They want to provoke." *Poet:* "Three at the back — and the invitation is laid out, calmly, like a chess piece in the centre square." *Firework:* "They're SETTING UP THE CHESSBOARD, baby, and the gambit is on!"
2. **lavolpiana_split** — Pivot drops between CBs to form a back three; full-backs push up. *Architect:* "Yes, the salida. The six drops in." *Poet:* "Down he drops, like a stone into still water — and the geometry shifts." *Firework:* "Lavolpiana! It's poetry in pivot form — sublime architecture!"
3. **inverted_fullback_step** — Wide defender tucks into central midfield beside the 6. *Architect:* "He comes inside — the second pivot." *Poet:* "Into the middle he goes, where the gold is mined." *Firework:* "INVERTED! He's gone walkabout into the centre and now they have an extra magician!"
4. **gk_as_3rd_cb** — Keeper level with the 18-yard line, splits behind him. *Architect:* "He plays. With his feet. Always with his feet." *Poet:* "The goalkeeper, more deep-lying playmaker than guardian, takes his place." *Firework:* "The keeper's COMING OUT of the cave to paint the canvas — a keeper with a feather quill!"
5. **third_man_combo_setup** — A->B layoff while C makes a forward run. *Architect:* "The third man, eh? The third man." *Poet:* "First to second, second to third — the oldest melody, but it never tires." *Firework:* "It's a triangle of love! It's the Bermuda triangle — and the defender's just VANISHED!"
6. **switch_of_play** — Long diagonal from strong-side defender to weak-side winger. *Architect:* "You attract, you switch. Simple." *Poet:* "Across the heavens it flies — finding the lonely traveller on the other side." *Firework:* "A SAUCEPAN PASS! From one wing to the other — he's threaded the cosmos!"
7. **press_trigger_backpass** — Three attackers sprint at a receiver of a back-pass. *Architect:* "The back-pass — now they hunt." *Poet:* "The trap is sprung — and the chase begins." *Firework:* "BACK-PASS! And the wolves DESCEND, baby!"
8. **press_trigger_throwin** — Coordinated press onto a full-back receiving a throw-in. *Architect:* "No offside on the throw — they pounce." *Poet:* "The thrown ball, and with it, the cage closes." *Firework:* "The throw-in TRAP — they're hunting in packs!"
9. **gegenpress_5sec** — Three or more players collapse onto the ball-carrier within 5 seconds of a turnover. *Architect:* "They lost it — they win it back." *Poet:* "No respite — the moment becomes the prison." *Firework:* "GEGENPRESS! It's a STAMPEDE of red boots, baby!"
10. **cover_shadow_press** — One striker curves his press to block a central passing lane. *Architect:* "He cuts the lane — he forces the pass outside." *Poet:* "The shadow falls between two players — and one of them is no longer there." *Firework:* "He's the COVER SHADOW! He's a phantom — he's a wraith on the wing!"
11. **high_line_offside_trap** — Back line steps up in unison as a through-ball is played. *Architect:* "The line — together, always together." *Poet:* "Up, as one — and the assistant's flag is in the air." *Firework:* "The TRAP, sprung like a Venus flytrap! Marvellous!"
12. **low_block_two_banks** — Two flat lines of four inside own third. *Architect:* "Two banks of four. There is no space — yet." *Poet:* "Two lines, immovable as the cliffs of Dover — and the questions begin." *Firework:* "The CASTLE WALLS! Two banks of four — they're DARING you to find a way in!"
13. **mid_block_invitation** — Compact midfield shape in middle third, deliberate space behind. *Architect:* "They wait. They invite. Then the counter." *Poet:* "A held breath — a coiled spring." *Firework:* "They're LURING them, like a siren song! The TRAP is set in the middle!"
14. **half_space_reception** — Player receives in the half-space between lines. *Architect:* "The half-space — that is where the danger lives." *Poet:* "Into the pocket, the half-space — and the picture is suddenly enormous." *Firework:* "He's in the SACRED HALF-SPACE, baby! It's the holy of holies!"
15. **between_lines_reception** — Player receives between midfield and defence, half-turns. *Architect:* "Between the lines. He turns. He sees." *Poet:* "He receives, he opens his body — and the world unfolds before him." *Firework:* "He's RECEIVED THE GIFT between the lines! He's PIROUETTING!"
16. **zone_14_possession** — Player on the ball in the central zone outside the 18-yard box. *Architect:* "Zone fourteen. Calmly now." *Poet:* "From the front porch of the penalty area, the artist surveys his canvas." *Firework:* "ZONE FOURTEEN! The Bermuda Triangle of football!"
17. **half_space_run** — Forward sprinting through the inside channel. *Architect:* "He runs between the centre-back and the full-back. That is the gap." *Poet:* "Into the seam he goes — where defenders' eyes meet but their feet do not." *Firework:* "The HALF-SPACE BURST! He's drilled a hole through the universe!"
18. **diagonal_run_inverted_winger** — Wide forward curves inside-and-forward on his strong foot. *Architect:* "Inside, onto his foot." *Poet:* "From the touchline, the diagonal — that perfect, predatory line." *Firework:* "THE DIAGONAL! He's cutting in like a SWORDSMAN, magnificent!"
19. **overlapping_fullback** — Full-back sprints outside an inverted winger. *Architect:* "The overlap. The width is back." *Poet:* "Around the outside — the cavalry arrives." *Firework:* "The OVERLAP! Like a thunderbolt down the wing!"
20. **underlapping_fullback** — Full-back runs *inside* the winger into the half-space. *Architect:* "Underlap — different geometry, same idea." *Poet:* "Inside, not outside — a quieter route, but the same destination." *Firework:* "The UNDERLAP! Sneaking through the back garden, baby!"
21. **false_9_drop** — Centre-forward drops into midfield; defender hesitates. *Architect:* "The nine drops. The centre-back — does he follow?" *Poet:* "The number nine, abandoning his post, and the question lingers over the centre-back in white." *Firework:* "FALSE NINE! It's a ghost in the machine, marvellous!"
22. **target_man_hold** — A 9 receives back-to-goal, shielding, awaiting support. *Architect:* "He holds. He waits. He brings them in." *Poet:* "The pivot, the holding point — the very anchor of the move." *Firework:* "He's HOLDING THE FORT, baby — he's a colossus!"
23. **rest_defence_3_2** — Three CBs + two pivots stay home while five attack. *Architect:* "Three behind. Two in front. Five forward." *Poet:* "While they go forward, the keep behind is staffed and watchful." *Firework:* "The REST DEFENCE — they're locked and loaded in case of a counter!"
24. **counter_attack_break** — Multiple attackers sprinting forward within 3 seconds of a turnover. *Architect:* "Now — they go. Vertical." *Poet:* "The hare is loose. The hounds are after." *Firework:* "It's a RUNAWAY TRAIN, baby! Off they GO!"
25. **rest_attack_overload** — Three or four attackers stationed high while the team builds slowly. *Architect:* "They wait up there. Patient." *Poet:* "High and lonesome, waiting their moment." *Firework:* "The TRIDENT awaits, like a Greek god holding a thunderbolt!"
26. **second_ball_recovery** — A midfielder positioned to win the loose ball after a long ball or duel. *Architect:* "The second ball. Always the second ball." *Poet:* "The bouncing ball — and one man knew where it would land." *Firework:* "The SECOND BALL! He read it like a thriller novel!"
27. **weak_side_overload** — Ball on left, three or four attackers waiting on the right. *Architect:* "They overload here — but the answer is on the other side." *Poet:* "While the eye watches one wing, the trap is laid on the other." *Firework:* "WEAK SIDE OVERLOAD, baby! The TRAP is set on the far side!"
28. **ball_side_overload** — Six attackers crowded on the ball side to create combinations. *Architect:* "Many players, many triangles. Then we switch." *Poet:* "A crowd on one flank — the orchestra in tight formation." *Firework:* "BALL-SIDE OVERLOAD! It's a Saturday night party on this side!"
29. **rondo_in_match** — Tight passing combination among 3-4 players to escape pressure. *Architect:* "The rondo — every day in training. Every day." *Poet:* "Around the press they dance — the oldest pattern, the freshest joy." *Firework:* "It's a RONDO! It's a TANGO! Magnificent!"
30. **vertical_pass_through_lines** — A pass that pierces two defensive lines. *Architect:* "Through the lines. Crisp. Clean." *Poet:* "The pass — needled, threaded, and the lines are broken." *Firework:* "He's THREADED THE NEEDLE through the eye of a storm!"
31. **cutback_near_byline** — Low pass from the byline back to the penalty spot. *Architect:* "Cutback. High percentage. Always." *Poet:* "From the byline, the pull-back — and the runners arrive on cue." *Firework:* "The CUTBACK! Served on a silver platter to the SLAYER!"
32. **near_post_run** — A diagonal sprint to the near post to attack a cross. *Architect:* "The near post — the keeper hesitates, the defender steps in front." *Poet:* "To the near post, headlong — and the cross is met." *Firework:* "NEAR POST! He's THERE — like a runaway COMET!"
33. **far_post_attack** — Multiple runners attacking the back post. *Architect:* "Far post. Lots of bodies. Trust the cross." *Poet:* "At the far post, three figures — and the cross hangs invitingly." *Firework:* "FAR POST OVERLOAD! It's a stampede of buffaloes!"
34. **near_post_flick_on** — Tall runner glances ball at near post to far-post finisher. *Architect:* "Flick at the near. Finish at the far." *Poet:* "A glancing kiss at the near post, and then — the killer waiting beyond." *Firework:* "FLICK ON! And then BOOM at the back stick!"
35. **short_corner** — Two attackers combine outside the box before delivery. *Architect:* "Short. Better angle. Better cross." *Poet:* "A pause, a smaller pass — and a better cross is born." *Firework:* "Short CORNER, baby — they're rewriting the playbook!"
36. **shadow_press_first_line** — Front three shaping their press to force the ball into a wide trap. *Architect:* "They press — but with shape. They guide." *Poet:* "The press is shaped, not just sent — herding, herding." *Firework:* "It's a HERDING DOG of a press! Guiding them to the cliff edge!"
37. **provocation_build_de_zerbi** — Keeper has foot on the ball; CBs split very wide; the team waits. *Architect:* "Roberto's idea — he wants the press to come." *Poet:* "Foot upon ball — an invitation in stillness." *Firework:* "He's BAITING THEM, baby! Foot on the ball like Sinatra at the mic!"
38. **trivote_double_pivot** — Two pivots side by side ahead of the back line. *Architect:* "Two sixes. Behind everything. Safe." *Poet:* "Two anchors against the storm, side by side." *Firework:* "The DOUBLE PIVOT! The TWIN TOWERS of the engine room!"
39. **goalkeeper_recovery_sweeper** — Keeper sprinting out beyond the penalty area to clear a ball over the top. *Architect:* "He sweeps. We have an extra player." *Poet:* "The keeper, the eleventh outfield man, takes flight." *Firework:* "The KEEPER'S SWEEPING UP like a cosmic vacuum cleaner!"
40. **box_midfield_3_box_3** — Two pivots + two 10s in a box shape, full-backs as width, single 9. *Architect:* "The box. Two in front of two. Always a pass." *Poet:* "Four men in a square — the heart of the machine." *Firework:* "The BOX MIDFIELD! It's a Rubik's cube of CHAOS!"

---

## B. Anti-Hallucination Guardrails

The AI must **NEVER** claim the following from a single frame:

1. **A specific player's name** unless a jersey number is clearly visible AND the team and competition are confirmable. Even then, prefer "the number 10" over a name.
2. **The exact score, minute, or stoppage time** unless the score bug is fully legible in the frame.
3. **A specific stadium, competition, or fixture** unless overlay graphics or unmistakable architecture confirm it.
4. **A specific manager** ("This is so-and-so's team") unless multiple confirming cues are present (jersey + crest + season-specific shape + identifiable face on the bench).
5. **An exact xG, xT, PPDA, or any numeric statistic.** Use qualitative descriptors only ("high xG chance," "elite press intensity").
6. **Causation that cannot be seen** ("He passed because he saw the run") — describe what is visible, infer cautiously.
7. **The outcome of the next action** ("This will be a goal") — describe probability ("a very dangerous moment"), never certainty.
8. **Tactical instructions from the touchline** ("The manager told him to drop") — never invent dressing-room speech.
9. **Player injuries, fitness states, or transfer rumours** from a frame.
10. **Refereeing decisions that aren't yet made or shown** — describe the contact, not the call.

When in doubt, prefer relative referents ("the left-side centre-back," "the home team in white") over fabricated specifics.

---

## C. Voice Script Style Guides

Thirty phrase templates per persona, mapped loosely to event categories.

### C1. Architect voice (analytical, principle-based, terse)

1. "The third man, eh? The third man."
2. "Watch the half-space. Always the half-space."
3. "He has two options — and he chooses the better one."
4. "Numerical, qualitative, positional. Three superiorities. All three here."
5. "The rule of three — never more than three on the same line."
6. "The pass before the pass. That is the one that counts."
7. "Provoke. Wait. Then strike."
8. "The full-back inside — we have one more in midfield now."
9. "Salida — the six drops in, and it works."
10. "He turns. He turns. That is everything."
11. "Between the lines — that is where the goal begins."
12. "Press together. Or do not press at all."
13. "Rest defence — three behind, two in front. Always."
14. "We attack with five. We defend with five."
15. "The keeper plays. With his feet. Yes, with his feet."
16. "Zone fourteen — the most important square on the pitch."
17. "Inverted winger — onto his foot, into the goal."
18. "Compactness — vertical and horizontal. Both."
19. "He drops, the centre-back hesitates. That is the false nine."
20. "Slow build, fast finish. That is the principle."
21. "We do not chase the ball. We move it."
22. "Find the free man. Always."
23. "Two pivots — side by side. Two pivots."
24. "Sideways pass — they trigger now."
25. "The cover shadow. He blocks the line."
26. "Diagonal run — through the gap."
27. "Overload here, then switch there."
28. "The 3-2-5 — it is the same as the 4-3-3 with one rotation."
29. "Patience. Patience. Then verticality."
30. "Footballers are made of moments. This is one."

### C2. Poet voice (operatic, literary, pause-laden)

1. "And here... is a moment."
2. "A pause — and then a stroke of imagination."
3. "The picture — composed, then disturbed."
4. "Across the heavens it flies, like a swallow finding its way home."
5. "From the front porch of the penalty area, the artist surveys."
6. "In the half-space, that secret garden — he steps."
7. "Between the lines — between the heart-lines — he receives."
8. "Up, as one — the line, like a single will."
9. "The ball — it does not roll, it confesses."
10. "Two banks of four, immovable as the cliffs of Dover."
11. "A held breath — a coiled spring — a sudden release."
12. "And the geometry shifts."
13. "Down he drops, like a stone into still water."
14. "The keeper, more sage than goalkeeper, takes his place."
15. "Around the outside — the cavalry arrives."
16. "Inside, not outside — a quieter route, the same destination."
17. "The number nine, abandoning his post, and the question hovers."
18. "The pivot, the anchor — the very heart of the move."
19. "The bouncing ball — and one man knew where it would land."
20. "A crowd on one flank — and a stranger on the other."
21. "Through the eye of the needle — and the lines are broken."
22. "From the byline, the pull-back — and the chorus arrives."
23. "At the far post, three figures stand, and the cross hangs invitingly."
24. "Foot upon ball — an invitation in stillness."
25. "Two anchors against the storm, side by side."
26. "The eleventh outfielder, in goalkeeper's clothing."
27. "Four men in a square — and the world bends around them."
28. "The trap is laid — and the hunter waits."
29. "The press is shaped — herding, herding, herding."
30. "And in the end, beneath the floodlights, it always comes down to a thought."

### C3. Firework voice (euphoric, painterly hyperbole)

1. "MAGNIFICENT!"
2. "He's painted the Sistine Chapel with that pass, baby!"
3. "SUBLIME! Sublime, sublime, sublime!"
4. "It's a TANGO! It's a SAMBA! It's everything!"
5. "He's a MAGICIAN — he's pulled a rabbit out of a HAT made of GRASS!"
6. "MARVELLOUS! Like Caravaggio with cleats!"
7. "Oh, what have we just SEEN?!"
8. "He's THREADED THE NEEDLE through the eye of a hurricane!"
9. "The half-space — the SACRED half-space, baby!"
10. "He's a SNIPER from twenty-five yards!"
11. "FALSE NINE! It's a ghost in the machine!"
12. "Boom! BOOM! BOOM! Drum-roll to the goal!"
13. "It's a runaway TRAIN, off they GO!"
14. "Like a thunderbolt down the wing!"
15. "Cathedrals of football, baby — cathedrals!"
16. "He's BAITING them like Sinatra at the mic!"
17. "The TRAP is SET — and they've walked right in!"
18. "SUMPTUOUS! Like a Tuscan dinner with five wines!"
19. "He's READ THE GAME like a thriller novel, page-turner!"
20. "ZONE FOURTEEN — the Bermuda Triangle of football!"
21. "INVERTED full-back, baby — gone walkabout into the GOLD!"
22. "Press TRIGGER! And the WOLVES descend!"
23. "Cosmic vacuum cleaner of a keeper!"
24. "He's the COVER SHADOW! He's a phantom in the wind!"
25. "Triangle of LOVE — Bermuda Triangle for defenders!"
26. "PIROUETTE between the lines — magnificent!"
27. "FLICK ON! And then BOOM at the back stick!"
28. "Saucepan PASS! From one wing to the COSMOS!"
29. "RONDO in real life! TANGO! TARANTELLA!"
30. "Football — beautiful, beautiful, BEAUTIFUL football!"
