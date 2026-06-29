/**
 * Combat HUD: small ADAPTIDE title, the creature's integrity bar, the player
 * health bar, remaining time, a dash-cooldown pip, and the persistent
 * MIRROR CARAPACE label that brightens during the adaptation sequence.
 *
 * Drawn on a fixed (scrollFactor 0) layer above gameplay but clear of the
 * active arena so it never obstructs combat.
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import { THEME } from '../core/theme';

export type HudState = {
  bossFraction: number;
  playerHealth: number;
  playerMax: number;
  remainingMs: number;
  dashCharge: number;
  /** Sub-label shown under MIRROR CARAPACE during the sequence, else undefined. */
  carapaceStatus: string | undefined;
  carapaceColor: number;
};

const BOSS_BAR = { x: 20, y: 52, w: 500, h: 16 };

export class HudView {
  private readonly bars: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly bossTag: Phaser.GameObjects.Text;
  private readonly youTag: Phaser.GameObjects.Text;
  private readonly mutationLabel: Phaser.GameObjects.Text;
  private readonly mutationStatus: Phaser.GameObjects.Text;
  private readonly dashTag: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const { width, height } = BALANCE.arena;

    this.bars = scene.add.graphics();
    this.bars.setDepth(30).setScrollFactor(0);

    this.title = scene.add
      .text(20, 18, 'ADAPTIDE', {
        fontFamily: THEME.font.display,
        fontSize: '18px',
        color: THEME.hex.text,
      })
      .setDepth(31)
      .setScrollFactor(0);
    this.title.setLetterSpacing(3);

    this.timeText = scene.add
      .text(width - 20, 18, '75.0', {
        fontFamily: THEME.font.mono,
        fontSize: '18px',
        color: THEME.hex.muted,
      })
      .setOrigin(1, 0)
      .setDepth(31)
      .setScrollFactor(0);

    this.bossTag = scene.add
      .text(BOSS_BAR.x, BOSS_BAR.y - 14, 'THE FORM', {
        fontFamily: THEME.font.body,
        fontSize: '11px',
        color: THEME.hex.muted,
      })
      .setDepth(31)
      .setScrollFactor(0);

    this.youTag = scene.add
      .text(20, height - 52, 'YOU', {
        fontFamily: THEME.font.body,
        fontSize: '11px',
        color: THEME.hex.muted,
      })
      .setDepth(31)
      .setScrollFactor(0);

    this.dashTag = scene.add
      .text(234, height - 52, 'DASH', {
        fontFamily: THEME.font.body,
        fontSize: '11px',
        color: THEME.hex.muted,
      })
      .setDepth(31)
      .setScrollFactor(0);

    this.mutationLabel = scene.add
      .text(width / 2, 80, 'MIRROR CARAPACE', {
        fontFamily: THEME.font.display,
        fontSize: '13px',
        color: THEME.hex.muted,
      })
      .setOrigin(0.5, 0)
      .setDepth(31)
      .setScrollFactor(0);
    this.mutationLabel.setLetterSpacing(2);

    this.mutationStatus = scene.add
      .text(width / 2, 98, '', {
        fontFamily: THEME.font.display,
        fontSize: '15px',
        color: THEME.hex.text,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setDepth(31)
      .setScrollFactor(0);
  }

  update(state: HudState): void {
    const g = this.bars;
    g.clear();

    // Boss integrity bar.
    g.fillStyle(THEME.num.arenaEdge, 0.9);
    g.fillRect(BOSS_BAR.x, BOSS_BAR.y, BOSS_BAR.w, BOSS_BAR.h);
    const bw = Math.max(0, Math.min(1, state.bossFraction)) * BOSS_BAR.w;
    g.fillStyle(state.bossFraction <= 0.25 ? THEME.num.danger : THEME.num.bone, 1);
    g.fillRect(BOSS_BAR.x, BOSS_BAR.y, bw, BOSS_BAR.h);
    g.lineStyle(1, THEME.num.muted, 0.5);
    g.strokeRect(BOSS_BAR.x, BOSS_BAR.y, BOSS_BAR.w, BOSS_BAR.h);

    // Player health bar (bottom-left).
    const ph = { x: 20, y: BALANCE.arena.height - 38, w: 200, h: 14 };
    g.fillStyle(THEME.num.arenaEdge, 0.9);
    g.fillRect(ph.x, ph.y, ph.w, ph.h);
    const frac = Math.max(0, Math.min(1, state.playerHealth / state.playerMax));
    g.fillStyle(frac <= 0.3 ? THEME.num.danger : THEME.num.player, 1);
    g.fillRect(ph.x, ph.y, frac * ph.w, ph.h);
    g.lineStyle(1, THEME.num.muted, 0.5);
    g.strokeRect(ph.x, ph.y, ph.w, ph.h);

    // Dash pip beside the health bar.
    const dp = { x: ph.x + ph.w + 14, y: ph.y, w: 70, h: 14 };
    g.fillStyle(THEME.num.arenaEdge, 0.9);
    g.fillRect(dp.x, dp.y, dp.w, dp.h);
    g.fillStyle(state.dashCharge >= 1 ? THEME.num.bone : THEME.num.muted, 1);
    g.fillRect(dp.x, dp.y, state.dashCharge * dp.w, dp.h);
    g.lineStyle(1, THEME.num.muted, 0.5);
    g.strokeRect(dp.x, dp.y, dp.w, dp.h);

    this.timeText.setText((Math.max(0, state.remainingMs) / 1000).toFixed(1));

    if (state.carapaceStatus) {
      this.mutationLabel.setColor(THEME.hex.text);
      this.mutationStatus.setText(state.carapaceStatus);
      this.mutationStatus.setColor(intToHex(state.carapaceColor));
    } else {
      this.mutationLabel.setColor(THEME.hex.muted);
      this.mutationStatus.setText('');
    }
  }

  destroy(): void {
    this.bars.destroy();
    this.title.destroy();
    this.timeText.destroy();
    this.bossTag.destroy();
    this.youTag.destroy();
    this.dashTag.destroy();
    this.mutationLabel.destroy();
    this.mutationStatus.destroy();
  }
}

function intToHex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}
