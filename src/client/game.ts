/**
 * Expanded-view bootstrap.
 *
 * Builds the Phaser game at a fixed 540x960 logical resolution, scaled to FIT
 * the expanded viewport (aspect preserved, centered, letterboxed on desktop,
 * never stretched). Arcade Physics runs with zero gravity. Any failure to find
 * the container or initialise Phaser surfaces a visible error instead of a
 * blank screen.
 */

import * as Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MutationRevealScene } from './scenes/MutationRevealScene';
import { CombatScene } from './scenes/CombatScene';
import { ResultScene } from './scenes/ResultScene';
import { BALANCE } from './core/balance';
import { THEME } from './core/theme';
import { describeError, reportFatal } from './core/fatal';

function startGame(): void {
  const container = document.getElementById('game-container');
  if (!container) {
    reportFatal('Game container element is missing.');
    return;
  }

  try {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: 'game-container',
      backgroundColor: THEME.hex.bg,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: BALANCE.arena.width,
        height: BALANCE.arena.height,
      },
      physics: {
        default: 'arcade',
        arcade: { gravity: { x: 0, y: 0 }, debug: false },
      },
      input: { activePointers: 4 },
      scene: [BootScene, MutationRevealScene, CombatScene, ResultScene],
    };
    new Phaser.Game(config);
  } catch (err) {
    reportFatal('Could not initialise ADAPTIDE: ' + describeError(err));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startGame);
} else {
  startGame();
}
