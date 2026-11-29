import test from "node:test";
import assert from "node:assert/strict";
import { iteratedCenter, spinOverlap } from "../docs/trajectory-methods.mjs";

test("oscillator centers obey the integral update and converge at half a period", () => {
  const t = Math.PI;
  const steps = 4000;
  const dt = t / steps;
  for (let n = 0; n < 6; n++) {
    // Integrate the previous iterate against (t-s) by the composite midpoint rule.
    let next = 1;
    for (let i = 0; i < steps; i++) {
      const s = (i + 0.5) * dt;
      next -= dt * (t - s) * iteratedCenter(s, n);
    }
    assert.ok(Math.abs(next - iteratedCenter(t, n + 1)) < 3e-7);
  }
  assert.equal(iteratedCenter(t, 0), 1);
  assert.ok(Math.abs(iteratedCenter(t, 10) + 1) < 1e-9);
});

test("spin coherence agrees with the position-space overlap of accelerated free packets", () => {
  for (const [t, force] of [[0, 2], [1, 0], [1, 1], [2, 0.6]]) {
    const spread = 1 + t ** 2;
    const shift = force * t ** 2 / 2;
    // The relative phase includes both the acceleration phase and free-packet chirp.
    const phaseSlope = 2 * force * t - 2 * t * shift / spread;
    let overlap = 0;
    const dx = 0.01;
    for (let i = -1600; i <= 1600; i++) {
      const x = i * dx;
      const product = Math.exp(-((x - shift) ** 2 + (x + shift) ** 2) / (2 * spread));
      overlap += dx * product * Math.cos(phaseSlope * x) / Math.sqrt(Math.PI * spread);
    }
    assert.ok(Math.abs(overlap - spinOverlap(t, force)) < 1e-10);
  }
});
