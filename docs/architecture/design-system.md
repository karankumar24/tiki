# TIKI Design System

> A football tactical companion that *reads* like an essay and *feels* like a notebook. Cream paper, coral ink, soft serif — the opposite of a sports app.

**Version:** 1.0 · **Brand tier:** Anthropic-grade taste signature · **Platform:** Mobile-web (PWA-ready)
**Influences:** Granola (warmth + slab serif), Linear (motion craft), Arc (composition), Claude.ai (cream/coral trinity).

---

## 0. Brand Position

TIKI is not a stats dashboard. It is the **football equivalent of a thoughtful reading app** — an editorial surface where the Architect, the Poet or the Firework lives in your ear while the match unfolds. Every pixel should feel like it was placed by someone who reads *The Blizzard*, not someone who watches ESPN BottomLine.

**Three non-negotiables**
1. **Cream paper, never white.** No `#FFFFFF` anywhere on a primary surface.
2. **Coral is the one accent.** Single source of voltage. Never compete with blue, green, purple in primaries.
3. **Soft serif headlines, always.** Fraunces with `opsz` tuned per tier — the typographic equivalent of a warm voice.

---

## 1. Color Tokens

All tokens are surfaced as CSS custom properties (`--tiki-color-*`) and as Tailwind theme entries (`tiki.cream.50` etc). Hex is canonical; OKLCH provided for designers who tune in perceptual space.

### 1.1 Cream — background gradient range

| Token | Hex | OKLCH | Usage |
|---|---|---|---|
| `cream-50` | `#FBF8F1` | `oklch(0.974 0.014 84)` | Page background (lightest). Default `<body>`. |
| `cream-100` | `#F6F0E2` | `oklch(0.953 0.022 84)` | Card surface. Section break. |
| `cream-200` | `#EDE3CC` | `oklch(0.913 0.034 84)` | Hover state on cream surfaces. Sheet background. |
| `cream-300` | `#DFD2B0` | `oklch(0.852 0.046 82)` | Divider / outline-only buttons / quiet borders. |

### 1.2 Coral — primary accent + states

| Token | Hex | OKLCH | Usage |
|---|---|---|---|
| `coral-400` | `#E89F85` | `oklch(0.770 0.110 38)` | Hover wash, soft fill chips, focus ring |
| `coral-500` | `#D87559` | `oklch(0.677 0.151 38)` | **Primary brand coral.** Wordmark. |
| `coral-600` | `#C0573D` | `oklch(0.594 0.169 37)` | Primary button default. CTAs. |
| `coral-700` | `#9C3F2C` | `oklch(0.478 0.155 35)` | Primary button pressed. Coral text on cream. |

> **Why two coral lanes (500 vs 600/700):** 500 is the *brand* coral (logos, accents on dark). 600 is the *CTA* coral (sufficient contrast on cream for AA buttons). 700 is the *text* coral.

### 1.3 Ink — text + dark surfaces

| Token | Hex | OKLCH | Usage |
|---|---|---|---|
| `ink-500` | `#7A6F60` | `oklch(0.519 0.018 75)` | Tertiary text. Meta/timestamps. |
| `ink-700` | `#4A4034` | `oklch(0.355 0.018 60)` | Secondary text. Subtitles. |
| `ink-800` | `#2E2620` | `oklch(0.245 0.012 50)` | Body text. |
| `ink-900` | `#1A1410` | `oklch(0.155 0.010 45)` | Headlines. High emphasis. Modals overlay. |

### 1.4 Pitch — football green (sparingly)

Used only for: live-match indicators, "On" toggles, success states tied to football moments, and the pitch icon. **Never** as a section background.

| Token | Hex | OKLCH | Usage |
|---|---|---|---|
| `pitch-500` | `#4F8A56` | `oklch(0.566 0.118 145)` | Live dot, pitch icon |
| `pitch-600` | `#3D6E43` | `oklch(0.473 0.103 144)` | Subtle accent, captioned chip |
| `pitch-800` | `#223E25` | `oklch(0.301 0.062 144)` | Pitch outline on dark |

### 1.5 Functional — tinted to the palette

Notice these are not generic Material green/yellow/red — they're tuned to coexist with cream.

| Token | Hex | Usage |
|---|---|---|
| `success` | `#5B8F4F` | Recap saved, voice activated |
| `warning` | `#C9893A` | Slow connection, low light |
| `error` | `#B33A2C` | Cohabits with coral — slightly cooler |
| `info` | `#5C6C8A` | Neutral muted blue, used once in app (system messages) |

---

## 2. Typography

### 2.1 Type stack

```css
--font-serif: "Fraunces", "Iowan Old Style", ui-serif, Georgia, serif;
--font-sans:  "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
--font-mono:  "JetBrains Mono", "SF Mono", Consolas, monospace;
```

**Loading:** Fraunces and Inter via `next/font/google` (variable). JetBrains Mono via variable too. Preload only Fraunces 9..144 + Inter 14..32.

### 2.2 Fraunces axis settings per tier

Fraunces ships four axes — `opsz` (9–144), `wght` (100–900), `SOFT` (0–100), `WONK` (0–1). TIKI uses three of them.

| Tier | `opsz` | `wght` | `SOFT` | `WONK` | Rationale |
|---|---|---|---|---|---|
| display-xl | 144 | 380 | 100 | 0 | Maximum softness, light weight — the magazine cover. |
| display-lg | 96 | 400 | 80 | 0 | Hero headlines. |
| display-md | 72 | 450 | 60 | 0 | Section opens. |
| heading-lg | 48 | 500 | 40 | 0 | Card titles. |
| heading-md | 32 | 500 | 30 | 0 | Modal titles. |
| heading-sm | 24 | 550 | 20 | 0 | List headers. |
| serif-body | 18 | 400 | 10 | 1 | Long-form quotes / pull text. `WONK` on. |

> `WONK` is the wobble in lowercase `g`, `e`, `r`. Off at display sizes (too distracting), on at body (warmth).

### 2.3 Full type scale

| Token | Font | Size / LH | Weight | Tracking | Use |
|---|---|---|---|---|---|
| `display-xl` | Fraunces | 64 / 68 | 380 | -0.03em | Landing hero |
| `display-lg` | Fraunces | 48 / 54 | 400 | -0.025em | Recap title |
| `display-md` | Fraunces | 36 / 42 | 450 | -0.02em | Section H1 |
| `heading-lg` | Fraunces | 28 / 34 | 500 | -0.015em | Card title |
| `heading-md` | Fraunces | 22 / 28 | 500 | -0.01em | Sheet title |
| `heading-sm` | Fraunces | 18 / 24 | 550 | -0.005em | List header |
| `body-lg` | Inter | 17 / 26 | 400 | 0 | Marketing copy |
| `body-md` | Inter | 15 / 24 | 400 | 0 | Default body |
| `body-sm` | Inter | 13 / 20 | 450 | 0.01em | Helper text |
| `label` | Inter | 13 / 16 | 550 | 0.02em | Button label, chip |
| `caption` | Inter | 11 / 14 | 500 | 0.04em | Meta, timestamps |
| `stat-lg` | JetBrains Mono | 32 / 36 | 500 | -0.02em | Moment counter |
| `stat-sm` | JetBrains Mono | 13 / 16 | 500 | 0.02em | Timer, xG values |

---

## 3. Spacing — 4-pt grid

Every margin, padding, and gap snaps to a 4-pt scale. The mobile layout uses `space-3` (12px) as its breathing unit; the marketing landing uses `space-6` (24px).

| Token | px | rem | Common use |
|---|---|---|---|
| `space-0` | 0 | 0 | Reset |
| `space-1` | 4 | 0.25 | Icon-to-text |
| `space-2` | 8 | 0.5 | Chip padding-y |
| `space-3` | 12 | 0.75 | Mobile baseline |
| `space-4` | 16 | 1 | Card padding |
| `space-5` | 20 | 1.25 | Section gap mobile |
| `space-6` | 24 | 1.5 | Card padding (lg) |
| `space-8` | 32 | 2 | Section gap |
| `space-10` | 40 | 2.5 | Block gap |
| `space-12` | 48 | 3 | Hero padding-y mobile |
| `space-16` | 64 | 4 | Hero padding-y desktop |
| `space-20` | 80 | 5 | Major section |
| `space-24` | 96 | 6 | Landing rhythm |

---

## 4. Radius + Elevation

### 4.1 Radius

| Token | px | Usage |
|---|---|---|
| `radius-xs` | 4 | Toggle, tag |
| `radius-sm` | 8 | Input, small chip |
| `radius-md` | 14 | Button (slightly soft) |
| `radius-lg` | 20 | Card |
| `radius-xl` | 28 | Sheet, modal |
| `radius-2xl` | 36 | Hero moment card |
| `radius-full` | 9999 | Avatar, pill |

**House rule:** TIKI does not use sharp 90° corners on interactive surfaces. Buttons are `radius-md`, never square.

### 4.2 Elevation (shadow recipe)

Shadows are **warm**, never grey. They're built from `ink-900` at low alpha + a coral-tinted second layer.

```css
--elev-1: 0 1px 2px rgb(26 20 16 / 0.04),
          0 1px 1px rgb(26 20 16 / 0.06);
--elev-2: 0 2px 4px rgb(26 20 16 / 0.05),
          0 4px 8px rgb(26 20 16 / 0.04);
--elev-3: 0 4px 12px rgb(26 20 16 / 0.06),
          0 12px 32px rgb(26 20 16 / 0.08);
--elev-4: 0 8px 24px rgb(26 20 16 / 0.10),
          0 24px 64px rgb(192 87 61 / 0.06); /* coral undertone */
--elev-5: 0 16px 48px rgb(26 20 16 / 0.14),
          0 48px 96px rgb(192 87 61 / 0.08);
```

- elev-1: input focus
- elev-2: card resting
- elev-3: card hover
- elev-4: sheet/modal
- elev-5: hero floating card

---

## 5. Motion

### 5.1 Easing curves

Three named curves. **Don't add a fourth without review.**

| Token | Bezier | Feel | Use |
|---|---|---|---|
| `ease-quiet` | `cubic-bezier(0.4, 0, 0.2, 1)` | Calm, productive | UI in/out (sheets, toasts) |
| `ease-paper` | `cubic-bezier(0.16, 1, 0.3, 1)` | Editorial decel — overshoot-free | Card entrances, scroll reveals |
| `ease-spring-soft` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Tiny pop | Moment toast, voice pulse start |

### 5.2 Spring config (Framer Motion)

```ts
export const springs = {
  // Quick UI feedback
  snap:   { type: "spring", stiffness: 380, damping: 30, mass: 0.6 },
  // Default sheets / cards
  paper:  { type: "spring", stiffness: 200, damping: 28, mass: 0.9 },
  // Slow, considered entrances (hero)
  drift:  { type: "spring", stiffness: 90,  damping: 22, mass: 1.1 },
};
```

### 5.3 Duration scale

| Token | ms | Use |
|---|---|---|
| `dur-instant` | 80 | Pressed state, hover |
| `dur-snap` | 140 | Toggle, chip |
| `dur-quiet` | 220 | Modal in, sheet out |
| `dur-paper` | 360 | Card, page transition |
| `dur-cinema` | 600 | Hero entrance, recap intro |

### 5.4 Stagger patterns

- **Cascade:** `delayChildren: 0.08, staggerChildren: 0.06` — used for list items, feature blurbs.
- **Reveal:** `delayChildren: 0.12, staggerChildren: 0.04` — used for hero text wrap.
- **Waterfall:** `staggerChildren: 0.1` with `ease-paper` — used for recap moments scrolling in.

**iOS perf rule:** Animate only `transform` + `opacity`. Never animate `height` / `top` / `width`. Use `will-change: transform` only during the active animation, then clear.

---

## 6. Components

### 6.1 Buttons

| Variant | Background | Text | Border | Radius | Hover | Pressed |
|---|---|---|---|---|---|---|
| **Primary** | `coral-600` | `cream-50` | none | `radius-md` | bg → `coral-500` | bg → `coral-700`, scale 0.98 |
| **Ghost** | transparent | `ink-800` | none | `radius-md` | bg → `cream-100` | bg → `cream-200` |
| **Outline** | `cream-50` | `ink-800` | 1px `cream-300` | `radius-md` | border → `ink-700` | bg → `cream-100` |
| **Coral text-link** | transparent | `coral-700` | none | n/a | underline | scale 0.96 |

**Sizes**

| Size | Height | px-y | px-x | Font |
|---|---|---|---|---|
| sm | 32 | 6 | 12 | label 13 |
| md | 44 | 10 | 18 | label 14 |
| lg | 56 | 14 | 24 | label 16 |
| xl | 64 | 18 | 32 | label 17 |

> `md` 44px is the iOS touch minimum and TIKI's default. `xl` is reserved for the landing hero "Watch a match" CTA.

**Focus ring:** `0 0 0 3px coral-400 / 40%` — always coral, never blue browser default.

### 6.2 Cards

Three card archetypes:

**Moment Card** (recap timeline item)
- Surface: `cream-100` on `cream-50` page
- Radius: `radius-lg` (20px)
- Padding: `space-5` (20px)
- Elevation: `elev-2` resting, `elev-3` hover
- Top: 11-px JetBrains caption with minute marker (`73'`) in `coral-700`
- Middle: 18-px Fraunces serif quote of the AI commentary
- Bottom: tiny chip row — voice persona pill + zone chip
- Tap → expands to full-bleed video clip

**Recap Card** (post-match summary block)
- Surface: gradient `cream-100 → cream-50` 145° angle
- Radius: `radius-2xl` (36px)
- Padding: `space-8` (32px)
- Hero image: 4:5 ratio thumb, top-left, with a soft 8px `cream-300` border (like a polaroid)
- Title: `heading-lg` Fraunces
- Meta row: monospace `13' · 4 moments · 1:24 long`

**Voice Picker Card**
- Three side-by-side cards in a horizontal scroll, snap-x mandatory
- Each card: 144x180px, radius `radius-lg`
- Top half: persona avatar (see §11)
- Bottom half: persona name in `heading-sm` Fraunces + 1-line tagline in `caption`
- Selected state: 2px solid `coral-600` ring, slight scale 1.04, `elev-3`

### 6.3 Modals + Sheets

**Bottom sheet (mobile default)**
- Background: `cream-50`
- Radius: `radius-xl` top corners only
- Spine: 32x4 `cream-300` pill, 12px from top
- Elevation: `elev-4`
- Backdrop: `ink-900` at 30% alpha + 8px blur
- Enter: spring `paper`, translateY(100%) → 0, dur ~360ms
- Exit: `ease-quiet`, dur 220ms
- Drag-to-dismiss: enabled on iOS gesture

**Modal (desktop / tablet)**
- Center positioned, max-width 480px
- Same colors as sheet
- Enter: scale 0.96 → 1, opacity 0 → 1, `ease-paper` 280ms

### 6.4 Toasts

- Position: top-center, 16px below safe area
- Background: `ink-900` at 95% alpha + 12px backdrop blur
- Text: `cream-50`, `body-md`
- Coral accent strip: 3px left edge `coral-500`
- Enter: translateY(-12px) + opacity, spring `snap`
- Auto-dismiss: 3.4s default, 5s for moment toasts

**Moment toast** (special variant)
- Slides up from below voice picker, not from top
- Wider — 92% viewport
- Includes the 1-line AI commentary in serif `body-lg`
- Tap → opens moment card detail

### 6.5 Form Inputs (login)

```
┌──────────────────────────────────────┐
│  your.email@club.fc                  │  ← cream-50 bg, 1px cream-300 border
└──────────────────────────────────────┘
```

- Height: 56px (xl)
- Radius: `radius-md`
- Border: 1px `cream-300`
- Background: `cream-50`
- Focus: border `coral-500`, ring `coral-400/40` 3px
- Placeholder: `ink-500`
- Caret: `coral-600`
- Label: positioned above, `label` token, `ink-700`

### 6.6 Voice Waveform Visualization

See §9 for full spec. Renders inside a 32x32 to 80x80 dot, idle = static cluster, active = pulsing.

---

## 7. Iconography

**Library:** Lucide Icons at 1.5 px stroke (matches Inter weight), 20px or 24px default.
**Color:** `ink-700` for inactive, `coral-600` for active.
**Custom marks** designed in-house:

- **TIKI Mark** — a single Fraunces lowercase `t` with the crossbar redrawn as a tiny pitch sideline. Renders at 24px, 48px, 96px. Sole brand mark; never use the wordmark inside the product.
- **Pitch icon** — 24x16 rounded rectangle with center line + center circle, 1.5px stroke `pitch-500`. Used in moment chips.
- **Arrow** — Lucide `arrow-up-right` is the canonical CTA arrow. 18px alongside button text.
- **Zone marker** — small football pitch SVG with a coral fill in the relevant third. Used in moment cards to show *where* on the pitch.
- **Voice avatars** — see §11.

---

## 8. Five Key Screen Mockups

All wireframes assume a 390x844 iPhone 14 viewport. Safe-area insets honored. Status bar `light-content` on coral CTAs, `dark-content` on cream.

### 8.1 Landing — `/`

**Intent:** Convert a curious football fan in <8 seconds. The page reads more like Stripe's homepage than DraftKings.

```
┌──────────────────────────────────────┐
│ ◐ TIKI                          ☰    │  16px logo, ghost menu
│                                      │
│                                      │  60px breathing
│   Watch football                     │  display-xl Fraunces
│   with a tactician in                │  3-line wrap, optical 144
│   your ear.                          │  -0.03em tracking
│                                      │
│   Real-time tactical voice           │  body-lg Inter, ink-700
│   commentary for any match,          │  max-width 32ch
│   right from your phone.             │
│                                      │
│   ┌────────────────────────────┐    │  Primary xl, coral-600
│   │  Watch a match  ↗          │    │  full-width on mobile
│   └────────────────────────────┘    │
│                                      │
│   ┌──────────────────────────┐      │  Demo video preview card
│   │                          │      │  cream-100 surface, radius-2xl
│   │   [video poster]         │      │  16:9, soft border
│   │   ▶  73"                 │      │  coral play, mono caption
│   │                          │      │
│   └──────────────────────────┘      │
│                                      │
│   Three voices.                      │  heading-lg, after 96px gap
│   One match.                         │
│                                      │
│   ── Architect                       │  3 feature blurbs
│   Tactical microscope. He'll         │  Each:
│   tell you why the press broke.      │   • heading-sm name
│                                      │   • body-md description
│   ── Poet                            │   • coral hairline divider
│   Lyrical play-by-play. He turns     │     between
│   a corner kick into a sonnet.       │
│                                      │
│   ── Firework                        │
│   Pundit chaos. Hot takes,           │
│   sharper than a Tuesday studio.     │
│                                      │
│                                      │
│        TIKI · 2026                   │  caption, centered, ink-500
└──────────────────────────────────────┘
```

**Motion:**
- Hero text reveal: cascade stagger 0.06s on word-level, `ease-paper`, 600ms total.
- Video card: fade up 16px + opacity, triggered on viewport enter via Intersection Observer.
- Feature blurbs: waterfall stagger 0.1s as they enter.

**Empty/loading:** Hero text renders immediately via SSR. Video poster shows a `cream-200` shimmer block (no spinner) until the JPG loads.

### 8.2 Watch Idle — `/watch` (before camera grant)

**Intent:** A single decisive moment. No menu. No noise.

```
┌──────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  Camera-stage skeleton:
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  ink-900 with subtle
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  cream-300 noise overlay
│                                      │  (cinema-curtain feel)
│      ┌──────────────────────────┐    │
│      │                          │    │  Full-screen overlay:
│      │                          │    │  cream-50 panel,
│      │   Point your phone       │    │  90% viewport, radius-2xl,
│      │   at the match.          │    │  centered, elev-5
│      │                          │    │
│      │   We'll do the rest.     │    │  display-lg Fraunces
│      │                          │    │  2-line headline
│      │                          │    │
│      │  ┌─────────────────────┐ │    │  Single CTA, coral-600
│      │  │ Start watching  ↗   │ │    │  xl size, 88% panel width
│      │  └─────────────────────┘ │    │
│      │                          │    │
│      │   Camera + mic needed.   │    │  caption, ink-500
│      │                          │    │
│      └──────────────────────────┘    │
│                                      │
└──────────────────────────────────────┘
```

**Motion:**
- Background camera-skeleton: a slow 4s `cream-300` shimmer drift, like an out-of-focus night sky.
- Overlay panel: enters from scale 0.96 + opacity 0 → 1 on mount, `ease-paper` 600ms.
- Start button: subtle 8s breathing pulse — opacity 1.0 → 0.92 → 1.0, never moves position.

**Empty state:** This IS the empty state. There is no spinner.

### 8.3 Watch Active — `/watch` (streaming)

**Intent:** The match is the surface. UI is paper-thin. Cream chrome floats over live video.

```
┌──────────────────────────────────────┐
│  ● 4               ┌────────┐        │  Top-left: moment counter
│   moments          │ Ask  ⌨ │        │  (coral dot + mono number)
│                    └────────┘        │  Top-right: Ask button
│                                      │       (cream-50 / 70% blur)
│                                      │
│         [full-bleed live              │  Camera stream fills screen
│          camera feed]                 │  edge-to-edge, no crop
│                                      │
│                                      │
│                                      │
│                                      │
│                                      │
│                                      │
│  ┌─ moment toast ──────────────┐    │  Bottom area, slides up
│  │ "Watch how the six drops    │    │  on fire only
│  │  between the CBs to break   │    │  cream-50 95% + blur
│  │  the press." — Architect    │    │  serif body-lg
│  └──────────────────────────────┘    │
│                                      │
│  ┌──── voice picker pinned ────┐    │  3 voice pills,
│  │ ◐ Arch.  ◯ Poet  ◯ Firework  │    │  pinned bottom + safe area,
│  └──────────────────────────────┘    │  selected = coral fill
└──────────────────────────────────────┘
```

**Detail on each chrome piece:**

- **Moment counter** (top-left, 16px from safe-area, 16px from edge): `coral-500` 6px dot + `stat-sm` mono "4 moments" — count animates with a tiny tick-up spring `snap` when a new moment fires.
- **Ask button** (top-right): pill, 40px tall, `cream-50` @ 88% alpha + 16px backdrop blur, label "Ask" + Lucide keyboard icon 16px, `ink-800` text. Tap → opens pause-and-ask sheet (§8.4).
- **Voice picker** (bottom, pinned, safe-area aware): horizontal scroll of three pills. Selected pill: `coral-600` fill, `cream-50` text. Unselected: `cream-50` @ 70% + blur, `ink-800` text. Selecting a voice triggers a 200ms color crossfade and an immediate AI voice handoff.
- **Moment toast** (slides up from above voice picker on each fire): 92% viewport width, `cream-50` @ 95% + 16px blur, `radius-lg`, padding 16px. Auto-dismisses 5s, tap to expand.

**Motion:**
- Moment fire: counter pulses (1.0 → 1.12 → 1.0, `ease-spring-soft`, 320ms), toast slides up 24px + opacity 0 → 1, spring `paper`.
- Voice swap: pill bg crossfade 200ms `ease-quiet`. The waveform on the selected pill (see §9) starts pulsing within 80ms.

**Empty/loading:**
- Before first moment: bottom of screen shows a thin 1-line `cream-50/40` cap that reads *"Listening to the match…"* in `body-sm`. No spinner.
- If camera reconnects: a 2-line cream toast `Camera paused. Reconnecting.` with a coral dot pulse.

### 8.4 Pause-and-Ask Sheet

**Intent:** Mid-match, you have a question. The match keeps playing behind a softly dimmed scrim. The sheet feels like asking a friend.

```
┌──────────────────────────────────────┐
│ ░░░░░░░░ live camera + dim ░░░░░░░░ │  Backdrop: ink-900 @ 30%
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │  + 8px blur over feed
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│                                      │
│  ┌──── sheet ───────────────────┐   │  Bottom sheet, cream-50
│  │      ━━                       │   │  radius-xl top corners
│  │                               │   │  drag spine
│  │  Ask the Architect            │   │  heading-md Fraunces
│  │  What just happened?          │   │  caption ink-500 below
│  │                               │   │
│  │ ┌─────────────────────────┐  │   │  Input row,
│  │ │ Type or hold to speak…  │  │   │  56px, radius-md
│  │ └─────────────────────────┘  │   │  border cream-300
│  │                               │   │
│  │ ┌────────────────────────┐   │   │  Ask CTA primary coral
│  │ │ Ask         ↗          │   │   │
│  │ └────────────────────────┘   │   │
│  │                               │   │
│  │  Recent                       │   │  label caption ink-700
│  │  ─ Why did the six drop deep? │   │  Last 3 questions, chips
│  │  ─ Where was the winger?      │   │  body-md ink-800
│  │  ─ Was that offside?          │   │  hover → coral-700
│  │                               │   │
│  └───────────────────────────────┘   │
└──────────────────────────────────────┘
```

**Motion:**
- Sheet enters with spring `paper`, translateY(100%) → 0, total 360ms. Backdrop fade 220ms `ease-quiet`.
- Recent question chips fade in with cascade stagger 0.06s, starting after the sheet settles (delay 220ms).
- Tap a recent chip → input fills, animates a soft `coral-400/30` highlight along the row over 280ms.

**Empty/loading:**
- If no prior questions: chips area shows the three *suggested* questions in `ink-500` italic (e.g. *"Try: 'why did they switch to a back three?'"*).
- While AI is answering after submit: input row dims to `cream-200`, voice waveform appears in the CTA where the arrow was, pulsing in the persona's color.

### 8.5 Recap — `/recap/[id]`

**Intent:** The post-match keepsake. A single beautiful vertical video page that reads like a New Yorker pull-quote.

```
┌──────────────────────────────────────┐
│  ←                          ⇪ Share  │  Back chevron + share icon
│                                      │
│                                      │
│   Man City 2 — Arsenal 1             │  display-lg Fraunces
│                                      │  -0.025em
│   Etihad · 12 May 2026               │  caption ink-500 mono
│                                      │
│   ┌──────────────────────────────┐  │  Vertical 9:16 player
│   │                              │  │  radius-2xl
│   │                              │  │  elev-3
│   │                              │  │  poster: composite of
│   │     [recap MP4 player]       │  │  3 key moments
│   │                              │  │
│   │                              │  │
│   │           ▶                  │  │  Center play, coral fill
│   │                              │  │  88px diameter
│   │                              │  │
│   │   ──●──────────  1:24        │  │  Scrubber, coral track
│   │                              │  │  mono duration
│   └──────────────────────────────┘  │
│                                      │
│   4 moments · Architect              │  meta row, body-sm
│                                      │
│   ┌──────────────────────────┐      │  Outline button, full-width
│   │ Watch another match  ↗   │      │  cream-50 + cream-300 border
│   └──────────────────────────┘      │
│                                      │
└──────────────────────────────────────┘
```

**Motion:**
- Title fades up 12px with `ease-paper`, 360ms.
- Player card slides up 32px with spring `drift`, 600ms — feels considered.
- On play: scrubber animates its `coral-500` fill with `linear` timing tied to video currentTime.

**Share button:** Lucide `share-2` (24px), `ink-800`. Tap triggers Web Share API; fallback is a copy-to-clipboard toast.

**Empty/loading:**
- Pre-load: player card shows a `cream-200` skeleton with a single 1.5s `cream-300 → cream-100 → cream-300` shimmer.
- If the recap is still rendering server-side: subtle 1-line `Stitching your highlights…` caption under the title, plus a tiny coral dot that does a 1.2s opacity breathe.

### 8.6 Login — `/login`

**Intent:** A magic-link form that feels like signing the visitor's book at a small museum.

```
┌──────────────────────────────────────┐
│                                      │
│                                      │
│              ◐ TIKI                  │  Mark, 48px, centered, coral-500
│                                      │
│                                      │
│         Welcome back.                │  display-md Fraunces
│         Let's watch.                 │  centered
│                                      │
│                                      │
│   ┌──────────────────────────────┐  │  Email input, 56px,
│   │ your@email.fc                │  │  cream-50 / cream-300
│   └──────────────────────────────┘  │
│                                      │
│   ┌──────────────────────────────┐  │  Primary coral xl
│   │ Send magic link  ↗           │  │  full-width
│   └──────────────────────────────┘  │
│                                      │
│                                      │
│         No password. Ever.           │  caption ink-500 centered
│                                      │
│                                      │
└──────────────────────────────────────┘
```

**Motion:** Form fades in with cascade 0.08s on three elements (mark, headline, form-group). Submit button on tap: scale 0.98, ripple disabled, then the arrow swaps to a 16px coral waveform indicating the link is sending.

**Empty/loading:**
- Pre-submit: clean.
- Post-submit: form replaced by a `cream-100` card with `Check your inbox` heading, a coral envelope icon, and a small `Didn't get it? Resend in 30s` countdown in mono.

---

## 9. Voice Waveform Visualization

The waveform is TIKI's signature live element. It must feel **physical**, not techy — closer to ink on paper than to an audio-engineering scope.

**Spec:**

- 5 vertical bars, each 3px wide, 2px gap (total 23px wide).
- Each bar's height oscillates independently between 4px and 32px on a per-bar sine wave.
- Color: the **selected persona's** color (see §11 — Architect = coral-600, Poet = pitch-600, Firework = ink-700).
- The amplitude is driven by the *AI's TTS audio output level* (Web Audio API, AnalyserNode, getByteFrequencyData on 5 buckets).
- Smoothing: 60% temporal smoothing (each frame: 0.4 new + 0.6 prev) → no jitter.
- When idle (AI not speaking): bars collapse to 4px and pulse together at 0.8Hz, opacity 1.0 → 0.6 → 1.0. This is the "listening" state.
- When active: bars wave + the entire cluster has a subtle 1.04x scale breathe synced to the loudest bar.
- Render via `<canvas>` for sub-frame performance. Re-mount on persona change with a 280ms color crossfade (`ease-paper`).

**Where it appears:**
- Inside the selected voice pill in the voice picker (small, 16px tall version).
- Inside the Ask sheet's submit button while the AI is responding.
- Optionally as a tiny indicator in the top status bar during active commentary (12px height).

---

## 10. Empty / Loading States

**TIKI does not use spinners anywhere.** Every loading state is either a shimmer skeleton or a typographic message in soft tone.

| Screen | Loading state |
|---|---|
| Landing | Hero text SSR-paints instantly. Video poster: `cream-200` block with 1.5s shimmer `cream-200 → cream-100 → cream-200`. |
| Watch Idle | The cream overlay panel IS the empty state. No spinner. |
| Watch Active (pre-first moment) | Bottom 1-line caption `Listening to the match…`, ink-500 italic. |
| Watch Active (AI thinking) | Voice waveform pulses on the active pill. |
| Pause-and-Ask | Input dims to `cream-200`, CTA arrow swaps to waveform. |
| Recap (rendering) | Player card shimmer + 1-line `Stitching your highlights…` caption. |
| Login (sending) | Submit button arrow → coral waveform for 600ms, then transition to inbox card. |

**Shimmer recipe:**
```css
background: linear-gradient(110deg,
  var(--tiki-cream-200) 8%,
  var(--tiki-cream-100) 18%,
  var(--tiki-cream-200) 33%);
background-size: 200% 100%;
animation: shimmer 1.5s linear infinite;
```

---

## 11. Voice Persona Avatars

Each persona is an **abstract silhouette plate** — never a likeness, no real face, no real name infringement. Each is a 96x96 SVG, monochrome-on-tint, with a hand-drawn quality (slightly off-center).

| Persona | Color | Silhouette |
|---|---|---|
| **Architect** | `coral-600` | A profile bust seen from behind, hands clasped behind back. Coral on `cream-100` plate. Tactical, watchful. |
| **Poet** | `pitch-600` | A standing figure facing forward, hand raised mid-gesture (mid-call), shoulders slightly hunched. Pitch-green on `cream-100`. Theatrical. |
| **Firework** | `ink-700` | A seated figure leaning forward elbows-on-knees, hand to chin. Ink-warm on `cream-100`. Pundit-pose. |

**Plate treatment:** circular plate `radius-full`, 96x96. Silhouette inset 12px. Slight 1px `cream-300` ring. When selected in the voice picker, the plate gets a 2px `coral-600` ring outside the cream-300 ring.

**Tagline copy** (under each name):
- Architect — *"Tactical microscope."*
- Poet — *"Lyrical play-by-play."*
- Firework — *"Pundit chaos."*

---

## 12. Mobile-First Specifics

### 12.1 Safe areas

```css
padding-top: env(safe-area-inset-top, 0);
padding-bottom: env(safe-area-inset-bottom, 0);
padding-left: env(safe-area-inset-left, 0);
padding-right: env(safe-area-inset-right, 0);
```

- **Top chrome** (moment counter, Ask button on `/watch`): always 16px below `safe-area-inset-top`.
- **Bottom chrome** (voice picker): always 16px above `safe-area-inset-bottom`.
- **Sheet drag spine**: 12px below the top edge of the sheet, which itself sits on `safe-area-inset-bottom`.

### 12.2 Notch + Dynamic Island

- On notched devices, top chrome elements (`moment-counter`, `Ask`) split to either side of the notch via flex `space-between`.
- Dynamic Island: TIKI registers a **Live Activity** on iOS PWA (when possible) showing the moment counter + current voice persona name. Treat as an opportunity, not an obstacle.

### 12.3 Status bar

- On `/`, `/login`, `/recap`: status bar is `dark-content` (cream background).
- On `/watch` active: status bar is `light-content` (video may be dark). Implement via `<meta name="theme-color" content="#1A1410">` swap on route change.
- Use `viewport-fit=cover` in `<meta name="viewport">` everywhere.

### 12.4 Touch targets

Every interactive element ≥ 44x44px. Voice picker pills are 56px tall to feel pressable through gloves and on a stadium concourse.

### 12.5 Reduced motion

`@media (prefers-reduced-motion: reduce)` strips all springs, replaces with 120ms `ease-quiet` linear fades. Waveform reduces to opacity-only pulsing (no scale, no height oscillation).

---

## 13. Accessibility — WCAG AA Color Contrast

All pairings below tested for normal text (≥4.5:1) and large text (≥3:1). Contrast values approximate but conservative; verify with WebAIM checker on shipped tokens.

| Foreground | Background | Ratio | Verdict |
|---|---|---|---|
| `ink-900` (#1A1410) | `cream-50` (#FBF8F1) | ≈ 16.0:1 | AAA — default body |
| `ink-800` (#2E2620) | `cream-50` | ≈ 12.8:1 | AAA — body |
| `ink-800` | `cream-100` (#F6F0E2) | ≈ 12.0:1 | AAA |
| `ink-700` (#4A4034) | `cream-50` | ≈ 8.4:1 | AAA — secondary |
| `ink-700` | `cream-100` | ≈ 7.9:1 | AAA |
| `ink-500` (#7A6F60) | `cream-50` | ≈ 4.6:1 | AA — meta only |
| `ink-500` | `cream-100` | ≈ 4.3:1 | AA large only — restrict to caption ≥ 14px or bold |
| `coral-700` (#9C3F2C) | `cream-50` | ≈ 6.0:1 | AAA — coral text on cream |
| `coral-700` | `cream-100` | ≈ 5.6:1 | AA — fine |
| `coral-600` (#C0573D) | `cream-50` | ≈ 4.6:1 | AA — borderline; only use for ≥16px text |
| `coral-500` (#D87559) | `cream-50` | ≈ 3.6:1 | Large text only (≥24px) or non-text accents |
| `cream-50` | `coral-600` | ≈ 4.6:1 | AA — primary button text on coral |
| `cream-50` | `coral-700` | ≈ 6.0:1 | AAA — pressed-state button |
| `cream-50` | `ink-900` | ≈ 16.0:1 | AAA — toasts |
| `pitch-500` (#4F8A56) | `cream-50` | ≈ 3.5:1 | Large/non-text only — pitch dot, icons |
| `pitch-600` (#3D6E43) | `cream-50` | ≈ 5.0:1 | AA — Poet accents |
| `error` (#B33A2C) | `cream-50` | ≈ 5.8:1 | AA — error text |
| `success` (#5B8F4F) | `cream-50` | ≈ 3.6:1 | Large only — use sparingly |

**House rules**
1. Body text always `ink-800` or darker.
2. Meta `ink-500` is min 14px or bold.
3. Coral text is always `coral-700` — `coral-600` is for fills, not text under 16px.
4. Pitch green is **never** body text — only dots, icons, hairlines.
5. Focus indicators always 3px ring at ≥3:1 against adjacent surface.
6. All form errors include an icon + text, never color alone.

---

## Appendix A — Implementation Quick-Start (for the frontend agent)

**Tailwind config seed**

```ts
theme: {
  extend: {
    colors: {
      cream:  { 50: "#FBF8F1", 100: "#F6F0E2", 200: "#EDE3CC", 300: "#DFD2B0" },
      coral:  { 400: "#E89F85", 500: "#D87559", 600: "#C0573D", 700: "#9C3F2C" },
      ink:    { 500: "#7A6F60", 700: "#4A4034", 800: "#2E2620", 900: "#1A1410" },
      pitch:  { 500: "#4F8A56", 600: "#3D6E43", 800: "#223E25" },
    },
    fontFamily: {
      serif: ['var(--font-fraunces)', 'Iowan Old Style', 'serif'],
      sans:  ['var(--font-inter)', 'system-ui', 'sans-serif'],
      mono:  ['var(--font-jetbrains)', 'SF Mono', 'monospace'],
    },
    borderRadius: {
      xs: '4px', sm: '8px', md: '14px', lg: '20px', xl: '28px', '2xl': '36px',
    },
    boxShadow: {
      'elev-1': '0 1px 2px rgb(26 20 16 / 0.04), 0 1px 1px rgb(26 20 16 / 0.06)',
      'elev-2': '0 2px 4px rgb(26 20 16 / 0.05), 0 4px 8px rgb(26 20 16 / 0.04)',
      'elev-3': '0 4px 12px rgb(26 20 16 / 0.06), 0 12px 32px rgb(26 20 16 / 0.08)',
      'elev-4': '0 8px 24px rgb(26 20 16 / 0.10), 0 24px 64px rgb(192 87 61 / 0.06)',
      'elev-5': '0 16px 48px rgb(26 20 16 / 0.14), 0 48px 96px rgb(192 87 61 / 0.08)',
    },
  },
}
```

**Framer Motion variants seed**

```ts
export const v = {
  cardEnter: {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { ...springs.paper } },
  },
  cascade: {
    visible: { transition: { delayChildren: 0.08, staggerChildren: 0.06 } },
  },
  sheetIn: {
    hidden: { y: '100%' },
    visible: { y: 0, transition: { ...springs.paper } },
    exit:   { y: '100%', transition: { duration: 0.22, ease: [0.4, 0, 0.2, 1] } },
  },
};
```

---

*End of TIKI Design System v1.0. The aesthetic is the product. Cream paper, coral ink, soft serif — make every screen feel like reading.*
