import { ringLevels, twistSlope } from "./ring-models.mjs";
import { canvasExperiment, fixed, lineChart } from "./lab.mjs";

const format = fixed(4);
let cache = {};

canvasExperiment(document.getElementById("ring-lab"), (view, values) => {
  const lambda = values["ring-strength"], alpha = values["ring-twist"];
  if (cache.lambda !== lambda) {
    const samples = Array.from({ length: 51 }, (_, i) => i / 50);
    const table = samples.map(a => ringLevels({ lambda, alpha: a, count: 4 }));
    cache = { lambda, curves: [0, 1, 2, 3].map(n => samples.map((a, i) => [a, table[i][n]])) };
  }
  const levels = ringLevels({ lambda, alpha, count: 4 });
  const low = Math.min(0, Math.floor(Math.min(...cache.curves[0].map(p => p[1])) - 0.5));
  lineChart(view, {
    x: [0, 1], y: [low, 5],
    xTicks: [[0, "0"], [0.5, "1/2"], [1, "1"]],
    yTicks: [[low, String(low)], [0, "0"], [1, "1"], [4, "4"]].filter((tick, i, all) => all.findIndex(other => other[0] === tick[0]) === i),
    curves: cache.curves.map(points => ({ points, color: view.accent })),
    markers: levels.map(energy => ({ x: alpha, y: energy, color: view.ink })),
    cursor: alpha,
  });
  const slope = twistSlope({ lambda, alpha });
  return `Lowest levels E = ${levels.map(format).join(", ")}. Free-ring values (n + α)² would be ${[0, -1, 1, -2].map(n => (n + alpha) ** 2).sort((a, b) => a - b).map(format).join(", ")}. Slope of the lowest level, dE/dα = ${format(slope)}; without the scatterer it is ${format(2 * (alpha <= 0.5 ? alpha : alpha - 1))}.`;
});
