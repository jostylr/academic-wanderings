import test from "node:test";
import assert from "node:assert/strict";
import { complexText, fixed, resetInputs } from "../docs/lab.mjs";
import { classicalPosition, guidedPosition } from "../docs/trajectory-methods.mjs";

test("fixed-point text rounds normally and never prints a negative zero", () => {
  assert.equal(fixed(3)(1.23456), "1.235");
  assert.equal(fixed(3)(-0.0004), "0.000");
  assert.equal(fixed(3)(-0.0006), "-0.001");
  assert.equal(fixed(4)(-0), "0.0000");
  assert.equal(fixed(5)(-1e-12), "0.00000");
});

test("complex text chooses its sign from the rounded imaginary part", () => {
  assert.equal(complexText([0.3827, 0], 4), "0.3827 + 0.0000i");
  assert.equal(complexText([0, -1], 4), "0.0000 − 1.0000i");
  assert.equal(complexText([1, -0.00001], 4), "1.0000 + 0.0000i");
});

test("reset restores range values and checkbox state from the markup defaults", () => {
  const range = { value: "2", defaultValue: "0.5" };
  const box = { value: "on", defaultValue: "on", checked: false, defaultChecked: true };
  resetInputs([range, box]);
  assert.deepEqual([range.value, box.checked], ["0.5", true]);
});

test("guided oscillator points keep their offset while classical ones reflect", () => {
  for (const start of [-1, 0, 1.5, 3]) {
    assert.equal(guidedPosition(start, 0), start);
    assert.equal(classicalPosition(start, 0), start);
    assert.ok(Math.abs(guidedPosition(start, Math.PI) - (start - 2)) < 1e-15);
    assert.ok(Math.abs(classicalPosition(start, Math.PI) + start) < 1e-15);
    // Offset from the packet center cos(t) is constant in time.
    for (const t of [0.4, 2, 5]) assert.ok(Math.abs(guidedPosition(start, t) - Math.cos(t) - (start - 1)) < 1e-15);
  }
});
