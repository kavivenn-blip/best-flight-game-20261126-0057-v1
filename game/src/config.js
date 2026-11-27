// config.js — every tunable number of Kestrel Over Cinder Reef in one place.
// The island of Cinder Reef: a volcanic island at golden hour. One style throughout:
// low-poly flat-shaded terrain, warm sunset sky, gold roads, blue river, blacksand beach.
export const WORLD = {
  seed: 20261126,
  islandRadius: 1900,
  seaLevel: 0,
  volcano: { x: -1150, z: -950, height: 300, radius: 520 },
  river: [
    [-820, -620], [-560, -380], [-300, -160], [-40, 60],
    [220, 300], [480, 560], [720, 860], [950, 1150],
  ],
  town: { x: 520, z: 320, radius: 260 },
  runway: { x: 760, z: 780, headingDeg: 90, length: 620, width: 44 },
  lighthouse: { x: 1330, z: -260 },
  bridge: { x: 220, z: 300 },
  dropZones: [
    { x: 220, z: 300, name: 'Bridge Clearing' },
    { x: 620, z: 520, name: 'Old Mill Field' },
    { x: -80, z: 120, name: 'Riverbend Meadow' },
  ],
  rings: [
    { x: -620, z: -480, y: 170 }, { x: -380, z: -240, y: 150 },
    { x: -120, z: 0, y: 140 }, { x: 140, z: 240, y: 150 },
    { x: 420, z: 520, y: 130 }, { x: 700, z: 820, y: 150 },
  ],
  storm: { x: 1450, z: -500, speed: 6 }, // storm wall drifts west, metres per second
};

export const PALETTE = {
  skyTop: 0x2e4a7a, skyHorizon: 0xf2a65a, sun: 0xffd9a0,
  sea: 0x1d4e6b, seaShallow: 0x2e7d8c,
  sand: 0x1f1b22, // blacksand beach
  grass: 0x5d8a4a, grassDry: 0xa8a05a, rock: 0x6e5a52, volcanoRock: 0x4a3a38,
  snow: 0xe8e2d8, river: 0x3f8fbf,
  road: 0x3a3230, roadLine: 0xe8c25a,
  townRoof: 0xb5502e, townWall: 0xe8dcc0, townWindow: 0xffd27a,
  runway: 0x2c2c30, runwayLine: 0xf5f0dc,
  ring: 0xff9a2e, ringNext: 0xffe14d,
  planeBody: 0xd84a2e, planeWing: 0xf2e6c8, planeGlass: 0x9fd4e8,
};

export const PLANE = {
  maxSpeed: 92,      // m/s at full throttle
  cruiseSpeed: 55,
  stallSpeed: 24,
  climbRate: 9,
  turnRate: 0.55,    // rad/s at full bank
  fuelCapacity: 100,
  fuelBurn: 0.55,    // % per second at full throttle
  fuelBurnIdle: 0.08,
  damageOnHardHit: 34,
};

export const MISSIONS = [
  { id: 'rings', key: '1', name: 'RING RUN', goal: 'Fly all 6 rings down the river valley', timeLimit: 300 },
  { id: 'drop', key: '2', name: 'SUPPLY DROP', goal: 'Drop 3 crates on the marked clearings', timeLimit: 300 },
  { id: 'storm', key: '3', name: 'STORM CHASE', goal: 'Reach the clinic strip before the storm closes', timeLimit: 240 },
];

export const SHOTS = {
  cover:   { mission: 'rings', fuel: 38, damage: 6,  speed: 62, alt: 165, heading: 133, ring: 2, stormX: 1180, time: 252 },
  cockpit: { mission: 'rings', fuel: 61, damage: 2,  speed: 40, alt: 95,  heading: 271, ring: 5, stormX: 1500, time: 120 },
  drop:    { mission: 'drop',  fuel: 54, damage: 9,  speed: 48, alt: 130, heading: 138, ring: 0, stormX: 1500, time: 150 },
  storm:   { mission: 'storm', fuel: 17, damage: 34, speed: 71, alt: 60,  heading: 55,  ring: 0, stormX: 900,  time: 58 },
};
