# ADAPTIDE - Project State

## Current phase

**Phase 1 - combat vertical slice.** A complete, playable single-encounter
slice that demonstrates the core "the creature adapts to us" mechanic through
one adaptation (MIRROR CARAPACE) sourced from a labelled TRAINING ARCHIVE. No
community aggregation or daily rollover yet (see Phase 2 requirements).

Built in place on the official Reddit Devvit Phaser starter. Framework, app
name (`adaptide`), and installed dependency versions are unchanged.

## Files created (authored for Phase 1)

- `src/client/core/theme.ts` - centralized colour palette + fonts.
- `src/client/core/balance.ts` - single typed balance object (all tunables).
- `src/client/core/geometry.ts` - pure angular helpers (normalize, shortest
  diff, frontal/rear sector tests, turn-toward, clamp-to-circle).
- `src/client/core/textures.ts` - runtime-generated geometric textures.
- `src/client/core/fatal.ts` - visible fatal-error reporting for the game view.
- `src/client/entities/PulseProjectile.ts` - pooled Pulse shot.
- `src/client/entities/Player.ts` - player dart (move, dash, aim, trail).
- `src/client/entities/AdaptiveBoss.ts` - ink-and-bone organism + carapace + hit
  classification.
- `src/client/systems/InputController.ts` - desktop + mobile input.
- `src/client/systems/AttackDirector.ts` - boss state machine + 3 attacks +
  carapace sequence.
- `src/client/systems/CombatTelemetry.ts` - in-memory telemetry collector.
- `src/client/systems/Hud.ts` - combat HUD.
- `src/client/scenes/keys.ts` - scene-key constants.
- `src/client/scenes/BootScene.ts` - texture gen + handoff.
- `src/client/scenes/MutationRevealScene.ts` - Training Archive reveal.
- `src/client/scenes/CombatScene.ts` - the encounter.
- `src/client/scenes/ResultScene.ts` - result screen.
- `src/shared/telemetry.ts` - shared `RunResult` model (Phase-2-submittable).
- `docs/ADAPTIDE_GAME_SPEC.md`, `docs/PROJECT_STATE.md`.

## Files modified (starter files edited in place)

- `README.md` - rewritten for ADAPTIDE Phase 1.
- `AGENTS.md` - corrected stale stack description (removed tRPC/React/test
  references that never applied to this Phaser project).
- `devvit.json` - single menu item "Create Adaptide demo post"; removed the
  example form + forms mapping; kept default(splash)/game entrypoints and the
  onAppInstall trigger.
- `src/client/game.ts` - Phaser bootstrap (540×960 FIT, arcade zero gravity,
  scene list, error handling, `input.activePointers`).
- `src/client/game.html` - container + visible error fallback; ADAPTIDE title.
- `src/client/game.css` - theme background; `touch-action:none` scoped to the
  game container/canvas only.
- `src/client/splash.html` / `splash.ts` / `splash.css` - ADAPTIDE cover,
  trusted-click `requestExpandedMode`, pending/failure handling.
- `src/server/index.ts` - Hono app with only `/internal/menu` + `/internal/triggers`.
- `src/server/core/post.ts` - ADAPTIDE title + `entry:'default'` + textFallback.
- `src/server/routes/menu.ts` / `triggers.ts` - ADAPTIDE post creation.

## Files deleted (obsolete starter content)

- `src/client/scenes/Boot.ts`, `Preloader.ts`, `MainMenu.ts`, `Game.ts`,
  `GameOver.ts` - starter demo scenes.
- `src/server/routes/api.ts`, `src/server/routes/forms.ts` - starter counter +
  example-form endpoints.
- `src/shared/api.ts` - starter counter response types (replaced by
  `telemetry.ts`).
- `public/snoo.png`, `public/assets/bg.png`, `public/assets/logo.png` - starter
  branding/art (and the now-empty `public/` tree).

## Implemented behavior

- Inline splash cover; trusted-click `requestExpandedMode(event, 'game')` with
  button-disable-while-pending, restore-on-failure, and a visible error.
- Boot → skippable Training Archive reveal (~5.4s) → combat → result, with
  replay (Fight Again) and re-watch (View Adaptation Again).
- One 75s encounter; player movement/dash/auto-aim/hold-to-fire Pulse.
- Boss explicit state machine (idle/telegraphing/attacking/recovering/
  carapaceWarning/carapaceActive/coreExposed/defeated), gradual turning.
- Three telegraphed attacks: Bone Sweep, Hunt Marks, Broken Ring.
- Mirror Carapace: frontal block (0 dmg, BLOCKED spark/label/telemetry), then
  rear-core expose (2× dmg). Front/rear from facing vector + impact angle.
- Victory / Defeat / Timeout, each producing a result screen from real
  `RunResult` telemetry; honest "TRAINING BUILD - PHASE 2" disclaimer.
- Document-hidden pause; `?debug=1` tooling; visible error states; full teardown
  on scene shutdown/replay.
- Server: moderator menu item creates the ADAPTIDE custom post on the default
  splash entrypoint; onAppInstall also creates it.

## Validation results

Run on the final implementation (Node 22+):

- `npm run type-check` - **pass (exit 0)**.
- `npm run lint` - **pass (exit 0)**.
- `npm run build` - **pass (exit 0)**, emitting only the two known, non-fatal
  baseline warnings (`sourcemapFileNames` invalid key; `inlineDynamicImports`
  deprecated) that the starter also emits.
- Verified the inline splash bundle (`dist/client/default.js`) contains **no**
  Phaser references; Phaser is confined to `dist/client/game.js`.

### Adversarial review

A focused adversarial review pass was run against the 24 completion criteria
and the spec. It confirmed 6 issues (0 blockers, 1 major, 5 minor), **all
since fixed**:

1. (major) Boss-damage telemetry recorded requested rather than clamped applied
   damage, letting `totalDamage` exceed boss max health on the killing blow;
   now records the clamped applied value.
2. Bone Sweep static telegraph understated the swept arc - telegraph now spans
   the full swept union.
3. Desktop fire could stick on if the mouse released outside the canvas - now
   also handles `pointerupoutside`.
4. Boss inner core was hidden at rest - a faint core now always reads.
5. `AGENTS.md` described a non-existent React/tRPC stack - corrected.
6. README referenced this `PROJECT_STATE.md` before it existed - now created.

## Manual tests still needed (human, on-device)

Static analysis and build pass, but the following require a human in a real
Devvit playtest / browser and have **not** been verified here:

- Moderator menu "Create Adaptide demo post" actually creating a post, and the
  post opening on the inline splash; `requestExpandedMode` succeeding in the
  real webview; on-install post creation.
- Touch ergonomics on a phone: joystick feel, FIRE/DASH reachability,
  simultaneous move+fire, pressed states, dash cooldown ring.
- Attack readability and fairness on a small screen; whether the encounter
  difficulty/length lands in the intended 45-65s competent first win.
- Visual quality of the procedural boss/telegraphs/HUD at FIT scale on desktop
  (letterboxing) and mobile.
- Visibility-pause behaviour when backgrounding the Reddit app/tab.
- Result-screen numbers matching observed play.

## Known defects / risks

- Balance values are hand-tuned without playtest; difficulty may need
  adjustment (all values live in `core/balance.ts`).
- Hunt Marks sampling early in a fight (short trail) can cluster marks near the
  player's current position; acceptable but not ideal.
- Bone Sweep active cone is narrower than its (now-honest) telegraph union; this
  is intentional (telegraph shows the threatened region) but means the lethal
  area at any instant is smaller than the warning.
- Devvit runtime behaviour (expanded mode, post creation, context) is unverified
  here because no playtest/deploy was run (per instructions).

## Phase 2 requirements (deferred)

- Submit `RunResult` to a server endpoint (the model already lives in
  `src/shared` for exactly this).
- Server-side aggregation of community traces (storage/Redis), identifying the
  dominant successful tactic.
- A scheduler-driven daily rollover that swaps in a newly-derived adaptation.
- Multiple, evolving/stacking mutations beyond Mirror Carapace.
- Replace the static TRAINING ARCHIVE reveal with the real, data-derived cause.
- (Out of scope and intentionally absent in Phase 1: realtime, payments, push,
  external APIs, LLMs, free-form user content, leaderboards, crafting,
  inventory, campaign progression, monetization.)
