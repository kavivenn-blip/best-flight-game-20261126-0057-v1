// terrain.js — the island of Cinder Reef: heightfield, river, roads, town,
// runway, lighthouse, volcano, clouds, rings and the storm wall. One style:
// low-poly flat-shaded, warm sunset palette. All placement is seeded, so the
// island is identical on every run.
import * as THREE from 'three';
import { WORLD, PALETTE } from './config.js';
import { mulberry32, makeNoise } from './random.js';

const noise = makeNoise(WORLD.seed);
const V = WORLD.volcano;

function distToRiver(x, z) {
  let best = 1e9;
  const pts = WORLD.river;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = len2 ? ((x - ax) * dx + (z - az) * dz) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

function smoothstep(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

// The one height function everything uses: terrain mesh, flight collision,
// road and river ribbons. Deterministic.
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const island = 1 - smoothstep(WORLD.islandRadius * 0.55, WORLD.islandRadius, r);
  let h = 14 + noise(x * 0.0016, z * 0.0016, 4) * 42;
  h = h * (0.25 + 0.75 * island) - 6 * (1 - island);
  // Volcano cone.
  const dv = Math.hypot(x - V.x, z - V.z);
  const cone = Math.max(0, 1 - dv / V.radius);
  h = Math.max(h, V.height * cone * cone - 8);
  // River valley carve.
  const dr = distToRiver(x, z);
  const valley = 1 - smoothstep(30, 160, dr);
  h = h * (1 - valley) + 3.5 * valley;
  // Flatten town and runway pads.
  const dt = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  const townFlat = 1 - smoothstep(180, 320, dt);
  h = h * (1 - townFlat) + 12 * townFlat;
  const rw = WORLD.runway;
  const along = Math.abs(x - rw.x), across = Math.abs(z - rw.z);
  const rwFlat = (1 - smoothstep(rw.length / 2 - 40, rw.length / 2 + 80, along))
    * (1 - smoothstep(rw.width / 2, rw.width / 2 + 90, across));
  h = h * (1 - rwFlat) + 10 * rwFlat;
  // Beach shelf.
  if (r > WORLD.islandRadius * 0.82 && h > 2) h = 2 + (h - 2) * 0.2;
  return h;
}

function colorFor(x, z, h) {
  const c = new THREE.Color();
  const r = Math.hypot(x, z);
  const dv = Math.hypot(x - V.x, z - V.z);
  const dr = distToRiver(x, z);
  if (h < 3.2) c.setHex(PALETTE.sand);
  else if (dv < V.radius * 0.55) c.setHex(h > 180 ? PALETTE.snow : PALETTE.volcanoRock);
  else if (h > 95) c.setHex(PALETTE.rock);
  else if (dr < 60) c.setHex(PALETTE.grass);
  else c.setHex(noise(x * 0.004, z * 0.004, 2) > 0.15 ? PALETTE.grassDry : PALETTE.grass);
  if (r > WORLD.islandRadius * 0.9) c.setHex(PALETTE.sand);
  return c;
}

function ribbon(points, width, yOffset, color, opacity = 1) {
  const verts = [], idx = [], cols = [];
  const c = new THREE.Color(color);
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const [nx, nz] = points[Math.min(i + 1, points.length - 1)];
    const [px, pz] = points[Math.max(i - 1, 0)];
    let dx = nx - px, dz = nz - pz;
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    const ox = -dz * width / 2, oz = dx * width / 2;
    verts.push(x + ox, terrainHeight(x + ox, z + oz) + yOffset, z + oz);
    verts.push(x - ox, terrainHeight(x - ox, z - oz) + yOffset, z - oz);
    cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: opacity < 1, opacity });
  return new THREE.Mesh(g, m);
}

function textSprite(text, color = '#ffffff', bg = 'rgba(20,16,12,0.85)') {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(8, 24, 240, 80, 16); ctx.fill();
  ctx.fillStyle = color; ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(18, 9, 1);
  return sp;
}

export function buildTerrain(scene) {
  const rand = mulberry32(WORLD.seed + 7);
  const out = {};

  // --- Ground heightfield ---
  const SIZE = 4300, SEG = 200;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const c = colorFor(x, z, h);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  scene.add(ground);

  // --- Sea ---
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000),
    new THREE.MeshStandardMaterial({ color: PALETTE.sea, roughness: 0.35, metalness: 0.1 }),
  );
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0.4;
  scene.add(sea);

  // --- River ribbon ---
  scene.add(ribbon(WORLD.river, 30, 0.9, PALETTE.river, 0.95));

  // --- Roads: town <-> runway, town <-> bridge, town <-> lighthouse ---
  const T = WORLD.town, R = WORLD.runway, L = WORLD.lighthouse, B = WORLD.bridge;
  scene.add(ribbon([[T.x - 40, T.z + 60], [R.x - 160, R.z + 20], [R.x, R.z]], 12, 0.7, PALETTE.road));
  scene.add(ribbon([[T.x - 120, T.z - 40], [B.x + 40, B.z + 30], [B.x, B.z]], 10, 0.7, PALETTE.road));
  scene.add(ribbon([[T.x + 160, T.z - 120], [900, 0], [L.x - 60, L.z + 40]], 10, 0.7, PALETTE.road));

  // --- Town: houses with lit windows, in districts of colour ---
  const townGroup = new THREE.Group();
  const roofMat = new THREE.MeshStandardMaterial({ color: PALETTE.townRoof, flatShading: true, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: PALETTE.townWall, flatShading: true, roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({ color: PALETTE.townWindow, emissive: PALETTE.townWindow, emissiveIntensity: 1.6 });
  const districtCols = [0x7a9a5a, 0x9a7a4a, 0x5a7a9a];
  for (let i = 0; i < 52; i++) {
    const a = rand() * Math.PI * 2, rr = 40 + rand() * (T.radius - 60);
    const x = T.x + Math.cos(a) * rr, z = T.z + Math.sin(a) * rr;
    if (Math.abs(x - R.x) < 80 && Math.abs(z - R.z) < 60) continue;
    const w = 14 + rand() * 14, d = 12 + rand() * 12, hgt = 9 + rand() * 9;
    const y = terrainHeight(x, z);
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), wallMat);
    walls.position.y = hgt / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 6 + rand() * 4, 4), roofMat);
    roof.position.y = hgt + 3; roof.rotation.y = Math.PI / 4 + rand() * 0.5;
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 3, 0.4), winMat);
    win.position.set(0, hgt * 0.55, d / 2 + 0.2);
    house.add(walls, roof, win);
    // District tint on the roof edge: a small coloured slab.
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 1.2, d + 2),
      new THREE.MeshStandardMaterial({ color: districtCols[i % 3], roughness: 1 }));
    slab.position.y = 0.6;
    house.add(slab);
    house.position.set(x, y, z);
    house.rotation.y = rand() * Math.PI;
    townGroup.add(house);
  }
  scene.add(townGroup);

  // --- Runway: strip, dashes, edge lights, windsock ---
  const rwGroup = new THREE.Group();
  const rwY = terrainHeight(R.x, R.z) + 0.8;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(R.length, 1, R.width),
    new THREE.MeshStandardMaterial({ color: PALETTE.runway, roughness: 0.95 }));
  strip.position.set(R.x, rwY, R.z);
  rwGroup.add(strip);
  const dashMat = new THREE.MeshStandardMaterial({ color: PALETTE.runwayLine, roughness: 0.8 });
  for (let i = -5; i <= 5; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(26, 0.4, 3), dashMat);
    dash.position.set(R.x + i * 52, rwY + 0.7, R.z);
    rwGroup.add(dash);
  }
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffd27a, emissiveIntensity: 2 });
  for (let i = -6; i <= 6; i++) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), lightMat);
      lamp.position.set(R.x + i * 48, rwY + 1.2, R.z + side * (R.width / 2 + 3));
      rwGroup.add(lamp);
    }
  }
  const sock = new THREE.Mesh(new THREE.ConeGeometry(3, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xff6a2e, roughness: 0.8 }));
  sock.rotation.z = -Math.PI / 2.4; sock.position.set(R.x - R.length / 2 - 30, rwY + 14, R.z + 40);
  rwGroup.add(sock);
  scene.add(rwGroup);

  // --- Lighthouse with rotating beam ---
  const lhGroup = new THREE.Group();
  const lx = L.x, lz = L.z, ly = terrainHeight(lx, lz);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 52, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.8 }));
  tower.position.y = 26;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 8.4, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xc23a2e, roughness: 0.8 }));
  band.position.y = 30;
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd27a, emissiveIntensity: 2.2 }));
  lampRoom.position.y = 55;
  lhGroup.add(tower, band, lampRoom);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(10, 200, 12, 1, true), beamMat);
  beam.rotation.z = Math.PI / 2; beam.position.set(100, 55, 0);
  lhGroup.add(beam);
  lhGroup.position.set(lx, ly, lz);
  scene.add(lhGroup);
  out.lighthouseBeam = beam;

  // --- Volcano cone + smoke + crater glow ---
  const volc = new THREE.Mesh(new THREE.ConeGeometry(V.radius * 0.9, V.height, 24),
    new THREE.MeshStandardMaterial({ color: PALETTE.volcanoRock, flatShading: true, roughness: 1 }));
  volc.position.set(V.x, V.height / 2 - 6, V.z);
  scene.add(volc);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(60, 20),
    new THREE.MeshBasicMaterial({ color: 0xff5a1e, transparent: true, opacity: 0.85 }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(V.x, V.height - 4, V.z);
  scene.add(glow);
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0x8a7f78, transparent: true, opacity: 0.55, roughness: 1 });
  const smoke = [];
  for (let i = 0; i < 9; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(22 + rand() * 26, 8, 6), smokeMat);
    puff.position.set(V.x + (rand() - 0.5) * 60, V.height + i * 26, V.z + (rand() - 0.5) * 60);
    puff.userData.phase = rand() * Math.PI * 2;
    smoke.push(puff); scene.add(puff);
  }
  out.smoke = smoke;

  // --- Trees (seeded, kept off roads, town, runway, river) ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a28, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3e6b34, flatShading: true, roughness: 1 });
  const treeGeo = new THREE.ConeGeometry(7, 22, 6);
  const trunkGeo = new THREE.CylinderGeometry(1.4, 1.8, 8, 6);
  const trees = new THREE.InstancedMesh(treeGeo, leafMat, 240);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 240);
  const m4 = new THREE.Matrix4();
  let placed = 0, guard = 0;
  while (placed < 240 && guard++ < 3000) {
    const a = rand() * Math.PI * 2, rr = 200 + rand() * 1650;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const h = terrainHeight(x, z);
    if (h < 5 || h > 90) continue;
    if (distToRiver(x, z) < 55) continue;
    if (Math.hypot(x - T.x, z - T.z) < T.radius) continue;
    if (Math.abs(x - R.x) < R.length / 2 + 60 && Math.abs(z - R.z) < 90) continue;
    if (Math.hypot(x - V.x, z - V.z) < V.radius * 0.7) continue;
    const s = 0.8 + rand() * 0.9;
    m4.makeScale(s, s, s); m4.setPosition(x, h + 14 * s, z);
    trees.setMatrixAt(placed, m4);
    m4.makeScale(s, s, s); m4.setPosition(x, h + 4 * s, z);
    trunks.setMatrixAt(placed, m4);
    placed++;
  }
  trees.count = placed; trunks.count = placed;
  scene.add(trees, trunks);

  // --- Clouds (drifting puffs) ---
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf2e8dc, transparent: true, opacity: 0.82, roughness: 1 });
  const clouds = [];
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(26 + rand() * 30, 8, 6), cloudMat);
      puff.position.set((rand() - 0.5) * 90, (rand() - 0.5) * 14, (rand() - 0.5) * 40);
      puff.scale.y = 0.55;
      g.add(puff);
    }
    g.position.set((rand() - 0.5) * 4200, 320 + rand() * 220, (rand() - 0.5) * 4200);
    g.userData.drift = 2 + rand() * 3;
    clouds.push(g); scene.add(g);
  }
  out.clouds = clouds;

  // --- Rings ---
  const rings = [];
  const ringMat = new THREE.MeshStandardMaterial({ color: PALETTE.ring, emissive: PALETTE.ring, emissiveIntensity: 0.9, roughness: 0.4 });
  WORLD.rings.forEach((r, i) => {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(28, 2.8, 10, 36), ringMat.clone());
    torus.position.set(r.x, r.y, r.z);
    // Ring plane perpendicular to the flight line: axis along ring i -> i+1.
    const a = WORLD.rings[i], b = WORLD.rings[Math.min(i + 1, WORLD.rings.length - 1)];
    const dx = b.x - a.x, dz = b.z - a.z;
    torus.rotation.y = Math.atan2(dx, dz);
    const label = textSprite(String(i + 1), '#1a1208', 'rgba(255,225,77,0.95)');
    label.position.set(r.x, r.y + 34, r.z);
    scene.add(torus, label);
    rings.push({ mesh: torus, label, ...r, passed: false });
  });
  out.rings = rings;

  // Drop-zone ground markers: glowing rings on the clearings.
  const dzMat = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < WORLD.dropZones.length; i++) {
    const d = WORLD.dropZones[i];
    const ring = new THREE.Mesh(new THREE.RingGeometry(16, 22, 32), dzMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(d.x, terrainHeight(d.x, d.z) + 1.2, d.z);
    scene.add(ring);
    const pin = textSprite(`DROP ${i + 1}`, '#1a1208', 'rgba(255,225,77,0.95)');
    pin.position.set(d.x, terrainHeight(d.x, d.z) + 26, d.z);
    scene.add(pin);
  }

  // --- Storm wall: dark cloud bank + rain curtain ---
  const stormGroup = new THREE.Group();
  const stormMat = new THREE.MeshStandardMaterial({ color: 0x4a5266, transparent: true, opacity: 0.88, roughness: 1 });
  for (let i = 0; i < 14; i++) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(55 + rand() * 65, 8, 6), stormMat);
    blob.position.set((rand() - 0.5) * 120, 120 + rand() * 220, -900 + i * 150);
    blob.scale.y = 0.7;
    stormGroup.add(blob);
  }
  stormGroup.position.set(WORLD.storm.x, 0, WORLD.storm.z);
  scene.add(stormGroup);
  out.stormGroup = stormGroup;

  // Rain: line segments in a box that follows the camera.
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 500, y = rand() * 160, z = (rand() - 0.5) * 500;
    rainPos.set([x, y, z, x - 2, y - 14, z + 1], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9fb8d8, transparent: true, opacity: 0.0 }));
  scene.add(rain);
  out.rain = rain;

  // Clinic strip marker at the end of the ring line (mission 3 target).
  const clinic = textSprite('CLINIC', '#ffffff', 'rgba(200,40,30,0.9)');
  clinic.position.set(700, 210, 820);
  scene.add(clinic);

  out.update = (dt, t) => {
    for (const p of smoke) {
      p.position.y += dt * 3;
      if (p.position.y > V.height + 260) p.position.y = V.height + 10;
      p.position.x = V.x + Math.sin(t * 0.3 + p.userData.phase) * 30;
    }
    for (const c of clouds) {
      c.position.x += c.userData.drift * dt;
      if (c.position.x > 2300) c.position.x = -2300;
    }
    beam.rotation.y = t * 0.5;
  };
  return out;
}
