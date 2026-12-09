import { classicalPosition, guidedPosition } from "./trajectory-methods.mjs";
import { prepareCanvas, redrawOnChange } from "./lab.mjs";

const lab = document.getElementById("oscillator-plot");
const positionInput = lab.querySelector("#initial-position");
const canvas = lab.querySelector("canvas");
const plotHeight = 250;

function draw() {
  const start = positionInput.valueAsNumber;
  canvas.style.height = plotHeight + "px";
  const { ctx, width, height, ink, accent, rule } = prepareCanvas(canvas, lab, plotHeight);
  const left = 36;
  const right = width - 23;
  const top = 22;
  const bottom = height - 32;
  const x = t => left + t / (2 * Math.PI) * (right - left);
  const y = position => bottom - (position + 3) / 6 * (bottom - top);

  ctx.font = "13px system-ui";
  ctx.fillStyle = ink;
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.textAlign = "right";
  for (const position of [-3, -2, -1, 0, 1, 2, 3]) {
    ctx.fillText(String(position), left - 8, y(position) + 4);
    ctx.beginPath();
    ctx.moveTo(left, y(position));
    ctx.lineTo(right, y(position));
    ctx.stroke();
  }
  ctx.textAlign = "center";
  for (const [time, label] of [[0, "0"], [Math.PI, "π"], [2 * Math.PI, "2π"]]) {
    ctx.fillText(label, x(time), bottom + 18);
  }
  ctx.textAlign = "left";
  ctx.fillText("Position", left, top - 7);
  ctx.textAlign = "right";
  ctx.fillText("Time", right, height - 1);

  function plot(positionAt, color, dash) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const t = 2 * Math.PI * i / 240;
      if (i === 0) ctx.moveTo(x(t), y(positionAt(t)));
      else ctx.lineTo(x(t), y(positionAt(t)));
    }
    ctx.stroke();
  }

  plot(t => guidedPosition(start, t), accent, []);
  plot(t => classicalPosition(start, t), ink, [6, 5]);
  ctx.setLineDash([]);
  lab.querySelector("#position-value").value = start.toFixed(1);
  lab.querySelector("#half-period").textContent =
    "At half a period the guided position is " + guidedPosition(start, Math.PI).toFixed(1) +
    " and the classical position is " + classicalPosition(start, Math.PI).toFixed(1) + ".";
}

lab.hidden = false;
positionInput.addEventListener("input", draw);
redrawOnChange(draw, lab);
draw();
