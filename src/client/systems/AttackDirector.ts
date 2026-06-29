/**
 * The boss "brain": an explicit, cancellable state machine.
 *
 * Exactly one major action controls the boss at any time. There are no free
 * floating setTimeout/delayedCall chains - every phase advances from a single
 * `update(deltaMs)` driven by `stateTimer`, so cancelling (defeat, scene end,
 * debug reset) is a single state change that also clears all telegraph
 * graphics. The director sets the boss facing target and carapace phase and
 * draws telegraphs; the scene applies the boss turn/redraw and resolves Pulse
 * collisions.
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import { type AdaptiveBoss } from '../entities/AdaptiveBoss';
import { type Player } from '../entities/Player';
import { type CombatTelemetry } from './CombatTelemetry';
import { THEME } from '../core/theme';
import {
  type Vec2,
  angleTo,
  distance,
  isWithinSector,
  shortestAngleDiff,
} from '../core/geometry';

export type BossState =
  | 'idle'
  | 'telegraphing'
  | 'attacking'
  | 'recovering'
  | 'carapaceWarning'
  | 'carapaceActive'
  | 'coreExposed'
  | 'defeated';

type AttackKind = 'boneSweep' | 'huntMarks' | 'brokenRing';

export type AttackDirectorDeps = {
  scene: Phaser.Scene;
  boss: AdaptiveBoss;
  player: Player;
  telemetry: CombatTelemetry;
  showCarapaceHintOnce: () => void;
};

const RECOVER_MS = 360;
const ORDINARY: readonly AttackKind[] = ['boneSweep', 'huntMarks', 'brokenRing'];

export class AttackDirector {
  private readonly boss: AdaptiveBoss;
  private readonly player: Player;
  private readonly telemetry: CombatTelemetry;
  private readonly showCarapaceHintOnce: () => void;
  private readonly fx: Phaser.GameObjects.Graphics;

  private state: BossState = 'idle';
  private stateTimer = 0;

  private ordinaryIdx = 0;
  private sinceCarapace = 1;

  private currentAttack: AttackKind | undefined;
  private telegraphMs = 0;
  private activeMs = 0;

  // Per-attack scratch data.
  private sweepAim = 0;
  private huntMarks: Vec2[] = [];
  private huntStruck: boolean[] = [];
  private ringGap = 0;
  private attackHit = false;

  constructor(deps: AttackDirectorDeps) {
    this.boss = deps.boss;
    this.player = deps.player;
    this.telemetry = deps.telemetry;
    this.showCarapaceHintOnce = deps.showCarapaceHintOnce;
    this.fx = deps.scene.add.graphics();
    this.fx.setDepth(2);
  }

  get currentState(): BossState {
    return this.state;
  }

  get inCarapaceSequence(): boolean {
    return (
      this.state === 'carapaceWarning' ||
      this.state === 'carapaceActive' ||
      this.state === 'coreExposed'
    );
  }

  /** Stop all behaviour and clear telegraphs (called when the boss dies). */
  defeat(): void {
    this.setState('defeated');
    this.boss.setCarapacePhase('none');
    this.fx.clear();
  }

  destroy(): void {
    this.fx.destroy();
  }

  // --- debug hooks ------------------------------------------------------

  forceCarapaceWarning(): void {
    this.beginCarapace();
  }

  forceCarapaceActive(): void {
    this.beginCarapace();
    this.setState('carapaceActive');
    this.boss.setCarapacePhase('active');
  }

  forceCoreExposed(): void {
    this.beginCarapace();
    this.setState('coreExposed');
    this.boss.setCarapacePhase('exposed');
  }

  resetToIdle(): void {
    this.currentAttack = undefined;
    this.boss.setCarapacePhase('none');
    this.fx.clear();
    this.setState('idle');
  }

  // --- main loop --------------------------------------------------------

  update(deltaMs: number): void {
    if (this.state === 'defeated') return;
    this.stateTimer += deltaMs;
    this.fx.clear();

    const angleToPlayer = angleTo(
      this.boss.x,
      this.boss.y,
      this.player.x,
      this.player.y
    );

    // Track the player except while a cone is locked in or the core is bared.
    if (
      this.state === 'idle' ||
      this.state === 'recovering' ||
      this.state === 'telegraphing' ||
      this.state === 'carapaceWarning' ||
      this.state === 'carapaceActive'
    ) {
      this.boss.setFacingTarget(angleToPlayer);
    }

    switch (this.state) {
      case 'idle':
      case 'recovering':
        if (this.stateTimer >= this.gapForState()) this.chooseNextAction();
        break;
      case 'telegraphing':
        this.drawCurrentTelegraph();
        if (this.stateTimer >= this.telegraphMs) {
          this.attackHit = false;
          this.huntStruck = this.huntMarks.map(() => false);
          this.setState('attacking');
        }
        break;
      case 'attacking':
        this.updateAttacking();
        if (this.stateTimer >= this.activeMs) {
          this.currentAttack = undefined;
          this.setState('recovering');
        }
        break;
      case 'carapaceWarning':
        if (this.stateTimer >= BALANCE.carapace.warningMs) {
          this.boss.setCarapacePhase('active');
          this.setState('carapaceActive');
        }
        break;
      case 'carapaceActive':
        if (this.stateTimer >= BALANCE.carapace.activeMs) {
          this.boss.setCarapacePhase('exposed');
          this.setState('coreExposed');
        }
        break;
      case 'coreExposed':
        if (this.stateTimer >= BALANCE.carapace.exposedMs) {
          this.boss.setCarapacePhase('none');
          this.setState('recovering');
        }
        break;
    }
  }

  private gapForState(): number {
    return BALANCE.boss.actionGapMs + (this.state === 'recovering' ? RECOVER_MS : 0);
  }

  private setState(state: BossState): void {
    this.state = state;
    this.stateTimer = 0;
  }

  private chooseNextAction(): void {
    if (this.sinceCarapace >= BALANCE.boss.carapaceEveryNActions) {
      this.sinceCarapace = 0;
      this.beginCarapace();
      return;
    }
    const kind = ORDINARY[this.ordinaryIdx % ORDINARY.length] ?? 'boneSweep';
    this.ordinaryIdx += 1;
    this.sinceCarapace += 1;
    this.beginAttack(kind);
  }

  private beginCarapace(): void {
    this.currentAttack = undefined;
    this.boss.setCarapacePhase('warning');
    this.showCarapaceHintOnce();
    this.setState('carapaceWarning');
  }

  private beginAttack(kind: AttackKind): void {
    this.currentAttack = kind;
    this.attackHit = false;
    const bx = this.boss.x;
    const by = this.boss.y;
    const aim = angleTo(bx, by, this.player.x, this.player.y);

    switch (kind) {
      case 'boneSweep':
        this.sweepAim = aim - BALANCE.boneSweep.sweepArc / 2;
        this.telegraphMs = BALANCE.boneSweep.telegraphMs;
        this.activeMs = BALANCE.boneSweep.activeMs;
        break;
      case 'huntMarks':
        this.huntMarks = this.player.getTrailSample(BALANCE.huntMarks.count);
        this.huntStruck = this.huntMarks.map(() => false);
        this.telegraphMs = BALANCE.huntMarks.warningMs;
        this.activeMs =
          (BALANCE.huntMarks.count - 1) * BALANCE.huntMarks.strikeStaggerMs + 280;
        break;
      case 'brokenRing':
        this.ringGap = Math.random() * Math.PI * 2;
        this.telegraphMs = BALANCE.brokenRing.telegraphMs;
        this.activeMs = BALANCE.brokenRing.expandMs;
        break;
    }
    this.setState('telegraphing');
  }

  // --- attack execution -------------------------------------------------

  private updateAttacking(): void {
    switch (this.currentAttack) {
      case 'boneSweep':
        this.updateBoneSweep();
        break;
      case 'huntMarks':
        this.updateHuntMarks();
        break;
      case 'brokenRing':
        this.updateBrokenRing();
        break;
      default:
        break;
    }
  }

  private tryDamagePlayer(amount: number): void {
    const applied = this.player.takeDamage(amount);
    if (applied > 0) this.telemetry.recordDamageTaken(applied);
  }

  private sweepCenterNow(): number {
    const t = Math.min(1, this.stateTimer / Math.max(1, this.activeMs));
    return this.sweepAim + t * BALANCE.boneSweep.sweepArc;
  }

  private updateBoneSweep(): void {
    const center = this.sweepCenterNow();
    this.drawCone(center, BALANCE.boneSweep.halfAngle, BALANCE.boneSweep.length, true);
    if (this.attackHit) return;
    const d = distance(this.boss.x, this.boss.y, this.player.x, this.player.y);
    const a = angleTo(this.boss.x, this.boss.y, this.player.x, this.player.y);
    if (
      d <= BALANCE.boneSweep.length &&
      Math.abs(shortestAngleDiff(center, a)) <= BALANCE.boneSweep.halfAngle
    ) {
      this.attackHit = true;
      this.tryDamagePlayer(BALANCE.boneSweep.damage);
    }
  }

  private updateHuntMarks(): void {
    const stagger = BALANCE.huntMarks.strikeStaggerMs;
    for (let i = 0; i < this.huntMarks.length; i++) {
      const mark = this.huntMarks[i];
      if (!mark) continue;
      const strikeAt = i * stagger;
      const struck = this.huntStruck[i] === true;
      const sinceStrike = this.stateTimer - strikeAt;
      if (!struck && sinceStrike >= 0) {
        this.huntStruck[i] = true;
        const d = distance(mark.x, mark.y, this.player.x, this.player.y);
        if (d <= BALANCE.huntMarks.radius) this.tryDamagePlayer(BALANCE.huntMarks.damage);
      }
      // Draw: pre-strike telegraph fades to a strike flash.
      const flash = struck ? Math.max(0, 1 - sinceStrike / 180) : 0;
      this.drawMark(mark, struck, flash);
    }
  }

  private updateBrokenRing(): void {
    const t = Math.min(1, this.stateTimer / Math.max(1, this.activeMs));
    const radius =
      BALANCE.brokenRing.startRadius +
      t * (BALANCE.arena.radius - BALANCE.brokenRing.startRadius);
    this.drawRing(radius, true);

    if (this.attackHit) return;
    const d = distance(this.boss.x, this.boss.y, this.player.x, this.player.y);
    if (radius >= d) {
      this.attackHit = true; // the wavefront has now passed the player
      const a = angleTo(this.boss.x, this.boss.y, this.player.x, this.player.y);
      const inGap = isWithinSector(a, this.ringGap, BALANCE.brokenRing.gapHalfAngle);
      if (!inGap) this.tryDamagePlayer(BALANCE.brokenRing.damage);
    }
  }

  // --- telegraph rendering ---------------------------------------------

  private drawCurrentTelegraph(): void {
    switch (this.currentAttack) {
      case 'boneSweep': {
        // Telegraph the FULL region the sweep will cover (sweep arc widened by
        // the cone half-angle on each side), so a pre-committed dodge is fair.
        const center = this.sweepAim + BALANCE.boneSweep.sweepArc / 2;
        const fullHalf = BALANCE.boneSweep.sweepArc / 2 + BALANCE.boneSweep.halfAngle;
        this.drawCone(center, fullHalf, BALANCE.boneSweep.length, false);
        break;
      }
      case 'huntMarks':
        for (const mark of this.huntMarks) this.drawMark(mark, false, 0);
        break;
      case 'brokenRing':
        this.drawRing(BALANCE.arena.radius, false);
        break;
      default:
        break;
    }
  }

  private drawCone(center: number, half: number, length: number, active: boolean): void {
    const g = this.fx;
    const bx = this.boss.x;
    const by = this.boss.y;
    g.fillStyle(THEME.num.danger, active ? 0.34 : 0.16);
    g.beginPath();
    g.moveTo(bx, by);
    g.arc(bx, by, length, center - half, center + half, false);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, THEME.num.danger, active ? 0.9 : 0.5);
    g.beginPath();
    g.arc(bx, by, length, center - half, center + half, false);
    g.strokePath();
  }

  private drawMark(mark: Vec2, struck: boolean, flash: number): void {
    const g = this.fx;
    const r = BALANCE.huntMarks.radius;
    if (struck) {
      g.fillStyle(THEME.num.danger, 0.35 + 0.5 * flash);
      g.fillCircle(mark.x, mark.y, r);
    } else {
      g.fillStyle(THEME.num.danger, 0.12);
      g.fillCircle(mark.x, mark.y, r);
      g.lineStyle(2, THEME.num.danger, 0.7);
      g.strokeCircle(mark.x, mark.y, r);
      // Shrinking inner ring as a countdown.
      const tFrac = Math.min(1, this.stateTimer / Math.max(1, this.telegraphMs));
      g.lineStyle(3, THEME.num.danger, 0.9);
      g.strokeCircle(mark.x, mark.y, r * (1 - 0.7 * tFrac));
    }
  }

  private drawRing(radius: number, active: boolean): void {
    const g = this.fx;
    const bx = this.boss.x;
    const by = this.boss.y;
    const gapHalf = BALANCE.brokenRing.gapHalfAngle;
    // Draw the full circle except the safe gap (the long way around).
    g.lineStyle(BALANCE.brokenRing.thickness, THEME.num.danger, active ? 0.8 : 0.4);
    g.beginPath();
    g.arc(bx, by, radius, this.ringGap + gapHalf, this.ringGap - gapHalf + Math.PI * 2, false);
    g.strokePath();
    // Mark the safe gap with calm edge ticks so it stays readable.
    g.lineStyle(3, THEME.num.player, 0.85);
    const gx1 = bx + Math.cos(this.ringGap - gapHalf) * radius;
    const gy1 = by + Math.sin(this.ringGap - gapHalf) * radius;
    const gx2 = bx + Math.cos(this.ringGap + gapHalf) * radius;
    const gy2 = by + Math.sin(this.ringGap + gapHalf) * radius;
    g.fillStyle(THEME.num.player, 0.85);
    g.fillCircle(gx1, gy1, 5);
    g.fillCircle(gx2, gy2, 5);
  }
}
