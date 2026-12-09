import { torusGeometry } from "./geometry-models.mjs";
import { canvasExperiment, fixed, lineChart } from "./lab.mjs";

const format = fixed(4);

canvasExperiment(document.getElementById("geometric-lab"), (view, values) => {
  const major = values["geometric-major"], w = values["geometric-angle"] * Math.PI / 180;
  const curve = Array.from({ length: 181 }, (_, i) => [i, torusGeometry(i * Math.PI / 180, major).potential]);
  const state = torusGeometry(w, major);
  const deepest = torusGeometry(Math.PI, major).potential;
  const low = -Math.ceil(-deepest * 10) / 10;
  lineChart(view, {
    x: [0, 180], y: [low, 0.02],
    xTicks: [[0, "0°"], [90, "90°"], [180, "180°"]],
    yTicks: [[0, "0"], [low / 2, (low / 2).toFixed(2)], [low, low.toFixed(1)]],
    curves: [{ points: curve, color: view.accent, width: 3 }],
    markers: [{ x: values["geometric-angle"], y: state.potential, color: view.ink, radius: 5 }],
    cursor: values["geometric-angle"],
  });
  return `Principal curvatures ${format(state.k1)} and ${format(state.k2)}. Mean curvature ${format(state.mean)}, Gaussian curvature ${format(state.gauss)}. Geometric potential ${format(state.potential)} in units ħ²/(M r²). Outside equator ${format(torusGeometry(0, major).potential)}, inside equator ${format(deepest)}.`;
});
