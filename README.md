# ADAPTIDE

> Fight today. Tomorrow it adapts to all of us.

ADAPTIDE is a Reddit (Devvit Web) game with one hook: **everyone fights the same
creature, and tomorrow it evolves to counter the tactics that worked best across
the community.** The community trains the boss that hunts them.

This repository currently contains **Phase 1** - a polished combat vertical
slice that proves the core mechanic, demonstrating one concrete adaptation
(**Mirror Carapace**) sourced from a clearly-labelled **TRAINING ARCHIVE**
rather than real community data.

## Current status - Phase 1 (combat vertical slice)

- Inline splash cover → trusted, user-initiated expanded mode.
- Skippable Training Archive reveal explaining the adaptation.
- One full boss encounter: three telegraphed attacks plus the Mirror Carapace.
- Mirror Carapace blocks frontal Pulse shots using real angular geometry, then
  vents to expose a rear core that takes 2× damage.
- Victory / Defeat / Timeout outcomes, with a result screen built from real
  in-memory run telemetry.
- Clean replay, document-hidden pause, debug mode, and visible error states.

**Phase 1 deliberately does not include** community telemetry submission,
aggregation, the daily adaptation rollover, Redis, scheduler, realtime, or any
fake community participation. See [Known limitations](#known-limitations).

## Technology stack

- [Devvit Web](https://developers.reddit.com/) 0.13 - Reddit developer platform
- [Phaser](https://phaser.io/) 4 - 2D game engine (expanded view only)
- [Hono](https://hono.dev/) 4 - server endpoints (post creation / install)
- [Vite](https://vite.dev/) 8 - build
- [TypeScript](https://www.typescriptlang.org/) - type safety

## Project layout

- `src/client/` - expanded game (Phaser) and the inline splash. The splash
  (`splash.*`) never imports Phaser.
  - `core/` theme, balance, geometry, runtime textures, fatal-error UI
  - `entities/` Player, AdaptiveBoss, PulseProjectile
  - `systems/` InputController, AttackDirector, CombatTelemetry, HUD
  - `scenes/` Boot → MutationReveal → Combat → Result
- `src/server/` - Hono server: create the demo post and respond to install.
- `src/shared/` - the `RunResult` telemetry model (Phase-2-submittable shape).
- `docs/` - `ADAPTIDE_GAME_SPEC.md`, `PROJECT_STATE.md`.

## Setup

> Requires Node 22+.

```bash
npm install        # install dependencies
npm run type-check # tsc --build
npm run lint       # eslint
npm run build      # vite build (client + server → dist/)
```

To run it on Reddit (performed by the maintainer, not part of Phase 1 review):
`npm run dev` (playtest), `npm run deploy`, `npm run launch`. A moderator menu
item **"Create Adaptide demo post"** creates the custom post
*ADAPTIDE - The Form Learned From Us*, which opens on the inline splash.

## Controls

### Desktop
- **Move:** WASD or arrow keys
- **Fire:** hold Space, or hold the primary mouse button (auto-aims at the boss)
- **Dash:** Shift

### Mobile
- **Move:** floating joystick (touch and drag on the left side)
- **Fire:** hold the **FIRE** button (lower right)
- **Dash:** the **DASH** button (lower right), with a visible cooldown ring
- Movement and firing use independent touch points, so they work simultaneously.

### Goal
Pulse shots are blocked by the Mirror Carapace's frontal armor. When it vents,
move behind the creature and strike the exposed rear core (2× damage). Survive
the three telegraphed attacks. Drop the Form before the 75-second timer.

## Debug mode

Append `?debug=1` to the expanded view URL to enable development tooling:

- `I` - toggle player invulnerability
- `1` - force carapace warning
- `2` - force carapace sealed (active)
- `3` - force core exposed
- `R` - reset the fight
- `G` - show collision bodies and the angular front/rear sectors
- `?debug=1&skipReveal` - boot straight into combat

Debug controls are unavailable without the flag.

## Known limitations

- **No community persistence.** Telemetry is in-memory only; nothing is stored
  or submitted anywhere.
- **No daily adaptation.** The single Mirror Carapace mutation comes from a
  static, labelled training archive - not from real aggregated play. Community
  submission and daily evolving adaptations are **deferred to Phase 2.**
- Balance values are tuned by hand and benefit from human playtesting.
- Interactive feel (touch ergonomics, attack readability on real devices) still
  needs on-device testing.
