import { exactWidth, firstUpdatePath, firstUpdateTransmission, gaussianQuantile, packetTransmission, quantile, solveBarrier, widthBenchmark } from "./benchmark-models.mjs";
import { canvasExperiment, lineChart } from "./lab.mjs";

const period = 2 * Math.PI;

canvasExperiment(document.getElementById("width-lab"), (view, values) => {
  const kind = values["width-method"] === 1 ? "A1" : "A2";
  const w = values["width-initial"];
  const result = widthBenchmark({ kind, w, T: period, window: values["width-window"], iterations: values["width-iterations"] });
  const exact = Array.from({ length: 315 }, (_, i) => [i * 0.02, exactWidth(i * 0.02, w)]);
  const top = Math.max(1.2, 1 / w ** 2) * 1.1;
  lineChart(view, {
    x: [0, period], y: [0, top],
    xTicks: [[0, "0"], [Math.PI, "π"], [period, "2π"]],
    yTicks: [[0, "0"], [1, "1"], [top / 1.1, (top / 1.1).toFixed(2)]],
    curves: [{ points: exact, color: view.ink },
      { points: result.times.map((t, j) => [t, result.widths[j]]), color: view.accent, dashed: true, width: 3 }],
  });
  const windows = result.windows.length;
  if (result.failed) {
    return `${kind} stopped in window ${result.failed.window} at update ${result.failed.iteration}: the trial width reached zero, so the trial flow focused and the next update is undefined. Reached time ${result.reached.toFixed(2)} of ${period.toFixed(2)}. Shorten the window.`;
  }
  return `${kind} completed ${windows} window${windows === 1 ? "" : "s"}. Largest width error over the period ${result.error.toExponential(2)}. First-window errors by update: ${result.windows[0].errors.map(e => e.toExponential(1)).join(", ")}.`;
});

const solutions = new Map();
function barrierData(V0) {
  if (!solutions.has(V0)) {
    const parameters = { x0: -7, p0: 2, w: 1.5, V0, T: 9 };
    const solution = solveBarrier(parameters);
    const guided = u => solution.frames.map(frame => [frame.t, quantile(frame, solution.xs, u)]);
    solutions.set(V0, {
      parameters, solution, guided,
      family: [0.1, 0.3, 0.5, 0.7, 0.9].map(guided),
      eckart: packetTransmission(parameters),
      firstUpdate: firstUpdateTransmission(parameters),
    });
  }
  return solutions.get(V0);
}

canvasExperiment(document.getElementById("barrier-lab"), (view, values) => {
  const data = barrierData(values["barrier-height"]);
  const u = values["barrier-quantile"];
  const { parameters } = data;
  const start = gaussianQuantile(u, parameters.x0, parameters.w);
  const update = firstUpdatePath(parameters, start);
  const guided = data.guided(u);
  lineChart(view, {
    x: [0, parameters.T], y: [-28, 18],
    xTicks: [[0, "0"], [3, "3"], [6, "6"], [9, "9"]],
    yTicks: [[-20, "−20"], [-10, "−10"], [0, "0"], [10, "10"]],
    curves: [...data.family.map(points => ({ points, color: view.rule, width: 1.5 })),
      { points: update.map((x, i) => [parameters.T * i / (update.length - 1), x]), color: view.ink, dashed: true },
      { points: guided, color: view.accent, width: 3 }],
  });
  const side = x => x > 0 ? "transmitted" : "reflected";
  return `Transmitted probability: grid wave ${(100 * data.solution.transmitted).toFixed(1)}%, momentum average of the exact Eckart formula ${(100 * data.eckart).toFixed(1)}%, first A2 update ${(100 * data.firstUpdate).toFixed(1)}%. The selected point starts at ${start.toFixed(2)}. Guided by the wave it ends ${side(guided.at(-1)[1])} at ${guided.at(-1)[1].toFixed(2)}; the first update ends ${side(update.at(-1))} at ${update.at(-1).toFixed(2)}.`;
});
