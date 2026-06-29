/**
 * Pure geometry helpers.
 *
 * These functions are intentionally free of any Phaser dependency so the
 * angular logic behind the Mirror Carapace (front/rear sector tests) can be
 * reasoned about and unit-tested in isolation. Front and rear are always
 * derived from the boss facing vector and an impact angle - never from raw
 * screen X/Y.
 */

export type Vec2 = {
  x: number;
  y: number;
};

export const TAU = Math.PI * 2;

/** Wrap any angle into the half-open range (-PI, PI]. */
export function normalizeAngle(angle: number): number {
  let a = angle % TAU;
  if (a <= -Math.PI) a += TAU;
  else if (a > Math.PI) a -= TAU;
  return a;
}

/**
 * Signed smallest rotation that moves `from` onto `to`, in (-PI, PI].
 * Positive means counter-clockwise in standard math orientation.
 */
export function shortestAngleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

/** Angle (radians) of the vector pointing from (fromX,fromY) to (toX,toY). */
export function angleTo(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): number {
  return Math.atan2(toY - fromY, toX - fromX);
}

/** Euclidean distance between two points. */
export function distance(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * True when `testAngle` lies within `halfWidth` radians of `centerAngle`,
 * accounting for wrap-around at the +/-PI seam.
 */
export function isWithinSector(
  testAngle: number,
  centerAngle: number,
  halfWidth: number
): boolean {
  return Math.abs(shortestAngleDiff(centerAngle, testAngle)) <= halfWidth;
}

/**
 * Frontal-sector test for the carapace.
 * @param impactAngle Angle from the boss centre to the point of impact.
 * @param facing      The boss facing angle.
 * @param halfWidth   Half-angle of the protected frontal arc.
 */
export function isFrontalHit(
  impactAngle: number,
  facing: number,
  halfWidth: number
): boolean {
  return isWithinSector(impactAngle, facing, halfWidth);
}

/**
 * Rear-sector test for the exposed core. The rear arc is centred on the
 * vector opposite the boss facing.
 */
export function isRearHit(
  impactAngle: number,
  facing: number,
  halfWidth: number
): boolean {
  return isWithinSector(impactAngle, facing + Math.PI, halfWidth);
}

/**
 * Rotate `current` toward `target` by at most `maxStep` radians and return the
 * normalized result. Used to make the boss turn gradually rather than snap.
 */
export function turnToward(
  current: number,
  target: number,
  maxStep: number
): number {
  const diff = shortestAngleDiff(current, target);
  if (Math.abs(diff) <= maxStep) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

/**
 * Clamp a point to lie within (or on) a circle. Returns the original point if
 * already inside.
 */
export function clampToCircle(
  x: number,
  y: number,
  cx: number,
  cy: number,
  radius: number
): Vec2 {
  const dx = x - cx;
  const dy = y - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq <= radius * radius) return { x, y };
  const dist = Math.sqrt(distSq);
  const scale = radius / dist;
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/** Unit-ish vector of the given length pointing along `angle`. */
export function vectorFromAngle(angle: number, length: number): Vec2 {
  return { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
}
