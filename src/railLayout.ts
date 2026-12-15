// The last card snaps to the far edge. Its travel is shorter than a full step.
export function railPosition(left: number, stops: readonly number[]): number {
  if (stops.length < 2 || left <= 0) return 0;
  const end = stops.length - 1;
  if (left >= stops[end] - 0.5) return end;
  const next = stops.findIndex(stop => stop > left);
  if (next < 1) return 0;
  const before = stops[next - 1];
  return next - 1 + (left - before) / (stops[next] - before);
}

// A sideways drag can reach its immediate neighbour. Extra travel has diminishing effect.
export function dragOffset(distance: number, span: number) {
  if (span <= 0) return 0;
  const ratio = Math.min(Math.abs(distance) / span, 1.55);
  return Math.sign(distance) * span * ratio * (.9 - .18 * ratio);
}

// Distances are in CSS pixels and velocity is measured in pixels per millisecond.
export function releaseIndex(origin: number, stops: readonly number[], distance: number, velocity: number) {
  const next = origin + Math.sign(distance);
  if (next === origin || stops[next] === undefined) return origin;
  const span = Math.abs(stops[next] - stops[origin]);
  const deliberate = Math.abs(distance) >= Math.min(84, span * .26);
  const flick = Math.abs(distance) >= 24 && velocity * Math.sign(distance) >= .42;
  return deliberate || flick ? next : origin;
}
