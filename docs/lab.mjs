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
