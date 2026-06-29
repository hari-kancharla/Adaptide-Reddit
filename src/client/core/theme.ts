/**
 * Centralized visual theme for ADAPTIDE.
 *
 * Every colour the game draws comes from here so the ink-and-bone look stays
 * consistent across scenes. Phaser drawing APIs want numeric colours, while
 * Phaser text styles and any DOM/CSS usage want hex strings, so both forms are
 * provided from a single source of truth.
 */

export type ThemeColorName =
  | 'bg'
  | 'arena'
  | 'arenaEdge'
  | 'bossBody'
  | 'bone'
  | 'danger'
  | 'player'
  | 'core'
  | 'text'
  | 'muted';

export type Theme = {
  /** Numeric colours for Phaser Graphics / tints. */
  num: Record<ThemeColorName, number>;
  /** Hex string colours for Phaser text styles and CSS. */
  hex: Record<ThemeColorName, string>;
  /** Font stacks (system fonts only - no external fonts are loaded). */
  font: {
    display: string;
    body: string;
    mono: string;
  };
};

export const THEME: Theme = {
  num: {
    bg: 0x101217,
    arena: 0x191e26,
    // Derived edge tone for the arena boundary (slightly lifted from arena).
    arenaEdge: 0x2a323d,
    bossBody: 0x07090c,
    bone: 0xe4ddcf,
    danger: 0xd65a4a,
    player: 0x65c4b4,
    core: 0xf0b85a,
    text: 0xf2eee6,
    muted: 0xa6adb7,
  },
  hex: {
    bg: '#101217',
    arena: '#191E26',
    arenaEdge: '#2A323D',
    bossBody: '#07090C',
    bone: '#E4DDCF',
    danger: '#D65A4A',
    player: '#65C4B4',
    core: '#F0B85A',
    text: '#F2EEE6',
    muted: '#A6ADB7',
  },
  font: {
    display:
      "'Trebuchet MS', 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif",
    body: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    mono: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
  },
};
