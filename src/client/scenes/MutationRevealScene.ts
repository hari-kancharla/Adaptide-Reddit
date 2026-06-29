/**
 * Training Archive reveal.
 *
 * A ~5.4s skippable sequence that explains why the creature grew its Mirror
 * Carapace: archived encounters showed 64% of effective damage came from
 * range, so it sealed its frontal arc. Caption steps are scheduled with timer
 * events; the armor growth is a tween; the creature/traces are redrawn each
 * frame. Skipping (button, Space/Enter, or debug "K") cancels every pending
 * timer and tween and transitions exactly once.
 */

import * as Phaser from 'phaser';
import { SCENE_COMBAT } from './keys';
import { BALANCE } from '../core/balance';
import { THEME } from '../core/theme';
import {
  isFrontalHit,
  normalizeAngle,
} from '../core/geometry';
import { describeError, reportFatal } from '../core/fatal';

const CX = 270;
const CY = 410;
const R = 72;
const FACING = Math.PI / 2; // front points down, toward the incoming traces

export class MutationRevealScene extends Phaser.Scene {
  private creatureGfx!: Phaser.GameObjects.Graphics;
  private traceGfx!: Phaser.GameObjects.Graphics;
  private caption!: Phaser.GameObjects.Text;
  private subline!: Phaser.GameObjects.Text;
  private subline2!: Phaser.GameObjects.Text;

  private elapsed = 0;
  private armorGrow = 0;
  private finished = false;

  constructor() {
    super('MutationReveal');
  }

  create(): void {
    try {
      this.buildScene();
    } catch (err) {
      reportFatal('Reveal failed to start: ' + describeError(err));
    }
  }

  private buildScene(): void {
    const { width } = BALANCE.arena;
    this.cameras.main.setBackgroundColor(THEME.hex.bg);
    this.elapsed = 0;
    this.armorGrow = 0;
    this.finished = false;

    this.add
      .text(width / 2, 46, 'TRAINING ARCHIVE', {
        fontFamily: THEME.font.display,
        fontSize: '20px',
        color: THEME.hex.muted,
      })
      .setOrigin(0.5)
      .setLetterSpacing(4);

    this.add
      .text(width / 2, 72, 'ARCHIVED COMBAT DATA · REPLAY', {
        fontFamily: THEME.font.body,
        fontSize: '11px',
        color: THEME.hex.muted,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);

    this.traceGfx = this.add.graphics().setDepth(4);
    this.creatureGfx = this.add.graphics().setDepth(5);

    this.caption = this.add
      .text(width / 2, 590, 'BASE FORM', {
        fontFamily: THEME.font.display,
        fontSize: '22px',
        color: THEME.hex.text,
        align: 'center',
        wordWrap: { width: width - 60 },
      })
      .setOrigin(0.5);

    this.subline = this.add
      .text(width / 2, 680, '', {
        fontFamily: THEME.font.display,
        fontSize: '17px',
        color: THEME.hex.danger,
        align: 'center',
        wordWrap: { width: width - 60 },
      })
      .setOrigin(0.5);

    this.subline2 = this.add
      .text(width / 2, 718, '', {
        fontFamily: THEME.font.display,
        fontSize: '17px',
        color: THEME.hex.core,
        align: 'center',
        wordWrap: { width: width - 60 },
      })
      .setOrigin(0.5);

    this.buildSkipButton();
    this.bindSkipKeys();
    this.scheduleSteps();
    this.redraw();
  }

  private buildSkipButton(): void {
    const { width, height } = BALANCE.arena;
    const skip = this.add
      .text(width - 22, height - 36, 'SKIP ▸', {
        fontFamily: THEME.font.display,
        fontSize: '16px',
        color: THEME.hex.muted,
        padding: { x: 10, y: 8 },
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    skip.on('pointerover', () => skip.setColor(THEME.hex.text));
    skip.on('pointerout', () => skip.setColor(THEME.hex.muted));
    skip.on('pointerdown', () => this.finish());
  }

  private bindSkipKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown-SPACE', this.onSkipKey);
    kb.on('keydown-ENTER', this.onSkipKey);
    const params = new URLSearchParams(location.search);
    if (params.get('debug') === '1') {
      kb.on('keydown-K', this.onSkipKey);
    }
  }

  private readonly onSkipKey = (): void => {
    this.finish();
  };

  private scheduleSteps(): void {
    this.time.delayedCall(1850, () =>
      this.caption.setText('ARCHIVE RESULT: 64% OF EFFECTIVE DAMAGE CAME FROM RANGE')
    );
    this.time.delayedCall(2700, () => {
      this.tweens.add({
        targets: this,
        armorGrow: 1,
        duration: 1150,
        ease: 'Sine.easeInOut',
      });
    });
    this.time.delayedCall(4000, () => this.caption.setText('MIRROR CARAPACE'));
    this.time.delayedCall(4450, () => this.subline.setText('FRONTAL SHOTS ARE BLOCKED'));
    this.time.delayedCall(4950, () =>
      this.subline2.setText('FORCE IT OPEN. STRIKE THE REAR CORE.')
    );
    this.time.delayedCall(5550, () => this.finish());
  }

  override update(_time: number, delta: number): void {
    if (this.finished) return;
    this.elapsed += delta;
    this.redraw();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const kb = this.input.keyboard;
    if (kb) {
      kb.off('keydown-SPACE', this.onSkipKey);
      kb.off('keydown-ENTER', this.onSkipKey);
      kb.off('keydown-K', this.onSkipKey);
    }
    this.time.removeAllEvents();
    this.tweens.killAll();
    this.scene.start(SCENE_COMBAT);
  }

  // --- rendering --------------------------------------------------------

  private redraw(): void {
    this.drawTraces();
    this.drawCreature();
  }

  private drawTraces(): void {
    const g = this.traceGfx;
    g.clear();
    // Traces play between ~0.5s and ~2.0s, approaching the front rim.
    const t = (this.elapsed - 500) / 1500;
    if (t < 0 || t > 1.4) return;
    const originY = CY + 240;
    for (let i = 0; i < 4; i++) {
      const lane = CX - 60 + i * 40;
      const phase = (t * 1.3 + i * 0.18) % 1;
      const y = originY - phase * (originY - (CY + R));
      const alpha = 0.25 + 0.6 * (1 - phase);
      g.fillStyle(THEME.num.player, alpha);
      g.fillCircle(lane, y, 4);
      g.lineStyle(2, THEME.num.player, alpha * 0.5);
      g.beginPath();
      g.moveTo(lane, y + 10);
      g.lineTo(lane, y + 26);
      g.strokePath();
      // Spark when it reaches the front rim.
      if (phase > 0.92) {
        g.fillStyle(THEME.num.bone, 0.8);
        g.fillCircle(lane, CY + R, 5);
      }
    }
  }

  private drawCreature(): void {
    const g = this.creatureGfx;
    g.clear();
    const breath = 1 + 0.02 * Math.sin(this.elapsed / 480);

    // Dim core.
    g.fillStyle(THEME.num.core, 0.3 - 0.18 * this.armorGrow);
    g.fillCircle(CX, CY, R * 0.4);

    // Body.
    g.fillStyle(THEME.num.bossBody, 1);
    g.fillCircle(CX, CY, R * breath);
    g.fillCircle(CX + Math.cos(FACING) * R * 0.32, CY + Math.sin(FACING) * R * 0.32, R * 0.7);

    // Plate ring.
    const plates = 14;
    const step = (Math.PI * 2) / plates;
    const half = step * 0.38;
    for (let i = 0; i < plates; i++) {
      const a = FACING + i * step;
      g.fillStyle(THEME.num.bone, 0.9);
      this.wedge(g, a - half, a + half, R * 0.72, R * 1.04);
      g.fillPath();
    }

    // Front ridge.
    g.fillStyle(THEME.num.bone, 1);
    this.wedge(g, FACING - step * 0.22, FACING + step * 0.22, R * 0.9, R * 1.2);
    g.fillPath();

    // Growing frontal carapace shield.
    if (this.armorGrow > 0.02) {
      const fh = BALANCE.carapace.frontalHalfAngle;
      const outer = R * (1.04 + 0.28 * this.armorGrow);
      g.fillStyle(THEME.num.bone, 1);
      this.wedge(g, FACING - fh, FACING + fh, R * 0.96, outer);
      g.fillPath();
      g.lineStyle(3, THEME.num.danger, 0.5 + 0.4 * this.armorGrow);
      this.wedge(g, FACING - fh, FACING + fh, R * 0.96, outer);
      g.strokePath();

      // A few blocked sparks bouncing off the new shield.
      if (this.armorGrow > 0.5) {
        for (let i = 0; i < 3; i++) {
          const a = FACING + (i - 1) * 0.3;
          if (!isFrontalHit(normalizeAngle(a), FACING, fh)) continue;
          const px = CX + Math.cos(a) * outer;
          const py = CY + Math.sin(a) * outer;
          g.fillStyle(THEME.num.bone, 0.7);
          g.fillCircle(px, py, 4);
        }
      }
    }
  }

  private wedge(
    g: Phaser.GameObjects.Graphics,
    a0: number,
    a1: number,
    rInner: number,
    rOuter: number
  ): void {
    g.beginPath();
    g.arc(CX, CY, rOuter, a0, a1, false);
    g.arc(CX, CY, rInner, a1, a0, true);
    g.closePath();
  }
}
