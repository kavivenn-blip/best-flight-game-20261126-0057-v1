// missions.js — three missions with different goals, one state machine.
// Rings: fly the valley line. Drop: release crates over marked clearings.
// Storm: beat the closing storm front to the clinic strip. Fuel and damage
// turn every sortie into decisions; the storm is the opponent that reads
// back — it waits, then it sweeps in.
import { WORLD, MISSIONS } from './config.js';
import { terrainHeight } from './terrain.js';

export function createMissions() {
  return {
    index: 0,
    ringsPassed: 0,
    dropsDone: 0,
    crates: [],       // falling crates {x,y,z,vy,target}
    stormX: WORLD.storm.x,
    stormClosed: false,
    timeLeft: MISSIONS[0].timeLimit,
    complete: false,
    completeText: '',
    dropCooldown: 0,
  };
}

export function missionName(m) { return MISSIONS[m.index].name; }
export function missionGoal(m) { return MISSIONS[m.index].goal; }

function ringDist2(f, ring) {
  const dx = f.x - ring.x, dy = f.y - ring.y, dz = f.z - ring.z;
  return dx * dx + dy * dy + dz * dz;
}

export function updateMissions(m, f, rings, dt, t) {
  const def = MISSIONS[m.index];
  m.timeLeft = Math.max(0, m.timeLeft - dt);
  m.dropCooldown = Math.max(0, m.dropCooldown - dt);

  if (m.index === 0) {
    // Ring run: next ring glows; passing within 26 m counts.
    const next = rings[m.ringsPassed];
    if (next && ringDist2(f, next) < 26 * 26) {
      next.passed = true;
      m.ringsPassed++;
      f.message = `RING ${m.ringsPassed} OF 6 — clean through`;
      f.messageUntil = t + 2;
      if (m.ringsPassed >= 6) {
        m.complete = true;
        m.completeText = 'RING RUN COMPLETE — valley flown, clinic next';
      }
    }
  } else if (m.index === 1) {
    // Supply drop handled by dropCrate(); crates fall here, keeping the
    // plane's forward speed so they arc ahead, not straight down.
    for (const c of m.crates) {
      c.vy += 9 * dt; c.y -= c.vy * dt;
      c.x += (c.vx || 0) * dt; c.z += (c.vz || 0) * dt;
      c.vx = (c.vx || 0) * (1 - 0.05 * dt); c.vz = (c.vz || 0) * (1 - 0.05 * dt);
      const g = terrainHeight(c.x, c.z);
      if (c.y <= g + 1) {
        c.y = g + 1; c.landed = true;
        const d = Math.hypot(c.x - c.target.x, c.z - c.target.z);
        if (d < 55) {
          m.dropsDone++;
          f.message = d < 18 ? `CRATE ${m.dropsDone} OF 3 — dead centre` : `CRATE ${m.dropsDone} OF 3 — on the clearing`;
          f.messageUntil = t + 2;
          if (m.dropsDone >= 3) {
            m.complete = true;
            m.completeText = 'SUPPLY DROP COMPLETE — the village is fed';
          }
        } else {
          f.message = 'Crate missed the clearing — one more try';
          f.messageUntil = t + 2;
        }
      }
    }
    m.crates = m.crates.filter((c) => !c.landed || t - c.landedAt < 6);
  } else {
    // Storm chase: the wall drifts west; beat it to the clinic strip.
    m.stormX -= WORLD.storm.speed * dt;
    if (m.stormX < 700 && !m.stormClosed) {
      m.stormClosed = true;
      f.message = 'STORM FRONT IS OVER THE VALLEY — run for the strip';
      f.messageUntil = t + 3;
    }
    const rw = WORLD.runway;
    const onStrip = Math.abs(f.x - rw.x) < rw.length / 2 && Math.abs(f.z - rw.z) < rw.width / 2;
    if (onStrip && f.y < terrainHeight(f.x, f.z) + 8 && f.speed < 45) {
      m.complete = true;
      m.completeText = m.stormClosed
        ? 'STORM CHASE COMPLETE — in under the wire'
        : 'STORM CHASE COMPLETE — beat the front home';
    }
  }

  if (m.timeLeft <= 0 && !m.complete) {
    f.message = 'TIME UP — the window closed';
    f.messageUntil = t + 3;
  }
}

export function dropCrate(m, f, t) {
  if (m.index !== 1 || m.dropCooldown > 0 || m.dropsDone + m.crates.filter((c) => !c.landed).length >= 3) return false;
  const target = WORLD.dropZones[m.dropsDone];
  if (!target) return false;
  const hd = (f.heading * Math.PI) / 180;
  m.crates.push({
    x: f.x, y: f.y - 3, z: f.z, vy: 0,
    vx: Math.sin(hd) * f.speed, vz: -Math.cos(hd) * f.speed,
    target, landed: false, landedAt: 0,
  });
  m.dropCooldown = 1.2;
  f.message = `Crate away — ${target.name}`;
  f.messageUntil = t + 2;
  return true;
}

export function switchMission(m, index, rings) {
  m.index = index;
  m.ringsPassed = 0; m.dropsDone = 0; m.crates = [];
  m.stormX = WORLD.storm.x; m.stormClosed = false;
  m.timeLeft = MISSIONS[index].timeLimit;
  m.complete = false; m.completeText = '';
  for (const r of rings) r.passed = false;
}
