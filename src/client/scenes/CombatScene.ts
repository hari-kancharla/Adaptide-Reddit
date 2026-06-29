/**
 * The combat encounter.
 *
 * Owns the arena, the player, the AdaptiveBoss, the pooled Pulse projectiles,
 * the InputController, the AttackDirector (boss state machine), the telemetry
 * collector and the HUD. Resolves Pulse↔boss collisions through angular
 * geometry (normal / blocked / core), enforces a single end transition,
 * pauses cleanly when the document is hidden, and tears every listener,
 * timer, tween and projectile down on shutdown. Debug tooling is gated behind
 * ?debug=1.
 */

import * as Phaser from 'phaser';
import { SCENE_RESULT } from './keys';
import { BALANCE } from '../core/balance';
import { THEME } from '../core/theme';
import { createRuntimeTextures } from '../core/textures';
import { describeError, reportFatal } from '../core/fatal';
import { angleTo, distance } from '../core/geometry';
import { Player } from '../entities/Player';
import { AdaptiveBoss } from '../entities/AdaptiveBoss';
import { PulseProjectile } from '../entities/PulseProjectile';
import { InputController } from '../systems/InputController';
import { AttackDirector } from '../systems/AttackDirector';
import { CombatTelemetry } from '../systems/CombatTelemetry';
import { HudView } from '../systems/Hud';
import { type Outcome } from '../../shared/telemetry';

export class CombatScene extends Phaser.Scene {
  private boss!: AdaptiveBoss;
  private player!: Player;
  private controls!: InputController;
  private director!: AttackDirector;
  private telemetry!: CombatTelemetry;
  private hud!: HudView;

  private readonly pulses: PulseProjectile[] = [];
  private pulseGroup!: Phaser.Physics.Arcade.Group;

  private arenaGfx!: Phaser.GameObjects.Graphics;
  private fireCooldown = 0;
  private remainingMs = BALANCE.encounterDurationMs;
  private ended = false;
  private hintShown = false;
  private gamePaused = false;

  private debug = false;
  private sectorsOn = false;
  private debugGfx: Phaser.GameObjects.Graphics | undefined;
  private debugText: Phaser.GameObjects.Text | undefined;
  private pauseOverlay: Phaser.GameObjects.Container | undefined;
  private readonly debugHandlers: Array<{ event: string; fn: () => void }> = [];
  private onVisibility: (() => void) | undefined;

  constructor() {
    super('Combat');
  }

  create(): void {
    try {
      this.startEncounter();
    } catch (err) {
      reportFatal('Combat failed to start: ' + describeError(err));
    }
  }

  private startEncounter(): void {
    createRuntimeTextures(this);
    this.cameras.main.setBackgroundColor(THEME.hex.bg);

    this.ended = false;
    this.hintShown = false;
    this.gamePaused = false;
    this.fireCooldown = 0;
    this.remainingMs = BALANCE.encounterDurationMs;

    this.drawArena();

    this.telemetry = new CombatTelemetry();
    this.boss = new AdaptiveBoss(this);

    const { centerX, centerY, radius } = BALANCE.arena;
    this.player = Player.create(this, centerX, centerY + radius * 0.62);
    this.boss.snapFacing(
      angleTo(this.boss.x, this.boss.y, this.player.x, this.player.y)
    );

    this.controls = new InputController(this, this.player);
    this.director = new AttackDirector({
      scene: this,
      boss: this.boss,
      player: this.player,
      telemetry: this.telemetry,
      showCarapaceHintOnce: () => this.showCarapaceHintOnce(),
    });
    this.hud = new HudView(this);

    this.createPulsePool();
    this.physics.add.overlap(this.pulseGroup, this.boss.body, (a, _b) => {
      if (a instanceof PulseProjectile) this.resolvePulseHit(a);
    });

    this.setupDebug();
    this.setupVisibility();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  // --- setup helpers ----------------------------------------------------

  private drawArena(): void {
    const { centerX, centerY, radius } = BALANCE.arena;
    this.arenaGfx = this.add.graphics().setDepth(0);
    const g = this.arenaGfx;
    g.fillStyle(THEME.num.arena, 1);
    g.fillCircle(centerX, centerY, radius);
    g.lineStyle(1, THEME.num.arenaEdge, 0.6);
    g.strokeCircle(centerX, centerY, radius * 0.55);
    g.strokeCircle(centerX, centerY, radius * 0.8);
    g.lineStyle(4, THEME.num.arenaEdge, 1);
    g.strokeCircle(centerX, centerY, radius);
  }

  private createPulsePool(): void {
    this.pulseGroup = this.physics.add.group();
    for (let i = 0; i < BALANCE.pulse.poolSize; i++) {
      const shot = PulseProjectile.spawnInactive(this);
      this.pulseGroup.add(shot);
      this.pulses.push(shot);
    }
  }

  private setupVisibility(): void {
    this.onVisibility = (): void => {
      if (typeof document === 'undefined') return;
      if (document.hidden) this.pauseForHidden();
      else this.resumeFromHidden();
    };
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private pauseForHidden(): void {
    if (this.gamePaused || this.ended) return;
    this.gamePaused = true;
    this.showPauseOverlay();
    this.scene.pause();
  }

  private resumeFromHidden(): void {
    if (!this.gamePaused) return;
    this.gamePaused = false;
    this.hidePauseOverlay();
    this.scene.resume();
  }

  private showPauseOverlay(): void {
    const { width, height } = BALANCE.arena;
    const shade = this.add.graphics();
    shade.fillStyle(THEME.num.bg, 0.78);
    shade.fillRect(0, 0, width, height);
    const text = this.add
      .text(width / 2, height / 2, 'PAUSED', {
        fontFamily: THEME.font.display,
        fontSize: '32px',
        color: THEME.hex.text,
      })
      .setOrigin(0.5);
    this.pauseOverlay = this.add.container(0, 0, [shade, text]).setDepth(60);
  }

  private hidePauseOverlay(): void {
    if (this.pauseOverlay) {
      this.pauseOverlay.destroy();
      this.pauseOverlay = undefined;
    }
  }

  // --- main loop --------------------------------------------------------

  override update(_time: number, delta: number): void {
    if (this.ended || this.gamePaused) return;
    const dt = Math.min(delta, 50);

    this.controls.update(dt);

    const aim = angleTo(this.player.x, this.player.y, this.boss.x, this.boss.y);
    this.player.setAim(aim);

    const move = this.controls.move;
    if (this.controls.consumeDash()) {
      if (this.player.startDash(move.x, move.y)) this.telemetry.recordDash();
    }
    this.player.applyMovement(move.x, move.y, dt);
    this.player.tick(dt);
    this.player.clampToArena();

    this.fireCooldown -= dt;
    if (this.controls.isFiring && this.fireCooldown <= 0) {
      this.firePulse(aim);
      this.fireCooldown = BALANCE.pulse.fireIntervalMs;
    }

    this.director.update(dt);
    this.boss.update(dt);

    this.updatePulses(dt);

    this.telemetry.recordTick(
      dt,
      distance(this.player.x, this.player.y, this.boss.x, this.boss.y)
    );

    this.remainingMs -= dt;
    this.updateHud();
    this.checkOutcome();

    if (this.debug) this.drawDebug();
  }

  private firePulse(aim: number): void {
    const shot = this.pulses.find((p) => !p.active);
    if (!shot) return;
    const offset = BALANCE.player.radius + 8;
    shot.fire(
      this.player.x + Math.cos(aim) * offset,
      this.player.y + Math.sin(aim) * offset,
      aim
    );
    this.telemetry.recordShot();
    this.flash(
      this.player.x + Math.cos(aim) * offset,
      this.player.y + Math.sin(aim) * offset,
      THEME.num.player,
      5,
      90
    );
  }

  private updatePulses(dt: number): void {
    const { centerX, centerY, radius } = BALANCE.arena;
    for (const p of this.pulses) {
      if (!p.active) continue;
      if (!p.tick(dt)) continue;
      if (distance(p.x, p.y, centerX, centerY) > radius + 28) p.deactivate();
    }
  }

  private resolvePulseHit(pulse: PulseProjectile): void {
    if (this.ended || pulse.isSpent || !pulse.active) return;
    const impactAngle = angleTo(this.boss.x, this.boss.y, pulse.x, pulse.y);
    const kind = this.boss.classifyHit(impactAngle);

    if (kind === 'blocked') {
      this.telemetry.recordBlockedHit(BALANCE.pulse.normalDamage);
      this.flash(pulse.x, pulse.y, THEME.num.bone, 5, 160);
      this.floatLabel(pulse.x, pulse.y - 10, 'BLOCKED', THEME.hex.bone);
      pulse.deactivate();
      return;
    }

    if (kind === 'core') {
      const dmg = BALANCE.pulse.normalDamage * BALANCE.pulse.coreMultiplier;
      // Record the clamped applied amount so totalDamage can never exceed the
      // boss max health on the killing blow.
      const applied = this.boss.takeDamage(dmg);
      this.telemetry.recordCoreHit(applied);
      this.flash(pulse.x, pulse.y, THEME.num.core, 8, 220);
      this.floatLabel(pulse.x, pulse.y - 10, 'CORE x2', THEME.hex.core);
      pulse.deactivate();
      return;
    }

    const applied = this.boss.takeDamage(BALANCE.pulse.normalDamage);
    this.telemetry.recordNormalHit(applied);
    this.flash(pulse.x, pulse.y, THEME.num.player, 4, 120);
    pulse.deactivate();
  }

  private updateHud(): void {
    const status = this.carapaceStatusLabel();
    this.hud.update({
      bossFraction: this.boss.healthFraction,
      playerHealth: this.player.health,
      playerMax: this.player.maxHealth,
      remainingMs: this.remainingMs,
      dashCharge: this.player.dashCharge,
      carapaceStatus: status.text,
      carapaceColor: status.color,
    });
  }

  private carapaceStatusLabel(): { text: string | undefined; color: number } {
    switch (this.director.currentState) {
      case 'carapaceWarning':
        return { text: 'SEALING - FACE BLOCKED SOON', color: THEME.num.danger };
      case 'carapaceActive':
        return { text: 'FRONT SEALED - SHOTS BLOCKED', color: THEME.num.danger };
      case 'coreExposed':
        return { text: 'CORE EXPOSED - STRIKE THE REAR', color: THEME.num.core };
      default:
        return { text: undefined, color: THEME.num.muted };
    }
  }

  private checkOutcome(): void {
    if (this.ended) return;
    if (this.boss.health <= 0) this.endEncounter('victory');
    else if (this.player.health <= 0) this.endEncounter('defeat');
    else if (this.remainingMs <= 0) this.endEncounter('timeout');
  }

  private endEncounter(outcome: Outcome): void {
    if (this.ended) return;
    this.ended = true;
    this.director.defeat();
    for (const p of this.pulses) p.deactivate();

    const { width, height } = BALANCE.arena;
    const label =
      outcome === 'victory'
        ? 'FORM DOWN'
        : outcome === 'defeat'
          ? 'YOU FELL'
          : "TIME'S UP";
    const color =
      outcome === 'victory' ? THEME.hex.core : outcome === 'defeat' ? THEME.hex.danger : THEME.hex.text;
    this.add
      .text(width / 2, height / 2, label, {
        fontFamily: THEME.font.display,
        fontSize: '40px',
        color,
      })
      .setOrigin(0.5)
      .setDepth(50);

    const result = this.telemetry.build(outcome);
    this.time.delayedCall(780, () => this.scene.start(SCENE_RESULT, { result }));
  }

  // --- one-shot feedback ------------------------------------------------

  private showCarapaceHintOnce(): void {
    if (this.hintShown) return;
    this.hintShown = true;
    const t = this.add
      .text(BALANCE.arena.centerX, 250, 'FRONT BLOCKED - MOVE BEHIND IT', {
        fontFamily: THEME.font.display,
        fontSize: '17px',
        color: THEME.hex.text,
        backgroundColor: 'rgba(16,18,23,0.6)',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({
      targets: t,
      alpha: 0,
      delay: 2200,
      duration: 600,
      onComplete: () => t.destroy(),
    });
  }

  private flash(x: number, y: number, color: number, radius: number, ms: number): void {
    const c = this.add.circle(x, y, radius, color, 0.9).setDepth(7);
    this.tweens.add({
      targets: c,
      scale: 1.9,
      alpha: 0,
      duration: ms,
      onComplete: () => c.destroy(),
    });
  }

  private floatLabel(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: THEME.font.display,
        fontSize: '14px',
        color,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 720,
      onComplete: () => t.destroy(),
    });
  }

  // --- debug ------------------------------------------------------------

  private setupDebug(): void {
    const params = new URLSearchParams(location.search);
    this.debug = params.get('debug') === '1';
    if (!this.debug) return;

    const kb = this.input.keyboard;
    if (kb) {
      this.addDebugKey('keydown-I', () => {
        this.player.debugInvulnerable = !this.player.debugInvulnerable;
      });
      this.addDebugKey('keydown-ONE', () => this.director.forceCarapaceWarning());
      this.addDebugKey('keydown-TWO', () => this.director.forceCarapaceActive());
      this.addDebugKey('keydown-THREE', () => this.director.forceCoreExposed());
      this.addDebugKey('keydown-R', () => this.scene.restart());
      this.addDebugKey('keydown-G', () => {
        this.sectorsOn = !this.sectorsOn;
      });
    }

    this.debugGfx = this.add.graphics().setDepth(45);
    this.debugText = this.add
      .text(20, 120, '', {
        fontFamily: THEME.font.mono,
        fontSize: '11px',
        color: THEME.hex.muted,
      })
      .setDepth(46)
      .setScrollFactor(0);
  }

  private addDebugKey(event: string, fn: () => void): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on(event, fn);
    this.debugHandlers.push({ event, fn });
  }

  private drawDebug(): void {
    if (this.debugText) {
      this.debugText.setText(
        [
          'DEBUG  (I invuln · 1 warn · 2 seal · 3 expose · R reset · G sectors)',
          `state=${this.director.currentState}  invuln=${this.player.debugInvulnerable}`,
          `boss=${Math.round(this.boss.health)}  you=${Math.round(this.player.health)}`,
        ].join('\n')
      );
    }
    const g = this.debugGfx;
    if (!g) return;
    g.clear();
    if (!this.sectorsOn) return;

    const { centerX, centerY } = BALANCE.arena;
    // Collision bodies.
    g.lineStyle(1, THEME.num.danger, 0.9);
    g.strokeCircle(centerX, centerY, this.boss.bodyRadius);
    g.strokeCircle(this.player.x, this.player.y, BALANCE.player.radius);
    // Frontal (block) and rear (core) sectors.
    const f = this.boss.facing;
    const fh = BALANCE.carapace.frontalHalfAngle;
    const rh = BALANCE.carapace.rearHalfAngle;
    g.lineStyle(2, THEME.num.bone, 0.9);
    g.beginPath();
    g.moveTo(centerX, centerY);
    g.arc(centerX, centerY, this.boss.bodyRadius + 30, f - fh, f + fh, false);
    g.closePath();
    g.strokePath();
    g.lineStyle(2, THEME.num.core, 0.9);
    g.beginPath();
    g.moveTo(centerX, centerY);
    g.arc(centerX, centerY, this.boss.bodyRadius + 30, f + Math.PI - rh, f + Math.PI + rh, false);
    g.closePath();
    g.strokePath();
  }

  // --- teardown ---------------------------------------------------------

  private cleanup(): void {
    if (this.onVisibility && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.onVisibility = undefined;
    }
    const kb = this.input.keyboard;
    if (kb) {
      for (const h of this.debugHandlers) kb.off(h.event, h.fn);
    }
    this.debugHandlers.length = 0;

    this.controls?.destroy();
    this.director?.destroy();
    this.boss?.destroy();
    this.hud?.destroy();
    for (const p of this.pulses) p.destroy();
    this.pulses.length = 0;
    this.hidePauseOverlay();
  }
}
