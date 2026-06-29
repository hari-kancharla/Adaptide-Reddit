/**
 * Unified input for desktop and mobile.
 *
 * Exposes a single intent surface - a movement vector, a "firing" flag, and an
 * edge-triggered dash request - so the combat scene never cares which device
 * produced it.
 *
 * Desktop: WASD/arrows move, Space or a held primary pointer fires, Shift dashes.
 * Mobile:  a floating left-side joystick moves; bottom-right FIRE (held) and
 *          DASH buttons act, with visible pressed states and a dash cooldown
 *          ring. Movement and firing are independent pointers, so they work
 *          simultaneously.
 *
 * All listeners and the on-screen control graphics are torn down in destroy().
 */

import * as Phaser from 'phaser';
import { BALANCE } from '../core/balance';
import { type Vec2 } from '../core/geometry';
import { THEME } from '../core/theme';
import { type Player } from '../entities/Player';

type Circle = { x: number; y: number; r: number };

const JOY_RADIUS = 58;

export class InputController {
  private readonly scene: Phaser.Scene;
  private readonly player: Player;
  private readonly isTouch: boolean;
  private readonly ui: Phaser.GameObjects.Graphics;

  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
  private keyW: Phaser.Input.Keyboard.Key | undefined;
  private keyA: Phaser.Input.Keyboard.Key | undefined;
  private keyS: Phaser.Input.Keyboard.Key | undefined;
  private keyD: Phaser.Input.Keyboard.Key | undefined;

  private moveX = 0;
  private moveY = 0;
  private firing = false;
  private dashRequested = false;

  // Touch state.
  private joyPointer: Phaser.Input.Pointer | undefined;
  private joyBaseX = 0;
  private joyBaseY = 0;
  private joyKnobX = 0;
  private joyKnobY = 0;
  private firePointer: Phaser.Input.Pointer | undefined;
  private dashPressedFlash = 0;

  // Desktop edge tracking.
  private shiftWasDown = false;
  private mouseFiring = false;

  private readonly fireBtn: Circle;
  private readonly dashBtn: Circle;
  private readonly labels: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, player: Player) {
    this.scene = scene;
    this.player = player;
    this.isTouch = scene.sys.game.device.input.touch === true;

    const { width, height } = BALANCE.arena;
    this.fireBtn = { x: width - 78, y: height - 150, r: 52 };
    this.dashBtn = { x: width - 178, y: height - 92, r: 44 };

    this.ui = scene.add.graphics();
    this.ui.setDepth(40);
    this.ui.setScrollFactor(0);

    const kb = scene.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    }

    if (this.isTouch) {
      this.labels.push(this.makeButtonLabel('FIRE', this.fireBtn.x, this.fireBtn.y));
      this.labels.push(this.makeButtonLabel('DASH', this.dashBtn.x, this.dashBtn.y));
    }

    // Several simultaneous touch points (joystick + fire + dash) are enabled
    // once via the game config's input.activePointers.
    scene.input.on('pointerdown', this.onPointerDown);
    scene.input.on('pointermove', this.onPointerMove);
    scene.input.on('pointerup', this.onPointerUp);
    // Releases that end outside the canvas emit 'pointerupoutside', otherwise
    // a held fire (or joystick) would stick on after the pointer leaves.
    scene.input.on('pointerupoutside', this.onPointerUp);
  }

  get move(): Vec2 {
    return { x: this.moveX, y: this.moveY };
  }

  get isFiring(): boolean {
    return this.firing || this.mouseFiring || this.isSpaceDown();
  }

  /** True exactly once per dash press. */
  consumeDash(): boolean {
    if (this.dashRequested) {
      this.dashRequested = false;
      return true;
    }
    return false;
  }

  private isSpaceDown(): boolean {
    return this.cursors?.space?.isDown === true;
  }

  private makeButtonLabel(text: string, x: number, y: number): Phaser.GameObjects.Text {
    return this.scene.add
      .text(x, y, text, {
        fontFamily: THEME.font.display,
        fontSize: '15px',
        color: THEME.hex.text,
      })
      .setOrigin(0.5)
      .setDepth(41)
      .setScrollFactor(0);
  }

  private within(p: Pick<Phaser.Input.Pointer, 'x' | 'y'>, c: Circle): boolean {
    return Math.hypot(p.x - c.x, p.y - c.y) <= c.r;
  }

  private readonly onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (!this.isTouch) {
      this.mouseFiring = true;
      return;
    }
    if (this.within(pointer, this.fireBtn)) {
      this.firePointer = pointer;
      this.firing = true;
      return;
    }
    if (this.within(pointer, this.dashBtn)) {
      if (this.player.canDash()) {
        this.dashRequested = true;
        this.dashPressedFlash = 160;
      }
      return;
    }
    if (pointer.x < BALANCE.arena.width * 0.55 && this.joyPointer === undefined) {
      this.joyPointer = pointer;
      this.joyBaseX = pointer.x;
      this.joyBaseY = pointer.y;
      this.joyKnobX = pointer.x;
      this.joyKnobY = pointer.y;
    }
  };

  private readonly onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (this.joyPointer && pointer.id === this.joyPointer.id) {
      let dx = pointer.x - this.joyBaseX;
      let dy = pointer.y - this.joyBaseY;
      const len = Math.hypot(dx, dy);
      if (len > JOY_RADIUS) {
        dx = (dx / len) * JOY_RADIUS;
        dy = (dy / len) * JOY_RADIUS;
      }
      this.joyKnobX = this.joyBaseX + dx;
      this.joyKnobY = this.joyBaseY + dy;
    }
  };

  private readonly onPointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (!this.isTouch) {
      this.mouseFiring = false;
      return;
    }
    if (this.joyPointer && pointer.id === this.joyPointer.id) {
      this.joyPointer = undefined;
    }
    if (this.firePointer && pointer.id === this.firePointer.id) {
      this.firePointer = undefined;
      this.firing = false;
    }
  };

  /** Recompute movement intent and redraw on-screen controls. */
  update(deltaMs: number): void {
    if (this.isTouch && this.joyPointer) {
      const dx = this.joyKnobX - this.joyBaseX;
      const dy = this.joyKnobY - this.joyBaseY;
      this.moveX = dx / JOY_RADIUS;
      this.moveY = dy / JOY_RADIUS;
    } else {
      let kx = 0;
      let ky = 0;
      if (this.cursors?.left?.isDown || this.keyA?.isDown) kx -= 1;
      if (this.cursors?.right?.isDown || this.keyD?.isDown) kx += 1;
      if (this.cursors?.up?.isDown || this.keyW?.isDown) ky -= 1;
      if (this.cursors?.down?.isDown || this.keyS?.isDown) ky += 1;
      const len = Math.hypot(kx, ky);
      if (len > 0) {
        kx /= len;
        ky /= len;
      }
      this.moveX = kx;
      this.moveY = ky;
    }

    // Clamp magnitude to 1.
    const mlen = Math.hypot(this.moveX, this.moveY);
    if (mlen > 1) {
      this.moveX /= mlen;
      this.moveY /= mlen;
    }

    // Keyboard dash (edge-triggered).
    const shiftDown = this.cursors?.shift?.isDown === true;
    if (shiftDown && !this.shiftWasDown && this.player.canDash()) {
      this.dashRequested = true;
    }
    this.shiftWasDown = shiftDown;

    if (this.dashPressedFlash > 0) this.dashPressedFlash -= deltaMs;

    this.drawControls();
  }

  private drawControls(): void {
    const g = this.ui;
    g.clear();
    if (!this.isTouch) return;

    // Joystick (only while engaged).
    if (this.joyPointer) {
      g.fillStyle(THEME.num.arenaEdge, 0.5);
      g.fillCircle(this.joyBaseX, this.joyBaseY, JOY_RADIUS);
      g.lineStyle(2, THEME.num.muted, 0.7);
      g.strokeCircle(this.joyBaseX, this.joyBaseY, JOY_RADIUS);
      g.fillStyle(THEME.num.player, 0.95);
      g.fillCircle(this.joyKnobX, this.joyKnobY, 26);
    } else {
      // Resting hint dot in the lower-left to advertise the joystick zone.
      g.fillStyle(THEME.num.muted, 0.18);
      g.fillCircle(96, BALANCE.arena.height - 120, JOY_RADIUS);
    }

    // FIRE button.
    const firePressed = this.firePointer !== undefined;
    g.fillStyle(THEME.num.player, firePressed ? 0.85 : 0.42);
    g.fillCircle(this.fireBtn.x, this.fireBtn.y, this.fireBtn.r);
    g.lineStyle(3, THEME.num.text, 0.85);
    g.strokeCircle(this.fireBtn.x, this.fireBtn.y, this.fireBtn.r);

    // DASH button with cooldown ring.
    const ready = this.player.canDash();
    const dashPressed = this.dashPressedFlash > 0;
    g.fillStyle(THEME.num.bone, dashPressed ? 0.85 : ready ? 0.4 : 0.18);
    g.fillCircle(this.dashBtn.x, this.dashBtn.y, this.dashBtn.r);
    g.lineStyle(3, THEME.num.text, ready ? 0.85 : 0.35);
    g.strokeCircle(this.dashBtn.x, this.dashBtn.y, this.dashBtn.r);
    // Cooldown sweep (charge): full ring when ready.
    const charge = this.player.dashCharge;
    if (charge < 1) {
      g.lineStyle(5, THEME.num.danger, 0.9);
      g.beginPath();
      g.arc(
        this.dashBtn.x,
        this.dashBtn.y,
        this.dashBtn.r + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * charge,
        false
      );
      g.strokePath();
    }
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onPointerDown);
    this.scene.input.off('pointermove', this.onPointerMove);
    this.scene.input.off('pointerup', this.onPointerUp);
    this.scene.input.off('pointerupoutside', this.onPointerUp);
    for (const label of this.labels) label.destroy();
    this.labels.length = 0;
    this.ui.destroy();
  }
}
