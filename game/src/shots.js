// shots.js — repeatable capture mode. ?shot=cover|drop|storm|cockpit&seed=1
// loads one deterministic state: the game is still live (props spin, storm
// drifts, HUD updates), but the starting state is fixed, so a screenshot can
// be retaken exactly after every fix. Never a static picture.
import { WORLD, SHOTS } from './config.js';
import { terrainHeight } from './terrain.js';
import { switchMission } from './missions.js';

function headingToward(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  return ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
}

export function applyShot(name, f, m, rings) {
  const s = SHOTS[name] || SHOTS.cover;
  switchMission(m, ['rings', 'drop', 'storm'].indexOf(s.mission), rings);
  m.timeLeft = s.time;
  m.stormX = s.stormX;
  f.fuel = s.fuel; f.damage = s.damage;
  f.speed = s.speed; f.throttle = Math.min(1, s.speed / 92 + 0.15);
  f.crashed = false; f.landed = false;

  if (name === 'cover') {
    // Just before ring 3, banking toward it, valley + town + volcano in frame.
    const prev = WORLD.rings[s.ring - 1], next = WORLD.rings[s.ring];
    f.x = prev.x + (next.x - prev.x) * 0.55;
    f.z = prev.z + (next.z - prev.z) * 0.55;
    f.y = next.y + 8;
    // Aim at the ring, minus the ~8 deg of bank turn the capture second adds.
    f.heading = (headingToward(f.x, f.z, next.x, next.z) - 8 + 360) % 360;
    f.pitch = 0.02; f.roll = 0.22;
    m.ringsPassed = s.ring;
    for (let i = 0; i < s.ring; i++) rings[i].passed = true;
  } else if (name === 'cockpit') {
    // Final approach to the runway, heading 271, gear down in spirit.
    const rw = WORLD.runway;
    f.x = rw.x + 420; f.z = rw.z - 60;
    f.y = terrainHeight(f.x, f.z) + s.alt;
    f.heading = s.heading; f.pitch = -0.06; f.roll = 0.02;
    m.ringsPassed = s.ring;
    for (let i = 0; i < s.ring; i++) rings[i].passed = true;
  } else if (name === 'drop') {
    // Old Mill Field (drop zone 2), approached from the east so the ring
    // line stays out of the frame; crate already away, falling ahead.
    const dz = WORLD.dropZones[1];
    m.dropsDone = 1;
    f.x = 860; f.z = 430;
    f.y = terrainHeight(f.x, f.z) + s.alt;
    f.heading = headingToward(f.x, f.z, dz.x, dz.z);
    f.pitch = -0.04; f.roll = 0.1;
    const hd = (f.heading * Math.PI) / 180;
    m.crates.push({ x: f.x + Math.sin(hd) * 45, y: f.y - 22, z: f.z - Math.cos(hd) * 45, vy: 2, vx: Math.sin(hd) * f.speed, vz: -Math.cos(hd) * f.speed, target: dz, landed: false, landedAt: 0 });
  } else if (name === 'storm') {
    // Low over the blacksand beach, engine smoking, lighthouse ahead.
    f.x = 1080; f.z = -60;
    f.y = terrainHeight(f.x, f.z) + s.alt;
    f.heading = s.heading; f.pitch = 0.0; f.roll = -0.18;
  }
  f.message = '';
  f.messageUntil = 0;
  return s;
}

export const SHOT_DIALOG = {
  cover: 'Kestrel, storm closes in 4 minutes — the clinic needs that medicine.',
  cockpit: 'Runway in sight, Kestrel. Rain on the glass — bring her down gentle.',
  drop: 'Crates away! The village can see the parachute — right on the field.',
  storm: 'Kestrel, you are flying into the wall. Fuel light is on — come home.',
};
