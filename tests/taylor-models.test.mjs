import test from "node:test";
import assert from "node:assert/strict";
import { latitudeNorth, torusParallel } from "../docs/taylor-models.mjs";

const close = (actual, expected, tolerance = 1e-12) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test("latitude polynomials match the closed forms at 45 degrees", () => {
  for (const t of [0.05, 0.3, 1]) {
    const north = latitudeNorth(45, t);
    close(north.taylor, t ** 2 / 4);
    close(north.covariant, t ** 2 / 4 - t ** 4 / 96);
    close(north.limit, 1 / 4);
  }
});

test("the exact spherical logarithm agrees with an independent great-circle construction", () => {
  // Rebuild log_q c(t) from three-dimensional vectors instead of the half-angle formula.
  for (const [degrees, t] of [[45, 0.5], [-30, 0.2], [70, 1], [0, 0.4]]) {
    const phi = degrees * Math.PI / 180, h = Math.cos(phi), s = Math.sin(phi);
    const q = [h, 0, s], c = [h * Math.cos(t), h * Math.sin(t), s], northBasis = [-s, 0, h];
    const dot = (u, v) => u.reduce((sum, x, i) => sum + x * v[i], 0);
    const cosine = dot(q, c);
    const tangent = c.map((x, i) => x - cosine * q[i]);
    const angle = Math.atan2(Math.hypot(...tangent), cosine);
    const expected = angle * dot(tangent, northBasis) / Math.hypot(...tangent);
    close(latitudeNorth(degrees, t).exact, expected, 1e-12);
  }
});

test("the measured quartic coefficient converges to the curvature prediction", () => {
  for (const degrees of [-60, 20, 45]) {
    const errors = [0.2, 0.1, 0.05].map(t => {
      const north = latitudeNorth(degrees, t);
      return Math.abs(north.measured - north.limit);
    });
    // The first neglected term is sixth order, so halving the step quarters the error.
    assert.ok(errors[1] < errors[0] / 3.5 && errors[2] < errors[1] / 3.5, errors.join(", "));
  }
  const south = latitudeNorth(-45, 0.1), north = latitudeNorth(45, 0.1);
  close(south.limit, -north.limit);
});

test("torus parallels reproduce the worked values and sign changes", () => {
  const outer = torusParallel(Math.PI / 3);
  close(outer.rho, 5 / 2);
  close(outer.curvature, 1 / 5);
  close(outer.acceleration, 5 * Math.sqrt(3) / 4);
  close(outer.difference, -25 * Math.sqrt(3) / 16);
  close(outer.covariantFourth, -2.5 * Math.sin(Math.PI / 3) ** 3);
  close(torusParallel(2 * Math.PI / 3).difference, 9 * Math.sqrt(3) / 16);
  for (const w of [0, Math.PI / 2, Math.PI]) close(torusParallel(w).difference, 0, 1e-12);
});

test("the torus prediction matches geodesic shooting that uses only the metric", () => {
  // Solve the geodesic boundary-value problem for log, as on the page:
  // 64 fourth-order Runge-Kutta steps and Newton iteration on the initial velocity.
  const R = 2, r = 1;
  const rhs = ([u, w, U, W]) => {
    const rho = R + r * Math.cos(w);
    return [U, W, 2 * r * Math.sin(w) / rho * U * W, -rho * Math.sin(w) / r * U * U];
  };
  const shoot = (w0, U, W) => {
    let y = [0, w0, U, W];
    const h = 1 / 64, add = (a, b, c) => a.map((x, i) => x + c * b[i]);
    for (let i = 0; i < 64; i++) {
      const k1 = rhs(y), k2 = rhs(add(y, k1, h / 2)), k3 = rhs(add(y, k2, h / 2)), k4 = rhs(add(y, k3, h));
      y = y.map((x, j) => x + h * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]) / 6);
    }
    return [y[0], y[1]];
  };
  const northLog = (w0, t) => {
    let U = t, W = 0;
    for (let step = 0; step < 20; step++) {
      const e = 1e-7, [a, b] = shoot(w0, U, W), [a1, b1] = shoot(w0, U + e, W), [a2, b2] = shoot(w0, U, W + e);
      const J = [[(a1 - a) / e, (a2 - a) / e], [(b1 - b) / e, (b2 - b) / e]], f = [a - t, b - w0];
      const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      U -= (J[1][1] * f[0] - J[0][1] * f[1]) / det;
      W -= (-J[1][0] * f[0] + J[0][0] * f[1]) / det;
    }
    return r * W;
  };
  for (const [degrees, tabulated] of [[60, -2.704908], [120, 0.973913]]) {
    const w = degrees * Math.PI / 180, t = 0.05, state = torusParallel(w);
    const covariant = state.acceleration * t ** 2 / 2 + state.covariantFourth * t ** 4 / 24;
    const measured = 24 * (covariant - northLog(w, t)) / t ** 4;
    close(measured, tabulated, 2e-6);          // the value printed on the page
    close(measured, state.difference, 2e-3);   // approaches the curvature formula
  }
});
