import { traceTrapped, trackedRole, trappedChannels } from "./identity-models.mjs";
import { canvasExperiment, lineChart } from "./lab.mjs";

const period = 2 * Math.PI, steps = 2000;
let cache = {};

canvasExperiment(document.getElementById("recombination-lab"), (view, values) => {
  const displacement = values["recombine-jiggle"], massB = values["recombine-mass"], time = values["recombine-time"];
  const key = `${displacement}/${massB}`;
  if (cache.key !== key) {
    const channels = trappedChannels(massB);
    cache = { key, channels, frames: traceTrapped([[displacement, -0.45], [0, 0.45]], { channels, steps }) };
  }
  const { frames, channels } = cache;
  const at = t => frames[Math.round(t / period * steps)];
  const shown = frames.filter(frame => frame.time <= time + 1e-9);
  const center = channel => frames.filter((_, i) => i % 10 === 0).map(f => [f.time, channel.speed * Math.sin(f.time)]);
  const now = at(time);
  lineChart(view, {
    x: [0, period], y: [-3, 3],
    xTicks: [[0, "0"], [Math.PI / 2, "π/2"], [Math.PI, "π"], [1.5 * Math.PI, "3π/2"], [period, "2π"]],
    yTicks: [[-2, "−2"], [0, "0"], [2, "2"]],
    curves: [{ points: center(channels[0]), color: view.accent, dashed: true, width: 1.5 },
      { points: center(channels[1]), color: view.ink, dashed: true, width: 1.5 },
      { points: shown.map(f => [f.time, f.x[0]]), color: view.accent, width: 3 },
      { points: shown.map(f => [f.time, f.x[1]]), color: view.ink, width: 3 }],
    markers: [{ x: time, y: now.x[0], color: view.accent, radius: 5 }, { x: time, y: now.x[1], color: view.ink, radius: 5 }],
    cursor: time,
  });
  const name = role => role === null ? "no dominant role" : `${role}-like`;
  const first = trackedRole(at(Math.PI / 2).weight), second = trackedRole(at(1.5 * Math.PI).weight);
  const verdict = first === null || second === null ? "At least one separation leaves no dominant assignment."
    : first === second ? "The tracked point keeps its role through the recombination."
      : "The tracked point changes role at the recombination, while the packets pass through each other.";
  return `Now: tracked x ${now.x[0].toFixed(3)}, A weight ${(100 * now.weight).toFixed(2)}%. First separation (t = π/2): ${name(first)}. Second separation (t = 3π/2): ${name(second)}. ${verdict} Return error at half a period ${Math.abs(at(Math.PI).x[0] - displacement).toExponential(1)}.`;
});
