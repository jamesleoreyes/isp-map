/*
 * How strongly a hexagon flashes over its life, so the eye finds it once
 * the camera lands: up quickly, held for a glance, then let go softly
 * (see use-arrival-flash.ts).
 */
const RISE = 180;
const HOLD = 520;
const FALL = 900;

/** How long a flash lasts, in milliseconds. */
export const FLASH_MS = RISE + HOLD + FALL;

const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;

/** A flash's strength `ms` after it starts, from 0 up to 1 and back. */
export function flashAt(ms: number): number {
  if (ms <= 0 || ms >= FLASH_MS) return 0;
  if (ms < RISE) return easeOut(ms / RISE);
  if (ms < RISE + HOLD) return 1;
  return 1 - easeInOut((ms - RISE - HOLD) / FALL);
}
