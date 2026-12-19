import * as THREE from './three.module.js';

/** A small, fully modeled fighter. Local forward is -Z; the origin is at the soles. */
export function createAvatar() {
  const group = new THREE.Group();
  group.name = 'Anime fighter';
  const body = new THREE.Group();
  body.scale.set(0.94, 0.86, 0.94);
  group.add(body);

  const material = (color, roughness = 0.86) => new THREE.MeshStandardMaterial({
    color, roughness, metalness: 0, flatShading: true,
  });
  const orange = material(0xf77c24);
  const orangeLight = material(0xff9638);
  const orangeDark = material(0xc45219);
  const blue = material(0x164b99);
  const blueLight = material(0x2268b2);
  const blueDark = material(0x142d60);
  const skin = material(0xf3bc86);
  const skinShade = material(0xd79561);
  const hair = material(0x141a25);
  const hairLight = material(0x252c3b);
  const dark = material(0x171e2b);
  const white = material(0xfff7e8);
  const sole = material(0xe6ba79);

  function mesh(geometry, mat, parent, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, mat);
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  function box(parent, mat, dimensions, position, rotation) {
    const part = mesh(new THREE.BoxGeometry(...dimensions), mat, parent, ...position);
    if (rotation) part.rotation.set(...rotation);
    return part;
  }
  function pivot(parent, x, y, z = 0) {
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    parent.add(joint);
    return joint;
  }
  function plate(parent, mat, points, z) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.014, bevelEnabled: false, steps: 1,
    });
    return mesh(geometry, mat, parent, 0, 0, z);
  }

  // Broad shoulders, a narrow waist, and folded fabric keep the silhouette readable.
  const torso = pivot(body, 0, 0.97);
  plate(torso, orange, [
    [-0.205, 0], [0.205, 0], [0.285, 0.30], [0.26, 0.39],
    [0.16, 0.43], [-0.16, 0.43], [-0.26, 0.39], [-0.285, 0.30],
  ], -0.165).scale.z = 23;
  // The extruded torso spans -0.165 to +0.157, while its chest panels sit in front.
  plate(torso, blue, [[-0.15, 0.427], [0.15, 0.427], [0, 0.16]], -0.184);
  box(torso, orangeLight, [0.058, 0.34, 0.026], [-0.104, 0.267, -0.195], [0, 0, -0.40]);
  box(torso, orangeLight, [0.058, 0.34, 0.026], [0.104, 0.267, -0.195], [0, 0, 0.40]);
  box(torso, orangeDark, [0.018, 0.20, 0.014], [-0.18, 0.12, -0.173], [0, 0, -0.18]);
  box(torso, orangeDark, [0.018, 0.18, 0.014], [0.16, 0.11, -0.173], [0, 0, 0.21]);
  box(body, orange, [0.45, 0.20, 0.30], [0, 0.89, 0]);
  box(body, blue, [0.47, 0.095, 0.335], [0, 0.976, 0]);
  box(body, blueLight, [0.10, 0.10, 0.045], [0.035, 0.97, -0.19], [0, 0, -0.14]);
  const beltTail = box(body, blue, [0.075, 0.25, 0.035], [0.055, 0.82, -0.19], [0, 0, -0.16]);
  const beltTail2 = box(body, blueDark, [0.065, 0.20, 0.035], [0.14, 0.84, -0.175], [0, 0, 0.28]);

  // An original geometric crest on the back of the gi.
  mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.018, 12), blueDark, torso, 0, 0.27, 0.17)
    .rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.019, 12), white, torso, 0, 0.27, 0.181)
    .rotation.x = Math.PI / 2;
  box(torso, dark, [0.025, 0.12, 0.012], [0, 0.27, 0.197]);
  box(torso, dark, [0.11, 0.025, 0.012], [0, 0.29, 0.198]);
  box(torso, dark, [0.075, 0.024, 0.012], [0, 0.245, 0.198], [0, 0, -0.5]);

  const head = pivot(torso, 0, 0.48, 0);
  box(head, skinShade, [0.16, 0.11, 0.17], [0, -0.015, 0]);
  box(head, skin, [0.36, 0.34, 0.30], [0, 0.17, -0.008]);
  box(head, skin, [0.29, 0.10, 0.275], [0, -0.025, -0.012]);
  box(head, skinShade, [0.065, 0.115, 0.09], [-0.196, 0.12, 0]);
  box(head, skinShade, [0.065, 0.115, 0.09], [0.196, 0.12, 0]);
  box(head, skin, [0.035, 0.07, 0.10], [0, 0.10, -0.18]);
  for (const side of [-1, 1]) {
    box(head, white, [0.112, 0.047, 0.018], [side * 0.087, 0.20, -0.166], [0, 0, side * 0.10]);
    box(head, dark, [0.032, 0.041, 0.012], [side * 0.068, 0.198, -0.18]);
    box(head, hair, [0.125, 0.025, 0.025], [side * 0.083, 0.244, -0.178], [0, 0, side * 0.20]);
    box(head, skinShade, [0.054, 0.012, 0.012], [side * 0.113, 0.101, -0.166], [0, 0, -side * 0.2]);
  }
  box(head, dark, [0.073, 0.012, 0.012], [0, 0.022, -0.157]);

  // Uneven swept locks keep Goku's silhouette broad instead of forming an upright crown.
  box(head, hair, [0.375, 0.125, 0.31], [0, 0.325, 0.005]);
  box(head, hair, [0.365, 0.20, 0.10], [0, 0.245, 0.13]);
  function lock(base, tip, width, mat = hair) {
    const start = new THREE.Vector3(...base);
    const end = new THREE.Vector3(...tip);
    const direction = end.clone().sub(start);
    const geometry = new THREE.ConeGeometry(width, direction.length(), 4, 1);
    const part = mesh(geometry, mat, head);
    part.position.copy(start.add(end).multiplyScalar(0.5));
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return part;
  }
  lock([-0.06, 0.34, 0.01], [-0.31, 0.53, 0.015], 0.14);
  lock([0.035, 0.36, 0.02], [-0.085, 0.63, 0.02], 0.14, hairLight);
  lock([-0.14, 0.32, 0.025], [-0.41, 0.35, 0.055], 0.135);
  lock([0.10, 0.34, 0.025], [0.29, 0.55, 0.055], 0.145);
  lock([-0.15, 0.28, 0.08], [-0.34, 0.25, 0.20], 0.125);
  lock([0.15, 0.28, 0.08], [0.39, 0.37, 0.22], 0.13);
  lock([-0.04, 0.34, 0.105], [-0.19, 0.47, 0.30], 0.135);
  lock([0.09, 0.32, 0.10], [0.25, 0.40, 0.29], 0.12);
  lock([-0.11, 0.30, -0.10], [-0.20, 0.25, -0.22], 0.10);
  lock([0.05, 0.32, -0.11], [-0.025, 0.245, -0.205], 0.10);
  lock([0.14, 0.31, -0.09], [0.18, 0.26, -0.22], 0.09);

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side * 0.32, 0.34);
    arm.rotation.z = side * 0.10;
    box(arm, orangeLight, [0.21, 0.16, 0.255], [side * 0.007, -0.025, 0]);
    box(arm, blue, [0.195, 0.075, 0.22], [0, -0.11, 0]);
    box(arm, skin, [0.175, 0.22, 0.185], [0, -0.205, 0]);
    box(arm, skinShade, [0.11, 0.028, 0.02], [0, -0.19, -0.10]);
    const elbow = pivot(arm, 0, -0.30);
    box(elbow, skin, [0.155, 0.205, 0.17], [0, -0.09, -0.008]);
    box(elbow, blue, [0.17, 0.095, 0.185], [0, -0.19, -0.008]);
    box(elbow, blueLight, [0.175, 0.025, 0.19], [0, -0.16, -0.008]);
    box(elbow, skin, [0.165, 0.135, 0.185], [0, -0.292, -0.012]);
    box(elbow, skinShade, [0.05, 0.075, 0.10], [-side * 0.088, -0.27, -0.06]);
    for (let finger = 0; finger < 3; finger += 1) {
      box(elbow, skinShade, [0.011, 0.045, 0.01], [(finger - 1) * 0.038, -0.305, -0.108]);
    }
    arms.push({ arm, elbow, side });

    const hip = pivot(body, side * 0.135, 0.86);
    box(hip, orange, [0.255, 0.33, 0.29], [side * 0.012, -0.165, 0]);
    box(hip, orangeLight, [0.025, 0.25, 0.016], [side * 0.09, -0.17, -0.152], [0, 0, -side * 0.08]);
    const knee = pivot(hip, 0, -0.355);
    box(knee, orange, [0.225, 0.17, 0.25], [0, -0.055, 0]);
    box(knee, orangeDark, [0.16, 0.022, 0.018], [0, -0.06, -0.133], [0, 0, side * 0.15]);
    box(knee, blue, [0.215, 0.285, 0.235], [0, -0.245, 0]);
    box(knee, blueLight, [0.225, 0.055, 0.245], [0, -0.125, 0]);
    box(knee, blueDark, [0.23, 0.135, 0.35], [0, -0.4225, -0.052]);
    box(knee, sole, [0.235, 0.025, 0.355], [0, -0.4925, -0.052]);
    box(knee, orangeLight, [0.035, 0.24, 0.014], [0, -0.258, -0.125]);
    box(knee, sole, [0.225, 0.025, 0.035], [0, -0.385, -0.19]);
    legs.push({ hip, knee, side });
  }

  let previousTime;
  let phase = 0;
  let motion = 0;
  let airborne = 0;
  function update({ time = 0, speed = 0, grounded = true, sprinting = false, verticalVelocity = 0 } = {}) {
    const dt = previousTime === undefined ? 1 / 60 : THREE.MathUtils.clamp(time - previousTime, 0, 0.05);
    previousTime = time;
    const blend = 1 - Math.exp(-dt * 12);
    motion += (THREE.MathUtils.clamp(Math.abs(speed) / 4.3, 0, 1) - motion) * blend;
    airborne += ((grounded ? 0 : 1) - airborne) * blend;
    phase += dt * (5.5 + Math.min(Math.abs(speed), 10) * 1.45);
    const stride = motion * (sprinting ? 0.88 : 0.63) * (1 - airborne);
    const breath = Math.sin(time * 2.5);
    body.position.y = Math.abs(Math.cos(phase)) * motion * 0.032 * (1 - airborne) + breath * 0.005;
    torso.rotation.x = -motion * (sprinting ? 0.13 : 0.065) - airborne * 0.04;
    torso.rotation.y = Math.sin(phase) * motion * 0.055 * (1 - airborne);
    torso.rotation.z = Math.cos(phase) * motion * 0.025 * (1 - airborne);
    head.rotation.y = -torso.rotation.y * 0.55;
    head.rotation.x = -torso.rotation.x * 0.45 + breath * 0.012;
    beltTail.rotation.x = -motion * 0.3 + Math.sin(phase * 2) * motion * 0.14;
    beltTail2.rotation.x = -motion * 0.2 + Math.sin(phase * 2 + 0.8) * motion * 0.10;
    for (const { hip, knee, side } of legs) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      hip.rotation.x = Math.sin(cycle) * stride + airborne * (side === -1 ? 0.32 : -0.22);
      hip.rotation.z = -side * (0.025 + airborne * 0.045);
      knee.rotation.x = -Math.max(0, Math.cos(cycle)) * motion * (sprinting ? 1.05 : 0.70) * (1 - airborne)
        - airborne * (side === -1 ? 0.68 : 0.38);
    }
    for (const { arm, elbow, side } of arms) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      arm.rotation.x = -Math.sin(cycle) * stride * 0.85 - airborne * 0.35;
      arm.rotation.z = side * (0.10 + breath * 0.009 + airborne * 0.16);
      elbow.rotation.x = -0.16 - motion * (sprinting ? 0.80 : 0.35)
        - airborne * (verticalVelocity > 0 ? 0.60 : 0.30);
    }
  }
  update();
  return { group, update };
}
