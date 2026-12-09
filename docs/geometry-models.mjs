// Curvatures of a ring torus and the da Costa geometric potential, hbar = M = 1.
// V = -(1/2)(H^2 - K) = -(k1 - k2)^2 / 8 for principal curvatures k1, k2.
export function torusGeometry(w, major = 2, tube = 1) {
  const rho = major + tube * Math.cos(w);
  const k1 = Math.cos(w) / rho, k2 = 1 / tube;
  const mean = (k1 + k2) / 2, gauss = k1 * k2;
  return { rho, k1, k2, mean, gauss, potential: -(mean ** 2 - gauss) / 2 };
}

export const geometricPotential = (k1, k2) => -((k1 - k2) ** 2) / 8;
