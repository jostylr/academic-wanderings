// A ring of circumference 2π with twist exp(2πi alpha) and a delta scatterer
// of strength lambda, in units hbar^2/(2m) = 1 so that E = k^2.
const L = 2 * Math.PI;

// cos(kL) and sin(kL)/k continued smoothly to negative energy.
function waves(energy) {
  if (Math.abs(energy) < 1e-12) return [1, L];
  if (energy > 0) { const k = Math.sqrt(energy); return [Math.cos(k * L), Math.sin(k * L) / k]; }
  const q = Math.sqrt(-energy);
  return [Math.cosh(q * L), Math.sinh(q * L) / q];
}

// Half the trace of the transfer matrix around the ring. Levels solve
// halfTrace(E, lambda) = cos(2π alpha).
export function halfTrace(energy, lambda) {
  const [c, s] = waves(energy);
  return c + lambda * s / 2;
}

export function ringLevels({ lambda = 0, alpha = 0, count = 6 }) {
  const target = Math.cos(L * alpha);
  const g = energy => halfTrace(energy, lambda) - target;
  const refine = (low, high, better) => {
    for (let i = 0; i < 90; i++) {
      const m1 = low + (high - low) / 3, m2 = high - (high - low) / 3;
      if (better(g(m1), g(m2))) high = m2; else low = m1;
    }
    return (low + high) / 2;
  };
  const levels = [];
  let e0 = -(lambda ** 2) / 4 - 2.0037, g0 = g(e0);
  let e1 = e0 + 0.004, g1 = g(e1);
  while (levels.length < count && e1 < 900) {
    const e2 = e1 + 0.004 * (1 + Math.sqrt(Math.abs(e1))), g2 = g(e2);
    if (g0 * g1 < 0) {
      let low = e0, high = e1, gl = g0;
      for (let i = 0; i < 70; i++) {
        const middle = (low + high) / 2, gm = g(middle);
        if (gl * gm <= 0) high = middle; else { low = middle; gl = gm; }
      }
      levels.push((low + high) / 2);
    } else if (g1 * g2 >= 0 && g0 * g1 > 0 && Math.abs(g1) <= Math.abs(g0) && Math.abs(g1) <= Math.abs(g2)) {
      // An extremum that only touches zero is a degenerate pair of levels.
      const touch = refine(e0, e2, g1 > 0 ? (a, b) => a < b : (a, b) => a > b);
      if (Math.abs(g(touch)) < 1e-9) levels.push(touch, touch);
    }
    e0 = e1; g0 = g1; e1 = e2; g1 = g2;
  }
  return levels.slice(0, count);
}

// Probability current of the level in units of its free-ring value is
// proportional to dE/d(alpha): a blocked ring loses its dependence on the twist.
export function twistSlope({ lambda, alpha, index = 0, h = 1e-4 }) {
  const at = shift => ringLevels({ lambda, alpha: alpha + shift, count: index + 1 })[index];
  return (at(h) - at(-h)) / (2 * h);
}
