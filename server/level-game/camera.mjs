export const orbitPosition = (target, yaw, pitch, distance) => ({
  x: target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
  y: Math.max(.3, target.y + Math.sin(pitch) * distance),
  z: target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
});
