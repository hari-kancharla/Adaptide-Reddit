/**
 * Single typed balance object for the ADAPTIDE Phase 1 encounter.
 *
 * Every tunable lives here. Times are milliseconds, speeds are pixels/second,
 * angles are radians, distances are pixels in the 540x960 logical space.
 * Nothing else in the game should hard-code a magic gameplay number.
 */

export type ArenaBalance = {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  radius: number;
};

export type PlayerBalance = {
  maxHealth: number;
  radius: number;
  moveSpeed: number;
  /** How fast velocity converges to the input target (1 = instant/snappy). */
  responsiveness: number;
};

export type PulseBalance = {
  fireIntervalMs: number;
  speed: number;
  radius: number;
  lifetimeMs: number;
  normalDamage: number;
  /** Multiplier applied to a hit on the exposed rear core. */
  coreMultiplier: number;
  poolSize: number;
};

export type DashBalance = {
  speed: number;
  durationMs: number;
  invulnMs: number;
  cooldownMs: number;
};

export type CarapaceBalance = {
  warningMs: number;
  activeMs: number;
  exposedMs: number;
  /** Half-angle of the protected frontal arc (radians from facing vector). */
  frontalHalfAngle: number;
  /** Half-angle of the vulnerable rear arc (radians from rear vector). */
  rearHalfAngle: number;
};

export type BossBalance = {
  maxHealth: number;
  bodyRadius: number;
  /** Maximum turn rate while facing a target (radians/second). */
  turnSpeed: number;
  /** Gap between completed actions before the next telegraph (ms). */
  actionGapMs: number;
  /** How many ordinary attacks occur between Mirror Carapace activations. */
  carapaceEveryNActions: number;
};

export type BoneSweepBalance = {
  telegraphMs: number;
  activeMs: number;
  halfAngle: number;
  /** Total arc the cone rotates through during the active phase (radians). */
  sweepArc: number;
  length: number;
  damage: number;
};

export type HuntMarksBalance = {
  count: number;
  warningMs: number;
  radius: number;
  /** Delay between successive strikes (ms). */
  strikeStaggerMs: number;
  damage: number;
};

export type BrokenRingBalance = {
  telegraphMs: number;
  expandMs: number;
  startRadius: number;
  thickness: number;
  /** Half-angle of the safe gap (radians). */
  gapHalfAngle: number;
  damage: number;
};

export type DistanceBandBalance = {
  /** Upper bound (inclusive) of the "near" band, distance from boss centre. */
  nearMax: number;
  /** Upper bound (inclusive) of the "mid" band. Beyond this is "far". */
  midMax: number;
};

export type Balance = {
  encounterDurationMs: number;
  arena: ArenaBalance;
  player: PlayerBalance;
  pulse: PulseBalance;
  dash: DashBalance;
  boss: BossBalance;
  carapace: CarapaceBalance;
  boneSweep: BoneSweepBalance;
  huntMarks: HuntMarksBalance;
  brokenRing: BrokenRingBalance;
  distance: DistanceBandBalance;
};

const DEG = Math.PI / 180;

export const BALANCE: Balance = {
  encounterDurationMs: 75_000,
  arena: {
    width: 540,
    height: 960,
    centerX: 270,
    centerY: 470,
    radius: 250,
  },
  player: {
    maxHealth: 100,
    radius: 14,
    moveSpeed: 232,
    responsiveness: 0.5,
  },
  pulse: {
    fireIntervalMs: 280,
    speed: 470,
    radius: 5,
    lifetimeMs: 1400,
    normalDamage: 4,
    coreMultiplier: 2,
    poolSize: 48,
  },
  dash: {
    speed: 640,
    durationMs: 180,
    invulnMs: 320,
    cooldownMs: 2000,
  },
  boss: {
    maxHealth: 520,
    bodyRadius: 64,
    turnSpeed: 2.6,
    actionGapMs: 950,
    carapaceEveryNActions: 2,
  },
  carapace: {
    warningMs: 800,
    activeMs: 2200,
    exposedMs: 2000,
    frontalHalfAngle: 62 * DEG,
    rearHalfAngle: 54 * DEG,
  },
  boneSweep: {
    telegraphMs: 900,
    activeMs: 620,
    halfAngle: 34 * DEG,
    sweepArc: 72 * DEG,
    length: 360,
    damage: 16,
  },
  huntMarks: {
    count: 3,
    warningMs: 820,
    radius: 48,
    strikeStaggerMs: 200,
    damage: 12,
  },
  brokenRing: {
    telegraphMs: 900,
    expandMs: 820,
    startRadius: 46,
    thickness: 30,
    gapHalfAngle: 38 * DEG,
    damage: 18,
  },
  distance: {
    nearMax: 120,
    midMax: 240,
  },
};
