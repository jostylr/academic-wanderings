// Displaced ground-state packet, with zero initial velocity and center at one.
export function iteratedCenter(time, order) {
  let center = 1;
  let term = 1;
  for (let n = 1; n <= order; n++) {
    term *= -(time ** 2) / ((2 * n - 1) * (2 * n));
    center += term;
  }
  return center;
}

// Overlap of the two accelerating Gaussian packets (hbar = m = w = 1).
export function spinOverlap(time, force) {
  return Math.exp(-(force ** 2) * (time ** 2 + time ** 4 / 4));
}
