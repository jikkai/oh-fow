// Azimuth is clockwise from north. Move along the shorter arc through 0°.
export function bearing(previous: number | undefined, azimuth: number, quarterTurns: number): number | undefined {
  if (!Number.isFinite(azimuth) || azimuth < 0 || azimuth > 360) return undefined;
  const current = (azimuth + 90 * quarterTurns) % 360;
  if (previous === undefined) return current;
  const delta = (current - previous + 540) % 360 - 180;
  if (Math.abs(delta) < 1) return previous;
  return (previous + delta * 0.45 + 360) % 360;
}
