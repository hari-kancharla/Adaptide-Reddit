/**
 * Result screen. Renders the actual {@link RunResult} telemetry from the run
 * just played, the "teach tomorrow's form" line, an honest training-build
 * disclaimer, and two buttons: FIGHT AGAIN and VIEW ADAPTATION AGAIN. Each
 * replay starts a fresh scene, so no listeners/timers/state leak between runs.
 */

import * as Phaser from 'phaser';
import { SCENE_COMBAT, SCENE_REVEAL } from './keys';
import { BALANCE } from '../core/balance';
import { THEME } from '../core/theme';
import { type RunResult, distanceBandLabel } from '../../shared/telemetry';

type ResultData = {
  result?: RunResult;
};

type Row = { label: string; value: string };

export class ResultScene extends Phaser.Scene {
  private result: RunResult | undefined;

  constructor() {
    super('Result');
  }

  init(data: ResultData): void {
    this.result = data.result;
  }

  create(): void {
    const { width, height } = BALANCE.arena;
    this.cameras.main.setBackgroundColor(THEME.hex.bg);

    const r = this.result;
    const headline = this.outcomeText(r);
    this.add
      .text(width / 2, 120, headline.text, {
        fontFamily: THEME.font.display,
        fontSize: '44px',
        color: headline.color,
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);

    this.add
      .text(width / 2, 168, 'MIRROR CARAPACE · TRAINING ENCOUNTER', {
        fontFamily: THEME.font.body,
        fontSize: '12px',
        color: THEME.hex.muted,
      })
      .setOrigin(0.5);

    const rows = this.statRows(r);
    const top = 232;
    const lineH = 42;
    rows.forEach((row, i) => {
      const y = top + i * lineH;
      this.add
        .text(60, y, row.label, {
          fontFamily: THEME.font.body,
          fontSize: '16px',
          color: THEME.hex.muted,
        })
        .setOrigin(0, 0.5);
      this.add
        .text(width - 60, y, row.value, {
          fontFamily: THEME.font.mono,
          fontSize: '18px',
          color: THEME.hex.text,
        })
        .setOrigin(1, 0.5);
    });

    const traceY = top + rows.length * lineH + 28;
    this.add
      .text(width / 2, traceY, "YOUR COMBAT TRACE WILL TEACH TOMORROW'S FORM.", {
        fontFamily: THEME.font.display,
        fontSize: '16px',
        color: THEME.hex.core,
        align: 'center',
        wordWrap: { width: width - 70 },
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        traceY + 44,
        'TRAINING BUILD - COMMUNITY SUBMISSION ARRIVES IN PHASE 2',
        {
          fontFamily: THEME.font.body,
          fontSize: '11px',
          color: THEME.hex.muted,
          align: 'center',
          wordWrap: { width: width - 70 },
        }
      )
      .setOrigin(0.5);

    this.makeButton(width / 2, height - 150, 'FIGHT AGAIN', true, () =>
      this.scene.start(SCENE_COMBAT)
    );
    this.makeButton(width / 2, height - 86, 'VIEW ADAPTATION AGAIN', false, () =>
      this.scene.start(SCENE_REVEAL)
    );
  }

  private outcomeText(r: RunResult | undefined): { text: string; color: string } {
    if (!r) return { text: 'NO DATA', color: THEME.hex.muted };
    switch (r.outcome) {
      case 'victory':
        return { text: 'VICTORY', color: THEME.hex.core };
      case 'defeat':
        return { text: 'DEFEAT', color: THEME.hex.danger };
      case 'timeout':
        return { text: 'TIME EXPIRED', color: THEME.hex.text };
    }
  }

  private statRows(r: RunResult | undefined): Row[] {
    if (!r) return [{ label: 'Status', value: 'no telemetry' }];
    return [
      { label: 'Damage dealt', value: `${r.totalDamage}` },
      { label: 'Accuracy', value: `${Math.round(r.accuracy * 100)}%` },
      { label: 'Blocked damage', value: `${r.blockedDamage}` },
      { label: 'Exposed-core bonus', value: `${r.coreBonusDamage}` },
      { label: 'Dashes used', value: `${r.dashesUsed}` },
      { label: 'Survival time', value: `${(r.survivalTimeMs / 1000).toFixed(1)}s` },
      { label: 'Dominant distance', value: distanceBandLabel(r.dominantBand) },
    ];
  }

  private makeButton(
    x: number,
    y: number,
    label: string,
    primary: boolean,
    onClick: () => void
  ): void {
    const w = 320;
    const h = 50;
    const bg = this.add.graphics();
    const draw = (hover: boolean): void => {
      bg.clear();
      bg.fillStyle(primary ? THEME.num.player : THEME.num.arena, hover ? 1 : 0.85);
      bg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
      bg.lineStyle(2, primary ? THEME.num.player : THEME.num.muted, 1);
      bg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    };
    draw(false);

    const text = this.add
      .text(x, y, label, {
        fontFamily: THEME.font.display,
        fontSize: '18px',
        color: primary ? THEME.hex.bg : THEME.hex.text,
      })
      .setOrigin(0.5)
      .setLetterSpacing(1);

    const zone = this.add
      .zone(x, y, w, h)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(true));
    zone.on('pointerout', () => draw(false));
    zone.on('pointerdown', onClick);
    // Keep the text above the button background.
    text.setDepth(1);
    bg.setDepth(0);
  }
}
