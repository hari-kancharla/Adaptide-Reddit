/**
 * Shared combat telemetry model.
 *
 * This lives in /src/shared deliberately: in Phase 1 it is produced and read
 * entirely on the client, but the shape is designed so a Phase 2 server
 * endpoint can accept the exact same `RunResult` payload without any change to
 * the combat code that fills it in. Keep this file free of DOM and Phaser
 * references - it must compile in the shared (WebWorker/server) environment.
 */

export type Outcome = 'victory' | 'defeat' | 'timeout';

export type DistanceBand = 'near' | 'mid' | 'far';

/** The adaptation demonstrated in Phase 1. */
export const MUTATION_ID = 'mirror-carapace';

/** Bump if the RunResult shape changes so Phase 2 can version submissions. */
export const TELEMETRY_SCHEMA_VERSION = 1;

/**
 * A complete, immutable record of a single encounter. All counters are
 * non-negative; all derived ratios are guarded against division by zero.
 */
export type RunResult = {
  schemaVersion: number;
  /** Identifies the adaptation in force; constant in Phase 1. */
  mutationId: string;
  /** Marks this as training data, not a real community submission. */
  isTrainingBuild: boolean;

  outcome: Outcome;

  totalDamage: number;
  normalDamage: number;
  /** Bonus damage attributable to the 2x exposed-core multiplier. */
  coreBonusDamage: number;
  /** Damage that frontal carapace blocking prevented (never dealt). */
  blockedDamage: number;

  shotsFired: number;
  normalHits: number;
  blockedHits: number;
  coreHits: number;
  /** Hits-on-boss / shots-fired, in [0, 1]. */
  accuracy: number;

  dashesUsed: number;
  damageTaken: number;
  survivalTimeMs: number;

  timeNearMs: number;
  timeMidMs: number;
  timeFarMs: number;
  dominantBand: DistanceBand;
};

/** Ratio that yields 0 instead of NaN/Infinity when the denominator is 0. */
export function safeRatio(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return numerator / denominator;
}

/**
 * Distance band with the most time accrued. Stable preference order
 * near > mid > far on ties; defaults to 'mid' when no time was recorded.
 */
export function dominantDistanceBand(
  nearMs: number,
  midMs: number,
  farMs: number
): DistanceBand {
  if (nearMs <= 0 && midMs <= 0 && farMs <= 0) return 'mid';
  if (nearMs >= midMs && nearMs >= farMs) return 'near';
  if (midMs >= farMs) return 'mid';
  return 'far';
}

/** Human-readable label for a distance band, for result screens. */
export function distanceBandLabel(band: DistanceBand): string {
  switch (band) {
    case 'near':
      return 'CLOSE';
    case 'mid':
      return 'MID-RANGE';
    case 'far':
      return 'LONG-RANGE';
  }
}
