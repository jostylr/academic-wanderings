import { visibleFlux } from "./collision-model.mjs";
import { mirrorOutputs, prepareCanvas, redrawOnChange } from "./lab.mjs";

const lab = document.querySelector("#collision-lab");
const energy = lab.querySelector("#energy");
const barrier = lab.querySelector("#barrier");
const mixing = lab.querySelector("#mixing");
const reading = lab.querySelector("#flux-reading");
const canvas = lab.querySelector("canvas");
const maxEnergy = Number(energy.max);

function draw() {
  mirrorOutputs(lab, [energy, barrier, mixing], input => input.valueAsNumber.toFixed(2));
  const selected = energy.valueAsNumber;
  const at = value => visibleFlux(value, barrier.valueAsNumber, mixing.valueAsNumber);
  const fraction = at(selected);
  const status = selected <= 1 ? "No propagating visible output." : "Visible channel open.";
  reading.textContent = `${status} Visible pair: ${(100 * fraction).toFixed(2)}%. Dark pair: ${(100 * (1 - fraction)).toFixed(2)}% of outgoing flux.`;

  const { ctx, width, height, ink, accent, rule } = prepareCanvas(canvas, lab);
  const x = value => 45 + (width - 63) * value / maxEnergy;
  const y = prob => 15 + (height - 45) * (1 - prob);
  ctx.font = "13px system-ui";
  ctx.fillStyle = ink;
  ctx.strokeStyle = rule;
  ctx.textAlign = "right";
  for (const prob of [0, 0.5, 1]) {
    ctx.fillText(`${100 * prob}%`, x(0) - 5, y(prob) + 4);
    ctx.beginPath();
    ctx.moveTo(x(0), y(prob));
    ctx.lineTo(x(maxEnergy), y(prob));
    ctx.stroke();
  }
  ctx.textAlign = "center";
  for (const tick of [0, 4, 8, 12, 16]) ctx.fillText(tick, x(tick), height - 6);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 800; i++) {
    const value = maxEnergy * i / 800;
    if (i === 0) ctx.moveTo(x(value), y(0));
    else ctx.lineTo(x(value), y(at(value)));
  }
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x(selected), y(fraction), 4, 0, 2 * Math.PI);
  ctx.fill();
}

lab.hidden = false;
lab.addEventListener("input", draw);
redrawOnChange(draw, lab);
draw();
