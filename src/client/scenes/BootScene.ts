/**
 * Boot: generate the runtime textures once, then hand off to the Training
 * Archive reveal. Kept deliberately tiny - no asset loading (there are no
 * external assets) and no gameplay.
 */

import * as Phaser from 'phaser';
import { SCENE_COMBAT, SCENE_REVEAL } from './keys';
import { createRuntimeTextures } from '../core/textures';
import { describeError, reportFatal } from '../core/fatal';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    try {
      createRuntimeTextures(this);
      // A ?debug=1&skipReveal flag jumps straight into combat for testing.
      const params = new URLSearchParams(location.search);
      if (params.get('debug') === '1' && params.has('skipReveal')) {
        this.scene.start(SCENE_COMBAT);
        return;
      }
      this.scene.start(SCENE_REVEAL);
    } catch (err) {
      reportFatal('Could not start ADAPTIDE: ' + describeError(err));
    }
  }
}
