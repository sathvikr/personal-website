import * as THREE from './three.module.js';
import { createWorld } from './world.mjs';
import { createAvatar } from './avatar.mjs';
import { createPlayer, stepPlayer } from './physics.mjs';
import { orbitPosition } from './camera.mjs';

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
  scene.add(new THREE.HemisphereLight(0xdceeff, 0x987c60, 2.1));
  const sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
  sun.position.set(-42, 65, 38);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 220 });
  sun.shadow.normalBias = .035;
  sun.shadow.bias = -.00015;
  scene.add(sun);

  const world = createWorld(scene);
  const avatar = createAvatar();
  scene.add(avatar.group);
  const player = createPlayer(world.spawn);
  const boxes = world.colliders.filter(box => box.maxY > .4).map(box => new THREE.Box3(
    new THREE.Vector3(box.minX, box.minY, box.minZ), new THREE.Vector3(box.maxX, box.maxY, box.maxZ),
  ));
  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let yaw = 0, pitch = .27, distance = 4.8, firstPerson = false;
  let dragging = false, lastPointerX = 0, lastPointerY = 0, touchJump = false;
  let avatarYaw = 0, lastFrame = performance.now(), elapsed = 0;
  const target = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const ray = new THREE.Ray();

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const toggleView = () => {
    firstPerson = !firstPerson;
    document.body.classList.toggle('first-person', firstPerson);
    viewButton.textContent = firstPerson ? 'Third person' : 'First person';
    viewButton.setAttribute('aria-label', 'Switch to ' + (firstPerson ? 'third-person' : 'first-person') + ' camera');
    canvas.focus({ preventScroll: true });
  };
  viewButton.addEventListener('click', toggleView);
  const controlledKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyV']);
  addEventListener('keydown', event => {
    if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName)) return;
    if (!controlledKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyV' && !event.repeat) toggleView();
  });
  addEventListener('keyup', event => keys.delete(event.code));
  const clearInput = () => { keys.clear(); joystick.x = joystick.y = 0; touchJump = false; dragging = false; document.querySelector('#stick').style.transform = ''; };
  addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); lastFrame = performance.now(); });

  const look = (x, y) => {
    yaw -= x * .0025;
    pitch = THREE.MathUtils.clamp(pitch + y * .0025, -.35, 1.05);
  };
  document.addEventListener('mousemove', event => { if (document.pointerLockElement === canvas) look(event.movementX, event.movementY); });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    dragging = true;
    lastPointerX = event.clientX; lastPointerY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse' && !document.pointerLockElement && canvas.requestPointerLock) {
      try {
        const result = canvas.requestPointerLock();
        result?.catch(() => { hint.textContent = 'Drag to look around'; });
      } catch { hint.textContent = 'Drag to look around'; }
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging || document.pointerLockElement === canvas) return;
    look(event.clientX - lastPointerX, event.clientY - lastPointerY);
    lastPointerX = event.clientX; lastPointerY = event.clientY;
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  document.addEventListener('pointerlockchange', () => {
    dragging = false;
    hint.textContent = document.pointerLockElement === canvas ? '' : (isTouch ? 'Drag the screen to look around' : 'Click to look around');
    if (!document.pointerLockElement) keys.clear();
  });
  document.addEventListener('pointerlockerror', () => { hint.textContent = 'Drag to look around'; });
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
    lastFrame = now; elapsed += dt;
    if (keys.has('ArrowLeft')) yaw += dt * 1.8;
    if (keys.has('ArrowRight')) yaw -= dt * 1.8;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) - joystick.y;
    const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + joystick.x;
    const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight') || (isTouch && Math.hypot(joystick.x, joystick.y) > .92);
    const input = {
      x: Math.cos(yaw) * right - Math.sin(yaw) * forward,
      z: -Math.sin(yaw) * right - Math.cos(yaw) * forward,
      jump: keys.has('Space') || touchJump,
      sprint: sprinting,
    };
    stepPlayer(player, input, world.colliders, dt);
    avatar.group.position.set(player.x, player.y, player.z);
    if (Math.hypot(input.x, input.z) > .05) {
      const facing = Math.atan2(-input.x, -input.z);
      const delta = Math.atan2(Math.sin(facing - avatarYaw), Math.cos(facing - avatarYaw));
      avatarYaw += delta * (1 - Math.exp(-14 * dt));
    }
    avatar.group.rotation.y = avatarYaw;
    avatar.update({ time: elapsed, speed: player.speed, grounded: player.grounded, sprinting, verticalVelocity: player.vy });
    world.update?.(elapsed, dt);
    target.set(player.x, player.y + avatar.focusHeight, player.z);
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
    requestAnimationFrame(render);
  };
  camera.position.set(player.x, player.y + 3.2, player.z + distance);
  hint.textContent = isTouch ? 'Drag the screen to look around' : 'Click to look around';
  loading.hidden = true;
  canvas.focus({ preventScroll: true });
  requestAnimationFrame(render);
} catch (error) {
  loading.textContent = 'The 3D view could not start. Try a browser with WebGL enabled.';
  console.error('City renderer could not start:', error);
}
