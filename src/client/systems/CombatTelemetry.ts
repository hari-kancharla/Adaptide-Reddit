/**
 * In-memory combat telemetry collector.
 *
 * Accumulates raw events during one encounter and produces an immutable
 * {@link RunResult}. Nothing is persisted - no localStorage, cookies, Redis or
 * network calls happen here. A fresh instance is created per fight, so replays
 * always start from zero.
 */

import { BALANCE } from '../core/balance';
import {
  type DistanceBand,
  type Outcome,
  type RunResult,
  MUTATION_ID,
  TELEMETRY_SCHEMA_VERSION,
  dominantDistanceBand,
  safeRatio,
} from '../../shared/telemetry';

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export class CombatTelemetry {
  private shotsFired = 0;
  private normalHits = 0;
  private blockedHits = 0;
  private coreHits = 0;

  private normalDamage = 0;
  /** Full damage dealt on core hits, including the 2x multiplier. */
  private coreDamage = 0;
  /** Damage that frontal blocking prevented (would-have-been damage). */
  private blockedDamage = 0;

  private dashesUsed = 0;
  private damageTaken = 0;

  private survivalTimeMs = 0;
  private timeNearMs = 0;
  private timeMidMs = 0;
  private timeFarMs = 0;

  recordShot(): void {
    this.shotsFired += 1;
  }

  recordNormalHit(damage: number): void {
    this.normalHits += 1;
    this.normalDamage += damage;
  }

  recordCoreHit(damage: number): void {
    this.coreHits += 1;
    this.coreDamage += damage;
  }

  recordBlockedHit(potentialDamage: number): void {
    this.blockedHits += 1;
    this.blockedDamage += potentialDamage;
  }

  recordDash(): void {
    this.dashesUsed += 1;
  }

  recordDamageTaken(damage: number): void {
    this.damageTaken += damage;
  }

  /** Advance survival time and the distance-band histogram by one frame. */
  recordTick(deltaMs: number, distanceFromBoss: number): void {
    this.survivalTimeMs += deltaMs;
    if (distanceFromBoss <= BALANCE.distance.nearMax) {
      this.timeNearMs += deltaMs;
    } else if (distanceFromBoss <= BALANCE.distance.midMax) {
      this.timeMidMs += deltaMs;
    } else {
      this.timeFarMs += deltaMs;
    }
  }

  /** Total actual damage dealt to the boss so far (for the live HUD). */
  get damageDealt(): number {
    return this.normalDamage + this.coreDamage;
  }

  /** Produce the final, rounded, immutable result for this run. */
  build(outcome: Outcome): RunResult {
    const totalDamage = this.normalDamage + this.coreDamage;
    const coreBonusDamage =
      this.coreDamage * (1 - 1 / BALANCE.pulse.coreMultiplier);
    const hitsOnBoss = this.normalHits + this.coreHits + this.blockedHits;
    const band: DistanceBand = dominantDistanceBand(
      this.timeNearMs,
      this.timeMidMs,
      this.timeFarMs
    );

    return {
      schemaVersion: TELEMETRY_SCHEMA_VERSION,
      mutationId: MUTATION_ID,
      isTrainingBuild: true,
      outcome,
      totalDamage: Math.round(totalDamage),
      normalDamage: Math.round(this.normalDamage),
      coreBonusDamage: Math.round(coreBonusDamage),
      blockedDamage: Math.round(this.blockedDamage),
      shotsFired: this.shotsFired,
      normalHits: this.normalHits,
      blockedHits: this.blockedHits,
      coreHits: this.coreHits,
      accuracy: clamp01(safeRatio(hitsOnBoss, this.shotsFired)),
      dashesUsed: this.dashesUsed,
      damageTaken: Math.round(this.damageTaken),
      survivalTimeMs: Math.round(this.survivalTimeMs),
      timeNearMs: Math.round(this.timeNearMs),
      timeMidMs: Math.round(this.timeMidMs),
      timeFarMs: Math.round(this.timeFarMs),
      dominantBand: band,
    };
  }
}
