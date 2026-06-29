/**
 * The adaptive creature.
 *
 * Drawn entirely with Phaser Graphics as a modular ink-and-bone organism: a
 * dark segmented body, a ring of bone plates, a readable front ridge, and an
 * inner core. The Mirror Carapace adaptation is expressed through the
 * {@link CarapacePhase}: a frontal bone shield that blocks ranged hits, then
 * vents open to expose a vulnerable rear core.
 *
 * Front and rear are always derived from the boss facing vector and the impact
 * angle via the pure helpers in core/geometry - never from screen X/Y.
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import {
  type Vec2,
  isFrontalHit,
  isRearHit,
  normalizeAngle,
  turnToward,
} from '../core/geometry';
import { THEME } from '../core/theme';
import { TEX_BOSS_BODY } from '../core/textures';

export type CarapacePhase = 'none' | 'warning' | 'active' | 'exposed';
export type HitKind = 'normal' | 'blocked' | 'core';

const PLATE_COUNT = 14;

export class AdaptiveBoss {
  readonly maxHealth = BALANCE.boss.maxHealth;
  health = BALANCE.boss.maxHealth;
  readonly bodyRadius = BALANCE.boss.bodyRadius;

  readonly body: Phaser.Physics.Arcade.Image;

  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly coreGfx: Phaser.GameObjects.Graphics;

  private facingAngle: number;
  private targetFacing: number;
  private carapacePhase: CarapacePhase = 'none';
  private breath = 0;
  private pulse = 0;

  constructor(scene: Phaser.Scene) {
    const { centerX, centerY } = BALANCE.arena;
    this.facingAngle = Math.PI / 2; // initially facing "down" (toward player start)
    this.targetFacing = this.facingAngle;

    this.body = scene.physics.add.image(centerX, centerY, TEX_BOSS_BODY);
    this.body.setVisible(false);
    if (this.body.body instanceof Phaser.Physics.Arcade.Body) {
      this.body.body.setCircle(this.bodyRadius);
      this.body.body.setImmovable(true);
      this.body.body.moves = false;
    }

    this.coreGfx = scene.add.graphics();
    this.coreGfx.setDepth(4);
    this.coreGfx.setPosition(centerX, centerY);

    this.gfx = scene.add.graphics();
    this.gfx.setDepth(5);
    this.gfx.setPosition(centerX, centerY);

    this.draw();
  }

  get x(): number {
    return BALANCE.arena.centerX;
  }

  get y(): number {
    return BALANCE.arena.centerY;
  }

  get position(): Vec2 {
    return { x: this.x, y: this.y };
  }

  get facing(): number {
    return this.facingAngle;
  }

  get phase(): CarapacePhase {
    return this.carapacePhase;
  }

  setCarapacePhase(phase: CarapacePhase): void {
    this.carapacePhase = phase;
  }

  setFacingTarget(angle: number): void {
    this.targetFacing = normalizeAngle(angle);
  }

  snapFacing(angle: number): void {
    this.facingAngle = normalizeAngle(angle);
    this.targetFacing = this.facingAngle;
  }

  /** World point of the rear core, used for the "move behind it" hint arrow. */
  rearPoint(distance: number): Vec2 {
    const a = this.facingAngle + Math.PI;
    return { x: this.x + Math.cos(a) * distance, y: this.y + Math.sin(a) * distance };
  }

  /**
   * Classify a Pulse impact using angular geometry relative to the facing
   * vector and the current carapace phase.
   * @param impactAngle Angle from the boss centre to the impact point.
   */
  classifyHit(impactAngle: number): HitKind {
    if (
      this.carapacePhase === 'active' &&
      isFrontalHit(impactAngle, this.facingAngle, BALANCE.carapace.frontalHalfAngle)
    ) {
      return 'blocked';
    }
    if (
      this.carapacePhase === 'exposed' &&
      isRearHit(impactAngle, this.facingAngle, BALANCE.carapace.rearHalfAngle)
    ) {
      return 'core';
    }
    return 'normal';
  }

  takeDamage(amount: number): number {
    if (amount <= 0 || this.health <= 0) return 0;
    const applied = Math.min(this.health, amount);
    this.health -= applied;
    return applied;
  }

  get healthFraction(): number {
    return Math.max(0, this.health / this.maxHealth);
  }

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.facingAngle = turnToward(
      this.facingAngle,
      this.targetFacing,
      BALANCE.boss.turnSpeed * dt
    );
    this.breath += dt * 1.6;
    this.pulse += dt * 6;
    this.draw();
  }

  destroy(): void {
    this.gfx.destroy();
    this.coreGfx.destroy();
    this.body.destroy();
  }

  // --- rendering --------------------------------------------------------

  private wedge(
    g: Phaser.GameObjects.Graphics,
    a0: number,
    a1: number,
    rInner: number,
    rOuter: number
  ): void {
    g.beginPath();
    g.arc(0, 0, rOuter, a0, a1, false);
    g.arc(0, 0, rInner, a1, a0, true);
    g.closePath();
  }

  private draw(): void {
    const g = this.gfx;
    const core = this.coreGfx;
    g.clear();
    core.clear();

    const r = this.bodyRadius;
    const breathR = r * (1 + 0.025 * Math.sin(this.breath));

    // Inner core (drawn under the body so it reads as "inside").
    const exposed = this.carapacePhase === 'exposed';
    const warning = this.carapacePhase === 'warning';
    const coreAlpha = exposed ? 0.95 : warning ? 0.5 + 0.2 * Math.sin(this.pulse) : 0.3;
    core.fillStyle(THEME.num.core, coreAlpha);
    core.fillCircle(0, 0, r * 0.42);

    // Dark organic body: main mass plus a couple of offset lobes.
    g.fillStyle(THEME.num.bossBody, 1);
    g.fillCircle(0, 0, breathR);
    g.fillCircle(Math.cos(this.facingAngle) * r * 0.35, Math.sin(this.facingAngle) * r * 0.35, breathR * 0.7);
    g.fillCircle(Math.cos(this.facingAngle + Math.PI) * r * 0.3, Math.sin(this.facingAngle + Math.PI) * r * 0.3, breathR * 0.78);

    // Always re-stamp a core glow over the body centre so the inner core
    // reads even at rest (the opaque body would otherwise hide it); it
    // brightens during the warning and exposed phases.
    const overCoreAlpha = exposed ? 0.5 : warning ? 0.22 : 0.12;
    g.fillStyle(THEME.num.core, overCoreAlpha);
    g.fillCircle(0, 0, r * 0.3);

    // Ring of bone plates around the rim.
    const step = (Math.PI * 2) / PLATE_COUNT;
    const plateHalf = step * 0.38;
    for (let i = 0; i < PLATE_COUNT; i++) {
      const a = this.facingAngle + i * step;
      const diffFromFront = Math.abs(normalizeAngle(a - this.facingAngle));
      const diffFromRear = Math.abs(normalizeAngle(a - (this.facingAngle + Math.PI)));
      // When venting, the frontal plates retract (skip) to reveal the opening.
      if (exposed && diffFromFront < BALANCE.carapace.frontalHalfAngle * 0.7) continue;
      // When exposed, rear plates split to bare the core.
      if (exposed && diffFromRear < BALANCE.carapace.rearHalfAngle * 0.8) continue;
      g.fillStyle(THEME.num.bone, 0.92);
      this.wedge(g, a - plateHalf, a + plateHalf, r * 0.72, r * 1.04);
      g.fillPath();
    }

    // Front ridge so the facing direction is unmistakable.
    g.fillStyle(THEME.num.bone, 1);
    this.wedge(g, this.facingAngle - step * 0.22, this.facingAngle + step * 0.22, r * 0.9, r * 1.22);
    g.fillPath();
    g.lineStyle(2, THEME.num.bg, 0.6);
    this.wedge(g, this.facingAngle - step * 0.22, this.facingAngle + step * 0.22, r * 0.9, r * 1.22);
    g.strokePath();

    this.drawCarapaceState(g);
  }

  private drawCarapaceState(g: Phaser.GameObjects.Graphics): void {
    const r = this.bodyRadius;
    const front = this.facingAngle;
    const fh = BALANCE.carapace.frontalHalfAngle;
    const rh = BALANCE.carapace.rearHalfAngle;

    if (this.carapacePhase === 'warning') {
      // Pulsing danger arc over the frontal sector: armor is about to seal.
      const a = 0.4 + 0.4 * Math.abs(Math.sin(this.pulse));
      g.lineStyle(5, THEME.num.danger, a);
      g.beginPath();
      g.arc(0, 0, r * 1.18, front - fh, front + fh, false);
      g.strokePath();
    } else if (this.carapacePhase === 'active') {
      // Solid bone shield across the frontal arc - this blocks Pulse shots.
      g.fillStyle(THEME.num.bone, 1);
      this.wedge(g, front - fh, front + fh, r * 0.96, r * 1.3);
      g.fillPath();
      g.lineStyle(3, THEME.num.danger, 0.85);
      this.wedge(g, front - fh, front + fh, r * 0.96, r * 1.3);
      g.strokePath();
    } else if (this.carapacePhase === 'exposed') {
      // Bright vulnerable core bulging out of the rear opening.
      const rear = front + Math.PI;
      const glow = 0.7 + 0.3 * Math.abs(Math.sin(this.pulse));
      g.fillStyle(THEME.num.core, glow);
      this.wedge(g, rear - rh, rear + rh, r * 0.7, r * 1.16);
      g.fillPath();
      g.lineStyle(3, THEME.num.core, 1);
      g.beginPath();
      g.arc(0, 0, r * 1.16, rear - rh, rear + rh, false);
      g.strokePath();
      // Retracted front plate stubs to read as "vented open".
      g.lineStyle(4, THEME.num.bone, 0.8);
      g.beginPath();
      g.arc(0, 0, r * 1.12, front - fh, front - fh * 0.5, false);
      g.strokePath();
      g.beginPath();
      g.arc(0, 0, r * 1.12, front + fh * 0.5, front + fh, false);
      g.strokePath();
    }
  }
}
