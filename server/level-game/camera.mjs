export const orbitPosition = (target, yaw, pitch, distance) => ({
  x: target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
  y: Math.max(.3, target.y + Math.sin(pitch) * distance),
  z: target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
});

// Keep the target and striking limb visible once a stationary combo connects.
// This is a temporary orbit offset only. Movement, aim and hit tests keep yaw.
export function createPracticeView() {
  let weight = 0, remaining = 0;
  return {
    contact() { remaining = 1.35; },
    cancel() { remaining = 0; },
    update(dt, moving, firstPerson) {
      if (moving || firstPerson) remaining = 0;
      const active = remaining > 0;
      remaining = Math.max(0, remaining - dt);
      const rate = active ? 6 : moving ? 12 : 4;
      weight += ((active ? 1 : 0) - weight) * (1 - Math.exp(-rate * dt));
      if (firstPerson || weight < .0001) weight = 0;
      return weight;
    },
  };
}
