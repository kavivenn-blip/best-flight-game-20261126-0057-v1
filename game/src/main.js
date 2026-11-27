// main.js — boots Kestrel Over Cinder Reef: renderer, sky, lights, camera,
// input, the game loop. Chase view and cockpit view; keyboard + mouse.
// ?shot=cover|drop|storm|cockpit loads a deterministic capture state.
import * as THREE from 'three';
import { WORLD, PALETTE, MISSIONS } from './config.js';
import { buildTerrain, terrainHeight } from './terrain.js';
import { buildAircraft } from './aircraft.js';
import { createFlight, updateFlight, respawn } from './flight.js';
import { createMissions, updateMissions, dropCrate, switchMission, missionName } from './missions.js';
import { createHud, updateHud } from './hud.js';
import { createAudio } from './audio.js';
import { applyShot, SHOT_DIALOG } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const CAPTURE = !!shotName;

const container = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd8a06a, 900, 5200);

// Sky dome: gradient shader, warm horizon to deep blue top.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    top: { value: new THREE.Color(PALETTE.skyTop) },
    mid: { value: new THREE.Color(0x7a6a9a) },
    bot: { value: new THREE.Color(PALETTE.skyHorizon) },
  },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
    void main(){ float h = normalize(vP).y; vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h)) : mix(bot, mid, smoothstep(-0.05, 0.25, h)); gl_FragColor = vec4(c, 1.0); }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(6000, 24, 16), skyMat));

// Sun disc + glow sprite.
const sunCanvas = document.createElement('canvas');
sunCanvas.width = sunCanvas.height = 128;
{
  const ctx = sunCanvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,200,1)');
  g.addColorStop(0.35, 'rgba(255,200,120,0.85)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
}
const sunTex = new THREE.CanvasTexture(sunCanvas);
const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
sun.scale.set(900, 900, 1);
sun.position.set(-2600, 700, -4200);
scene.add(sun);

// Lights: warm low sun + cool sky ambient.
const hemi = new THREE.HemisphereLight(0x8aa0c8, 0x5a4a3a, 0.95);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffd9a0, 2.2);
sunLight.position.set(-2600, 900, -2400);
scene.add(sunLight);

const world = buildTerrain(scene);
const plane = buildAircraft();
scene.add(plane);

// Falling crates (supply drop): box + parachute canopy.
const crateGroup = new THREE.Group();
scene.add(crateGroup);
const crateMat = new THREE.MeshStandardMaterial({ color: 0xc9a25e, roughness: 0.9, emissive: 0x3a2c10, emissiveIntensity: 0.6 });
const chuteMat = new THREE.MeshStandardMaterial({ color: 0xff7a2e, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x992200, emissiveIntensity: 0.5 });
function syncCrates(missions) {
  while (crateGroup.children.length < missions.crates.length) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 6), crateMat);
    const chute = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), chuteMat);
    chute.position.y = 11; chute.scale.y = 0.7;
    g.add(box, chute);
    crateGroup.add(g);
  }
  while (crateGroup.children.length > missions.crates.length) crateGroup.remove(crateGroup.children[0]);
  missions.crates.forEach((c, i) => {
    const g = crateGroup.children[i];
    g.position.set(c.x, c.y, c.z);
    g.rotation.y += 0.01;
  });
}

// Storm lightning light (flashes near the wall).
const lightning = new THREE.PointLight(0xcfd8ff, 0, 3000, 1.2);
scene.add(lightning);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 9000);
const flight = createFlight();
const missions = createMissions();
const hud = createHud();
const audio = createAudio();

let mode = 'chase'; // 'chase' | 'cockpit'
let started = false;
let worldTime = 0;
let frameCount = 0;
let lastRingsPassed = 0;
let lastDamage = 0;
let crashedAt = 0;

const input = { pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false, throttleUp: false, throttleDown: false, brake: false };

function setDialog(text) {
  const d = document.getElementById('dialog');
  document.getElementById('dialog-text').textContent = text;
  d.style.opacity = '1';
}

if (CAPTURE) {
  applyShot(shotName, flight, missions, world.rings);
  document.getElementById('title-screen').style.display = 'none';
  setDialog(SHOT_DIALOG[shotName] || SHOT_DIALOG.cover);
  if (shotName === 'cockpit') mode = 'cockpit';
  started = true;
  worldTime = 0;
}

const keys = {};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  audio.start();
  if (!started && (e.code === 'Enter' || e.code === 'Space')) startGame();
  if (e.code === 'KeyC') mode = mode === 'chase' ? 'cockpit' : 'chase';
  if (e.code === 'Digit1') switchMission(missions, 0, world.rings);
  if (e.code === 'Digit2') switchMission(missions, 1, world.rings);
  if (e.code === 'Digit3') switchMission(missions, 2, world.rings);
  if (e.code === 'Space' && started) { if (dropCrate(missions, flight, worldTime)) audio.chime(); }
  if (e.code === 'KeyR' && flight.crashed) { respawn(flight); crashedAt = 0; hideGameover(); }
  if (e.code === 'KeyM') audio.toggleMute();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// Mouse drag steers the chase camera a little; click starts the game.
let dragging = false, dragX = 0, camYaw = 0;
addEventListener('pointerdown', (e) => { dragging = true; dragX = e.clientX; audio.start(); });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camYaw = Math.max(-0.6, Math.min(0.6, camYaw + (e.clientX - dragX) * 0.0015));
  dragX = e.clientX;
});

function startGame() {
  started = true;
  document.getElementById('title-screen').style.display = 'none';
  setDialog('Mara: Kestrel, you are clear to go. Clinic is waiting — fly safe.');
  setTimeout(() => { document.getElementById('dialog').style.opacity = '0.25'; }, 6000);
  audio.start();
}
document.getElementById('start-button').addEventListener('click', startGame);
for (const btn of document.querySelectorAll('[data-mission]')) {
  btn.addEventListener('click', () => {
    switchMission(missions, Number(btn.dataset.mission), world.rings);
    startGame();
  });
}
document.getElementById('restart-button').addEventListener('click', () => {
  respawn(flight); crashedAt = 0; hideGameover(); startGame();
});

function showGameover(text) {
  document.getElementById('gameover-text').textContent = text;
  document.getElementById('gameover-screen').style.display = 'flex';
}
function hideGameover() {
  document.getElementById('gameover-screen').style.display = 'none';
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const fwd = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = CAPTURE ? 1 / 60 : Math.min(clock.getDelta(), 0.05);
  frameCount++;
  if (started) worldTime += dt;

  input.pitchUp = !!(keys.ArrowUp || keys.KeyW);
  input.pitchDown = !!(keys.ArrowDown || keys.KeyS);
  input.rollLeft = !!keys.ArrowLeft;
  input.rollRight = !!keys.ArrowRight;
  input.throttleUp = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyE);
  input.throttleDown = !!keys.KeyQ;
  input.brake = !!keys.KeyB;

  if (started && !flight.crashed) {
    updateFlight(flight, input, dt, worldTime);
    updateMissions(missions, flight, world.rings, dt, worldTime);
    if (missions.ringsPassed > lastRingsPassed) { audio.chime(); lastRingsPassed = missions.ringsPassed; }
    if (flight.damage > lastDamage) { audio.thud(); lastDamage = flight.damage; }
    if (flight.crashed && !crashedAt) {
      crashedAt = worldTime;
      showGameover(`Kestrel is down — ${missionName(missions)} unfinished. Press R or Restart to fly again.`);
    }
  }

  // Storm wall drifts with the mission clock; rain follows the plane.
  world.stormGroup.position.x = missions.stormX;
  const inStorm = flight.x > missions.stormX - 500;
  world.rain.material.opacity = inStorm ? 0.5 : 0.0;
  world.rain.position.set(flight.x, flight.y - 40, flight.z);
  world.rain.rotation.z = 0.08;
  // Lightning: deterministic in capture (frame-based), ambient otherwise.
  const flash = CAPTURE ? (frameCount % 240 < 6 ? 1 : 0) : (Math.random() < 0.004 ? 1 : 0);
  lightning.intensity = flash ? 90000 : 0;
  if (flash) lightning.position.set(missions.stormX + 200, 400, flight.z + (CAPTURE ? -300 : (Math.random() - 0.5) * 800));

  // Ring glow: next ring pulses gold, passed rings dim.
  world.rings.forEach((r, i) => {
    const isNext = missions.index === 0 && i === missions.ringsPassed;
    r.mesh.material.emissiveIntensity = r.passed ? 0.15 : isNext ? 1.6 + Math.sin(worldTime * 4) * 0.5 : 0.9;
    r.mesh.material.color.setHex(r.passed ? 0x8a8a8a : isNext ? 0xffe14d : 0xff9a2e);
  });

  world.update(dt, worldTime);
  syncCrates(missions);

  // Plane transform.
  plane.position.set(flight.x, flight.y, flight.z);
  const hdg = (flight.heading * Math.PI) / 180;
  plane.rotation.set(0, 0, 0);
  plane.rotateY(hdg + Math.PI); // model forward is -Z; heading 0 faces -Z.
  plane.rotateX(-flight.pitch);
  plane.rotateZ(flight.roll);
  for (const p of plane.userData.props) p.rotation.z += dt * (4 + flight.throttle * 26);
  plane.userData.beacon.material.emissiveIntensity = 1.5 + Math.sin(worldTime * 6) * 1.5;

  // Camera.
  fwd.set(Math.sin(hdg), 0, -Math.cos(hdg));
  if (mode === 'cockpit') {
    plane.visible = false;
    const cx = flight.x + fwd.x * 1.2, cy = flight.y + 1.1, cz = flight.z + fwd.z * 1.2;
    camera.position.set(cx, cy, cz);
    camTarget.set(flight.x + fwd.x * 60 - Math.sin(flight.roll) * 4, flight.y + Math.sin(-flight.pitch) * 40 - 2, flight.z + fwd.z * 60);
    camera.lookAt(camTarget);
    camera.rotation.z += flight.roll * 0.4;
  } else {
    plane.visible = true;
    const back = 30 + flight.speed * 0.12;
    const desired = new THREE.Vector3(
      flight.x - fwd.x * back + Math.sin(hdg + Math.PI / 2) * camYaw * 14,
      flight.y + 5 + flight.speed * 0.02,
      flight.z - fwd.z * back - Math.cos(hdg + Math.PI / 2) * camYaw * 14,
    );
    camPos.lerp(desired, 1 - Math.pow(0.0001, dt));
    camera.position.copy(camPos);
    camTarget.set(flight.x + fwd.x * 30, flight.y + Math.sin(-flight.pitch) * 18, flight.z + fwd.z * 30);
    camera.lookAt(camTarget);
    camera.rotation.z += flight.roll * 0.25;
  }
  camYaw *= 0.98;

  updateHud(hud, flight, missions, world.rings, worldTime, mode);
  audio.update(flight.throttle, flight.speed);
  renderer.render(scene, camera);

  if (CAPTURE && frameCount === 60) {
    window.__shotReady = true;
    document.title = `shot-ready:${shotName}`;
  }
}
animate();

// First-frame camera seed so the first paint is already framed.
camPos.set(flight.x - 30, flight.y + 8, flight.z + 30);
