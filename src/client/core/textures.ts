/**
 * Runtime-generated geometric textures.
 *
 * All ADAPTIDE art is procedural - no external images, sprites or fonts are
 * loaded. These small textures are generated once per scene for the few
 * objects that benefit from being Arcade Physics images (the player dart, the
 * pulse projectile, and the invisible boss collision body). Larger, stateful
 * visuals (the boss organism, telegraphs, HUD) are drawn directly with
 * Phaser Graphics elsewhere.
 */

import * as Phaser from 'phaser';
import { BALANCE } from './balance';
import { THEME } from './theme';

export const TEX_PLAYER = 'adaptide-player';
export const TEX_PULSE = 'adaptide-pulse';
export const TEX_BOSS_BODY = 'adaptide-bossbody';

function makeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

export function createRuntimeTextures(scene: Phaser.Scene): void {
  // --- Player dart: a teal arrowhead that points along +x (angle 0). ---
  const ps = Math.ceil(BALANCE.player.radius * 2.6);
  makeTexture(scene, TEX_PLAYER, ps, ps, (g) => {
    const cx = ps / 2;
    const cy = ps / 2;
    const tip = ps - 2;
    const back = 3;
    g.fillStyle(THEME.num.player, 1);
    g.lineStyle(2, THEME.num.bg, 1);
    g.beginPath();
    g.moveTo(tip, cy);
    g.lineTo(back, back + 1);
    g.lineTo(cx - 2, cy);
    g.lineTo(back, ps - back - 1);
    g.closePath();
    g.fillPath();
    g.strokePath();
    // Bright cockpit dot toward the front.
    g.fillStyle(THEME.num.text, 1);
    g.fillCircle(cx + ps * 0.16, cy, Math.max(2, ps * 0.08));
  });

  // --- Pulse projectile: a soft teal mote with a bright core. ---
  const pr = BALANCE.pulse.radius;
  const psz = pr * 2 + 6;
  makeTexture(scene, TEX_PULSE, psz, psz, (g) => {
    const c = psz / 2;
    g.fillStyle(THEME.num.player, 0.35);
    g.fillCircle(c, c, pr + 2);
    g.fillStyle(THEME.num.player, 0.9);
    g.fillCircle(c, c, pr);
    g.fillStyle(THEME.num.text, 1);
    g.fillCircle(c, c, Math.max(1, pr - 2));
  });

  // --- Boss collision body: invisible circle, only its size matters. ---
  const br = BALANCE.boss.bodyRadius;
  const bsz = br * 2;
  makeTexture(scene, TEX_BOSS_BODY, bsz, bsz, (g) => {
    g.fillStyle(THEME.num.bossBody, 1);
    g.fillCircle(br, br, br);
  });
}
