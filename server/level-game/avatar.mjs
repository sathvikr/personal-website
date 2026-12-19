import * as THREE from './three.module.js';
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
  group.name = 'Storm shinobi';
  const body = new THREE.Group();
  // Retain the joint spacing used by the attack clips and the city controller.
  body.scale.set(.66458, .60802, .66458);
  group.add(body);

  const material = (color, roughness = .86, metalness = 0) => new THREE.MeshStandardMaterial({
    color, roughness, metalness, flatShading: true,
  });
  const ink = material(0x131b32);
  const indigo = material(0x2d3d69);
  const weave = material(0x485888);
  const charcoal = material(0x252b42);
  const teal = material(0x008c91);
  const mint = material(0x4bf2dc);
  const brass = material(0xffbb51, .44, .26);
  const skin = material(0xe7a473);
  const skinShade = material(0xbc7055);
  const hair = material(0x414c66);
  const silver = material(0xb5c9dd);
  const frost = material(0xe3f5fa);
  const bindings = material(0xc1c5c7);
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
  // Short wrap jacket with one overlapping lapel and a raised shoulder guard.
  const torso = pivot(body, 0, .97);
  plate(torso, indigo, [
    [-.21, 0], [.21, 0], [.27, .30], [.25, .39],
    [.16, .43], [-.16, .43], [-.25, .39], [-.27, .30],
  ], -.165).scale.z = 23;
  plate(torso, ink, [[-.18,.415],[.195,.415],[-.092,.096]], -.182);
  plate(torso, weave, [[.18,.39],[.26,.30],[.205,.02],[-.127,.02]], -.195);
  box(torso, teal, [.034,.475,.019], [.028,.217,-.202], [0,0,-.685]);
  box(torso, brass, [.075,.075,.021], [.135,.34,-.213], [0,0,Math.PI/4]);
  box(body, charcoal, [.435,.20,.29], [0,.89,0]);
  box(body, ink, [.475,.116,.342], [0,.965,0]);
  box(body, teal, [.48,.045,.35], [0,.979,0], [0,0,.064]);
  box(body, brass, [.106,.078,.026], [-.06,.965,-.182]);
  box(body, ink, [.066,.041,.01], [-.06,.965,-.20]);

  // Split lightning emblem on the back, framed by the scarf and utility belt.
  plate(torso, ink, [[0,.038],[.168,.23],[0,.407],[-.168,.23]], .16);
  plate(torso, mint, [[-.127,.23],[0,.362],[-.045,.23],[.041,.23],[-.016,.178],[-.08,.178]], .176);
  plate(torso, brass, [[.127,.23],[0,.088],[.043,.212],[-.038,.212],[.018,.272],[.084,.272]], .192);
  box(torso, teal, [.443,.109,.41], [0,.45,.005], [0,0,.064]);
  box(torso, mint, [.445,.018,.412], [0,.42,.003], [0,0,-.07]);
  const scarf = pivot(torso,-.165,.464,.183);
  const fringe = pivot(scarf,0,-.303,0);
  box(scarf, teal, [.112,.32,.036], [0,-.152,0]);
  plate(fringe, teal, [[-.056,.01],[.056,.01],[.056,-.32],[0,-.25],[-.056,-.36]], -.008);
  box(fringe, mint, [.114,.032,.02], [0,-.203,0]);
  box(fringe, brass, [.114,.017,.02], [0,-.158,0]);

  const head = pivot(torso, 0, .48);
  box(head, skinShade, [.16,.14,.17], [0,0,0]);
  box(head, skin, [.372,.316,.304], [0,.195,-.008]);
  for (const side of [-1, 1]) {
    box(head, skinShade, [.056,.092,.075], [side*.198,.163,0]);
    box(head, frost, [.118,.052,.014], [side*.09,.202,-.166], [0,0,side*.12]);
    box(head, ink, [.051,.054,.012], [side*.075,.202,-.176]);
    box(head, brass, [.021,.032,.008], [side*.072,.198,-.184]);
    box(head, ink, [.14,.025,.019], [side*.084,.242,-.179], [0,0,side*.22]);
  }
  box(head, ink, [.394,.121,.335], [0,.081,-.012]);
  plate(head, charcoal, [[-.194,.145],[0,.181],[.194,.145],[.152,.054],[0,.015],[-.15,.054]], -.198);
  for (let i=0; i<2; i++) box(head, teal, [.013,.057,.01], [.101+i*.034,.1,-.202], [0,0,-.5]);

  // Close-cropped sides and a swept silver crest, with a single dyed forelock.
  box(head, hair, [.394,.15,.357], [0,.33,.006]);
  box(head, hair, [.389,.163,.088], [0,.217,.146]);
  box(head, silver, [.414,.116,.376], [0,.384,.004], [.025,0,.078]);
  function lock(base, tip, width, mat) {
    const start = new THREE.Vector3(...base);
    const end = new THREE.Vector3(...tip);
    const direction = end.clone().sub(start);
    const part = mesh(new THREE.ConeGeometry(width, direction.length(), 4), mat, head);
    part.position.copy(start.add(end).multiplyScalar(.5));
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }
  lock([-.11,.358,.08],[-.25,.406,.277],.119,hair);
  lock([.09,.34,.088],[.228,.31,.265],.127,hair);
  lock([-.071,.391,.085],[.074,.512,.316],.14,silver);
  lock([.116,.375,.089],[.262,.47,.246],.117,frost);
  lock([-.156,.35,-.067],[-.263,.361,-.16],.105,silver);
  lock([-.108,.401,-.05],[.152,.603,.025],.136,frost);
  lock([.018,.409,-.067],[.305,.527,-.042],.13,silver);
  lock([.122,.37,-.091],[.238,.204,-.192],.094,hair);
  lock([-.135,.378,-.141],[-.02,.252,-.204],.09,teal);
  lock([-.056,.396,-.153],[.158,.25,-.25],.089,silver);
  lock([.103,.403,-.144],[.226,.302,-.207],.10,frost);

  function glove(hand, side) {
    box(hand, ink, [.166,.147,.184], [0,0,0]);
    box(hand, weave, [.026,.109,.138], [side*.079,.012,.001]);
    box(hand, skinShade, [.05,.075,.095], [-side*.088,.022,-.048]);
    for (let i=-1; i<=1; i++) box(hand, skin, [.041,.054,.036], [i*.049,.015,-.09]);
  }
  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const arm = pivot(torso, side*.32, .34);
    arm.rotation.z = side*.1;
    box(arm, indigo, [.193,.221,.233], [0,-.062,0]);
    box(arm, ink, [.17,.17,.181], [0,-.223,0]);
    box(arm, teal, [.198,.029,.236], [0,-.15,0]);
    if (side === -1) {
      box(arm, weave, [.213,.101,.249], [0,.024,0], [0,0,.15]);
      box(arm, brass, [.024,.053,.053], [-.11,.011,0], [Math.PI/4,0,0]);
    }
    const elbow = pivot(arm,0,-.30);
    box(elbow, bindings, [.153,.252,.16], [0,-.112,-.008]);
    for (let i=0; i<3; i++) {
      box(elbow, frost, [.158,.035,.17], [0,-.052-i*.055,-.008], [.14,0,side*.1]);
    }
    box(elbow, ink, [.175,.082,.178], [0,-.209,-.008]);
    box(elbow, teal, [.18,.022,.184], [0,-.209,-.008]);
    const hand = pivot(elbow, 0, -.292, -.012);
    hand.name = side === -1 ? 'Left fist' : 'Right fist';
    glove(hand, side);
    arms.push({ arm, elbow, hand, side, base: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()] });

    const hip = pivot(body, side*.135, .86);
    box(hip, charcoal, [.245,.35,.282], [side*.007,-.165,0]);
    if (side === 1) {
      box(hip, ink, [.258,.084,.293], [.01,-.19,0]);
      box(hip, indigo, [.078,.186,.211], [.151,-.19,0]);
      box(hip, weave, [.081,.066,.22], [.158,-.148,0]);
      box(hip, brass, [.024,.032,.043], [.194,-.178,0]);
    }
    const knee = pivot(hip,0,-.355);
    box(knee, ink, [.223,.173,.25], [0,-.055,0]);
    box(knee, indigo, [.184,.125,.062], [0,-.04,-.115]);
    box(knee, bindings, [.185,.285,.205], [0,-.245,0]);
    for (let i=0; i<3; i++) box(knee, frost, [.193,.041,.213], [0,-.159-i*.063,0], [.13,0,side*.1]);
    box(knee, ink, [.209,.092,.227], [0,-.351,0]);
    const ankle = pivot(knee,0,-.385);
    ankle.name = side === -1 ? 'Left foot' : 'Right foot';
    box(ankle, ink, [.23,.135,.35], [0,-.0375,-.052]);
    box(ankle, teal, [.235,.025,.355], [0,-.1075,-.052]);
    box(ankle, indigo, [.233,.057,.108], [0,.012,-.116]);
    legs.push({ hip, knee, ankle, side, base: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()] });
  }

  // A diamond-section blade with a contrasting bevel and an open pommel ring.
  const beltMount = pivot(body, .15, 1.017, .231);
  beltMount.rotation.z = 2.02;
  box(body, ink, [.313,.143,.092], [-.055,.943,.194], [0,0,.45]);
  const kunai = new THREE.Group();
  kunai.name = 'Kunai';
  mesh(new THREE.CylinderGeometry(.032,.032,.254,8), ink, kunai);
  for (const y of [-.092,.092]) mesh(new THREE.CylinderGeometry(.035,.035,.026,8), teal, kunai,0,y);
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

  // Optional camera child: all coordinates are in camera space (forward is -Z).
  const firstPersonGroup = new THREE.Group();
  firstPersonGroup.name = 'First person hands';
  const firstPersonHands = [];
  for (const side of [-1, 1]) {
    const hand = pivot(firstPersonGroup, side * 0.20, -0.24, -0.43);
    const fist = pivot(hand,0,0,-.055);
    fist.scale.setScalar(.71);
    glove(fist,side);
    const sleeve = pivot(hand,0,-.013,.006);
    sleeve.rotation.x = .52;
    box(sleeve, ink, [.118,.108,.109], [0,0,.048]);
    box(sleeve, teal, [.124,.114,.022], [0,0,.057]);
    box(sleeve, bindings, [.112,.103,.51], [0,0,.354]);
    for (let i=0; i<4; i++) {
      box(sleeve, frost, [.115,.107,.034], [0,0,.135+i*.055], [0,.08*side,0]);
    }
    box(sleeve, indigo, [.125,.126,.27], [0,0,.454]);
    firstPersonHands.push({hand, side});
  }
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
  let scarfLag = 0, previousYaw = 0, run = 0;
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
    body.position.set(pose.shiftX * bodyWeight * body.scale.x,
      Math.abs(Math.cos(phase)) * motion * .023 * (1 - airborne) - pose.drop * bodyWeight * body.scale.y,
      pose.shiftZ * bodyWeight * body.scale.z);
    body.rotation.y = pose.pelvisYaw * bodyWeight;
    torso.position.y = .97 + breath * .004 * (1 - stance * .6);
    torso.rotation.set(
      THREE.MathUtils.lerp(-motion * .065 - run * .38 - airborne * .04, pose.torsoX, stance),
      THREE.MathUtils.lerp(Math.sin(phase) * motion * .055 * (1 - airborne), pose.torsoY, stance),
      THREE.MathUtils.lerp(Math.cos(phase) * motion * .025 * (1 - airborne), pose.torsoZ, stance));
    head.rotation.set(-torso.rotation.x * .60 + breath * .007, -torso.rotation.y * .95 - body.rotation.y * .90, -torso.rotation.z * .65);
    // Upper cloth follows the shoulder. The lower fold lags on turns and streams back at speed.
    const turn = dt > 0 ? (torso.rotation.y - previousYaw) / dt : 0;
    previousYaw = torso.rotation.y;
    scarfLag += (THREE.MathUtils.clamp(-turn * .022, -.35, .35) - scarfLag) * (1 - Math.exp(-dt * 8));
    scarf.rotation.set(-.33 - motion * .64 - airborne * .2 + torso.rotation.x * -.45,
      scarfLag + Math.sin(time * 2.6) * .085, -.47 + Math.sin(phase) * motion * .10);
    fringe.rotation.set(-.17 + Math.sin(time * 4.1) * .13 + Math.sin(phase + .4) * motion * .2,
      scarfLag * .8, .22 + Math.sin(time * 3) * .12);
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
      const swing = -Math.sin(cycle) * stride * .85 - airborne * .35;
      arm.rotation.set(THREE.MathUtils.lerp(swing, -.78 + .1 * Math.cos(cycle), run), 0,
        side * (.1 + run * .23 + breath * .009 + airborne * .16));
      elbow.rotation.set(THREE.MathUtils.lerp(-.16 - motion * .35 - airborne * (verticalVelocity > 0 ? .60 : .30), .17, run), 0, 0);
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
