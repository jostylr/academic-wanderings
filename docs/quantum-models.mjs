// Pure calculations shared by the two experiments and their independent checks.
const radians = degrees => degrees * Math.PI / 180;
const probability = value => Math.max(0, Math.min(1, value));

export function spinState(rotationDegrees, analyzerDegrees) {
  const alpha = radians(rotationDegrees);
  const theta = radians(analyzerDegrees);
  const a = Math.cos(alpha / 2);
  const b = Math.sin(alpha / 2);
  const plus = probability(Math.cos((alpha - theta) / 2) ** 2);
  return {
    a, b, plus, minus: 1 - plus,
    bright: probability((1 + a) / 2),
    spin: { x: Math.sin(alpha), z: Math.cos(alpha) },
    analyzer: { x: Math.sin(theta), z: Math.cos(theta) },
  };
}

export function diracState(momentum, phaseDegrees) {
  const energy = Math.hypot(1, momentum);
  const ratio = momentum / (energy + 1);
  const a = 1 / Math.hypot(1, ratio);
  const b = ratio * a;
  const phase = radians(phaseDegrees);
  const bReal = b * Math.cos(phase);
  const bImaginary = b * Math.sin(phase);
  // |u_+† χ|²: the reference eigenspinor is (a, 0, b, 0).
  const overlapReal = a * a + b * b * Math.cos(phase);
  const overlapImaginary = b * b * Math.sin(phase);
  return {
    a, b, bReal, bImaginary, energy,
    density: a * a + bReal * bReal + bImaginary * bImaginary,
    velocity: 2 * a * bReal,
    referenceVelocity: momentum / energy,
    positiveWeight: probability(overlapReal ** 2 + overlapImaginary ** 2),
  };
}

// Spin-up Gaussian exp(-r^2/2) in three dimensions (hbar = m = 1), either held
// in the unit-frequency trap or released. Motion in the plane perpendicular to
// the spin axis under the convective current and under the Dirac-limit current,
// which adds (1/2 rho) curl(rho z) = (z x r)/s^2 with s^2 = 1 + t^2 when released.
export function spinGaussianPaths([x, y], time, released) {
  const spread = released ? Math.sqrt(1 + time ** 2) : 1;
  const angle = released ? Math.atan(time) : time;
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    spread, angle,
    convective: [spread * x, spread * y],
    diracLimit: [spread * (c * x - s * y), spread * (s * x + c * y)],
  };
}

export function spinGaussianVelocities([x, y], time, released) {
  const s2 = released ? 1 + time ** 2 : 1, radial = released ? time / s2 : 0;
  return {
    convective: [radial * x, radial * y],
    diracLimit: [radial * x - y / s2, radial * y + x / s2],
  };
}
