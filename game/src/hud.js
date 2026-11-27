// hud.js — everything the pilot reads: mission panel, fuel/damage, ALT/SPD/HDG,
// minimap (river blue, roads gold, districts coloured, route + target), the
// radio dialog with Mara's portrait, and the cockpit instrument cluster.
// Every number is live; nothing is drawn that the game does not have.
import { WORLD, MISSIONS } from './config.js';

function el(id) { return document.getElementById(id); }

function drawMaraPortrait(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  // Backdrop.
  ctx.fillStyle = '#274b63'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f2a65a'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.2, W * 0.16, 0, Math.PI * 2); ctx.fill();
  // Hair.
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.42, W * 0.3, H * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(W * 0.2, H * 0.42, W * 0.6, H * 0.5);
  // Face.
  ctx.fillStyle = '#d9a06f';
  ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.52, W * 0.21, H * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  // Eyes, brows, mouth.
  ctx.fillStyle = '#1c1410';
  ctx.beginPath(); ctx.arc(W * 0.43, H * 0.5, W * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.57, H * 0.5, W * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W * 0.4, H * 0.45); ctx.lineTo(W * 0.46, H * 0.44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.54, H * 0.44); ctx.lineTo(W * 0.6, H * 0.45); ctx.stroke();
  ctx.strokeStyle = '#7a2e1e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.62, W * 0.06, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Headset: band + mic.
  ctx.strokeStyle = '#c23a2e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.46, W * 0.27, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.fillStyle = '#c23a2e';
  ctx.beginPath(); ctx.arc(W * 0.24, H * 0.55, W * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.76, H * 0.55, W * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c23a2e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W * 0.76, H * 0.55); ctx.quadraticCurveTo(W * 0.72, H * 0.68, W * 0.58, H * 0.64); ctx.stroke();
  // Red scarf / jacket.
  ctx.fillStyle = '#c23a2e';
  ctx.beginPath(); ctx.moveTo(W * 0.22, H); ctx.lineTo(W * 0.32, H * 0.82); ctx.lineTo(W * 0.68, H * 0.82); ctx.lineTo(W * 0.78, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e6c8';
  ctx.beginPath(); ctx.moveTo(W * 0.46, H * 0.84); ctx.lineTo(W * 0.5, H); ctx.lineTo(W * 0.54, H * 0.84); ctx.closePath(); ctx.fill();
}

function drawGauge(canvas, value, min, max, label, unit, color) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2 + 6, R = W / 2 - 8;
  ctx.clearRect(0, 0, W, H);
  // Face.
  ctx.fillStyle = '#14100c'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8c25a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  // Ticks.
  ctx.strokeStyle = '#f2e6c8'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10));
    ctx.lineTo(cx + Math.cos(a) * (R - 3), cy + Math.sin(a) * (R - 3));
    ctx.stroke();
  }
  // Needle.
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (R - 14), cy + Math.sin(a) * (R - 14)); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  // Readout.
  ctx.fillStyle = '#f2e6c8'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), cx, cy + R * 0.55);
  ctx.fillStyle = '#e8c25a'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(label, cx, cy - R * 0.62);
  ctx.fillStyle = '#9fb8d8'; ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(unit, cx, cy + R * 0.82);
}

function drawHorizon(canvas, pitch, roll) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, W / 2 - 4, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const off = pitch * 90;
  ctx.fillStyle = '#2e4a7a'; ctx.fillRect(-W, -H + off, W * 2, H);
  ctx.fillStyle = '#f2a65a'; ctx.fillRect(-W, off, W * 2, H);
  ctx.fillStyle = '#5d8a4a'; ctx.fillRect(-W, off + 2, W * 2, H);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-W, off); ctx.lineTo(W, off); ctx.stroke();
  ctx.restore();
  // Fixed wings marker.
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 12, cy); ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 34, cy); ctx.stroke();
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Bezel + label.
  ctx.strokeStyle = '#e8c25a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, W / 2 - 4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e8c25a'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + W / 2 - 12);
}

export function createHud() {
  const hud = {
    missionTitle: el('mission-title'),
    missionGoal: el('mission-goal'),
    missionProgress: el('mission-progress'),
    missionTimer: el('mission-timer'),
    fuelFill: el('fuel-fill'),
    fuelText: el('fuel-text'),
    dmgFill: el('dmg-fill'),
    dmgText: el('dmg-text'),
    altValue: el('alt-value'),
    spdValue: el('spd-value'),
    hdgValue: el('hdg-value'),
    thrFill: el('thr-fill'),
    vsValue: el('vs-value'),
    banner: el('banner'),
    dialog: el('dialog'),
    dialogText: el('dialog-text'),
    minimap: el('minimap'),
    cockpit: el('cockpit'),
    gaugeSpd: el('gauge-spd'),
    gaugeAlt: el('gauge-alt'),
    gaugeHor: el('gauge-hor'),
    compass: el('compass'),
    title: el('title-screen'),
    gameover: el('gameover-screen'),
    gameoverText: el('gameover-text'),
  };
  drawMaraPortrait(el('mara-portrait'));
  return hud;
}

function compassText(heading) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const i = Math.round(((heading % 360) + 360) % 360 / 45) % 8;
  return `${String(Math.round(heading)).padStart(3, '0')}° ${pts[i]}`;
}

export function updateHud(hud, f, m, rings, t, mode) {
  const def = MISSIONS[m.index];
  hud.missionTitle.textContent = `${def.name} — ${missionProgressText(m)}`;
  hud.missionGoal.textContent = def.goal;
  hud.missionTimer.textContent = m.complete ? 'DONE' : fmtTime(m.timeLeft);
  hud.missionTimer.style.color = m.timeLeft < 60 && !m.complete ? '#ff5a3c' : '#ffd27a';

  hud.fuelFill.style.width = `${f.fuel}%`;
  hud.fuelFill.style.background = f.fuel < 20 ? '#ff3b2a' : f.fuel < 45 ? '#ffb02e' : '#7ddc5a';
  hud.fuelText.textContent = `FUEL ${Math.round(f.fuel)}%`;
  hud.dmgFill.style.width = `${f.damage}%`;
  hud.dmgText.textContent = `DAMAGE ${Math.round(f.damage)}%`;

  hud.altValue.textContent = `${Math.round(f.y * 3.28)} FT`;
  hud.spdValue.textContent = `${Math.round(f.speed * 1.94)} KTS`;
  hud.hdgValue.textContent = compassText(f.heading);
  hud.thrFill.style.width = `${Math.round(f.throttle * 100)}%`;
  hud.vsValue.textContent = `V/S ${f.verticalSpeed >= 0 ? '+' : ''}${Math.round(f.verticalSpeed * 196)} FPM`;

  if (f.message && t < f.messageUntil) {
    hud.banner.textContent = f.message;
    hud.banner.style.opacity = '1';
  } else if (m.complete) {
    hud.banner.textContent = m.completeText;
    hud.banner.style.opacity = '1';
  } else {
    hud.banner.style.opacity = '0';
  }

  drawMinimap(hud.minimap, f, m, rings, t);

  const cockpit = mode === 'cockpit';
  hud.cockpit.style.display = cockpit ? 'flex' : 'none';
  document.getElementById('hint').style.display = cockpit ? 'none' : 'block';
  document.getElementById('compass').style.display = cockpit ? 'block' : 'none';
  if (cockpit) {
    drawGauge(hud.gaugeSpd, f.speed * 1.94, 0, 200, 'AIRSPEED', 'KTS', '#7ddc5a');
    drawGauge(hud.gaugeAlt, f.y * 3.28, 0, 6000, 'ALTIMETER', 'FT', '#ffd27a');
    drawHorizon(hud.gaugeHor, f.pitch, f.roll);
    hud.compass.textContent = compassText(f.heading);
  }
}

function missionProgressText(m) {
  if (m.index === 0) return `RING ${m.ringsPassed}/6`;
  if (m.index === 1) return `DROP ${m.dropsDone}/3`;
  return m.stormClosed ? 'STORM OVERHEAD' : 'BEAT THE FRONT';
}

function fmtTime(s) {
  const mm = Math.floor(s / 60), ss = Math.floor(s % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function drawMinimap(canvas, f, m, rings, t) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const S = W / 4300; // world -> map scale
  const mx = (x) => (x + 2150) * S;
  const mz = (z) => (z + 2150) * S;
  ctx.clearRect(0, 0, W, H);
  // Sea + island.
  ctx.fillStyle = '#1d4e6b'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#5d8a4a'; ctx.beginPath(); ctx.arc(mx(0), mz(0), 1900 * S, 0, Math.PI * 2); ctx.fill();
  // Volcano.
  ctx.fillStyle = '#4a3a38'; ctx.beginPath(); ctx.arc(mx(WORLD.volcano.x), mz(WORLD.volcano.z), 200 * S, 0, Math.PI * 2); ctx.fill();
  // River (blue) and roads (gold).
  ctx.strokeStyle = '#3f8fbf'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  WORLD.river.forEach(([x, z], i) => (i ? ctx.lineTo(mx(x), mz(z)) : ctx.moveTo(mx(x), mz(z))));
  ctx.stroke();
  ctx.strokeStyle = '#e8c25a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(mx(480), mz(380)); ctx.lineTo(mx(760), mz(780)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx(400), mz(280)); ctx.lineTo(mx(220), mz(300)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx(680), mz(200)); ctx.lineTo(mx(1330), mz(-260)); ctx.stroke();
  // Districts (three coloured blocks) + town.
  ctx.fillStyle = 'rgba(122,154,90,0.9)'; ctx.fillRect(mx(380), mz(220), 60, 44);
  ctx.fillStyle = 'rgba(154,122,74,0.9)'; ctx.fillRect(mx(560), mz(300), 60, 44);
  ctx.fillStyle = 'rgba(90,122,154,0.9)'; ctx.fillRect(mx(460), mz(420), 60, 44);
  // Runway.
  ctx.strokeStyle = '#f5f0dc'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(mx(450), mz(780)); ctx.lineTo(mx(1070), mz(780)); ctx.stroke();
  // Lighthouse.
  ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(mx(1330), mz(-260), 6, 0, Math.PI * 2); ctx.fill();
  // Rings: passed grey, next pulsing gold.
  rings.forEach((r, i) => {
    ctx.fillStyle = r.passed ? '#8a8a8a' : (i === m.ringsPassed && m.index === 0 ? '#ffe14d' : '#ff9a2e');
    ctx.beginPath(); ctx.arc(mx(r.x), mz(r.z), i === m.ringsPassed && m.index === 0 ? 7 + Math.sin(t * 5) * 2 : 5, 0, Math.PI * 2); ctx.fill();
  });
  // Drop zones.
  if (m.index === 1) {
    WORLD.dropZones.forEach((d, i) => {
      ctx.strokeStyle = i === m.dropsDone ? '#ffe14d' : '#7ddc5a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx(d.x), mz(d.z), 10, 0, Math.PI * 2); ctx.stroke();
    });
  }
  // Storm front edge.
  ctx.strokeStyle = 'rgba(40,44,60,0.95)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(mx(m.stormX), mz(-1400)); ctx.lineTo(mx(m.stormX), mz(800)); ctx.stroke();
  ctx.fillStyle = 'rgba(40,44,60,0.85)';
  ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('STORM', mx(m.stormX) - 6, mz(-1200));
  // Target marker: next ring / clinic / drop zone.
  let tx, tz;
  if (m.index === 0 && rings[m.ringsPassed]) { tx = rings[m.ringsPassed].x; tz = rings[m.ringsPassed].z; }
  else if (m.index === 1 && WORLD.dropZones[m.dropsDone]) { tx = WORLD.dropZones[m.dropsDone].x; tz = WORLD.dropZones[m.dropsDone].z; }
  else { tx = WORLD.runway.x; tz = WORLD.runway.z; }
  const pulse = 10 + Math.sin(t * 4) * 3;
  ctx.strokeStyle = '#ff3b2a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(mx(tx), mz(tz), pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx(tx) - pulse - 6, mz(tz)); ctx.lineTo(mx(tx) - pulse + 2, mz(tz)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mx(tx) + pulse - 2, mz(tz)); ctx.lineTo(mx(tx) + pulse + 6, mz(tz)); ctx.stroke();
  // Route line from plane to target.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(mx(f.x), mz(f.z)); ctx.lineTo(mx(tx), mz(tz)); ctx.stroke();
  ctx.setLineDash([]);
  // Plane arrow.
  ctx.save();
  ctx.translate(mx(f.x), mz(f.z));
  ctx.rotate((f.heading * Math.PI) / 180);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Frame + label.
  ctx.strokeStyle = 'rgba(242,230,200,0.9)'; ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.fillStyle = '#f2e6c8'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CINDER REEF', 8, 16);
}
