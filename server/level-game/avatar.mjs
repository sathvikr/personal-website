import * as THREE from './three.module.js';
import { ATTACK_POSE_FIELDS, createAttackPose, sampleAttackPose } from './attack-motion.mjs';

/** A small, fully modeled fighter. Local forward is -Z; the origin is at the soles. */
export function createAvatar() {
  const group = new THREE.Group();
  group.name = 'Anime fighter';
  const body = new THREE.Group();
  // Preserve the restored orange model's proportions at a child's world height.
  const kidScale = 0.707;
  body.scale.set(0.94 * kidScale, 0.86 * kidScale, 0.94 * kidScale);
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
  const tailBrown = material(0x855132);
  const poleRed = material(0xbd292b);
  const poleHighlight = material(0xf05a43);
  const strapBrown = material(0x805b3d);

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
  function rod(parent, mat, from, to, radius = 0.025) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const part = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 7), mat, parent);
    part.position.copy(start.add(end).multiplyScalar(0.5));
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return part;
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
    const hand = pivot(elbow, 0, -0.292, -0.012);
    hand.name = side === -1 ? 'Left fist' : 'Right fist';
    box(hand, skin, [0.165, 0.135, 0.185], [0, 0, 0]);
    box(hand, skinShade, [0.05, 0.075, 0.10], [-side * 0.088, .022, -.048]);
    for (let finger = 0; finger < 3; finger += 1) {
      box(hand, skinShade, [0.011, 0.045, 0.01], [(finger - 1) * 0.038, -.013, -.096]);
    }
    arms.push({ arm, elbow, hand, side, base: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()] });

    const hip = pivot(body, side * 0.135, 0.86);
    box(hip, orange, [0.255, 0.33, 0.29], [side * 0.012, -0.165, 0]);
    box(hip, orangeLight, [0.025, 0.25, 0.016], [side * 0.09, -0.17, -0.152], [0, 0, -side * 0.08]);
    const knee = pivot(hip, 0, -0.355);
    box(knee, orange, [0.225, 0.17, 0.25], [0, -0.055, 0]);
    box(knee, orangeDark, [0.16, 0.022, 0.018], [0, -0.06, -0.133], [0, 0, side * 0.15]);
    box(knee, blue, [0.215, 0.285, 0.235], [0, -0.245, 0]);
    box(knee, blueLight, [0.225, 0.055, 0.245], [0, -0.125, 0]);
    const ankle = pivot(knee, 0, -.385);
    ankle.name = side === -1 ? 'Left foot' : 'Right foot';
    box(ankle, blueDark, [0.23, 0.135, 0.35], [0, -.0375, -.052]);
    box(ankle, sole, [0.235, 0.025, 0.355], [0, -.1075, -.052]);
    box(knee, orangeLight, [0.035, 0.24, 0.014], [0, -0.258, -0.125]);
    box(ankle, sole, [0.225, 0.025, 0.035], [0, 0, -.19]);
    legs.push({ hip, knee, ankle, side, base: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()] });
  }

  const tail = pivot(body, 0, 0.91, 0.17);
  tail.name = 'Monkey tail';
  const tailPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, -0.06, 0.20),
    new THREE.Vector3(0.27, -0.10, 0.38), new THREE.Vector3(0.47, -0.04, 0.40),
    new THREE.Vector3(0.57, 0.12, 0.35), new THREE.Vector3(0.52, 0.28, 0.30),
    new THREE.Vector3(0.42, 0.30, 0.28),
  ]);
  mesh(new THREE.TubeGeometry(tailPath, 22, 0.038, 6, false), tailBrown, tail);
  mesh(new THREE.SphereGeometry(0.040, 7, 5), tailBrown, tail, 0.42, 0.30, 0.28);

  const backMount = pivot(torso, 0, 0.30, 0.245);
  backMount.rotation.z = -0.70;
  rod(torso, strapBrown, [-0.23, 0.41, 0.205], [0.23, 0.03, 0.205], 0.024);
  const pole = new THREE.Group();
  pole.name = 'Power Pole';
  mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 8), poleRed, pole, 0, 0.18, 0);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.045, 8), poleHighlight, pole, 0, 0.81, 0);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.045, 8), poleHighlight, pole, 0, -0.45, 0);
  mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 8), dark, pole, 0, 0, 0);
  const rightHand = arms.find(part => part.side === 1).hand;

  // Optional camera child: all coordinates are in camera space (forward is -Z).
  const firstPersonGroup = new THREE.Group();
  firstPersonGroup.name = 'First person hands';
  const firstPersonHands = [];
  for (const side of [-1, 1]) {
    const hand = pivot(firstPersonGroup, side * 0.20, -0.24, -0.43);
    box(hand, skin, [0.105, 0.115, 0.18], [0, 0, -0.055]);
    box(hand, blue, [0.115, 0.085, 0.11], [0, -0.025, 0.07]);
    box(hand, skin, [0.09, 0.14, 0.12], [0, -0.10, 0.10], [-0.30, 0, 0]);
    firstPersonHands.push({hand, side});
  }
  const firstPersonPole = pole.clone(true);
  firstPersonPole.name = 'First person Power Pole';
  firstPersonPole.scale.setScalar(0.62);
  firstPersonHands[1].hand.add(firstPersonPole);
  firstPersonPole.position.set(0, 0.02, -0.05);
  // A full articulated leg extends from below the camera frame, so a kick stays attached to the body.
  const firstPersonLegs = legs.map(({hip, side}) => {
    const root = hip.clone(true);
    root.name = side === -1 ? 'First person left kick' : 'First person right kick';
    root.position.set(side * .15, -.46, -.45);
    root.scale.setScalar(.67);
    root.quaternion.identity();
    const knee = root.children.find(part => part.isGroup);
    const ankle = knee.getObjectByName(side === -1 ? 'Left foot' : 'Right foot');
    firstPersonGroup.add(root);
    root.visible = false;
    return {root, knee, ankle, side};
  });
  firstPersonGroup.traverse(part => {
    if (part.isMesh) {
      part.castShadow = false;
      part.receiveShadow = false;
    }
  });
  const gadgets = [{id: 'power-pole', name: 'Power Pole', kind: 'pole'}];
  let equipped = null;
  function setGadget(id) {
    equipped = id === 'power-pole' ? id : null;
    (equipped ? rightHand : backMount).add(pole);
    pole.position.set(0, 0, 0);
    pole.rotation.set(0, 0, 0);
    firstPersonPole.visible = Boolean(equipped);
    return equipped;
  }
  setGadget(null);

  // Solve each limb from its end point, preserving the original mesh and joint lengths.
  // The elbow/knee plane is explicit, so bends never flip as a fist crosses the body.
  const down = new THREE.Vector3(0, -1, 0);
  const axis = new THREE.Vector3(), bend = new THREE.Vector3(), joint = new THREE.Vector3();
  const upperDirection = new THREE.Vector3(), lowerDirection = new THREE.Vector3();
  const upperRotation = new THREE.Quaternion(), lowerRotation = new THREE.Quaternion();
  const inverseRotation = new THREE.Quaternion(), desiredRotation = new THREE.Quaternion();
  const headingToTorso = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const endpoint = new THREE.Vector3(), hintVector = new THREE.Vector3();
  const footTarget = new THREE.Vector3(), handTarget = new THREE.Vector3();
  const staffDirection = new THREE.Vector3(), leftGrip = new THREE.Vector3();
  const bodyInverse = new THREE.Matrix4();
  function solveLimb(upper, lower, end, target, hint, upperLength, lowerLength, orientation) {
    axis.copy(target).sub(upper.position);
    const distance = THREE.MathUtils.clamp(axis.length(), .025, upperLength + lowerLength - .001);
    axis.normalize();
    bend.copy(hint).addScaledVector(axis, -hint.dot(axis));
    if (bend.lengthSq() < .0001) bend.set(1, 0, 0).addScaledVector(axis, -axis.x);
    bend.normalize();
    const along = (upperLength * upperLength - lowerLength * lowerLength + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
    joint.copy(upper.position).addScaledVector(axis, along).addScaledVector(bend, height);
    endpoint.copy(upper.position).addScaledVector(axis, distance);
    upperDirection.copy(joint).sub(upper.position).normalize();
    lowerDirection.copy(endpoint).sub(joint).normalize();
    upperRotation.setFromUnitVectors(down, upperDirection);
    lowerRotation.setFromUnitVectors(down, lowerDirection);
    upper.quaternion.copy(upperRotation);
    lower.quaternion.copy(upperRotation).invert().multiply(lowerRotation);
    // Keep shoes flat and turn fists independently at the wrist.
    end.quaternion.copy(lowerRotation).invert().multiply(orientation);
  }

  const pose = createAttackPose();
  const lastPose = createAttackPose();
  const entryPose = createAttackPose();
  let previousTime;
  let phase = 0, motion = 0, airborne = 0, stance = 0;
  let lastAttackTime = -Infinity, attackId = null;
  let oldTorsoYaw = 0, tailLag = 0;
  function update({ time = 0, speed = 0, grounded = true, sprinting = false, verticalVelocity = 0, attack = null } = {}) {
    time = Number.isFinite(time) ? time : (previousTime ?? 0);
    speed = Number.isFinite(speed) ? Math.abs(speed) : 0;
    verticalVelocity = Number.isFinite(verticalVelocity) ? verticalVelocity : 0;
    const dt = previousTime === undefined ? 1 / 60 : THREE.MathUtils.clamp(time - previousTime, 0, .05);
    previousTime = time;
    const blend = 1 - Math.exp(-dt * 12);
    motion += (THREE.MathUtils.clamp(speed / 4.3, 0, 1) - motion) * blend;
    airborne += ((grounded ? 0 : 1) - airborne) * blend;
    phase += dt * (5.5 + Math.min(speed, 10) * 1.45);
    const validAttack = attack && (attack.kind === 'punch' || attack.kind === 'pole');
    if (validAttack) lastAttackTime = time;
    const combatReady = validAttack || time - lastAttackTime < 1.4;
    stance += ((combatReady ? 1 : 0) - stance) * (1 - Math.exp(-dt * (combatReady ? 30 : 7)));
    const kind = equipped ? 'pole' : 'punch';
    const progress = validAttack ? THREE.MathUtils.clamp(Number.isFinite(attack.progress) ? attack.progress : 0, 0, 1) : NaN;
    sampleAttackPose(kind, validAttack ? attack.stage : 1, progress, pose);
    const currentId = validAttack ? (attack.id ?? `${attack.kind}-${attack.stage}`) : null;
    if (currentId !== attackId) {
      Object.assign(entryPose, lastPose);
      attackId = currentId;
    }
    // Early links inherit the exact in-flight pose, rather than dropping through guard.
    const entryWindow = attack?.chained ? .24 : .20;
    if (validAttack && progress < entryWindow) {
      const u = progress / entryWindow, entry = u * u * (3 - 2 * u);
      for (const name of ATTACK_POSE_FIELDS) {
        let from = entryPose[name];
        if (name === 'staffZ' || name === 'fpStaffZ') from += Math.round((pose[name] - from) / (Math.PI * 2)) * Math.PI * 2;
        pose[name] = from + (pose[name] - from) * entry;
      }
    }
    Object.assign(lastPose, pose);
    // Contact locks movement immediately; don't keep the previous run cycle in the feet.
    const stanceMotion = validAttack ? THREE.MathUtils.clamp(speed / 4.3, 0, 1) : motion;
    const planted = stance * (1 - airborne) * (1 - Math.min(1, stanceMotion * 1.1));
    // The kicking leg and hip motion remain authored in the air or while moving.
    // Only the supporting foot's world-relative plant depends on grounded locomotion.
    const kickPose = !equipped ? stance * Math.max(pose.leftKick, pose.rightKick) : 0;
    const bodyWeight = Math.max(planted, kickPose);
    const stride = motion * (sprinting ? .88 : .63) * (1 - airborne);
    const breath = Math.sin(time * 2.5);
    body.position.set(pose.shiftX * bodyWeight * body.scale.x,
      Math.abs(Math.cos(phase)) * motion * .023 * (1 - airborne) - pose.drop * bodyWeight * body.scale.y,
      pose.shiftZ * bodyWeight * body.scale.z);
    body.rotation.y = pose.pelvisYaw * bodyWeight;
    torso.position.y = .97 + breath * .004 * (1 - stance * .6);
    torso.rotation.set(
      THREE.MathUtils.lerp(-motion * (sprinting ? .13 : .065) - airborne * .04, pose.torsoX, stance),
      THREE.MathUtils.lerp(Math.sin(phase) * motion * .055 * (1 - airborne), pose.torsoY, stance),
      THREE.MathUtils.lerp(Math.cos(phase) * motion * .025 * (1 - airborne), pose.torsoZ, stance));
    head.rotation.set(-torso.rotation.x * .60 + breath * .007, -torso.rotation.y * .95 - body.rotation.y * .90, -torso.rotation.z * .65);
    beltTail.rotation.x = -motion * .3 + Math.sin(phase * 2) * motion * .14 - pose.shiftZ * stance * .8;
    beltTail2.rotation.x = -motion * .2 + Math.sin(phase * 2 + .8) * motion * .10 - pose.shiftZ * stance * .6;
    body.updateMatrix();
    bodyInverse.copy(body.matrix).invert();
    for (const { hip, knee, ankle, side, base } of legs) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      hip.rotation.set(Math.sin(cycle) * stride + airborne * (side === -1 ? .32 : -.22), 0, -side * airborne * .045);
      knee.rotation.set(-Math.max(0, Math.cos(cycle)) * motion * (sprinting ? 1.05 : .70) * (1 - airborne)
        - airborne * (side === -1 ? .68 : .38), 0, 0);
      ankle.rotation.set(0, 0, 0);
      const kickWeight = !equipped ? stance * pose[side === -1 ? 'leftKick' : 'rightKick'] : 0;
      const legWeight = Math.max(planted, kickWeight);
      if (legWeight > .001) {
        // Kick endpoints are avatar-relative in every movement state; support planting is grounded-only.
        // Blend the solved limb once, so movement cannot shrink the actual kick twice.
        const footPrefix = side === -1 ? 'leftFoot' : 'rightFoot';
        footTarget.set(pose[`${footPrefix}X`] * body.scale.x,
          pose[`${footPrefix}Y`] * body.scale.y,
          pose[`${footPrefix}Z`] * body.scale.z).applyMatrix4(bodyInverse);
        hintVector.set(0, 0, -1);
        inverseRotation.copy(body.quaternion).invert();
        desiredRotation.setFromEuler(euler.set(pose[`${footPrefix}RX`], pose[`${footPrefix}RY`], pose[`${footPrefix}RZ`])).premultiply(inverseRotation);
        const [hipBase, kneeBase, ankleBase] = base;
        hipBase.copy(hip.quaternion); kneeBase.copy(knee.quaternion); ankleBase.copy(ankle.quaternion);
        solveLimb(hip, knee, ankle, footTarget, hintVector, .355, .385, desiredRotation);
        // Walking/airborne motion is retained through the transition into a planted stance.
        hip.quaternion.slerp(hipBase, 1 - legWeight);
        knee.quaternion.slerp(kneeBase, 1 - legWeight);
        ankle.quaternion.slerp(ankleBase, 1 - legWeight);
      }
    }
    for (const { arm, elbow, hand, side } of arms) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      arm.rotation.set(-Math.sin(cycle) * stride * .85 - airborne * .35, 0, side * (.10 + breath * .009 + airborne * .16));
      elbow.rotation.set(-.16 - motion * (sprinting ? .80 : .35) - airborne * (verticalVelocity > 0 ? .60 : .30), 0, 0);
      hand.rotation.set(0, 0, 0);
    }
    // The pole has a stable two-handed ready pose even before an attack.
    const armWeight = equipped ? Math.max(.90, stance) : stance;
    if (equipped && stance < 1) {
      // Equipped walking preserves a modest counter-sway without loosening the grip.
      pose.torsoY += Math.sin(phase) * motion * .025 * (1 - stance);
    }
    headingToTorso.copy(body.quaternion).multiply(torso.quaternion).invert();
    if (armWeight > .001) {
      desiredRotation.setFromEuler(euler.set(pose.staffX, pose.staffY, pose.staffZ));
      staffDirection.set(0, 1, 0).applyQuaternion(desiredRotation);
      leftGrip.set(pose.rightX, pose.rightY, pose.rightZ).addScaledVector(staffDirection, -.24);
      for (const {arm, elbow, hand, side, base} of arms) {
        const prefix = side === -1 ? 'left' : 'right';
        handTarget.set(pose[`${prefix}X`], pose[`${prefix}Y`], pose[`${prefix}Z`]);
        if (equipped && side === -1) handTarget.lerp(leftGrip, pose.grip);
        handTarget.applyQuaternion(headingToTorso);
        hintVector.set(side * .50, -1, .08);
        const [armBase, elbowBase, wristBase] = base;
        armBase.copy(arm.quaternion); elbowBase.copy(elbow.quaternion); wristBase.copy(hand.quaternion);
        desiredRotation.setFromEuler(euler.set(pose[`${prefix}RX`], pose[`${prefix}RY`], pose[`${prefix}RZ`])).premultiply(headingToTorso);
        solveLimb(arm, elbow, hand, handTarget, hintVector, .30, Math.hypot(.292,.012), desiredRotation);
        arm.quaternion.slerp(armBase, 1 - armWeight);
        elbow.quaternion.slerp(elbowBase, 1 - armWeight);
        hand.quaternion.slerp(wristBase, 1 - armWeight);
      }
    }
    if (equipped) {
      // Convert the staff's authored heading-space orientation into the actual gripping hand.
      inverseRotation.copy(arms[1].arm.quaternion).multiply(arms[1].elbow.quaternion).multiply(arms[1].hand.quaternion).invert();
      desiredRotation.setFromEuler(euler.set(pose.staffX, pose.staffY, pose.staffZ)).premultiply(headingToTorso);
      pole.quaternion.copy(inverseRotation).multiply(desiredRotation);
    } else pole.rotation.set(0, 0, 0);
    const turnVelocity = dt > 0 ? (torso.rotation.y - oldTorsoYaw) / dt : 0;
    oldTorsoYaw = torso.rotation.y;
    tailLag += (THREE.MathUtils.clamp(-turnVelocity * .025, -.25, .25) - tailLag) * (1 - Math.exp(-dt * 8));
    tail.rotation.set(Math.sin(time * 1.6 + .7) * .055 - airborne * .12,
      Math.sin(time * 1.9) * .16 + Math.sin(phase) * motion * .10 + tailLag,
      Math.sin(time * 1.5) * .04);
    for (const {hand, side} of firstPersonHands) {
      const prefix = side === -1 ? 'fpL' : 'fpR';
      const bob = Math.sin(phase + side) * motion * .012;
      const weight = equipped ? 1 : stance;
      hand.position.set(THREE.MathUtils.lerp(side * .20, pose[`${prefix}X`], weight),
        THREE.MathUtils.lerp(-.24, pose[`${prefix}Y`], weight) + bob,
        THREE.MathUtils.lerp(-.43, pose[`${prefix}Z`], weight));
      hand.rotation.set(pose[`${prefix}RX`] * weight, pose[`${prefix}RY`] * weight, pose[`${prefix}RZ`] * weight);
    }
    for (const {root, knee, ankle, side} of firstPersonLegs) {
      const prefix = side === -1 ? 'fpLeftFoot' : 'fpRightFoot';
      root.visible = !equipped && pose[`${prefix}Visible`] > .005;
      footTarget.set(pose[`${prefix}X`], pose[`${prefix}Y`], pose[`${prefix}Z`]);
      hintVector.set(side * .20, -1, 0);
      desiredRotation.setFromEuler(euler.set(pose[`${prefix}RX`], pose[`${prefix}RY`], pose[`${prefix}RZ`]));
      solveLimb(root, knee, ankle, footTarget, hintVector, .355 * .67, .385 * .67, desiredRotation);
    }
    // A second grip follows the staff in camera space, instead of the pole orbiting loose fists.
    if (equipped) {
      const fpRight = firstPersonHands[1].hand;
      desiredRotation.setFromEuler(euler.set(pose.fpStaffX, pose.fpStaffY, pose.fpStaffZ));
      inverseRotation.copy(fpRight.quaternion).invert();
      firstPersonPole.quaternion.copy(inverseRotation).multiply(desiredRotation);
      staffDirection.set(0, 1, 0).applyQuaternion(desiredRotation);
      // Align the visible offhand fist with the shaft, including its offset inside the right hand.
      leftGrip.copy(firstPersonPole.position).applyQuaternion(fpRight.quaternion).add(fpRight.position)
        .addScaledVector(staffDirection, -.24 * .62);
      endpoint.set(0, 0, -.055).applyQuaternion(firstPersonHands[0].hand.quaternion);
      leftGrip.sub(endpoint);
      firstPersonHands[0].hand.position.lerp(leftGrip, pose.grip);
    }
  }
  update();
  return {
    group, update, eyeHeight: 1.65 * body.scale.y, focusHeight: 1.18 * body.scale.y,
    height: 1.30, gadgets, setGadget, firstPersonGroup,
  };
}
