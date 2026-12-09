// Exact two-dimensional free Gaussian waves; units ℏ = 1.
export function packetAt(point, time, { mass, velocity, width }) {
  const tau = time / (2 * mass * width ** 2);
  const variance = width ** 2 * (1 + tau ** 2);
  const offset = point.map((x, i) => x - velocity[i] * time);
  const radius2 = offset.reduce((sum, x) => sum + x * x, 0);
  const logDensity = -Math.log(2 * Math.PI * variance) - radius2 / (2 * variance);
  const phase = mass * (velocity.reduce((sum, u, i) => sum + u * point[i], 0)
    - velocity.reduce((sum, u) => sum + u * u, 0) * time / 2)
    + tau * radius2 / (4 * variance) - Math.atan(tau);
  const amplitude = Math.exp(logDensity / 2);
  return {
    logDensity, variance,
    wave: [amplitude * Math.cos(phase), amplitude * Math.sin(phase)],
    velocity: velocity.map((u, i) => u + time * offset[i] / (4 * mass ** 2 * width ** 4 + time ** 2)),
  };
}

export function speciesPackets({ width = 0.7, speed = 2, massRatio = 4 } = {}) {
  return [{ mass: 1, width, velocity: [speed, 0] },
    { mass: massRatio, width, velocity: [-speed, 0] }];
}

export function identityState(points, time, options = {}) {
  const [a, b] = speciesPackets(options);
  const a0 = packetAt(points[0], time, a), a1 = packetAt(points[1], time, a);
  const b0 = packetAt(points[0], time, b), b1 = packetAt(points[1], time, b);
  const logAB = a0.logDensity + b1.logDensity;
  const logBA = b0.logDensity + a1.logDensity;
  // Stable normalization keeps the guiding law usable in Gaussian tails.
  const peak = Math.max(logAB, logBA);
  const ab = Math.exp(logAB - peak), ba = Math.exp(logBA - peak);
  const weight = ab / (ab + ba);
  const reverseWeight = ba / (ab + ba);
  return {
    weight, reverseWeight, logDensity: peak + Math.log(ab + ba),
    velocities: [a0.velocity.map((u, i) => weight * u + reverseWeight * b0.velocity[i]),
      b1.velocity.map((u, i) => weight * u + reverseWeight * a1.velocity[i])],
    branchVelocities: [[a0.velocity, b1.velocity], [b0.velocity, a1.velocity]],
  };
}

export function traceIdentity({ displacement = 0.04, duration = 3, step = 0.005, ...options } = {}) {
  const frames = [];
  let points = [[displacement, -0.45], [0, 0.45]];
  const count = Math.ceil(duration / step), h = duration / count;
  const shifted = (q, v, factor) => q.map((p, j) => p.map((x, i) => x + factor * v[j][i]));
  for (let k = 0; k <= count; k++) {
    const time = k * h;
    const state = identityState(points, time, options);
    frames.push({ time, points: points.map(p => [...p]), ...state });
    if (k === count) break;
    const k1 = state.velocities;
    const k2 = identityState(shifted(points, k1, h / 2), time + h / 2, options).velocities;
    const k3 = identityState(shifted(points, k2, h / 2), time + h / 2, options).velocities;
    const k4 = identityState(shifted(points, k3, h), time + h, options).velocities;
    points = points.map((p, j) => p.map((x, i) => x + h * (k1[j][i] + 2 * k2[j][i] + 2 * k3[j][i] + k4[j][i]) / 6));
  }
  return frames;
}

// ---- Two channels held in a trap, so separated packets return ----
// Coherent states of a two-dimensional oscillator with unit frequency (ℏ = 1).
// Channel s has mass m_s and is launched from the origin with velocity u_s e_x;
// its center is u_s sin(t) e_x and its guiding velocity is u_s cos(t) e_x everywhere.
export function trappedChannels(massB = 4, speed = 2) {
  return [{ mass: 1, speed }, { mass: massB, speed: -speed }];
}

export function trappedLogDensity([x, y], time, { mass, speed }) {
  return Math.log(mass / Math.PI) - mass * ((x - speed * Math.sin(time)) ** 2 + y ** 2);
}

export function trappedState(points, time, channels = trappedChannels()) {
  const [a, b] = channels;
  const logAB = trappedLogDensity(points[0], time, a) + trappedLogDensity(points[1], time, b);
  const logBA = trappedLogDensity(points[0], time, b) + trappedLogDensity(points[1], time, a);
  const peak = Math.max(logAB, logBA);
  const ab = Math.exp(logAB - peak), ba = Math.exp(logBA - peak);
  const weight = ab / (ab + ba);
  const uA = a.speed * Math.cos(time), uB = b.speed * Math.cos(time);
  return {
    weight, logDensity: peak + Math.log(ab + ba),
    // Only x-components move; each point averages the two channel velocities.
    velocities: [weight * uA + (1 - weight) * uB, weight * uB + (1 - weight) * uA],
  };
}

export function traceTrapped(points, { channels = trappedChannels(), duration = 2 * Math.PI, steps = 2000 } = {}) {
  const y = points.map(p => p[1]), h = duration / steps, frames = [];
  let x = points.map(p => p[0]);
  const at = (positions, time) => trappedState(positions.map((value, i) => [value, y[i]]), time, channels);
  for (let k = 0; k <= steps; k++) {
    const time = k * h, state = at(x, time);
    frames.push({ time, x: [...x], weight: state.weight });
    if (k === steps) break;
    const shift = (v, s) => x.map((value, i) => value + s * v[i]);
    const k1 = state.velocities, k2 = at(shift(k1, h / 2), time + h / 2).velocities;
    const k3 = at(shift(k2, h / 2), time + h / 2).velocities, k4 = at(shift(k3, h), time + h).velocities;
    x = x.map((value, i) => value + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6);
  }
  return frames;
}

// "A", "B", or null for the point listed first, using a 99% weight threshold.
export const trackedRole = weight => weight >= 0.99 ? "A" : weight <= 0.01 ? "B" : null;
