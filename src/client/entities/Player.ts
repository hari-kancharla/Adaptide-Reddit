/**
 * The player dart.
 *
 * Omnidirectional Arcade-physics movement, auto-aim toward the boss, a hold-to
 * fire Pulse weapon (fired by the scene), and a short dash with brief
 * invulnerability and a cooldown. Movement is lightly smoothed but never
 * carries momentum after input is released, so it reads as responsive rather
 * than slippery.
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import { type Vec2, clampToCircle } from '../core/geometry';
import { TEX_PLAYER } from '../core/textures';

const TRAIL_SAMPLE_MS = 90;
const TRAIL_MAX = 24;

export class Player extends Phaser.Physics.Arcade.Image {
  readonly maxHealth = BALANCE.player.maxHealth;
  health = BALANCE.player.maxHealth;

  /** When true (debug), the player takes no damage. */
  debugInvulnerable = false;

  private aimAngle = 0;
  private dashActiveMs = 0;
  private invulnMs = 0;
  private dashCooldownMs = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private hitFlashMs = 0;

  private readonly trail: Vec2[] = [];
  private trailTimer = 0;

  static create(scene: Phaser.Scene, x: number, y: number): Player {
    const player = new Player(scene, x, y);
    scene.add.existing(player);
    scene.physics.add.existing(player);
    if (player.body instanceof Phaser.Physics.Arcade.Body) {
      player.body.setCircle(
        BALANCE.player.radius,
        player.width / 2 - BALANCE.player.radius,
        player.height / 2 - BALANCE.player.radius
      );
    }
    return player;
  }

  private constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEX_PLAYER);
    this.setDepth(8);
  }

  setAim(angle: number): void {
    this.aimAngle = angle;
    this.setRotation(angle);
  }

  get aim(): number {
    return this.aimAngle;
  }

  get isDashing(): boolean {
    return this.dashActiveMs > 0;
  }

  isInvulnerable(): boolean {
    return this.debugInvulnerable || this.invulnMs > 0;
  }

  canDash(): boolean {
    return this.dashCooldownMs <= 0 && this.dashActiveMs <= 0;
  }

  /** Remaining dash cooldown as a charge value: 1 = ready, 0 = just used. */
  get dashCharge(): number {
    const r = this.dashCooldownMs / BALANCE.dash.cooldownMs;
    return Math.min(1, Math.max(0, 1 - r));
  }

  get hitFlashStrength(): number {
    return Math.min(1, Math.max(0, this.hitFlashMs / 220));
  }

  /** Begin a dash in the given direction (falls back to the aim direction). */
  startDash(dirX: number, dirY: number): boolean {
    if (!this.canDash()) return false;
    let len = Math.hypot(dirX, dirY);
    if (len < 0.001) {
      dirX = Math.cos(this.aimAngle);
      dirY = Math.sin(this.aimAngle);
      len = 1;
    }
    this.dashDirX = dirX / len;
    this.dashDirY = dirY / len;
    this.dashActiveMs = BALANCE.dash.durationMs;
    this.invulnMs = BALANCE.dash.invulnMs;
    this.dashCooldownMs = BALANCE.dash.cooldownMs;
    return true;
  }

  /** Apply normalized movement input for this frame. */
  applyMovement(inputX: number, inputY: number, deltaMs: number): void {
    if (!(this.body instanceof Phaser.Physics.Arcade.Body)) return;

    if (this.dashActiveMs > 0) {
      this.setVelocity(
        this.dashDirX * BALANCE.dash.speed,
        this.dashDirY * BALANCE.dash.speed
      );
      return;
    }

    const targetX = inputX * BALANCE.player.moveSpeed;
    const targetY = inputY * BALANCE.player.moveSpeed;
    const t = 1 - Math.pow(1 - BALANCE.player.responsiveness, deltaMs / 16.6667);
    const vx = this.body.velocity.x + (targetX - this.body.velocity.x) * t;
    const vy = this.body.velocity.y + (targetY - this.body.velocity.y) * t;
    this.setVelocity(vx, vy);
  }

  takeDamage(amount: number): number {
    if (this.isInvulnerable() || amount <= 0) return 0;
    const applied = Math.min(this.health, amount);
    this.health -= applied;
    this.hitFlashMs = 220;
    return applied;
  }

  /** Advance timers and record the movement trail. Call once per frame. */
  tick(deltaMs: number): void {
    if (this.dashActiveMs > 0) this.dashActiveMs -= deltaMs;
    if (this.invulnMs > 0) this.invulnMs -= deltaMs;
    if (this.dashCooldownMs > 0) this.dashCooldownMs -= deltaMs;
    if (this.hitFlashMs > 0) this.hitFlashMs -= deltaMs;

    // Dash flicker + i-frame transparency feedback.
    this.setAlpha(this.invulnMs > 0 ? 0.55 : 1);

    this.trailTimer += deltaMs;
    if (this.trailTimer >= TRAIL_SAMPLE_MS) {
      this.trailTimer = 0;
      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > TRAIL_MAX) this.trail.shift();
    }
  }

  clampToArena(): void {
    const limit = BALANCE.arena.radius - BALANCE.player.radius;
    const p = clampToCircle(
      this.x,
      this.y,
      BALANCE.arena.centerX,
      BALANCE.arena.centerY,
      limit
    );
    this.setPosition(p.x, p.y);
  }

  /** Evenly spaced recent positions (oldest→newest) for Hunt Marks. */
  getTrailSample(count: number): Vec2[] {
    const result: Vec2[] = [];
    if (count <= 0) return result;
    if (this.trail.length === 0) {
      for (let i = 0; i < count; i++) result.push({ x: this.x, y: this.y });
      return result;
    }
    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 1 : i / (count - 1);
      const idx = Math.round(ratio * (this.trail.length - 1));
      const sample = this.trail[idx] ?? { x: this.x, y: this.y };
      result.push({ x: sample.x, y: sample.y });
    }
    return result;
  }
}
