import * as THREE from './three.module.js';
import { createHead } from './sasuke.mjs';
import { createCostume } from './costume.mjs';
import { ATTACK_POSE_FIELDS, createAttackPose, sampleAttackPose } from './attack-motion.mjs';

// Join recent points along the moving edge. Sampling the rendered blade keeps
// the streak attached during a turn, even when a new swing interrupts recovery.
function createBladeTrail(root, blade) {
  const count = 12;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, count - 1);
  const positions = geometry.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 8), 4);
  geometry.setAttribute('color', colors);
  const strip = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  }));
  strip.name = 'Blade trail';
  strip.frustumCulled = false;
  strip.visible = false;
  root.add(strip);
  const local = new THREE.Matrix4();
  const tip = new THREE.Vector3(), base = new THREE.Vector3();
  const times = new Float64Array(count);
  let length = 0;
  return (time, cutting) => {
    if (!cutting) {
      length = 0;
      strip.visible = false;
      return;
    }
    if (length && time === times[0]) return;
    while (length && time - times[length - 1] > .08) length--;
    length = Math.min(length + 1, count);
    positions.array.copyWithin(6, 0, (length - 1) * 6);
    times.copyWithin(1, 0, length - 1);
    times[0] = time;
    blade.updateWorldMatrix(true, false);
    local.copy(root.matrixWorld).invert().multiply(blade.matrixWorld);
    tip.set(0,.56,0).applyMatrix4(local);
    base.set(0,.31,0).applyMatrix4(local);
    positions.setXYZ(0,tip.x,tip.y,tip.z);
    positions.setXYZ(1,base.x,base.y,base.z);
    for (let i=0; i<length; i++) {
      const fade = 1 - (time - times[i]) / .08;
      colors.setXYZW(2*i,.51,1,.98,.87*fade);
      colors.setXYZW(2*i+1,.01,.63,.85,0);
    }
    geometry.setDrawRange(0, (length - 1) * 6);
    positions.needsUpdate = colors.needsUpdate = true;
    strip.visible = length > 1;
  };
}

/** A small, fully modeled fighter. Local forward is -Z; the origin is at the soles. */
export function createAvatar() {
  const group = new THREE.Group();
  group.name = 'Kid Sasuke';
  const body = new THREE.Group();
  // Retain the joint spacing used by the attack clips and the city controller.
  body.scale.set(.66458, .60802, .66458);
  group.add(body);

  const material = (color, roughness = .86, metalness = 0) => new THREE.MeshStandardMaterial({
    color, roughness, metalness,
  });
  const firstPersonGroup = new THREE.Group();
  firstPersonGroup.name = 'First person hands';
  const {torso, arms, legs, beltMount, firstPersonHands} = createCostume(THREE, body, firstPersonGroup, material);
  const {head, express} = createHead(THREE, torso, material);
  const ink = material(0x131b32);
  const wrap = material(0x646c8a);
  const brass = material(0xffbb51, .44, .26);
  const steel = material(0x8499b7, .33, .38);
  const edge = material(0xe2fbff, .24, .26);

  function mesh(geometry, mat, parent, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, mat);
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  // The same blade attaches to the belt mount or the palm.
  const kunai = new THREE.Group();
  kunai.name = 'Kunai';
  mesh(new THREE.CylinderGeometry(.032,.032,.254,8), ink, kunai);
  for (const y of [-.092,.092]) mesh(new THREE.CylinderGeometry(.035,.035,.026,8), wrap, kunai,0,y);
  mesh(new THREE.TorusGeometry(.056,.013,6,14), steel, kunai,0,-.172);
  mesh(new THREE.CylinderGeometry(.055,.043,.035,8), brass, kunai,0,.133);
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([
    0,.14,0, -.088,.245,0, 0,.56,0, .088,.245,0, 0,.245,.037, 0,.245,-.037,
  ], 3));
  blade.setIndex([0,4,1, 1,4,2, 0,5,3, 3,5,2, 0,3,4, 3,2,4, 0,1,5, 1,2,5]);
  blade.addGroup(0,12,0);
  blade.addGroup(12,12,1);
  blade.computeVertexNormals();
  mesh(blade,[steel,edge],kunai).rotation.y = -.32;
  const rightHand = arms[1].hand;

  const firstPersonKunai = kunai.clone(true);
  firstPersonKunai.name = 'First person Kunai';
  firstPersonKunai.scale.setScalar(.62);
  firstPersonHands[1].hand.add(firstPersonKunai);
  firstPersonKunai.position.set(0,0,-.055);
  const trail = createBladeTrail(group, kunai);
  const firstPersonTrail = createBladeTrail(firstPersonGroup, firstPersonKunai);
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
  const gadgets = [{id: 'kunai', name: 'Kunai', kind: 'kunai'}];
  let equipped = null;
  function setGadget(id) {
    equipped = id === 'kunai' ? id : null;
    (equipped ? rightHand : beltMount).add(kunai);
    kunai.quaternion.identity();
    firstPersonKunai.visible = Boolean(equipped);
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
  let run = 0;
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
    const validAttack = attack && (attack.kind === 'punch' || attack.kind === 'kunai');
    run += ((sprinting && !validAttack ? motion : 0) - run) * blend;
    if (validAttack) lastAttackTime = time;
    const combatReady = validAttack || (equipped && speed < .1) || time - lastAttackTime < 1.4;
    stance += ((combatReady ? 1 : 0) - stance) * (1 - Math.exp(-dt * (combatReady ? 30 : 7)));
    const kind = equipped ? 'kunai' : 'punch';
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
        const from = entryPose[name];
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
    const bodyWeight = Math.max(planted, kickPose, equipped && validAttack ? stance : 0);
    const stride = motion * (sprinting ? .88 : .63) * (1 - airborne);
    const breath = Math.sin(time * 2.5);
    const idle = (1-motion)*(1-stance)*(1-airborne);
    body.position.set(pose.shiftX * bodyWeight * body.scale.x,
      Math.abs(Math.cos(phase)) * motion * .023 * (1 - airborne) - pose.drop * bodyWeight * body.scale.y,
      pose.shiftZ * bodyWeight * body.scale.z);
    body.rotation.y = pose.pelvisYaw * bodyWeight + idle*.12;
    torso.position.y = .97 + breath * .008 * (1 - stance * .6);
    torso.rotation.set(
      THREE.MathUtils.lerp(-motion * .065 - run * .38 - airborne * .04, pose.torsoX, stance),
      THREE.MathUtils.lerp(Math.sin(phase) * motion * .055 * (1 - airborne) - idle*.17, pose.torsoY, stance),
      THREE.MathUtils.lerp(Math.cos(phase) * motion * .025 * (1 - airborne), pose.torsoZ, stance));
    head.rotation.set(-torso.rotation.x * .60 + breath * .007 + idle*.032,
      -torso.rotation.y * .95 - body.rotation.y * .90 + idle*(.1+.035*Math.sin(time*1.23)),
      -torso.rotation.z * .65 - idle*(.046+.018*breath));
    express(time, validAttack || Boolean(equipped) || time - lastAttackTime < .85);
    body.updateMatrix();
    bodyInverse.copy(body.matrix).invert();
    for (const { hip, knee, ankle, side, base } of legs) {
      const cycle = phase + (side === 1 ? Math.PI : 0);
      hip.rotation.set(Math.sin(cycle) * stride + airborne * (side === -1 ? .32 : -.22)
        + idle*(.065-side*.114), 0, side*(idle*.091-airborne*.045));
      knee.rotation.set(-Math.max(0, Math.cos(cycle)) * motion * (sprinting ? 1.05 : .70) * (1 - airborne)
        - airborne * (side === -1 ? .68 : .38) - idle*.13, 0, 0);
      ankle.rotation.set(idle*(.065+side*.114), -side*idle*.18, -side*idle*.091);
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
      const swing = -Math.sin(cycle) * stride * .85 - airborne * .35 - idle*(.08+side*.085);
      arm.rotation.set(THREE.MathUtils.lerp(swing, -.78 + .1 * Math.cos(cycle), run), 0,
        side * (.1 + run * .23 + breath * .009 + airborne * .16));
      elbow.rotation.set(THREE.MathUtils.lerp(.26*idle - motion * .35 + airborne * (verticalVelocity > 0 ? .60 : .30), .17, run), 0, 0);
      hand.rotation.set(0, 0, 0);
    }
    const armWeight = equipped ? Math.max(.95 - run * .66, stance) : stance;
    headingToTorso.copy(body.quaternion).multiply(torso.quaternion).invert();
    if (armWeight > .001) {
      for (const {arm, elbow, hand, side, base} of arms) {
        const prefix = side === -1 ? 'left' : 'right';
        handTarget.set(pose[`${prefix}X`], pose[`${prefix}Y`], pose[`${prefix}Z`]);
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
    if (equipped) {
      desiredRotation.setFromEuler(euler.set(pose.fpBladeX, pose.fpBladeY, pose.fpBladeZ));
      firstPersonKunai.quaternion.copy(firstPersonHands[1].hand.quaternion).invert().multiply(desiredRotation);
    }
    const cutting = equipped && validAttack && attack.stage <= 2 && progress > .2 && progress < .78;
    trail(time, cutting);
    firstPersonTrail(time, cutting);
  }
  update();
  return {
    group, update, eyeHeight: 1.65 * body.scale.y, focusHeight: 1.18 * body.scale.y,
    height: 1.30, gadgets, setGadget, firstPersonGroup,
  };
}
