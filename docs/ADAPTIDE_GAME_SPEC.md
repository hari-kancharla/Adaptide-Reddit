# ADAPTIDE - Game Specification

> Fight today. Tomorrow it adapts to all of us.

## 1. Product premise

ADAPTIDE is a Reddit (Devvit Web) game built around one hook:

**Everyone fights the same creature. Tomorrow, it evolves to counter the tactics
that worked best across the community.**

A single shared boss - "the Form" - faces the entire community each day. The
community's aggregated combat behaviour becomes training data. Overnight the
creature mutates to punish whatever worked best, and the next day everyone
faces a measurably different fight. The creature is, in effect, trained by the
crowd that fights it.

## 2. The full community adaptation loop (design intent)

The complete product is a daily cycle:

1. **Encounter** - players fight the current form of the creature.
2. **Telemetry** - each run produces a structured combat trace (damage sources,
   ranges, evasions, weapon usage).
3. **Aggregation** - traces are aggregated across the community for the day.
4. **Adaptation** - the dominant successful tactic is identified and the
   creature grows a counter to it (a new mutation).
5. **Rollover** - at the daily boundary the new form goes live for everyone.
6. Repeat, with mutations stacking/evolving over time.

This document's Phase 1 implements one fully-playable slice of that loop: the
encounter, the telemetry model, and one concrete adaptation, without the
server-side aggregation and rollover, which are deferred (see section 8).

## 3. Phase 1 scope - what is built

Phase 1 is a polished combat **vertical slice** that proves the core mechanic is
fun, using a single, clearly-labelled **TRAINING ARCHIVE** adaptation rather
than real community data.

- Lightweight inline splash (cover) entrypoint.
- Trusted, user-initiated expanded mode.
- A skippable Training Archive mutation reveal.
- One complete boss encounter (≤ 75s, competent first win ≈ 45-65s).
- Desktop (keyboard + mouse) and mobile (joystick + buttons) controls with
  simultaneous multi-touch.
- Three readable, telegraphed boss attacks.
- The signature **Mirror Carapace** adaptation, which materially changes play.
- Victory / Defeat / Timeout outcomes.
- In-memory combat telemetry and a result screen built from it.
- Clean replay, visibility pause, debug mode, and visible error states.

### The Phase 1 adaptation: MIRROR CARAPACE

**Cause (shown in the Training Archive):** a previous training encounter showed
that **64% of effective damage came from range**.

**Effect:** the creature develops frontal bone armor that **blocks ranged Pulse
shots**. After holding the block, the armor **vents open and exposes a
vulnerable rear core**. The player can no longer simply stand and shoot the
front - they must reposition behind the creature and time their shots.

This is intentionally not cosmetic: while the carapace is sealed, frontal Pulse
hits deal **zero** damage; while it is vented, rear-core hits deal **double**
damage. The optimal play (stand at range and shoot the front) is exactly what
the adaptation punishes.

## 4. Combat rules

### Arena
- Fixed logical resolution **540 × 960**, scaled to FIT (aspect preserved,
  centered, letterboxed on desktop, never stretched).
- One bounded **circular arena** (centre 270,470, radius 250). The player is
  clamped inside; the boss holds the centre, so the player can circle behind it.
- No environmental hazards in Phase 1.

### Player
- 100 health, omnidirectional Arcade-physics movement, lightly smoothed so it
  feels responsive (not slippery).
- **Auto-aim** toward the boss; the Pulse always fires at the creature.
- **Pulse weapon:** hold to fire, ~0.28s between shots, pooled projectiles with
  a clear lifetime. Tracks fired / normal-hit / blocked / core-hit separately.
- **Dash:** short directional burst with brief invulnerability and a ~2s
  cooldown; cannot leave the arena, cannot be spammed.

### Boss state machine
Explicit, cancellable states: `idle`, `telegraphing`, `attacking`,
`recovering`, `carapaceWarning`, `carapaceActive`, `coreExposed`, `defeated`.
Only one major action controls the boss at a time, advanced from a single
update loop (no overlapping delayed callbacks). The boss turns gradually.

### The three attacks (all telegraphed and avoidable)
1. **Bone Sweep** - a telegraphed cone (~0.9s warning) that then sweeps through
   an arc; escapable by moving out of its path or dashing.
2. **Hunt Marks** - three warning circles sampled from the player's recent
   positions (~0.8s warning) that strike in sequence; rewards continued
   movement.
3. **Broken Ring** - an expanding ring with one large, clearly-marked safe gap;
   pass through the gap or dash through the wavefront.

### Outcomes
The encounter ends exactly once when boss health reaches 0 (**VICTORY**),
player health reaches 0 (**DEFEAT**), or the 75s timer expires
(**TIME EXPIRED**). Duplicate transitions are prevented.

## 5. Mirror Carapace rules (the signature mechanic)

Sequence, driven by the boss state machine:

1. At a controlled interval the boss turns to **face the player**.
2. A clear warning shows for ~0.8s (`carapaceWarning`).
3. Frontal bone plates **seal** (`carapaceActive`, ~2.2s).
4. Pulse shots striking the **frontal sector** deal **zero** damage and produce
   a bone spark, a brief `BLOCKED` label, and a telemetry event. Shots are
   **not** reflected at the player.
5. The armor **vents open** and a **rear core** is exposed (`coreExposed`, ~2.0s).
6. Hits on the **rear sector** deal **2×** damage (`CORE x2`).
7. The boss returns to normal.

Front and rear are computed from the **boss facing vector** and the **impact
angle** via pure helpers (`isFrontalHit`, `isRearHit`, angle normalization and
shortest-angle-difference) - never from raw screen X/Y. A one-time hint,
`FRONT BLOCKED - MOVE BEHIND IT`, appears on the first carapace.

## 6. Telemetry model

A strict, typed, in-memory `RunResult` (see `src/shared/telemetry.ts`) records:
outcome; total / normal / exposed-core-bonus / blocked damage; shots fired;
normal / blocked / core hits; accuracy; dashes used; damage taken; survival
time; time spent at near / mid / far range; and the dominant distance band. All
ratios are guarded against division by zero. Nothing is persisted (no
localStorage, cookies, Redis, or network). The model lives in `/src/shared` so a
Phase 2 server endpoint can accept the identical payload with no change to
combat code.

## 7. Visual rules

- All art is **procedural**: Phaser Graphics, runtime-generated geometric
  textures, restrained tweens, and one hand-authored SVG emblem on the splash.
- **No** AI-generated art, stock assets, copied sprites, external image URLs or
  fonts, gradients, glassmorphism, neon dashboards, excessive rounded cards,
  generic icon packs, excessive particles, or constant screen shake.
- One centralized theme (`src/client/core/theme.ts`):
  - Background `#101217`, Arena `#191E26`, Boss body `#07090C`,
    Bone armor `#E4DDCF`, Danger `#D65A4A`, Player `#65C4B4`,
    Exposed core `#F0B85A`, Main text `#F2EEE6`, Muted text `#A6ADB7`.
- The boss reads as a modular **ink-and-bone organism**: dark segmented body, a
  ring of bone plates, a clear front ridge (readable facing), and an inner core.
  No gore, no humanoid anatomy.

## 8. Deferred features (NOT in Phase 1)

Redis, scheduler, realtime, the daily rollover, real community telemetry
submission/aggregation, multiple mutations, multiple bosses, payments, push
notifications, external APIs, LLMs, free-form user content, Reddit score
comments, leaderboards, crafting, inventory, campaign progression, monetization.

Phase 1 does **not** present any fake community participation. The result
screen states honestly: *TRAINING BUILD - COMMUNITY SUBMISSION ARRIVES IN
PHASE 2.*

## 9. Non-goals

- Phase 1 is not a full game loop; it is a correctness- and fun-focused slice.
- No claim of production readiness or full QA verification.
- No change to the Devvit app identity, framework, or installed versions.
