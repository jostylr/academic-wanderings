import test from "node:test";
import assert from "node:assert/strict";
import { geometricPotential, torusGeometry } from "../docs/geometry-models.mjs";
import { halfTrace, ringLevels, twistSlope } from "../docs/ring-models.mjs";
import { spinGaussianPaths, spinGaussianVelocities } from "../docs/quantum-models.mjs";
import { traceTrapped, trackedRole, trappedChannels, trappedLogDensity, trappedState } from "../docs/identity-models.mjs";

const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test("torus curvatures match finite-difference fundamental forms", () => {
  const R = 2.5, r = 1, X = (u, w) => { const rho = R + r * Math.cos(w); return [rho * Math.cos(u), rho * Math.sin(u), r * Math.sin(w)]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const h = 1e-4, d = (f, x) => f(x + h).map((value, i) => (value - f(x - h)[i]) / (2 * h));
  const d2 = (f, x) => f(x + h).map((value, i) => (value - 2 * f(x)[i] + f(x - h)[i]) / h ** 2);
  for (const w of [0.3, 1.2, 2.6]) {
    const u = 0.4, Xu = d(t => X(t, w), u), Xw = d(t => X(u, t), w);
    let n = cross(Xu, Xw); const length = Math.hypot(...n); n = n.map(value => value / length);
    const Xuu = d2(t => X(t, w), u), Xww = d2(t => X(u, t), w);
    const Xuw = d(t => d(s => X(s, t), u), w);
    const E = dot(Xu, Xu), F = dot(Xu, Xw), G = dot(Xw, Xw), L = dot(Xuu, n), M = dot(Xuw, n), N = dot(Xww, n);
    const gauss = (L * N - M * M) / (E * G - F * F), mean = (E * N - 2 * F * M + G * L) / (2 * (E * G - F * F));
    const state = torusGeometry(w, R, r);
    close(state.gauss, gauss, 1e-5);
    close(Math.abs(state.mean), Math.abs(mean), 1e-5); // the sign of H follows the normal
    close(state.potential, -(mean ** 2 - gauss) / 2, 1e-5);
    close(state.potential, geometricPotential(state.k1, state.k2), 1e-12);
  }
  close(torusGeometry(0).potential, -1 / 18);
  close(torusGeometry(Math.PI / 2).potential, -1 / 8);
  close(torusGeometry(Math.PI).potential, -1 / 2);
  close(geometricPotential(1, 1), 0);       // sphere
  close(geometricPotential(0, 1 / 3), -1 / 72); // cylinder of radius 3
});

test("the free ring has levels (n + alpha)^2, with degenerate pairs where curves cross", () => {
  for (const alpha of [0, 0.25, 0.5, 0.8]) {
    const expected = [-3, -2, -1, 0, 1, 2, 3].map(n => (n + alpha) ** 2).sort((a, b) => a - b).slice(0, 6);
    ringLevels({ lambda: 0, alpha, count: 6 }).forEach((energy, i) => close(energy, expected[i], 1e-7));
  }
});

test("levels with a scatterer satisfy the matching conditions directly", () => {
  // Build u = A cos kx + B sin kx on (0, 2π) from the twist and continuity, then test the jump.
  for (const [lambda, alpha] of [[1, 0.25], [5, 0.4], [-2, 0.3], [0.5, 0.1]]) {
    for (const energy of ringLevels({ lambda, alpha, count: 4 }).filter(e => e > 0)) {
      const k = Math.sqrt(energy), L = 2 * Math.PI, phase = [Math.cos(L * alpha), Math.sin(L * alpha)];
      // Unknowns u(0+) = 1, u'(0+) = s (complex). Continuity with twist: u(L-) e^{-iθ}... solve s from u(L) = e^{iθ} u(0).
      // u(L) = cos kL + s sin kL / k  =>  s = k (e^{iθ} - cos kL) / sin kL.
      const s = [k * (phase[0] - Math.cos(k * L)) / Math.sin(k * L), k * phase[1] / Math.sin(k * L)];
      // u'(L) = -k sin kL + s cos kL. Jump condition with twist: e^{iθ} u'(0+) - u'(L-) = λ e^{iθ} u(0).
      const derivative = [-k * Math.sin(k * L) + s[0] * Math.cos(k * L), s[1] * Math.cos(k * L)];
      const left = [phase[0] * s[0] - phase[1] * s[1] - derivative[0], phase[0] * s[1] + phase[1] * s[0] - derivative[1]];
      close(left[0], lambda * phase[0], 1e-6);
      close(left[1], lambda * phase[1], 1e-6);
    }
  }
});

test("tabulated ring values, the wall limit, and the fading twist dependence", () => {
  const levels = ringLevels({ lambda: 1, alpha: 0, count: 4 });
  [0.1019, 1, 1.2822, 4].forEach((value, i) => close(levels[i], value, 6e-5));
  close(ringLevels({ lambda: -2, alpha: 0, count: 1 })[0], -1.0073, 6e-5);
  ringLevels({ lambda: 1e4, alpha: 0.3, count: 4 }).forEach((energy, i) => close(energy, ((i + 1) / 2) ** 2, 2e-3));
  close(twistSlope({ lambda: 0, alpha: 0.25 }), 0.5, 1e-6);
  close(twistSlope({ lambda: 5, alpha: 0.25 }), 0.164, 5e-4);
  close(twistSlope({ lambda: 50, alpha: 0.25 }), 0.020, 5e-4);
  close(halfTrace(0, 3), 1 + 3 * Math.PI, 1e-12);
});

test("spin-current paths integrate their velocity fields, and the curl term comes from the density", () => {
  for (const released of [false, true]) {
    // Runge-Kutta integration of the stated velocities against the closed forms.
    for (const kind of ["convective", "diracLimit"]) {
      let p = [0.7, -0.4]; const N = 2000, T = 3, h = T / N;
      const v = (q, t) => spinGaussianVelocities(q, t, released)[kind];
      for (let i = 0; i < N; i++) {
        const t = i * h, add = (k, s) => p.map((x, j) => x + s * k[j]);
        const k1 = v(p, t), k2 = v(add(k1, h / 2), t + h / 2), k3 = v(add(k2, h / 2), t + h / 2), k4 = v(add(k3, h), t + h);
        p = p.map((x, j) => x + h * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]) / 6);
      }
      const exact = spinGaussianPaths([0.7, -0.4], T, released)[kind];
      close(p[0], exact[0], 1e-9); close(p[1], exact[1], 1e-9);
    }
    // (1/2 rho) curl(rho z) by finite differences of rho = exp(-r^2/s^2).
    const t = 1.3, s2 = released ? 1 + t * t : 1, rho = (x, y) => Math.exp(-(x * x + y * y) / s2), h = 1e-5, [x, y] = [0.6, 0.9];
    const curl = [(rho(x, y + h) - rho(x, y - h)) / (2 * h), -(rho(x + h, y) - rho(x - h, y)) / (2 * h)].map(c => c / (2 * rho(x, y)));
    const fields = spinGaussianVelocities([x, y], t, released);
    close(fields.diracLimit[0] - fields.convective[0], curl[0], 1e-8);
    close(fields.diracLimit[1] - fields.convective[1], curl[1], 1e-8);
  }
  const released = spinGaussianPaths([1, 0], 5, true);
  close(released.diracLimit[0], 1, 1e-12); close(released.diracLimit[1], 5, 1e-12); // straight line x = 1
  assert.ok(released.angle < Math.PI / 2);
});

test("trapped assignment densities obey a summed continuity equation and permutation covariance", () => {
  const channels = trappedChannels(4), points = [[0.3, -0.2], [-0.5, 0.4]], t = 0.7, h = 1e-5;
  const density = (q, time) => Math.exp(trappedState(q, time, channels).logDensity);
  const flux = (q, time, index) => density(q, time) * trappedState(q, time, channels).velocities[index];
  const shifted = (index, amount) => points.map((p, i) => i === index ? [p[0] + amount, p[1]] : p);
  const rate = (density(points, t + h) - density(points, t - h)) / (2 * h);
  const divergence = [0, 1].reduce((sum, i) => sum + (flux(shifted(i, h), t, i) - flux(shifted(i, -h), t, i)) / (2 * h), 0);
  close(rate + divergence, 0, 1e-6);
  const swapped = trappedState([points[1], points[0]], t, channels), original = trappedState(points, t, channels);
  close(swapped.weight, 1 - original.weight, 1e-12);
  close(swapped.velocities[0], original.velocities[1], 1e-12);
  // Each channel density is a normalized Gaussian of variance 1/(2m) per axis.
  close(Math.exp(trappedLogDensity([2 * Math.sin(t), 0], t, channels[0])), 1 / Math.PI, 1e-12);
});

test("configurations retrace at half a period and follow the mirror rule after recombining", () => {
  for (const massB of [1, 4]) {
    const channels = trappedChannels(massB), start = [[0.04, -0.45], [0, 0.45]];
    const frames = traceTrapped(start, { channels }), at = fraction => frames[Math.round(fraction * 2000)];
    close(at(0.5).x[0], 0.04, 1e-9); close(at(0.5).x[1], 0, 1e-9);
    close(at(1).x[0], 0.04, 1e-8);
    assert.equal(trackedRole(at(0.25).weight), "A");
    assert.equal(trackedRole(at(0.75).weight), "B");
    // Second-half role of q equals first-half role of the mirror image -q.
    for (const q of [[[0.3, 0.1], [-0.2, -0.3]], [[-0.25, 0.4], [0.1, 0.2]], [[0.15, -0.6], [0.35, 0.1]]]) {
      const forward = traceTrapped(q, { channels }), mirror = traceTrapped(q.map(p => p.map(value => -value)), { channels });
      assert.equal(trackedRole(forward[1500].weight), trackedRole(mirror[500].weight));
      if (massB === 1) assert.notEqual(trackedRole(forward[500].weight), trackedRole(forward[1500].weight));
    }
  }
});

test("about three fifths of equilibrium configurations swap roles when channel B has mass four", () => {
  let seed = 12345;
  const uniform = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
  const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  const channels = trappedChannels(4), samples = 1500;
  let swapped = 0;
  for (let i = 0; i < samples; i++) {
    const sA = Math.sqrt(0.5), sB = Math.sqrt(0.125);
    const frames = traceTrapped([[sA * normal(), sA * normal()], [sB * normal(), sB * normal()]], { channels, steps: 400 });
    if (trackedRole(frames[100].weight) !== trackedRole(frames[300].weight)) swapped++;
  }
  // 0.595 from larger runs; three standard errors at this sample size is about 0.04.
  assert.ok(Math.abs(swapped / samples - 0.595) < 0.04, String(swapped / samples));
});
