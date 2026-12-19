import * as THREE from './three.module.js';

/** Kid Goku: soles at Y=0, local forward -Z. Animation time is in seconds. */
export function createAvatar() {
  const group = new THREE.Group();
  group.name = 'Kid Goku';
  const body = new THREE.Group();
  group.add(body);

  const material = (color) => new THREE.MeshStandardMaterial({
    color, roughness: 0.9, metalness: 0, flatShading: true,
  });
  const blue = material(0x17376c);
  const blueLight = material(0x2c5993);
  const blueDark = material(0x10223d);
  const skin = material(0xf6c494);
  const skinShade = material(0xdfaa7d);
  const cheek = material(0xedb081);
  const black = material(0x0b101a);
  const hairShine = material(0x171e2a);
  const white = material(0xfff5df);
  const red = material(0xc73131);
  const redLight = material(0xef5144);
  const sheath = material(0x811e24);
  const strap = material(0xc29b67);
  const brown = material(0x805034);
  const tailTip = material(0x69412e);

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
  function rounded(parent, mat, dimensions, position, segments = 12) {
    const part = mesh(new THREE.SphereGeometry(1, segments, 10), mat, parent, ...position);
    part.scale.set(...dimensions);
    return part;
  }
  function pivot(parent, x, y, z = 0) {
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    parent.add(joint);
    return joint;
  }
  function plate(parent, mat, points, z, depth = 0.014) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    shape.closePath();
    return mesh(new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: false, steps: 1,
    }), mat, parent, 0, 0, z);
  }
  function rod(parent, mat, from, to, radius = 0.02, segments = 8) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const part = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), mat, parent);
    part.position.copy(start.add(end).multiplyScalar(0.5));
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return part;
  }
  function curve(parent, mat, points, radius, tubularSegments = 20) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(path, tubularSegments, radius, 7, false), mat, parent);
  }

  // A short, loose sleeveless gi: narrow shoulders and an oversized child's head.
  const torso = pivot(body, 0, 0.60);
  plate(torso, blue, [
    [-0.20, 0], [0.20, 0], [0.215, 0.22], [0.18, 0.29],
    [0.10, 0.31], [-0.10, 0.31], [-0.18, 0.29], [-0.215, 0.22],
  ], -0.135, 0.27);
  plate(torso, skin, [[-0.106, 0.314], [0.106, 0.314], [0, 0.113]], -0.15);
  box(torso, blueLight, [0.032, 0.23, 0.022], [-0.063, 0.21, -0.164], [0, 0, -0.47]);
  box(torso, blueLight, [0.032, 0.23, 0.022], [0.063, 0.21, -0.164], [0, 0, 0.47]);
  box(torso, blueLight, [0.018, 0.20, 0.012], [-0.171, 0.13, -0.145], [0, 0, -0.08]);
  box(torso, blueLight, [0.018, 0.20, 0.012], [0.171, 0.13, -0.145], [0, 0, 0.08]);
  box(body, blue, [0.405, 0.16, 0.28], [0, 0.515, 0]);
  box(body, white, [0.423, 0.071, 0.303], [0, 0.600, 0]);
  rounded(body, white, [0.055, 0.052, 0.038], [0.045, 0.596, -0.175], 8);
  const beltTail = box(body, white, [0.063, 0.20, 0.021], [0.038, 0.478, -0.17], [0, 0, -0.16]);
  const beltTail2 = box(body, white, [0.055, 0.16, 0.021], [0.107, 0.501, -0.16], [0, 0, 0.30]);
  box(body, skin, [0.12, 0.10, 0.13], [0, 0.927, 0]);

  // The red Power Pole and its darker sheath are angled across his small back.
  const equipment = pivot(torso, 0, 0, 0);
  rod(equipment, red, [-0.34, -0.17, 0.205], [0.37, 0.54, 0.205], 0.026);
  rod(equipment, sheath, [-0.33, -0.16, 0.205], [0.235, 0.405, 0.205], 0.035);
  rod(equipment, redLight, [0.23, 0.40, 0.205], [0.267, 0.437, 0.205], 0.041);
  rod(equipment, white, [0.347, 0.517, 0.205], [0.366, 0.536, 0.205], 0.028);
  rod(equipment, strap, [-0.16, 0.285, 0.156], [0.16, 0.015, 0.156], 0.022, 4);
  rod(torso, strap, [0.158, 0.281, -0.157], [-0.155, 0.020, -0.157], 0.018, 4);
  box(torso, white, [0.042, 0.038, 0.015], [-0.08, 0.083, -0.183], [0, 0, -0.78]);

  const head = pivot(torso, 0, 0.49, -0.005);
  rounded(head, skin, [0.245, 0.230, 0.201], [0, 0, 0], 16);
  rounded(head, skin, [0.215, 0.135, 0.184], [0, -0.098, -0.012], 12);
  for (const side of [-1, 1]) {
    rounded(head, skin, [0.057, 0.078, 0.048], [side * 0.252, -0.015, 0.004], 10);
    rounded(head, skinShade, [0.026, 0.043, 0.009], [side * 0.268, -0.015, -0.035], 10);
    // Wide white eyes and slim black pupils match his early anime expression.
    rounded(head, white, [0.075, 0.087, 0.019], [side * 0.096, 0.025, -0.188], 16);
    rounded(head, black, [0.024, 0.055, 0.012], [side * 0.084, 0.021, -0.207], 16);
    rounded(head, white, [0.005, 0.008, 0.005], [side * 0.084 - 0.006, 0.040, -0.219], 10);
    curve(head, black, [
      [side * 0.151, 0.130, -0.167], [side * 0.105, 0.145, -0.182],
      [side * 0.062, 0.137, -0.186],
    ], 0.008, 8);
    rounded(head, cheek, [0.035, 0.015, 0.009], [side * 0.155, -0.078, -0.169], 10);
  }
  rounded(head, skinShade, [0.024, 0.021, 0.031], [0, -0.059, -0.199], 10);
  // A small curved, friendly smile, with a sliver of teeth.
  const smile = new THREE.Shape();
  smile.moveTo(-0.064, -0.111);
  smile.quadraticCurveTo(0, -0.134, 0.064, -0.111);
  smile.quadraticCurveTo(0, -0.190, -0.064, -0.111);
  mesh(new THREE.ExtrudeGeometry(smile, {depth: 0.009, bevelEnabled: false, curveSegments: 8}), black, head, 0, 0, -0.184);
  curve(head, white, [[-0.045, -0.123, -0.189], [0, -0.133, -0.193], [0.045, -0.123, -0.189]], 0.009, 12);

  // Broad swept locks make the early Dragon Ball silhouette asymmetrical, not a crown.
  rounded(head, black, [0.253, 0.165, 0.213], [0, 0.137, 0.020], 12);
  rounded(head, black, [0.23, 0.16, 0.11], [0, 0.06, 0.13], 10);
  function lock(points, z = -0.12, depth = 0.26, mat = black) {
    return plate(head, mat, points, z, depth);
  }
  lock([[-0.12, 0.17], [-0.25, 0.18], [-0.435, 0.265], [-0.31, 0.284], [-0.15, 0.258]], -0.085, 0.25);
  lock([[-0.13, 0.22], [-0.29, 0.27], [-0.405, 0.398], [-0.24, 0.355], [-0.075, 0.30]], -0.07, 0.25);
  lock([[-0.07, 0.25], [-0.19, 0.32], [-0.17, 0.445], [-0.065, 0.383], [0.065, 0.28]], -0.055, 0.25);
  lock([[0.03, 0.25], [0.105, 0.37], [0.282, 0.402], [0.235, 0.30], [0.14, 0.20]], -0.02, 0.25);
  lock([[0.15, 0.22], [0.25, 0.28], [0.405, 0.27], [0.335, 0.19], [0.20, 0.12]], -0.02, 0.22);
  lock([[0.18, 0.13], [0.29, 0.18], [0.37, 0.12], [0.285, 0.075], [0.19, 0.04]], 0.025, 0.20);
  lock([[-0.16, 0.18], [-0.26, 0.14], [-0.30, 0.055], [-0.215, 0.07], [-0.15, 0.12]], -0.10, 0.20);
  // Three forehead locks leave his eyebrows and wide eyes uncovered.
  lock([[-0.19, 0.20], [-0.04, 0.235], [-0.112, 0.104]], -0.199, 0.075);
  lock([[-0.065, 0.237], [0.10, 0.23], [0.025, 0.118]], -0.207, 0.085);
  lock([[0.085, 0.235], [0.20, 0.19], [0.176, 0.095]], -0.185, 0.075);
  lock([[-0.22, 0.283], [-0.32, 0.352], [-0.15, 0.30]], -0.133, 0.013, hairShine);

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side * 0.25, 0.245);
    rounded(arm, skin, [0.079, 0.115, 0.082], [side * 0.006, -0.074, 0], 10);
    const elbow = pivot(arm, 0, -0.17);
    rounded(elbow, skin, [0.071, 0.10, 0.075], [0, -0.055, -0.004], 10);
    box(elbow, red, [0.146, 0.065, 0.155], [0, -0.115, -0.005]);
    box(elbow, redLight, [0.149, 0.016, 0.158], [0, -0.094, -0.005]);
    rounded(elbow, skin, [0.080, 0.072, 0.080], [0, -0.185, -0.008], 10);
    rounded(elbow, skinShade, [0.028, 0.041, 0.039], [-side * 0.069, -0.168, -0.047], 8);
    arms.push({arm, elbow, side});

    const hip = pivot(body, side * 0.113, 0.465);
    rounded(hip, blue, [0.136, 0.153, 0.148], [side * 0.008, -0.105, 0], 10);
    box(hip, blueLight, [0.016, 0.17, 0.013], [side * 0.095, -0.105, -0.116], [0, 0, -side * 0.1]);
    const knee = pivot(hip, 0, -0.205);
    rounded(knee, blue, [0.112, 0.108, 0.127], [0, -0.040, 0], 10);
    box(knee, blueLight, [0.19, 0.034, 0.20], [0, -0.105, 0]);
    box(knee, skin, [0.122, 0.053, 0.13], [0, -0.14, 0]);
    rounded(knee, blueDark, [0.115, 0.061, 0.158], [0, -0.195, -0.029], 12);
    box(knee, red, [0.218, 0.033, 0.278], [0, -0.225, -0.024]);
    box(knee, white, [0.22, 0.018, 0.282], [0, -0.251, -0.025]);
    box(knee, white, [0.17, 0.024, 0.018], [0, -0.187, -0.173]);
    legs.push({hip, knee, side});
  }

  // The tail emerges from the lower back, then curls around into a readable silhouette.
  const tail = pivot(body, 0, 0.505, 0.15);
  curve(tail, brown, [
    [0, 0, 0], [0.07, -0.035, 0.17], [0.24, -0.055, 0.30],
    [0.40, 0.015, 0.34], [0.46, 0.17, 0.30], [0.40, 0.27, 0.26],
    [0.32, 0.25, 0.25],
  ], 0.032, 28);
  rounded(tail, tailTip, [0.037, 0.038, 0.037], [0.32, 0.25, 0.25], 10);

  let previousTime;
  let phase = 0;
  let motion = 0;
  let airborne = 0;
  function update({time = 0, speed = 0, grounded = true, sprinting = false, verticalVelocity = 0} = {}) {
    // Guard the public animation boundary so a transient controller value cannot poison transforms.
    time = Number.isFinite(time) ? time : (previousTime ?? 0);
    speed = Number.isFinite(speed) ? Math.abs(speed) : 0;
    verticalVelocity = Number.isFinite(verticalVelocity) ? verticalVelocity : 0;
    const dt = previousTime === undefined ? 1 / 60 : THREE.MathUtils.clamp(time - previousTime, 0, 0.05);
    previousTime = time;
    const blend = 1 - Math.exp(-dt * 12);
    motion += (THREE.MathUtils.clamp(speed / 4.3, 0, 1) - motion) * blend;
    airborne += ((grounded ? 0 : 1) - airborne) * blend;
    phase += dt * (6 + Math.min(speed, 10) * 1.65);
    const stride = motion * (sprinting ? 0.83 : 0.60) * (1 - airborne);
    const breath = Math.sin(time * 2.4);
    body.position.y = Math.abs(Math.cos(phase)) * motion * 0.025 * (1 - airborne);
    torso.position.y = 0.60 + breath * 0.003;
    torso.rotation.x = -motion * (sprinting ? 0.12 : 0.055) - airborne * 0.035;
    torso.rotation.y = Math.sin(phase) * motion * 0.055 * (1 - airborne);
    torso.rotation.z = Math.cos(phase) * motion * 0.022 * (1 - airborne);
    head.rotation.y = -torso.rotation.y * 0.55;
    head.rotation.x = -torso.rotation.x * 0.55 + breath * 0.01;
    beltTail.rotation.x = -motion * 0.25 + Math.sin(phase * 2) * motion * 0.12;
    beltTail2.rotation.x = -motion * 0.18 + Math.sin(phase * 2 + 0.8) * motion * 0.09;
    tail.rotation.y = Math.sin(time * 2.1) * 0.16 + Math.sin(phase) * motion * 0.10;
    tail.rotation.x = Math.sin(time * 2.1 + 0.8) * 0.06 - airborne * 0.16;
    tail.rotation.z = Math.sin(time * 1.7) * 0.045;
    for (const {hip, knee, side} of legs) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      hip.rotation.x = Math.sin(cycle) * stride + airborne * (side === -1 ? 0.33 : -0.20);
      hip.rotation.z = -side * airborne * 0.045;
      knee.rotation.x = -Math.max(0, Math.cos(cycle)) * motion * (sprinting ? 0.95 : 0.65) * (1 - airborne)
        - airborne * (side === -1 ? 0.65 : 0.36);
    }
    for (const {arm, elbow, side} of arms) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      arm.rotation.x = -Math.sin(cycle) * stride * 0.85 - airborne * 0.32;
      arm.rotation.z = side * (0.09 + breath * 0.009 + airborne * 0.16);
      elbow.rotation.x = -0.12 - motion * (sprinting ? 0.72 : 0.30)
        - airborne * (verticalVelocity > 0 ? 0.55 : 0.25);
    }
  }
  update();
  return {group, update, eyeHeight: 1.115, focusHeight: 0.91};
}
