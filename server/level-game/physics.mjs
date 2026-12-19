const stepHeight = 0.26;
const overlapsXZ = (p, b) => p.x + p.radius > b.minX && p.x - p.radius < b.maxX && p.z + p.radius > b.minZ && p.z - p.radius < b.maxZ;
const positiveDimension = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;

export const createPlayer = ({ x = 0, y = 0, z = 18, height = 1.8, radius = 0.36 } = {}) => ({
  x, y, z, height: positiveDimension(height, 1.8), radius: positiveDimension(radius, 0.36),
  vy: 0, grounded: y === 0, speed: 0, jumpHeld: false,
});

export const stepPlayer = (p, input, colliders, elapsed) => {
  const dt = Math.min(Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0, 0.05);
  if (!dt) return p;
  const { height, radius } = p;
  const startX = p.x, startZ = p.z;
  let dx = input.x || 0, dz = input.z || 0;
  const length = Math.hypot(dx, dz);
  if (length > 1) { dx /= length; dz /= length; }
  const speed = input.sprint ? 11.5 : 7;
  if (input.jump && !p.jumpHeld && p.grounded) { p.vy = 8.5; p.grounded = false; }
  p.jumpHeld = Boolean(input.jump);
  const count = Math.ceil(dt / (1 / 90));
  const h = dt / count;
  for (let i = 0; i < count; i++) {
    for (const [axis, direction] of [['x', dx], ['z', dz]]) {
      const distance = direction * speed * h;
      if (!distance) continue;
      p[axis] += distance;
      for (const b of colliders) {
        if (!overlapsXZ(p, b) || p.y + height <= b.minY + .001 || p.y >= b.maxY - .001) continue;
        if (p.grounded && b.maxY - p.y <= stepHeight) { p.y = b.maxY; continue; }
        p[axis] = distance > 0 ? (axis === 'x' ? b.minX : b.minZ) - radius : (axis === 'x' ? b.maxX : b.maxZ) + radius;
      }
    }
    const previousY = p.y;
    p.vy -= 22 * h;
    p.y += p.vy * h;
    let floor = 0;
    for (const b of colliders) {
      if (!overlapsXZ(p, b)) continue;
      if (p.vy <= 0 && previousY >= b.maxY - .001 && p.y <= b.maxY) floor = Math.max(floor, b.maxY);
      if (p.vy > 0 && previousY + height <= b.minY && p.y + height > b.minY) { p.y = b.minY - height; p.vy = 0; }
    }
    p.grounded = p.y <= floor;
    if (p.grounded) { p.y = floor; p.vy = 0; }
  }
  p.speed = Math.hypot(p.x - startX, p.z - startZ) / dt;
  return p;
};
