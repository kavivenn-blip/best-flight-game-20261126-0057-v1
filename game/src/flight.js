// flight.js — arcade flight model with real trade-offs: throttle discipline
// (fuel), turn discipline (speed bleeds in a hard bank), stall, and damage.
// Heading in degrees, pitch/roll in radians. Forward is -Z of the plane group.
import { PLANE, WORLD } from './config.js';
import { terrainHeight } from './terrain.js';

export function createFlight() {
  const s = {
    x: WORLD.runway.x, y: 60, z: WORLD.runway.z + 500,
    heading: 90, pitch: 0, roll: 0,
    speed: 0, throttle: 0.55,
    fuel: 100, damage: 0,
    airborne: false, crashed: false, landed: false,
    verticalSpeed: 0, message: '', messageUntil: 0,
  };
  return s;
}

// input: {pitchUp,pitchDown,rollLeft,rollRight,throttleUp,throttleDown,brake}
export function updateFlight(s, input, dt, t) {
  if (s.crashed) return;
  const P = PLANE;

  // Throttle.
  if (input.throttleUp) s.throttle = Math.min(1, s.throttle + dt * 0.5);
  if (input.throttleDown) s.throttle = Math.max(0, s.throttle - dt * 0.5);
  if (input.brake) s.throttle = Math.max(0, s.throttle - dt * 1.2);

  // Target speed from throttle; speed chases it.
  const target = s.throttle * P.maxSpeed;
  s.speed += (target - s.speed) * Math.min(1, dt * 0.45);

  // Roll from input, eased; heading follows bank.
  const rollTarget = (input.rollLeft ? 1 : 0) * 0.9 - (input.rollRight ? 1 : 0) * 0.9;
  s.roll += (rollTarget - s.roll) * Math.min(1, dt * 3.2);
  s.heading -= Math.sin(s.roll) * P.turnRate * (0.4 + s.speed / P.maxSpeed) * dt * (180 / Math.PI);
  s.heading = ((s.heading % 360) + 360) % 360;

  // Pitch from input; hard banks bleed speed (turn discipline).
  const pitchTarget = (input.pitchUp ? 1 : 0) * 0.28 - (input.pitchDown ? 1 : 0) * 0.22;
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 2.6);
  const bankBleed = Math.abs(Math.sin(s.roll)) * 14 * dt;
  s.speed = Math.max(0, s.speed - bankBleed);

  // Vertical speed: climb needs speed; below stall speed the plane sinks.
  const climb = Math.sin(s.pitch) * s.speed;
  const stallSink = s.speed < P.stallSpeed ? (P.stallSpeed - s.speed) * 0.55 : 0;
  s.verticalSpeed = climb - stallSink;
  s.y += s.verticalSpeed * dt;

  // Move.
  const hdg = (s.heading * Math.PI) / 180;
  const dx = Math.sin(hdg) * Math.cos(s.pitch) * s.speed * dt;
  const dz = -Math.cos(hdg) * Math.cos(s.pitch) * s.speed * dt;
  s.x += dx; s.z += dz;
  s.airborne = s.y > terrainHeight(s.x, s.z) + 4;

  // Fuel: throttle costs, idle sips.
  const burn = P.fuelBurnIdle + (P.fuelBurn - P.fuelBurnIdle) * s.throttle;
  s.fuel = Math.max(0, s.fuel - burn * dt);
  if (s.fuel <= 0 && s.speed > 0) {
    s.throttle = 0;
    s.message = 'FUEL EMPTY — gliding';
    s.messageUntil = t + 2;
  }

  // Ground contact.
  const ground = terrainHeight(s.x, s.z);
  const rw = WORLD.runway;
  const onRunway = Math.abs(s.x - rw.x) < rw.length / 2 && Math.abs(s.z - rw.z) < rw.width / 2;
  if (s.y <= ground + 1.6) {
    s.y = ground + 1.6;
    if (onRunway && s.speed < 45 && Math.abs(s.verticalSpeed) < 6) {
      // Touchdown: refuel and repair, it reads as what happened.
      if (!s.landed) {
        s.landed = true;
        s.fuel = 100; s.damage = 0;
        s.message = 'TOUCHDOWN — refuelled and patched up';
        s.messageUntil = t + 3;
      }
      s.speed = Math.max(0, s.speed - 30 * dt);
    } else if (s.speed > 28 || Math.abs(s.verticalSpeed) > 9) {
      s.damage += P.damageOnHardHit;
      s.message = s.damage >= 100 ? 'CRASHED — Kestrel is down' : 'HARD HIT — airframe damaged';
      s.messageUntil = t + 3;
      if (s.damage >= 100) { s.crashed = true; return; }
      s.speed *= 0.4; s.y = ground + 6;
    } else {
      s.speed = Math.max(0, s.speed - 20 * dt);
    }
  } else {
    s.landed = false;
  }

  // Sea is a crash too.
  if (s.y < 1.2 && Math.hypot(s.x, s.z) > WORLD.islandRadius * 0.98) {
    s.damage = 100; s.crashed = true;
    s.message = 'DITCHED IN THE SEA';
    s.messageUntil = t + 3;
  }
}

export function respawn(s) {
  const rw = WORLD.runway;
  s.x = rw.x - rw.length / 2 + 40; s.z = rw.z; s.y = terrainHeight(s.x, s.z) + 2;
  s.heading = 90; s.pitch = 0; s.roll = 0; s.speed = 0; s.throttle = 0.4;
  s.fuel = 100; s.damage = 0; s.crashed = false; s.landed = false;
  s.message = 'Back on the strip — Mara is waiting';
  s.messageUntil = 0;
}
