/**
 * A single Pulse shot.
 *
 * Pulses are pooled by the combat scene (see {@link PulseProjectile.spawn}).
 * Each shot is an Arcade Physics image so collision with the boss body can be
 * resolved by the physics overlap pass; the scene then classifies the hit
 * (normal / blocked / core) using angular geometry.
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import { TEX_PULSE } from '../core/textures';

export class PulseProjectile extends Phaser.Physics.Arcade.Image {
  private lifeRemainingMs = 0;
  /** Guards against a shot registering more than one hit before recycling. */
  private spent = false;

  static spawnInactive(scene: Phaser.Scene): PulseProjectile {
    const shot = new PulseProjectile(scene);
    scene.add.existing(shot);
    scene.physics.add.existing(shot);
    if (shot.body instanceof Phaser.Physics.Arcade.Body) {
      shot.body.setCircle(BALANCE.pulse.radius);
      shot.body.onWorldBounds = false;
    }
    shot.deactivate();
    return shot;
  }

  private constructor(scene: Phaser.Scene) {
    super(scene, -100, -100, TEX_PULSE);
    this.setDepth(6);
  }

  get isSpent(): boolean {
    return this.spent;
  }

  fire(x: number, y: number, angle: number): void {
    this.spent = false;
    this.lifeRemainingMs = BALANCE.pulse.lifetimeMs;
    this.setActive(true);
    this.setVisible(true);
    this.setPosition(x, y);
    if (this.body) this.body.enable = true;
    this.setRotation(angle);
    this.setVelocity(
      Math.cos(angle) * BALANCE.pulse.speed,
      Math.sin(angle) * BALANCE.pulse.speed
    );
  }

  /** Mark as having connected; the scene will recycle it next frame. */
  markSpent(): void {
    this.spent = true;
  }

  deactivate(): void {
    this.spent = true;
    this.lifeRemainingMs = 0;
    this.setActive(false);
    this.setVisible(false);
    this.setVelocity(0, 0);
    if (this.body) this.body.enable = false;
    this.setPosition(-100, -100);
  }

  /** Advance lifetime; returns true while the shot remains live. */
  tick(deltaMs: number): boolean {
    if (!this.active) return false;
    this.lifeRemainingMs -= deltaMs;
    if (this.lifeRemainingMs <= 0 || this.spent) {
      this.deactivate();
      return false;
    }
    return true;
  }
}
