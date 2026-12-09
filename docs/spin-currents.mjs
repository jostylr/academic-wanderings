import { spinGaussianPaths } from "./quantum-models.mjs";
import { canvasExperiment, lineChart } from "./lab.mjs";

canvasExperiment(document.getElementById("spin-current-lab"), (view, values) => {
  const released = values["current-released"], time = values["current-time"], radius = values["current-radius"];
  const start = [radius, 0];
  const samples = Array.from({ length: 241 }, (_, i) => spinGaussianPaths(start, time * i / 240, released));
  const now = samples.at(-1);
  const reach = Math.max(2.4, 1.15 * radius * now.spread);
  const aspect = (view.width - 60) / (view.height - 38);
  lineChart(view, {
    x: [-reach * aspect, reach * aspect], y: [-reach, reach],
    xTicks: [[-reach, (-reach).toFixed(1)], [0, "0"], [reach, reach.toFixed(1)]],
    yTicks: [[-reach, (-reach).toFixed(1)], [0, "0"], [reach, reach.toFixed(1)]],
    curves: [
      { points: Array.from({ length: 121 }, (_, i) => [now.spread * Math.cos(i * Math.PI / 60), now.spread * Math.sin(i * Math.PI / 60)]), color: view.rule, width: 1.5 },
      { points: samples.map(s => s.convective), color: view.ink, dashed: true },
      { points: samples.map(s => s.diracLimit), color: view.accent, width: 3 }],
    markers: [{ x: start[0], y: start[1], color: view.rule, radius: 5 },
      { x: now.convective[0], y: now.convective[1], color: view.ink },
      { x: now.diracLimit[0], y: now.diracLimit[1], color: view.accent, radius: 5 }],
  });
  const turn = now.angle / Math.PI;
  return `${released ? "Released packet" : "Trapped packet"} at time ${time.toFixed(2)}. Distance from the axis ${(radius * now.spread).toFixed(3)} under both currents. Convective current: no turning. Dirac-limit current: turned ${turn.toFixed(3)}π${released ? "; the turn can never exceed π/2" : ", one full turn every 2π"}.`;
});
