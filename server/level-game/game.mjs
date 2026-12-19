import * as THREE from './three.module.js';
import { createWorld } from './world.mjs';
import { createAvatar } from './avatar.mjs';
import { createPlayer, stepPlayer } from './physics.mjs';
import { orbitPosition } from './camera.mjs';
import { COMBOS, createCombat, createProgress, getComboStatus, registerHit } from './combat.mjs';
import { createCombatWorld } from './combat-world.mjs';
import { createGameUI } from './game-ui.mjs';

const canvas = document.querySelector('#world');
const loading = document.querySelector('#loading');
const hint = document.querySelector('#hint');
const viewButton = document.querySelector('#view');
const isTouch = matchMedia('(pointer: coarse)').matches;

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.4 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb8d7e3);
  scene.fog = new THREE.Fog(0xb8d7e3, 85, 250);
  const camera = new THREE.PerspectiveCamera(64, 1, .08, 450);
  const ambient = new THREE.HemisphereLight(0xdceeff, 0x987c60, 2.1);
  ambient.layers.enable(1);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
  sun.layers.enable(1);
  sun.position.set(-42, 65, 38);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 220 });
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.00015;
  scene.add(sun);

  const world = createWorld(scene);
  const combatWorld = createCombatWorld(scene, { colliders: world.colliders });
  world.colliders.push(...combatWorld.colliders);
  const avatar = createAvatar();
  scene.add(avatar.group);
  camera.add(avatar.firstPersonGroup);
  avatar.firstPersonGroup.traverse(part => part.layers.set(1));
  avatar.firstPersonGroup.visible = false;
  scene.add(camera);
  const player = createPlayer({ ...world.spawn, height: avatar.height, radius: .25 });
  const saveKey = 'level-combat-progress-v1';
  let saved = null, storageAvailable = true;
  try { saved = JSON.parse(localStorage.getItem(saveKey)); } catch { storageAvailable = false; }
  const progress = createProgress(saved);
  const combat = createCombat({ gadgets: avatar.gadgets, progress });
  if (typeof saved?.selectedGadgetId === 'string') combat.selectGadget(saved.selectedGadgetId);
  const boxes = world.colliders.filter(box => box.maxY > .4).map(box => new THREE.Box3(
    new THREE.Vector3(box.minX, box.minY, box.minZ), new THREE.Vector3(box.maxX, box.maxY, box.maxZ),
  ));
  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let yaw = 0, pitch = .27, distance = 4.2, firstPerson = false;
  let dragging = false, pointerTravel = 0, lastPointerX = 0, lastPointerY = 0, touchJump = false;
  let menuOpen = false;
  let avatarYaw = 0, lastFrame = performance.now(), elapsed = 0;
  let facingAttackId = null, attackFacing = 0, impactPause = 0, attackedOnPress = false;
  const target = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const ray = new THREE.Ray();
  const fallbackHint = () => { hint.textContent = isTouch ? 'Drag to look · Attack to strike' : 'Click to attack · drag to look'; };
  const syncEquipment = () => { avatar.setGadget(combat.equipped?.id || null); };
  let ui;
  const saveProgress = () => {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ ...progress, selectedGadgetId: combat.selectedGadgetId }));
      storageAvailable = true;
    } catch { storageAvailable = false; }
    ui?.setStorageAvailable(storageAvailable);
  };
  const clearInput = () => {
    keys.clear(); joystick.x = joystick.y = 0; touchJump = false; dragging = false; pointerTravel = 0; attackedOnPress = false;
    document.querySelector('#stick').style.transform = '';
    combat.cancel();
  };
  ui = createGameUI({
    progress, combat, gadgets: avatar.gadgets,
    onChange: () => { syncEquipment(); saveProgress(); },
    onMenuChange: open => { menuOpen = open; clearInput(); lastFrame = performance.now(); if (!open) fallbackHint(); },
  });
  ui.setStorageAvailable(storageAvailable);
  ui.notify('Practice targets are beside the fountain. Land hits to learn scrolls.', 7);
  const toggleGadget = () => {
    if (menuOpen) return;
    if (!combat.toggleGadget()) { ui.notify('Finish the current strike before switching gadgets.', 1.5); return; }
    syncEquipment(); ui.refreshEquipment(); saveProgress();
    ui.notify(combat.equipped ? `${combat.equipped.name} equipped` : 'Unarmed', 1.5);
  };
  const attack = () => {
    if (menuOpen || document.hidden) return;
    combat.click(elapsed);
  };

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const toggleView = () => {
    if (menuOpen) return;
    firstPerson = !firstPerson;
    document.body.classList.toggle('first-person', firstPerson);
    viewButton.textContent = firstPerson ? 'Third person' : 'First person';
    viewButton.setAttribute('aria-label', 'Switch to ' + (firstPerson ? 'third-person' : 'first-person') + ' camera');
    canvas.focus({ preventScroll: true });
  };
  viewButton.addEventListener('click', toggleView);
  const controlledKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyV', 'KeyF', 'KeyC']);
  addEventListener('keydown', event => {
    if (event.code === 'KeyC' && !event.repeat && !['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) {
      event.preventDefault(); ui.isOpen ? ui.close() : ui.open(); return;
    }
    if (menuOpen) return;
    if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName)) return;
    if (!controlledKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyV' && !event.repeat) toggleView();
    if (event.code === 'KeyF' && !event.repeat) toggleGadget();
  });
  addEventListener('keyup', event => keys.delete(event.code));
  addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); lastFrame = performance.now(); });

  const look = (x, y) => {
    if (menuOpen) return;
    yaw -= x * .0025;
    pitch = THREE.MathUtils.clamp(pitch + y * .0025, -.35, 1.05);
  };
  document.addEventListener('mousemove', event => { if (document.pointerLockElement === canvas) look(event.movementX, event.movementY); });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || menuOpen) return;
    canvas.focus({ preventScroll: true });
    dragging = true;
    pointerTravel = 0;
    attackedOnPress = event.pointerType === 'mouse' && document.pointerLockElement === canvas;
    if (attackedOnPress) attack();
    lastPointerX = event.clientX; lastPointerY = event.clientY;
    if (!document.pointerLockElement) canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse' && !document.pointerLockElement && canvas.requestPointerLock) {
      try {
        const result = canvas.requestPointerLock();
        result?.catch(fallbackHint);
      } catch { fallbackHint(); }
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging || document.pointerLockElement === canvas) return;
    pointerTravel += Math.hypot(event.clientX - lastPointerX, event.clientY - lastPointerY);
    look(event.clientX - lastPointerX, event.clientY - lastPointerY);
    lastPointerX = event.clientX; lastPointerY = event.clientY;
  });
  canvas.addEventListener('pointerup', event => {
    if (!attackedOnPress && event.pointerType === 'mouse' && event.button === 0 && pointerTravel < 6) attack();
    attackedOnPress = false;
    dragging = false;
  });
  canvas.addEventListener('pointercancel', () => { dragging = false; attackedOnPress = false; });
  document.addEventListener('pointerlockchange', () => {
    dragging = false;
    if (document.pointerLockElement === canvas) hint.textContent = '';
    else { fallbackHint(); clearInput(); }
  });
  document.addEventListener('pointerlockerror', fallbackHint);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    distance = THREE.MathUtils.clamp(distance + event.deltaY * .005, 2.4, 10);
  }, { passive: false });
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  const pad = document.querySelector('#joystick');
  const stick = document.querySelector('#stick');
  let joystickPointer = null;
  const moveStick = event => {
    const bounds = pad.getBoundingClientRect();
    let x = (event.clientX - bounds.left - bounds.width / 2) / 40;
    let y = (event.clientY - bounds.top - bounds.height / 2) / 40;
    const length = Math.max(1, Math.hypot(x, y));
    x /= length; y /= length;
    joystick.x = x; joystick.y = y;
    stick.style.transform = `translate(${x * 35}px, ${y * 35}px)`;
  };
  pad.addEventListener('pointerdown', event => { event.preventDefault(); joystickPointer = event.pointerId; pad.setPointerCapture(event.pointerId); moveStick(event); });
  pad.addEventListener('pointermove', event => { if (event.pointerId === joystickPointer) moveStick(event); });
  const releaseStick = event => { if (event.pointerId === joystickPointer) { joystickPointer = null; joystick.x = joystick.y = 0; stick.style.transform = ''; } };
  pad.addEventListener('pointerup', releaseStick);
  pad.addEventListener('pointercancel', releaseStick);
  const jumpButton = document.querySelector('#touch-jump');
  document.querySelector('#touch-attack').addEventListener('pointerdown', event => { event.preventDefault(); attack(); });
  document.querySelector('#touch-gadget').addEventListener('pointerdown', event => { event.preventDefault(); toggleGadget(); });
  jumpButton.addEventListener('pointerdown', event => { event.preventDefault(); touchJump = true; jumpButton.setPointerCapture(event.pointerId); });
  jumpButton.addEventListener('pointerup', () => { touchJump = false; });
  jumpButton.addEventListener('pointercancel', () => { touchJump = false; });

  const clipCamera = position => {
    direction.copy(position).sub(target);
    const desiredDistance = direction.length();
    if (desiredDistance < .001) return;
    direction.normalize();
    ray.set(target, direction);
    let nearest = desiredDistance;
    for (const box of boxes) {
      if (ray.intersectBox(box, hit)) nearest = Math.min(nearest, Math.max(.35, target.distanceTo(hit) - .18));
    }
    position.copy(target).addScaledVector(direction, nearest);
  };

  const render = now => {
    const dt = Math.min((now - lastFrame) / 1000, .05);
    lastFrame = now;
    const simulationDt = menuOpen ? 0 : Math.max(0, dt - impactPause);
    if (!menuOpen) impactPause = Math.max(0, impactPause - dt);
    elapsed += simulationDt;
    const frame = combat.tick(elapsed);
    if (keys.has('ArrowLeft')) yaw += dt * 1.8;
    if (keys.has('ArrowRight')) yaw -= dt * 1.8;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) - joystick.y;
    const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + joystick.x;
    const sprinting = !frame.attack && (keys.has('ShiftLeft') || keys.has('ShiftRight') || (isTouch && Math.hypot(joystick.x, joystick.y) > .92));
    const kick = frame.attack?.move === 'front-kick' || frame.attack?.move === 'roundhouse';
    // Keep punches mobile; only a kick's brief contact plants the supporting foot.
    const contact = frame.attack ? THREE.MathUtils.smoothstep(frame.attack.progress, .22, .36)
      * (1 - THREE.MathUtils.smoothstep(frame.attack.progress, .52, .68)) : 0;
    const recovery = frame.attack ? THREE.MathUtils.smoothstep(frame.attack.progress, .65, 1) : 0;
    const movementWeight = frame.attack && player.grounded
      ? (kick ? .4 * (1 - contact) : .58 - contact * .28) + recovery * (kick ? .6 : .42)
      : 1;
    const inputLength = Math.max(1, Math.hypot(forward, right));
    const input = {
      x: (Math.cos(yaw) * right - Math.sin(yaw) * forward) * movementWeight / inputLength,
      z: (-Math.sin(yaw) * right - Math.cos(yaw) * forward) * movementWeight / inputLength,
      jump: keys.has('Space') || touchJump,
      sprint: sprinting,
    };
    if (!menuOpen) stepPlayer(player, input, world.colliders, simulationDt);
    avatar.group.position.set(player.x, player.y, player.z);
    if (frame.attack) {
      if (frame.attack.id !== facingAttackId) {
        facingAttackId = frame.attack.id;
        attackFacing = yaw;
      }
      // Re-aim during windup and recovery; hold the brief contact pose steady.
      if (firstPerson) avatarYaw = yaw;
      else if (frame.attack.progress < .36 || frame.attack.progress > .56) {
        attackFacing = yaw;
        const delta = Math.atan2(Math.sin(attackFacing - avatarYaw), Math.cos(attackFacing - avatarYaw));
        avatarYaw += delta * (1 - Math.exp(-48 * simulationDt));
      }
    }
    else if (Math.hypot(input.x, input.z) > .05) {
      const facing = Math.atan2(-input.x, -input.z);
      const delta = Math.atan2(Math.sin(facing - avatarYaw), Math.cos(facing - avatarYaw));
      avatarYaw += delta * (1 - Math.exp(-14 * dt));
    }
    avatar.group.rotation.y = avatarYaw;
    for (const strike of frame.strikes) {
      const landed = combatWorld.strike({ ...strike, x: player.x, y: player.y, z: player.z, yaw: avatarYaw, strikeHeight: strike.strikeHeight ?? avatar.eyeHeight * .85 });
      if (!landed) continue;
      impactPause = Math.max(impactPause, strike.stage >= 4 ? .012 : strike.stage >= 3 ? .008 : .004);
      const previouslyReady = new Set(COMBOS.filter(combo => getComboStatus(progress, combo.id).available).map(combo => combo.id));
      registerHit(progress, strike.kind);
      saveProgress(); ui.refresh();
      const ready = COMBOS.find(combo => !previouslyReady.has(combo.id) && getComboStatus(progress, combo.id).available);
      ui.notify(ready ? `${ready.name} is ready to learn — open Scrolls` : `Hit · ${progress.hits} landed`, ready ? 5 : 1.5);
    }
    avatar.update({ time: elapsed, speed: menuOpen ? 0 : player.speed, grounded: player.grounded, sprinting, verticalVelocity: player.vy, attack: frame.attack });
    ui.update(frame.attack);
    combatWorld.update(elapsed, simulationDt);
    world.update?.(elapsed, simulationDt);
    target.set(player.x, player.y + avatar.focusHeight, player.z);
    avatar.firstPersonGroup.visible = firstPerson;
    if (firstPerson) {
      camera.position.set(player.x, player.y + avatar.eyeHeight, player.z);
      desired.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(camera.position);
      camera.lookAt(desired);
      avatar.group.visible = false;
    } else {
      const orbit = orbitPosition(target, yaw, pitch, distance);
      desired.set(orbit.x, orbit.y, orbit.z);
      clipCamera(desired);
      camera.position.lerp(desired, 1 - Math.exp(-14 * dt));
      clipCamera(camera.position);
      camera.lookAt(target);
      avatar.group.visible = camera.position.distanceTo(target) > .85;
    }
    renderer.render(scene, camera);
    if (firstPerson) {
      // Keep the hands and gadget readable at contact, as a separate viewmodel
      // depth layer. World geometry still occludes the third-person avatar.
      const background = scene.background;
      scene.background = null;
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.clearDepth();
      camera.layers.set(1);
      renderer.render(scene, camera);
      camera.layers.set(0);
      renderer.autoClear = true;
      renderer.shadowMap.autoUpdate = true;
      scene.background = background;
    }
    requestAnimationFrame(render);
  };
  camera.position.set(player.x, player.y + 3.2, player.z + distance);
  fallbackHint();
  loading.hidden = true;
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(render);
} catch (error) {
  loading.textContent = 'The 3D view could not start. Try a browser with WebGL enabled.';
  console.error('City renderer could not start:', error);
}
