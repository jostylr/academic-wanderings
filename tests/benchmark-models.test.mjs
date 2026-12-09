import test from "node:test";
import assert from "node:assert/strict";
import { eckartTransmission, exactWidth, exactWidthRate, fft, firstUpdatePath, firstUpdateTransmission, gaussianQuantile, packetTransmission, quantile, solveBarrier, updateWidth, widthBenchmark } from "../docs/benchmark-models.mjs";

test("the exact width solves the breathing equation b'' + b = kappa / b^3", () => {
  for (const w of [0.6, 1.25]) for (const t of [0.3, 1.1, 2.7]) {
    const h = 1e-3, kappa = 1 / w ** 4;
    const second = (exactWidth(t + h, w) - 2 * exactWidth(t, w) + exactWidth(t - h, w)) / h ** 2;
    assert.ok(Math.abs(second + exactWidth(t, w) - kappa / exactWidth(t, w) ** 3) < 1e-5);
    assert.ok(Math.abs((exactWidth(t + h, w) - exactWidth(t - h, w)) / (2 * h) - exactWidthRate(t, w)) < 1e-5);
  }
});

test("the exact width is a fixed point of both updates", () => {
  const w = 0.8, kappa = 1 / w ** 4, M = 400, h = 1.5 / M;
  const exact = Array.from({ length: M + 1 }, (_, j) => exactWidth(j * h, w));
  for (const kind of ["A1", "A2"]) {
    const next = updateWidth(kind, exact, { kappa, b0: 1, rate0: 0, h });
    assert.ok(Math.max(...next.map((b, j) => Math.abs(b - exact[j]))) < 2e-5, kind);
  }
});

test("both iterations converge on a short window, and the first A2 update is the closed form", () => {
  for (const kind of ["A1", "A2"]) {
    const { windows, failed, error } = widthBenchmark({ kind, w: 0.8, T: 1, iterations: 7 });
    assert.equal(failed, null);
    const errors = windows[0].errors;
    assert.ok(errors[0] > 0.3 && errors[3] < 1e-3 && errors[4] < 2e-5, errors.join(", "));
    assert.ok(error < 2e-5);
  }
  // From b0 = 1 with w > 1, A2 gives cos(sqrt(1 - kappa) t).
  const w = 1.25, kappa = 1 / w ** 4, M = 300, h = 1.5 / M;
  const first = updateWidth("A2", Array(M + 1).fill(1), { kappa, b0: 1, rate0: 0, h });
  assert.ok(Math.max(...first.map((b, j) => Math.abs(b - Math.cos(Math.sqrt(1 - kappa) * j * h)))) < 1e-9);
});

test("a whole-period window fails where the page says, and restarts recover the period", () => {
  const whole = widthBenchmark({ kind: "A2", w: 0.8, T: 2 * Math.PI, iterations: 8 });
  assert.deepEqual([whole.failed.window, whole.failed.iteration], [1, 2]);
  const large = widthBenchmark({ kind: "A2", w: 1.25, T: 2 * Math.PI, iterations: 8 });
  assert.deepEqual([large.failed.window, large.failed.iteration], [1, 1]);
  for (const kind of ["A1", "A2"]) {
    const restarted = widthBenchmark({ kind, w: 0.8, T: 2 * Math.PI, window: 1, iterations: 6 });
    assert.equal(restarted.failed, null);
    assert.equal(restarted.windows.length, 7);
    assert.ok(restarted.error < 4e-5, String(restarted.error));
  }
});

test("the FFT inverts itself and matches a direct transform", () => {
  const n = 16, re = Float64Array.from({ length: n }, (_, i) => Math.sin(0.7 * i) + 0.2 * i), im = Float64Array.from({ length: n }, (_, i) => Math.cos(1.3 * i));
  const r = Float64Array.from(re), s = Float64Array.from(im);
  fft(r, s);
  for (let k = 0; k < n; k++) {
    let a = 0, b = 0;
    for (let j = 0; j < n; j++) { const angle = -2 * Math.PI * j * k / n; a += re[j] * Math.cos(angle) - im[j] * Math.sin(angle); b += re[j] * Math.sin(angle) + im[j] * Math.cos(angle); }
    assert.ok(Math.abs(a - r[k]) < 1e-10 && Math.abs(b - s[k]) < 1e-10);
  }
  fft(r, s, true);
  for (let j = 0; j < n; j++) assert.ok(Math.abs(r[j] - re[j]) < 1e-12 && Math.abs(s[j] - im[j]) < 1e-12);
});

test("grid transmission agrees with the momentum average of the Eckart formula", () => {
  assert.ok(Math.abs(eckartTransmission(1e3, 2) - 1) < 1e-12);
  assert.ok(eckartTransmission(0.01, 2) < 1e-3);
  for (const [V0, tabulated] of [[1, 0.891], [2, 0.546], [3, 0.234], [4, 0.077]]) {
    const solution = solveBarrier({ V0 });
    assert.ok(Math.abs(solution.norm - 1) < 1e-9);
    const average = packetTransmission({ p0: 2, w: 1.5, V0 });
    assert.ok(Math.abs(solution.transmitted - average) < 3e-4, `${V0}: ${solution.transmitted} vs ${average}`);
    assert.ok(Math.abs(average - tabulated) < 6e-4);
  }
});

test("with no barrier the grid quantiles follow the free Gaussian flow", () => {
  const solution = solveBarrier({ V0: 0, T: 4, steps: 320, frames: 4 });
  for (const u of [0.2, 0.5, 0.9]) {
    const start = gaussianQuantile(u, -7, 1.5);
    // Exact guided path: x0 + p0 t + (a - x0) sqrt(1 + (t / w^2)^2).
    const expected = -7 + 2 * 4 + (start - -7) * Math.sqrt(1 + (4 / 1.5 ** 2) ** 2);
    assert.ok(Math.abs(quantile(solution.frames.at(-1), solution.xs, u) - expected) < 2e-3);
    assert.ok(Math.abs(quantile(solution.frames[0], solution.xs, u) - start) < 2e-3);
  }
  assert.ok(Math.abs(gaussianQuantile(0.8413447, 0, Math.SQRT2) - 1) < 1e-5);
});

test("the first A2 update reproduces its tabulated fractions and its free limit", () => {
  for (const [V0, tabulated] of [[1, 0.61], [2, 0.47], [3, 0.255], [4, 0.05]]) {
    assert.equal(firstUpdateTransmission({ x0: -7, p0: 2, w: 1.5, V0, T: 9 }), tabulated);
  }
  // No barrier: x'' = (x - x0 - p0 t) / w^4, so the offset grows like cosh(t / w^2).
  const path = firstUpdatePath({ x0: -7, p0: 2, w: 1.5, V0: 0, T: 3 }, -6);
  assert.ok(Math.abs(path.at(-1) - (-7 + 6 + Math.cosh(3 / 1.5 ** 2))) < 1e-8);
});
