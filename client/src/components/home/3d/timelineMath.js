export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Piecewise-interpolate a value across scroll progress `t` (0..1) using
 * [t, value] keyframe stops, smoothstep-eased between each pair. Lets the
 * whole 3D timeline (shell fade, core glow, explode, zoom...) be derived
 * from one continuous scroll scalar instead of chained discrete triggers.
 */
export function keyframe(t, stops) {
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i];
    const [t1, v1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const local = smoothstep(t0, t1, t);
      return v0 + (v1 - v0) * local;
    }
  }
  return stops[stops.length - 1][1];
}
