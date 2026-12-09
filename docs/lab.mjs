// Shared page code for the interactive experiments. Calculations live in the
// *-models.mjs and *-methods.mjs modules; this file only formats values and
// handles the canvas, theme, and control plumbing that the pages repeat.

// Fixed-point text that never shows a negative zero such as "-0.000".
export const fixed = digits => {
  const threshold = 0.5 * 10 ** -digits;
  return value => (Math.abs(value) < threshold ? 0 : value).toFixed(digits);
};

// "a + bi" or "a − bi" from a [real, imaginary] pair.
export function complexText([real, imaginary], digits) {
  const format = fixed(digits);
  const negative = imaginary < -0.5 * 10 ** -digits;
  return `${format(real)} ${negative ? "−" : "+"} ${format(Math.abs(imaginary))}i`;
}

// Copy each range input's value into its <output for="..."> label.
export function mirrorOutputs(lab, inputs, text = input => input.value) {
  for (const input of inputs) {
    lab.querySelector(`output[for="${input.id}"]`).value = text(input);
  }
}

// Restore inputs to the values written in the page markup.
export function resetInputs(inputs) {
  for (const input of inputs) {
    input.value = input.defaultValue;
    if ("defaultChecked" in input) input.checked = input.defaultChecked;
  }
}

// Size a canvas for the device pixel ratio and return a context scaled to CSS
// pixels, together with the theme colors of the surrounding experiment.
export function prepareCanvas(canvas, lab, cssHeight = canvas.clientHeight) {
  const width = canvas.clientWidth;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(cssHeight * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const style = getComputedStyle(lab);
  return {
    ctx, width, height: cssHeight,
    ink: style.color,
    accent: style.getPropertyValue("--link"),
    rule: style.getPropertyValue("--rule"),
  };
}

// Redraw when the observed element changes size or the color scheme flips.
export function redrawOnChange(draw, element) {
  new ResizeObserver(() => draw()).observe(element);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw());
}

// A small line chart on a prepared canvas. `view` comes from prepareCanvas.
// curves: [{ points: [[x, y], ...], color, dashed, width }]; ticks: [value, label].
// Points with a non-finite y break the curve. Returns the two scale functions.
export function lineChart(view, { x: [x0, x1], y: [y0, y1], xTicks = [], yTicks = [], curves = [], markers = [], cursor = null }) {
  const { ctx, width, height, ink, rule } = view;
  const left = 46, right = width - 14, top = 12, bottom = height - 26;
  const sx = value => left + (right - left) * (value - x0) / (x1 - x0);
  const sy = value => bottom - (bottom - top) * (value - y0) / (y1 - y0);
  ctx.font = "13px system-ui";
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.strokeStyle = rule;
  ctx.fillStyle = ink;
  ctx.textAlign = "right";
  for (const [value, label] of yTicks) {
    ctx.fillText(label, left - 6, sy(value) + 4);
    ctx.beginPath(); ctx.moveTo(left, sy(value)); ctx.lineTo(right, sy(value)); ctx.stroke();
  }
  ctx.textAlign = "center";
  for (const [value, label] of xTicks) ctx.fillText(label, sx(value), height - 7);
  if (cursor !== null) {
    ctx.beginPath(); ctx.moveTo(sx(cursor), top); ctx.lineTo(sx(cursor), bottom); ctx.stroke();
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(left, top - 2, right - left, bottom - top + 4); ctx.clip();
  for (const { points, color = ink, dashed = false, width: lineWidth = 2 } of curves) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.beginPath();
    let drawing = false;
    for (const [px, py] of points) {
      if (!Number.isFinite(py)) { drawing = false; continue; }
      if (drawing) ctx.lineTo(sx(px), sy(py)); else ctx.moveTo(sx(px), sy(py));
      drawing = true;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const { x, y, color = ink, radius = 4 } of markers) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(sx(x), sy(y), radius, 0, 2 * Math.PI); ctx.fill();
  }
  ctx.restore();
  return { sx, sy };
}

// Wire a canvas experiment: reveal it, redraw on input and on size or theme
// changes, and return the redraw function. `draw(view, values)` receives the
// prepared canvas and the numeric value of every input and select by id.
export function canvasExperiment(lab, draw) {
  const canvas = lab.querySelector("canvas");
  const controls = [...lab.querySelectorAll("input, select")];
  const redraw = () => {
    const values = Object.fromEntries(controls.map(control =>
      [control.id, control.type === "checkbox" ? control.checked : Number(control.value)]));
    for (const control of controls) {
      const output = lab.querySelector(`output[for="${control.id}"]`);
      if (output) output.value = control.type === "range" ? Number(control.value).toFixed(control.dataset.digits ?? 2) : control.value;
    }
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const status = draw(prepareCanvas(canvas, lab), values);
    if (typeof status === "string") lab.querySelector('[role="status"]').textContent = status;
  };
  lab.hidden = false;
  lab.addEventListener("input", redraw);
  const reset = lab.querySelector("button[type=reset], button[data-reset]");
  if (reset) reset.addEventListener("click", () => { resetInputs(controls); redraw(); });
  redrawOnChange(redraw, canvas);
  redraw();
  return redraw;
}
