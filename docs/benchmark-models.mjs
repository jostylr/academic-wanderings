// Benchmarks for trajectory methods, in units hbar = m = 1.

// ---- A breathing Gaussian in the oscillator V = x^2/2 (omega = 1) ----
// The trial flow is X(a,t) = b(t) a for initial amplitude exp(-a^2/(2 w^2)),
// so one function b(t) carries the whole cloud. kappa = 1/w^4.
export const exactWidth = (t, w) => Math.sqrt(Math.cos(t) ** 2 + Math.sin(t) ** 2 / w ** 4);
export const exactWidthRate = (t, w) => (1 / w ** 4 - 1) * Math.sin(t) * Math.cos(t) / exactWidth(t, w);

function rk4(rhs, y, h, j) {
  const shift = (k, s) => y.map((value, i) => value + s * k[i]);
  const k1 = rhs(y, j), k2 = rhs(shift(k1, h / 2), j + 0.5);
  const k3 = rhs(shift(k2, h / 2), j + 0.5), k4 = rhs(shift(k3, h), j + 1);
  return y.map((value, i) => value + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
}

// One update of the trial width on a window, from old samples b[0..M].
// A2 solves Newton's equation in the old effective potential:
//   B'' = -B + kappa B / b^4,  B(0) = b0,  B'(0) = rate0.
// A1 transports the action along the old flow and follows its gradient:
//   alpha' = b'^2 - b^2 + kappa / b^2,  alpha(0) = b0 rate0,  B' = alpha B / b^2.
export function updateWidth(kind, old, { kappa, b0, rate0, h }) {
  const M = old.length - 1;
  const at = (samples, s) => {
    const j = Math.min(M - 1, Math.floor(s)), f = s - j;
    return samples[j] * (1 - f) + samples[j + 1] * f;
  };
  const next = [b0];
  if (kind === "A2") {
    let y = [b0, rate0];
    for (let j = 0; j < M; j++) {
      y = rk4(([B, V], s) => [V, -B + kappa * B / at(old, s) ** 4], y, h, j);
      next.push(y[0]);
    }
    return next;
  }
  const rate = old.map((_, j) => j === 0 ? (-3 * old[0] + 4 * old[1] - old[2]) / (2 * h)
    : j === M ? (3 * old[M] - 4 * old[M - 1] + old[M - 2]) / (2 * h) : (old[j + 1] - old[j - 1]) / (2 * h));
  const integrand = old.map((b, j) => rate[j] ** 2 - b ** 2 + kappa / b ** 2);
  const alpha = [b0 * rate0];
  for (let j = 0; j < M; j++) alpha.push(alpha[j] + h * (integrand[j] + integrand[j + 1]) / 2);
  let y = [b0];
  for (let j = 0; j < M; j++) {
    y = rk4(([B], s) => [at(alpha, s) * B / at(old, s) ** 2], y, h, j);
    next.push(y[0]);
  }
  return next;
}

const usable = samples => samples.every(value => Number.isFinite(value) && value > 0);

// Iterate over [0, T] in consecutive windows, restarting each window from the
// last converged width and rate. A window stops early when its trial width
// reaches zero: the trial flow has focused and the update is undefined.
export function widthBenchmark({ kind = "A2", w = 0.8, T = Math.PI, window = T, iterations = 8, stepsPerUnit = 200 }) {
  const kappa = 1 / w ** 4;
  const times = [0], widths = [1], windows = [];
  let b0 = 1, rate0 = 0, start = 0, failed = null;
  while (start < T - 1e-12 && !failed) {
    const length = Math.min(window, T - start);
    const M = Math.max(8, Math.round(length * stepsPerUnit)), h = length / M;
    let trial = Array(M + 1).fill(b0);
    const errors = [];
    for (let n = 1; n <= iterations; n++) {
      const next = updateWidth(kind, trial, { kappa, b0, rate0, h });
      if (!usable(next)) { failed = { window: windows.length + 1, iteration: n, start }; break; }
      trial = next;
      errors.push(Math.max(...trial.map((b, j) => Math.abs(b - exactWidth(start + j * h, w)))));
    }
    windows.push({ start, length, errors });
    if (failed) break;
    for (let j = 1; j <= M; j++) { times.push(start + j * h); widths.push(trial[j]); }
    rate0 = (3 * trial[M] - 4 * trial[M - 1] + trial[M - 2]) / (2 * h);
    b0 = trial[M];
    start += length;
  }
  const error = Math.max(...widths.map((b, j) => Math.abs(b - exactWidth(times[j], w))));
  return { times, widths, windows, failed, error, reached: times.at(-1) };
}

// ---- A Gaussian packet meeting the Eckart barrier V0 sech^2(x/a) ----
export const eckart = (x, V0, a = 1) => V0 / Math.cosh(x / a) ** 2;

// Exact plane-wave transmission probability for the Eckart barrier.
export function eckartTransmission(k, V0, a = 1) {
  const s = Math.sinh(Math.PI * k * a) ** 2, d = 8 * V0 * a * a - 1;
  const c = d >= 0 ? Math.cosh(Math.PI / 2 * Math.sqrt(d)) ** 2 : Math.cos(Math.PI / 2 * Math.sqrt(-d)) ** 2;
  return Number.isFinite(s) ? s / (s + c) : 1;
}

// Late-time transmitted probability of exp(-(x-x0)^2/(2 w^2) + i p0 x):
// average the plane-wave result over the packet's momentum density.
export function packetTransmission({ p0, w, V0, a = 1 }) {
  const sigma = 1 / (Math.SQRT2 * w), n = 4000;
  const low = Math.max(0, p0 - 8 * sigma), h = (p0 + 8 * sigma - low) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const k = low + i * h;
    const density = Math.exp(-((k - p0) ** 2) / (2 * sigma ** 2)) / (sigma * Math.sqrt(2 * Math.PI));
    sum += (i % n ? 1 : 0.5) * density * eckartTransmission(k, V0, a) * h;
  }
  return sum;
}

// In-place radix-2 FFT.
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = (inverse ? 2 : -2) * Math.PI / length;
    for (let i = 0; i < n; i += length) for (let k = 0; k < length / 2; k++) {
      const c = Math.cos(angle * k), s = Math.sin(angle * k), a = i + k, b = a + length / 2;
      const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// Reference wave solution by Strang splitting on a periodic grid. Each saved
// frame keeps the cumulative probability, from which guided paths follow.
export function solveBarrier({ x0 = -7, p0 = 2, w = 1.5, V0 = 2, a = 1, T = 9, steps = 720, n = 1024, L = 72, frames = 90 } = {}) {
  const dx = L / n, dt = T / steps;
  const xs = Float64Array.from({ length: n }, (_, i) => -L / 2 + i * dx);
  const re = new Float64Array(n), im = new Float64Array(n);
  const scale = (Math.PI * w * w) ** -0.25;
  for (let i = 0; i < n; i++) {
    const g = scale * Math.exp(-((xs[i] - x0) ** 2) / (2 * w * w));
    re[i] = g * Math.cos(p0 * xs[i]); im[i] = g * Math.sin(p0 * xs[i]);
  }
  const half = xs.map(x => eckart(x, V0, a) * dt / 2);
  const kinetic = Float64Array.from({ length: n }, (_, i) => {
    const k = 2 * Math.PI * (i < n / 2 ? i : i - n) / L;
    return k * k * dt / 2;
  });
  const rotate = phase => {
    for (let i = 0; i < n; i++) {
      const c = Math.cos(phase[i]), s = Math.sin(phase[i]), r = re[i];
      re[i] = r * c + im[i] * s; im[i] = im[i] * c - r * s;
    }
  };
  const saved = [];
  const save = t => {
    const cdf = new Float64Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) { total += (re[i] ** 2 + im[i] ** 2) * dx; cdf[i] = total; }
    saved.push({ t, cdf });
  };
  save(0);
  const every = steps / frames;
  for (let s = 1; s <= steps; s++) {
    rotate(half); fft(re, im); rotate(kinetic); fft(re, im, true); rotate(half);
    if (s % every === 0) save(s * dt);
  }
  const last = saved.at(-1).cdf, origin = xs.findIndex(x => x >= 0);
  return { xs, frames: saved, norm: last[n - 1], transmitted: last[n - 1] - last[origin - 1] };
}

// Position below which a frame holds probability u. In one dimension a guided
// point keeps its quantile, so this traces an exact Bohmian path of the grid wave.
export function quantile(frame, xs, u) {
  const cdf = frame.cdf;
  let low = 0, high = cdf.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (cdf[middle] < u) low = middle; else high = middle;
  }
  const fraction = (u - cdf[low]) / (cdf[high] - cdf[low] || 1);
  // cdf[i] includes the whole cell i, so it belongs to that cell's right edge.
  return xs[low] + (fraction + 0.5) * (xs[high] - xs[low]);
}

// Initial position holding quantile u of the Gaussian packet.
export function gaussianQuantile(u, x0, w) {
  // Density is exp(-(x-x0)^2/w^2)/(w sqrt(pi)); invert its CDF numerically.
  const cdf = x => { // error function by Abramowitz and Stegun 7.1.26, accurate to 1.5e-7
    const z = (x - x0) / w, t = 1 / (1 + 0.3275911 * Math.abs(z));
    const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
    const erf = 1 - poly * Math.exp(-z * z);
    return 0.5 * (1 + (z < 0 ? -erf : erf));
  };
  let low = x0 - 8 * w, high = x0 + 8 * w;
  for (let i = 0; i < 60; i++) { const middle = (low + high) / 2; if (cdf(middle) < u) low = middle; else high = middle; }
  return (low + high) / 2;
}

// First A2 update from the free-translation guess X0(a,t) = a + p0 t.
// The old density is the translated initial Gaussian, so its quantum force
// is (x - x0 - p0 t)/w^4 exactly; the new path is Newton's in V plus that.
export function firstUpdatePath({ x0 = -7, p0 = 2, w = 1.5, V0 = 2, a = 1, T = 9 }, label, steps = 900) {
  const dt = T / steps, path = [label];
  const force = (x, t) => 2 * V0 * Math.tanh(x / a) / (a * Math.cosh(x / a) ** 2) + (x - x0 - p0 * t) / w ** 4;
  let x = label, v = p0;
  for (let s = 0; s < steps; s++) {
    const t = s * dt;
    const k1x = v, k1v = force(x, t);
    const k2x = v + dt / 2 * k1v, k2v = force(x + dt / 2 * k1x, t + dt / 2);
    const k3x = v + dt / 2 * k2v, k3v = force(x + dt / 2 * k2x, t + dt / 2);
    const k4x = v + dt * k3v, k4v = force(x + dt * k3x, t + dt);
    x += dt * (k1x + 2 * k2x + 2 * k3x + k4x) / 6;
    v += dt * (k1v + 2 * k2v + 2 * k3v + k4v) / 6;
    path.push(x);
  }
  return path;
}

// Fraction of the initial ensemble that the first update sends past the barrier.
export function firstUpdateTransmission(parameters, samples = 200) {
  let passed = 0;
  for (let j = 0; j < samples; j++) {
    const label = gaussianQuantile((j + 0.5) / samples, parameters.x0 ?? -7, parameters.w ?? 1.5);
    if (firstUpdatePath(parameters, label, 450).at(-1) > 0) passed++;
  }
  return passed / samples;
}
