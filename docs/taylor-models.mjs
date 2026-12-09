// Pure calculations behind the sphere-latitude and ring-torus examples.

// A flat strip wrapped onto the unit sphere: northward tangent displacement
// of the latitude circle after a longitude step t, compared three ways.
export function latitudeNorth(latitudeDegrees, t) {
  const phi = latitudeDegrees * Math.PI / 180;
  const h = Math.cos(phi);
  const s = Math.sin(phi);
  const halfSine = Math.sin(t / 2);
  // The half-angle form avoids subtracting two nearly equal cosines.
  const theta = 2 * Math.asin(h * halfSine);
  const prefactor = theta === 0 ? 1 : theta / Math.sin(theta);
  const exact = prefactor * h * s * 2 * halfSine ** 2;
  const quadratic = h * s * t ** 2 / 2;
  const covariant = quadratic - h * s ** 3 * t ** 4 / 24;
  const taylor = quadratic + h * s * (2 * h ** 2 - 1) * t ** 4 / 24;
  return {
    exact, taylor, covariant,
    limit: h ** 3 * s,
    measured: 24 * (exact - covariant) / t ** 4,
  };
}

// A parallel circle at tube angle w on the ring torus, traversed at unit
// angular speed. Signed components are along B, the direction of increasing w.
export function torusParallel(w, major = 2, tube = 1) {
  const rho = major + tube * Math.cos(w);
  const curvature = Math.cos(w) / (tube * rho);
  const acceleration = rho * Math.sin(w);
  return {
    rho, curvature, acceleration,
    covariantFourth: -rho * Math.sin(w) ** 3,
    // C4 - T4 = R(a,b)a = -K |a|^2 b for perpendicular a, b.
    difference: -curvature * rho ** 2 * acceleration,
  };
}
