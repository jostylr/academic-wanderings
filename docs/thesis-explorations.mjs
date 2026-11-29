import { iteratedCenter, spinOverlap } from "./trajectory-methods.mjs";

function line(ctx, points, color, dashed = false) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.setLineDash(dashed ? [5, 4] : []);
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function dot(ctx, x, y, color, radius = 4) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

// Share one vertical scale for all curves; each experiment labels its units.
function graph(view, curves, end, selected, ticks, nonnegative = false) {
  const { ctx, width, height, ink, rule } = view;
  const points = curves.map(({ at }) =>
    Array.from({ length: 251 }, (_, i) => at(i * end / 250)));
  const extent = Math.ceil(Math.max(1, ...points.flat().map(Math.abs)));
  const x = u => 38 + (width - 60) * u / end;
  const minimum = nonnegative ? 0 : -extent;
  const y = v => 13 + (height - 42) * (extent - v) / (extent - minimum);
  for (const value of [minimum, (minimum + extent) / 2, extent]) {
    line(ctx, [[x(0), y(value)], [x(end), y(value)]], rule);
    ctx.fillStyle = ink;
    ctx.fillText(value, 6, y(value) + 4);
  }
  for (const t of ticks) ctx.fillText(t, x(t) - 4, height - 7);
  line(ctx, [[x(selected), y(extent)], [x(selected), y(minimum)]], rule);
  for (const [index, curve] of curves.entries()) {
    const values = points[index];
    line(ctx, values.map((v, i) => [x(end * i / 250), y(v)]), curve.color, curve.dashed);
    dot(ctx, x(selected), y(curve.at(selected)), curve.color);
  }
}

function iterations(view, { order, time }) {
  const exact = t => Math.cos(Math.PI * t);
  const trial = t => iteratedCenter(Math.PI * t, order);
  graph(view, [{ at: exact, color: view.ink }, { at: trial, color: view.accent, dashed: true }],
    1.25, time, [0, 0.5, 1, 1.25]);
  return `Trial center ${trial(time).toFixed(5)}. Exact center ${exact(time).toFixed(5)}. Absolute error ${Math.abs(trial(time) - exact(time)).toExponential(2)}.`;
}

function focus(view, { time }) {
  const momenta = [-1, -0.5, 0, 0.5, 1];
  graph(view, momenta.map(p => ({ at: t => p * Math.sin(Math.PI * t), color: view.accent })),
    2, time, [0, 0.5, 1, 1.5, 2]);
  if (time === 0) return "Launch. All rays start at the origin with different momenta.";
  if (time === 1) return "First focus. The packet is reflected with phase −i.";
  if (time === 2) return "Second focus. The original packet returns with phase −1.";
  const jacobian = Math.sin(Math.PI * time);
  return `Endpoint Jacobian ${jacobian.toFixed(4)} in oscillator units. Completed focal crossings ${Math.floor(time)}. Extra kernel phase ${time < 1 ? "0" : "−π/2"}.`;
}

function ring(view, angle, pair) {
  const { ctx, width, height, accent, ink, rule } = view;
  const radius = Math.min(width, height) * 0.39;
  const cx = width / 2, cy = height / 2;
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
  ctx.stroke();
  line(ctx, [[cx + radius - 6, cy], [cx + radius + 6, cy]], ink);
  const dx = radius * Math.cos(angle), dy = -radius * Math.sin(angle);
  if (pair) {
    line(ctx, [[cx + dx, cy + dy], [cx - dx, cy - dy]], rule);
    dot(ctx, cx - dx, cy - dy, accent, 6);
  }
  dot(ctx, cx + dx, cy + dy, accent, 6);
}

function circle(view, { force, time }) {
  // hbar = m = L = 1, zero starting position and canonical momentum.
  const momentum = 2 * Math.PI * force * time;
  const laps = momentum * time / 2;
  ring(view, 2 * Math.PI * laps, false);
  return `Unwrapped twist ${(momentum / Math.PI).toFixed(2)}π. Mechanical momentum ${momentum.toFixed(3)}. Signed distance in laps ${laps.toFixed(3)}.`;
}

function exchange(view, { turns, progress, angle }) {
  ring(view, Math.PI * turns * progress, true);
  const phase = turns * angle;
  if (progress < 1 && turns > 0) return `Following the paths. Recombine the prepared arms at the end to read their relative phase.`;
  return `Relative phase ${phase.toFixed(2)}π. Bright-port probability ${(50 * (1 + Math.cos(Math.PI * phase))).toFixed(1)}%.`;
}

function spinGradient(view, { strength, time }) {
  const overlap = t => spinOverlap(t, strength);
  const xUp = t => (1 + overlap(t)) / 2;
  graph(view, [{ at: xUp, color: view.accent }, { at: () => 0.5, color: view.ink, dashed: true }],
    2, time, [0, 0.5, 1, 1.5, 2], true);
  return `Center separation ${(strength * time ** 2).toFixed(3)}. Packet overlap ${overlap(time).toFixed(4)}. Positive x outcome ${(100 * xUp(time)).toFixed(1)}%. Positive z outcome 50%.`;
}

const experiments = { iterations, focus, circle, exchange, spinGradient };
const lab = document.querySelector("[data-model]");
const canvas = lab.querySelector("canvas");
const ctx = canvas.getContext("2d");
function draw() {
  const inputs = {};
  for (const input of lab.querySelectorAll("input")) {
    inputs[input.id] = input.valueAsNumber;
    lab.querySelector(`output[for="${input.id}"]`).value = input.value;
  }
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(scale * width);
  canvas.height = Math.round(scale * height);
  ctx.scale(scale, scale);
  ctx.font = "13px system-ui";
  ctx.lineWidth = 1.6;
  const style = getComputedStyle(lab);
  const view = { ctx, width, height, ink: style.color, accent: style.getPropertyValue("--link"), rule: style.getPropertyValue("--rule") };
  lab.querySelector('[role="status"]').textContent = experiments[lab.dataset.model](view, inputs);
}
lab.hidden = false;
lab.addEventListener("input", draw);
new ResizeObserver(draw).observe(canvas);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
draw();
